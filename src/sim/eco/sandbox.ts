import type { Rng } from '../rng'
import { ECO_PARAMS, type EcoParams } from './params'
import { type Critter, NO_PLANT, PLANT, POISON_PLANT, REGIONS, type World } from './types'
import { census, ecoIndex, newCritter } from './world'

/** 沙盒缸：想放什麼就放什麼。 */
export const BRUSHES = ['plant', 'grazer', 'hunter', 'invader', 'poison', 'erase'] as const
export type Brush = (typeof BRUSHES)[number]

/** 世界規則，1 是平常。 */
export interface Laws { growth: number; hunger: number; babies: number; mutation: number }
export const NORMAL: Laws = { growth: 1, hunger: 1, babies: 1, mutation: 1 }
/** 缸子最多放幾隻，再多手機跑不動 */
export const CRITTER_MAX = 500

export const lawParams = (l: Laws): EcoParams => ({
  ...ECO_PARAMS,
  plantSpread: ECO_PARAMS.plantSpread * l.growth,
  grazerUpkeep: ECO_PARAMS.grazerUpkeep * l.hunger,
  hunterUpkeep: ECO_PARAMS.hunterUpkeep * l.hunger,
  invaderUpkeep: ECO_PARAMS.invaderUpkeep * l.hunger,
  grazerRest: Math.round(ECO_PARAMS.grazerRest / l.babies),
  hunterRest: Math.round(ECO_PARAMS.hunterRest / l.babies),
  invaderRest: Math.round(ECO_PARAMS.invaderRest / l.babies),
  mutation: ECO_PARAMS.mutation * l.mutation,
})

export function emptyWorld(p: EcoParams = ECO_PARAMS): World {
  const size = p.width * p.height
  return {
    tick: 0, nextId: 1, plants: new Array<number>(size).fill(NO_PLANT), nutrients: new Array<number>(size).fill(0),
    critters: [], climate: REGIONS.map(() => []), deaths: [],
  }
}

/** 在 cell 周圍刷一筆。植物和橡皮擦塗滿整個圓，動物一筆放一隻。 */
export function paint(w: World, brush: Brush, cell: number, radius: number, rng: Rng, p: EcoParams = ECO_PARAMS): World {
  const cx = cell % p.width, cy = Math.floor(cell / p.width)
  const area: number[] = []
  for (let y = Math.max(0, cy - radius); y <= Math.min(p.height - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(p.width - 1, cx + radius); x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= radius * radius + 1) area.push(y * p.width + x)
    }
  }
  if (brush === 'erase') {
    const gone = new Set(area)
    return { ...w, plants: w.plants.map((v, c) => (gone.has(c) ? NO_PLANT : v)), critters: w.critters.filter((c) => !gone.has(c.cell)) }
  }
  if (brush === 'plant' || brush === 'poison') {
    const plants = w.plants.slice()
    for (const c of area) plants[c] = brush === 'plant' ? PLANT : POISON_PLANT
    return { ...w, plants }
  }
  if (w.critters.length >= CRITTER_MAX) return w
  const taken = new Set(w.critters.map((c) => c.cell))
  const free = area.filter((c) => !taken.has(c))
  if (free.length === 0) return w
  const spot = taken.has(cell) ? free[rng.int(free.length)] : cell
  const critter: Critter = { ...newCritter(w.nextId, brush === 'grazer' ? 'grazer' : 'hunter', spot, p), invaderFrom: brush === 'invader' ? w.tick : null }
  return { ...w, nextId: w.nextId + 1, critters: [...w.critters, critter] }
}

/** 落雷：清掉一圈動物，燒焦的地方變肥沃。 */
export function strike(w: World, cell: number, p: EcoParams = ECO_PARAMS): World {
  const cx = cell % p.width, cy = Math.floor(cell / p.width)
  const hit = (c: number) => {
    const dx = c % p.width - cx, dy = Math.floor(c / p.width) - cy
    return dx * dx + dy * dy <= 20
  }
  return {
    ...w, critters: w.critters.filter((c) => !hit(c.cell)),
    plants: w.plants.map((v, c) => (hit(c) ? NO_PLANT : v)),
    nutrients: w.nutrients.map((v, c) => (hit(c) ? w.tick + p.nutrientTicks * 4 : v)),
  }
}

export interface Goal { id: string; name: string; text: string; need: number; holds: (w: World) => boolean }

/** 小挑戰：條件要連續成立 need 個 tick。 */
export const GOALS: readonly Goal[] = [
  { id: 'balance', name: '天平大師', text: '生態指數 95 以上，撐 100 tick', need: 100, holds: (w) => ecoIndex(w) >= 95 },
  { id: 'crowd', name: '魚山魚海', text: '同時有 200 隻草食動物，撐 50 tick', need: 50, holds: (w) => census(w).grazers >= 200 },
  { id: 'fangs', name: '大魚俱樂部', text: '同時有 40 隻肉食動物，撐 300 tick', need: 300, holds: (w) => census(w).hunters >= 40 },
  { id: 'peace', name: '沒有天敵', text: '只有草食動物和植物，草食 50 隻以上，撐 600 tick', need: 600, holds: (w) => { const c = census(w); return c.hunters + c.invaders === 0 && c.grazers >= 50 && c.plants > 0 } },
  { id: 'garden', name: '水草叢林', text: '植物 900 株，同時有 30 隻草食動物', need: 1, holds: (w) => { const c = census(w); return c.plants >= 900 && c.grazers >= 30 } },
  { id: 'invasion', name: '外來統治者', text: '缸裡只剩入侵種，至少 10 隻', need: 1, holds: (w) => { const c = census(w); return c.invaders >= 10 && c.grazers + c.hunters === 0 } },
]

/** 每個挑戰已經連續撐了幾 tick。 */
export const trackGoals = (held: readonly number[], w: World): number[] =>
  GOALS.map((g, i) => (g.holds(w) ? Math.min(g.need, (held[i] ?? 0) + 1) : 0))

/** 各種規則可以調的範圍，存檔和連結用百分比存。 */
export const LAW_RANGE: Record<keyof Laws, readonly [number, number]> = {
  growth: [0, 4], hunger: [0.25, 4], babies: [0.25, 4], mutation: [0, 6],
}
const LAWS = ['growth', 'hunger', 'babies', 'mutation'] as const
const TANK_VERSION = 1
const ENERGY_MAX = Math.max(ECO_PARAMS.grazerMax, ECO_PARAMS.hunterMax)

/** 存檔和分享用：植物、動物的位置、能量和年齡。基因回到標準值，毒發時間不存。 */
export const packTank = (w: World, laws: Laws): unknown[] => [
  TANK_VERSION, LAWS.map((l) => Math.round(laws[l] * 100)), w.plants.join(''),
  w.critters.map((c) => [c.invaderFrom !== null ? 2 : c.kind === 'hunter' ? 1 : 0, c.cell, Math.max(1, Math.round(c.energy)), c.age]),
]

export function unpackTank(raw: unknown, p: EcoParams = ECO_PARAMS): { world: World; laws: Laws } | null {
  if (!Array.isArray(raw) || raw[0] !== TANK_VERSION) return null
  const [, rates, plants, animals] = raw
  const within = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
  if (!Array.isArray(rates) || rates.length !== LAWS.length) return null
  if (!LAWS.every((l, i) => within(rates[i], LAW_RANGE[l][0] * 100, LAW_RANGE[l][1] * 100))) return null
  const size = p.width * p.height
  if (typeof plants !== 'string' || plants.length !== size || !/^[012]*$/.test(plants)) return null
  // 生出來的可能比手動放的上限多
  if (!Array.isArray(animals) || animals.length > size) return null
  const taken = new Set<number>()
  for (const a of animals) {
    if (!Array.isArray(a) || !within(a[0], 0, 2) || !within(a[1], 0, size - 1) || !within(a[2], 1, ENERGY_MAX) || !within(a[3], 0, 1e6)) return null
    if (taken.has(a[1])) return null
    taken.add(a[1])
  }
  const critters = animals.map(([kind, cell, energy, age]: number[], i: number): Critter => ({
    ...newCritter(i + 1, kind === 0 ? 'grazer' : 'hunter', cell, p), energy, age, invaderFrom: kind === 2 ? 0 : null,
  }))
  return {
    laws: Object.fromEntries(LAWS.map((l, i) => [l, rates[i] / 100])) as unknown as Laws,
    world: { ...emptyWorld(p), plants: [...plants].map(Number), critters, nextId: critters.length + 1 },
  }
}
