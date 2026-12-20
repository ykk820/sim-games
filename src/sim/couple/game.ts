import { mergeLogs } from '../../share/mergeLog'
import { type Climate, type Critter, type DeathCause, type Kind, NO_PLANT, PLANT, REGIONS, type World } from '../eco/types'
import { newCritter, regionCells, regionOf, shuffle, startWorld, step, WARMUP } from '../eco/world'
import type { EcoParams } from '../eco/params'
import { hashString, tickRng } from '../rng'
import { CARE_PARAMS, type CareParams, COUPLE_ECO, DAY, MAX_PETS } from './params'

/** 規則或數值一改就要加 1，舊連結才會提示版本不同。 */
export const COUPLE_VERSION = 1

/** 0 是天氣師，1 是園丁 */
export type Who = 0 | 1
export const partnerOf = (who: Who): Who => (who === 0 ? 1 : 0)

export type Care =
  | { type: 'light' | 'heat'; up: boolean }
  | { type: 'sky'; rain: boolean }
  | { type: 'feed'; region: number }
  | { type: 'release'; region: number; kind: 'grazer' | 'hunter' }
  | { type: 'move'; from: number; to: number }

const regions = REGIONS.map((_, i) => i)

/** 所有可能的操作。紀錄只存編號，連結才短；順序不能改，要改就加版本號。 */
export const CARES: readonly Care[] = [
  { type: 'light', up: true }, { type: 'light', up: false },
  { type: 'sky', rain: true }, { type: 'sky', rain: false },
  { type: 'heat', up: true }, { type: 'heat', up: false },
  ...regions.map((region): Care => ({ type: 'feed', region })),
  ...regions.flatMap((region): Care[] => [{ type: 'release', region, kind: 'grazer' }, { type: 'release', region, kind: 'hunter' }]),
  ...regions.flatMap((from) => regions.filter((to) => to !== from).map((to): Care => ({ type: 'move', from, to }))),
]
const WEATHER_CARES = 6
export const careOwner = (care: number): Who => (care < WEATHER_CARES ? 0 : 1)
/** 逐欄比對，跟欄位寫的順序無關 */
export function careIndex(care: Care): number {
  const i = CARES.findIndex((c) => Object.entries(c).every(([k, v]) => care[k as keyof Care] === v))
  if (i < 0) throw new Error(`沒有這種操作：${JSON.stringify(care)}`)
  return i
}

export interface Entry { id: string; tick: number; care: number }

/** 取名。記下位置，萬一收到舊紀錄重跑後那隻不在了，就改成最近的一隻。 */
export interface Naming { id: string; tick: number; critter: number; cell: number }

export interface Pet { id: string; critter: number; kind: Kind; born: number }
export interface Grave { id: string; cell: number; kind: Kind; born: number; died: number; cause: DeathCause }
export interface CoupleWorld extends World { pets: readonly Pet[]; graves: readonly Grave[] }

export interface Tank {
  seed: number
  /** 建立時間，1970 年起的分鐘數 */
  created: number
  /** 建立時已經過了當天幾分鐘，這樣換日會落在建立者當地的半夜 12 點 */
  offset: number
  /** [天氣師, 園丁]，還沒加入是 null */
  names: readonly [string | null, string | null]
  log: readonly Entry[]
  pets: readonly Naming[]
  /** 操作 id → 便條，取名 id → 名字 */
  notes: Readonly<Record<string, string>>
}

export const tankId = (t: Pick<Tank, 'seed' | 'created'>) => `${t.created.toString(36)}-${t.seed.toString(36)}`
export const tickAt = (t: Pick<Tank, 'created'>, minutes: number) => Math.max(0, minutes - t.created)
/** 第幾天，從 0 開始 */
export const dayOf = (t: Pick<Tank, 'offset'>, tick: number) => Math.floor((tick + t.offset) / DAY)

/** id 用「誰 + 第幾天」組成，所以合併之後一個人一天也只會有一筆。 */
export function makeEntry(t: Pick<Tank, 'offset'>, tick: number, care: number): Entry {
  return { id: `${careOwner(care)}-${dayOf(t, tick)}`, tick, care }
}

export const entryOwner = (e: Entry) => careOwner(e.care)

export const todaysEntry = (t: Tank, who: Who, tick: number): Entry | undefined =>
  t.log.find((e) => e.id === `${who}-${dayOf(t, tick)}`)

/** 今天已經照顧過就原封不動還回去。 */
export function addCare(t: Tank, tick: number, care: number, note: string): Tank {
  const entry = makeEntry(t, tick, care)
  if (t.log.some((e) => e.id === entry.id)) return t
  return {
    ...t, log: mergeLogs([...t.log], [entry]).log, notes: note ? { ...t.notes, [entry.id]: note } : t.notes,
  }
}

/** 取名不佔每天的照顧次數，但一天只能取一個。 */
export const petId = (t: Pick<Tank, 'offset'>, tick: number) => `p-${dayOf(t, tick)}`

export function addPet(t: Tank, tick: number, critter: number, cell: number, name: string): Tank {
  const id = petId(t, tick)
  if (!name || t.pets.some((n) => n.id === id)) return t
  return { ...t, pets: mergeLogs([...t.pets], [{ id, tick, critter, cell }]).log, notes: { ...t.notes, [id]: name } }
}

const smaller = <T extends string | null | undefined>(a: T, b: T): T => (!a ? b : !b ? a : a < b ? a : b)

/** 誰合併誰結果都一樣。兩個 tank 必須是同一個缸。 */
export function mergeTanks(a: Tank, b: Tank): Tank {
  const notes: Record<string, string> = { ...a.notes }
  for (const [id, note] of Object.entries(b.notes)) notes[id] = smaller(notes[id], note)
  return {
    ...a, offset: Math.min(a.offset, b.offset),
    names: [smaller(a.names[0], b.names[0]), smaller(a.names[1], b.names[1])],
    log: mergeLogs([...a.log], [...b.log]).log, pets: mergeLogs([...a.pets], [...b.pets]).log, notes,
  }
}

export const SPELLS = ['calm', 'gloom', 'glare', 'muggy', 'chill'] as const
export type Spell = (typeof SPELLS)[number]

/**
 * 外面的天氣每隔幾天換一次，兩個人要想辦法應付。
 * 第一段一定平穩；之後單數段出狀況，雙數段一半機率喘口氣。連續兩段不會是同一種壞天氣。
 */
export function spellOn(seed: number, day: number, cp: CareParams = CARE_PARAMS): Spell {
  let spell: Spell = 'calm'
  for (let block = 1; block <= Math.floor(day / cp.spellDays); block++) {
    const rng = tickRng(seed, -1000 - block)
    const options = SPELLS.filter((s) => s !== 'calm' && s !== spell)
    const bad = options[rng.int(options.length)]
    spell = block % 2 === 0 && rng.next() < 0.5 ? 'calm' : bad
  }
  return spell
}

export const startTank = (seed: number): CoupleWorld => ({ ...startWorld(seed, COUPLE_ECO), pets: [], graves: [] })
/** 缸子的第幾 tick（建立時是 0） */
export const tankTick = (w: World) => w.tick - WARMUP

/** 套用這個 tick 該發生的事：換日時的天氣，還有兩個人的操作。 */
export function tend(w: CoupleWorld, t: Tank, p: EcoParams = COUPLE_ECO, cp: CareParams = CARE_PARAMS): CoupleWorld {
  const tick = tankTick(w)
  let next = w
  if (tick === 0 || (tick + t.offset) % DAY === 0) {
    const day = dayOf(t, tick)
    const left = (day + 1) * DAY - t.offset - tick
    next = withClimate(next, spellClimate(spellOn(t.seed, day, cp), cp), left)
  }
  for (const e of t.log) if (e.tick === tick) next = applyCare(next, t.seed, e, p, cp)
  for (const n of t.pets) if (n.tick === tick) next = applyName(next, n, p)
  return next
}

/** 從 w 往前走一個 tick。純函式。 */
export function advance(w: CoupleWorld, t: Tank, p: EcoParams = COUPLE_ECO, cp: CareParams = CARE_PARAMS): CoupleWorld {
  const { pets, graves, ...world } = tend(w, t, p, cp)
  const next = step(world, tickRng(t.seed, w.tick), p)
  if (pets.length === 0) return { ...next, pets, graves }
  const died = pets.flatMap((pet): Grave[] => {
    const d = next.deaths.find((x) => x.id === pet.critter)
    return d ? [{ id: pet.id, cell: d.cell, kind: pet.kind, born: pet.born, died: next.tick, cause: d.cause }] : []
  })
  if (died.length === 0) return { ...next, pets, graves }
  return {
    ...next, pets: pets.filter((pet) => !died.some((g) => g.id === pet.id)), graves: [...graves, ...died].slice(-GRAVES_KEPT),
  }
}
const GRAVES_KEPT = 24

function applyName(w: CoupleWorld, n: Naming, p: EcoParams): CoupleWorld {
  if (w.pets.length >= MAX_PETS) return w
  const far = (c: Critter) => {
    const dx = (c.cell % p.width) - (n.cell % p.width)
    const dy = Math.floor(c.cell / p.width) - Math.floor(n.cell / p.width)
    return dx * dx + dy * dy
  }
  const wild = w.critters.filter((c) => !c.pet)
  const chosen = wild.find((c) => c.id === n.critter)
    ?? wild.reduce<Critter | undefined>((best, c) => (best && far(best) <= far(c) ? best : c), undefined)
  if (!chosen) return w
  return {
    ...w, critters: w.critters.map((c) => (c === chosen ? { ...c, pet: true } : c)),
    pets: [...w.pets, { id: n.id, critter: chosen.id, kind: chosen.kind, born: w.tick - chosen.age }],
  }
}

/** 到某個 tick 之前的操作完全一樣，世界就一樣。用來判斷存下來的世界還能不能用。 */
export function historyKey(t: Tank, tick: number): number {
  const past = t.log.filter((e) => e.tick < tick).map((e) => `${e.tick}:${e.care}`).join()
  const named = t.pets.filter((n) => n.tick < tick).map((n) => `|${n.tick}:${n.critter}:${n.cell}`).join('')
  return hashString(`${COUPLE_VERSION}|${t.seed}|${t.offset}|${past}${named}`)
}

function spellClimate(s: Spell, cp: CareParams): Pick<Climate, 'growth' | 'upkeep'> {
  return {
    growth: s === 'gloom' ? cp.gloomGrowth : s === 'glare' ? cp.glareGrowth : 1,
    upkeep: s === 'muggy' ? cp.muggyUpkeep : s === 'chill' ? cp.chillUpkeep : 1,
  }
}

function withClimate(w: CoupleWorld, c: Pick<Climate, 'growth' | 'upkeep'>, ticks: number): CoupleWorld {
  if (c.growth === 1 && c.upkeep === 1) return w
  return { ...w, climate: w.climate.map((list) => [...list, { ...c, until: w.tick + ticks }]) }
}

function applyCare(w: CoupleWorld, seed: number, e: Entry, p: EcoParams, cp: CareParams): CoupleWorld {
  const care = CARES[e.care]
  const rng = tickRng(seed, -1_000_000 - w.tick * 2 - careOwner(e.care))
  const grow = (cells: number[], count: number): CoupleWorld => {
    const plants = w.plants.slice()
    for (const c of shuffle(cells.filter((x) => plants[x] === NO_PLANT), rng).slice(0, count)) plants[c] = PLANT
    return { ...w, plants }
  }
  const spots = (region: number) => {
    const taken = new Set(w.critters.map((c) => c.cell))
    return shuffle(regionCells(region, p).filter((c) => !taken.has(c)), rng)
  }
  switch (care.type) {
    case 'light': return withClimate(w, { growth: care.up ? cp.lightUp : cp.lightDown, upkeep: 1 }, cp.weatherTicks)
    case 'heat': return withClimate(w, { growth: 1, upkeep: care.up ? cp.heatUp : cp.heatDown }, cp.weatherTicks)
    case 'sky':
      if (care.rain) return grow(w.plants.map((_, i) => i), cp.rainPlants)
      return { ...w, plants: w.plants.map((v) => (v !== NO_PLANT && rng.next() < cp.sunDry ? NO_PLANT : v)) }
    case 'feed': return grow(regionCells(care.region, p), cp.feedPlants)
    case 'release': {
      const added = spots(care.region).slice(0, care.kind === 'grazer' ? cp.releaseGrazers : cp.releaseHunters)
        .map((cell, i): Critter => newCritter(w.nextId + i, care.kind, cell, p))
      return { ...w, nextId: w.nextId + added.length, critters: [...w.critters, ...added] }
    }
    case 'move': {
      const free = spots(care.to)
      const movers = shuffle(w.critters.filter((c) => regionOf(c.cell, p) === care.from).map((c) => c.id), rng).slice(0, cp.moveCount)
      const to = new Map(movers.map((id, i) => [id, free[i]]))
      return { ...w, critters: w.critters.map((c) => ({ ...c, cell: to.get(c.id) ?? c.cell })) }
    }
  }
}
