import { ECO_PARAMS, type EcoParams } from '../eco/params'
import { type Census, NO_PLANT, PLANT, POISON_PLANT, REGIONS, type World } from '../eco/types'
import { census, ecoIndex, newCritter, regionCells, regionOf, shuffle, step } from '../eco/world'
import { tickRng } from '../rng'

/** 改到會影響結果的東西就要加 1，舊存檔會直接作廢。 */
export const MYSTERY_VERSION = 2

export const MIN_PLAYERS = 4
export const MAX_PLAYERS = 8
export const ROUNDS = 6
export const ROUND_TICKS = 300
/** 指數掉到這個數字或更低，破壞者就贏 */
export const DANGER = 40

export const CARDS = ['feed', 'water', 'release', 'heat'] as const
export type Card = (typeof CARDS)[number]
/** 研究員是守護者陣營 */
export type Role = 'guardian' | 'saboteur' | 'researcher'

export interface Action {
  player: number
  card: Card
  region: number
  dark: boolean
}

/** 公開紀錄：看不到是誰、也看不到是哪一版 */
export type PublicAction = Pick<Action, 'card' | 'region'>

/** 看完證據後，每個人私下可以查的東西 */
export interface Clue {
  player: number
  /** 研究員化驗公開紀錄的第幾筆 */
  test: number | null
  /** 目擊哪一區，一人一局一次 */
  witness: number | null
}

export const ACTION_PARAMS = {
  feedPlants: 50,
  waterEnergy: 8,
  releaseCount: 3,
  heatGood: 0.6,
  heatBad: 3,
  /** 污水和亂調溫的後遺症會持續幾 tick */
  badTicks: 900,
  /** 入侵種放進去多久後才露出真面目 */
  invaderDelayMin: 40,
  invaderDelayMax: 100,
}
export type ActionParams = typeof ACTION_PARAMS

export const saboteurCount = (players: number) => (players >= 6 ? 2 : 1)
export const researcherCount = (players: number) => (players >= 6 ? 1 : 0)

export function assignRoles(seed: number, players: number): Role[] {
  const order = shuffle(Array.from({ length: players }, (_, i) => i), tickRng(seed, -3))
  const bad = saboteurCount(players)
  return Array.from({ length: players }, (_, i): Role => {
    const at = order.indexOf(i)
    return at < bad ? 'saboteur' : at < bad + researcherCount(players) ? 'researcher' : 'guardian'
  })
}

export interface RegionReport {
  before: Census
  after: Census
  /** 被吃掉的，大家都看得到 */
  eaten: number
  /** 自己倒下的：餓死、老死、中毒看起來都一樣 */
  collapsed: number
  /** 倒下的時間，每 30 tick 一格 */
  timeline: number[]
}

export interface RoundResult {
  /** 這回合每個 tick 的世界，第 0 個是行動剛生效時 */
  frames: World[]
  /** 順序洗過，不會洩漏是誰 */
  record: PublicAction[]
  /** 跟 record 同樣順序的真相，只能給私下查證和賽後用 */
  secret: readonly Action[]
  regions: RegionReport[]
  indexBefore: number
  indexAfter: number
}

export const TIMELINE_STEP = 30

/** 純函式：種子、回合、行動一樣，結果就一樣。 */
export function playRound(
  world: World, seed: number, round: number, actions: readonly Action[],
  p: EcoParams = ECO_PARAMS, ap: ActionParams = ACTION_PARAMS,
): RoundResult {
  const rng = tickRng(seed, 1_000_000 + round)
  // 先照內容排再洗牌，誰先拿手機不影響結果
  const order = shuffle(actions.slice().sort((a, b) => a.player - b.player), rng)
  let w = order.reduce((acc, a) => applyAction(acc, a, seed, round, p, ap), world)
  const frames = [w]
  const regions = REGIONS.map((_, r): RegionReport => ({
    before: census(world, r, p), after: census(world, r, p), eaten: 0, collapsed: 0,
    timeline: new Array<number>(ROUND_TICKS / TIMELINE_STEP).fill(0),
  }))
  for (let i = 0; i < ROUND_TICKS; i++) {
    w = step(w, tickRng(seed, w.tick), p)
    frames.push(w)
    for (const d of w.deaths) {
      const report = regions[regionOf(d.cell, p)]
      if (d.cause === 'eaten') report.eaten++
      else {
        report.collapsed++
        report.timeline[Math.floor(i / TIMELINE_STEP)]++
      }
    }
  }
  regions.forEach((r, i) => { r.after = census(w, i, p) })
  return {
    frames, regions, secret: order, record: order.map(({ card, region }) => ({ card, region })),
    indexBefore: ecoIndex(world, p), indexAfter: ecoIndex(w, p),
  }
}

function applyAction(
  w: World, a: Action, seed: number, round: number, p: EcoParams, ap: ActionParams,
): World {
  const rng = tickRng(seed, 2_000_000 + round * 100 + a.player)
  const cells = regionCells(a.region, p)
  const until = w.tick + (a.dark ? ap.badTicks : ROUND_TICKS)
  const withClimate = (growth: number, upkeep: number): World => ({
    ...w, climate: w.climate.map((list, r) => (r === a.region ? [...list, { growth, upkeep, until }] : list)),
  })
  switch (a.card) {
    case 'feed': {
      const plants = w.plants.slice()
      const empty = shuffle(cells.filter((c) => plants[c] === NO_PLANT), rng).slice(0, ap.feedPlants)
      for (const c of empty) plants[c] = a.dark ? POISON_PLANT : PLANT
      return { ...w, plants }
    }
    case 'water':
      if (a.dark) return withClimate(0, 1)
      return {
        ...w, critters: w.critters.map((c) => (regionOf(c.cell, p) === a.region
          ? { ...c, energy: Math.min(c.kind === 'grazer' ? p.grazerMax : p.hunterMax, c.energy + ap.waterEnergy) } : c)),
      }
    case 'release': {
      const taken = new Set(w.critters.map((c) => c.cell))
      const spots = shuffle(cells.filter((c) => !taken.has(c)), rng).slice(0, ap.releaseCount)
      const wake = w.tick + ap.invaderDelayMin + rng.int(ap.invaderDelayMax - ap.invaderDelayMin + 1)
      const added = spots.map((cell, i) => ({
        ...newCritter(w.nextId + i, a.dark ? 'hunter' : 'grazer', cell, p),
        invaderFrom: a.dark ? wake : null,
      }))
      return { ...w, nextId: w.nextId + added.length, critters: [...w.critters, ...added] }
    }
    case 'heat':
      return withClimate(1, a.dark ? ap.heatBad : ap.heatGood)
  }
}

/** 最高票出局；平票或沒人投就沒人出局。null 是棄票。 */
export function tallyVotes(votes: readonly (number | null)[], players: number): { counts: number[]; out: number | null } {
  const counts = new Array<number>(players).fill(0)
  for (const v of votes) if (v !== null) counts[v]++
  const top = Math.max(...counts)
  const leaders = counts.flatMap((n, i) => (n === top ? [i] : []))
  return { counts, out: top > 0 && leaders.length === 1 ? leaders[0] : null }
}

export interface Verdict { winner: Role; reason: string }

/**
 * 規格裡「指數高於 40」和「破壞者撐到最後」會同時成立，所以統一成：
 * 缸子垮了破壞者贏；抓光破壞者，或 6 回合後缸子還活著，守護者贏。
 */
export function afterSimulation(index: number): Verdict | null {
  return index <= DANGER ? { winner: 'saboteur', reason: `生態指數掉到 ${index}，缸子垮了` } : null
}

export function afterVote(roles: readonly Role[], out: readonly number[], roundsPlayed: number): Verdict | null {
  const alive = roles.filter((_, i) => !out.includes(i))
  if (!alive.includes('saboteur')) return { winner: 'guardian', reason: '破壞者全部被趕走了' }
  if (alive.every((r) => r === 'saboteur')) return { winner: 'saboteur', reason: '守護者全部出局了' }
  if (roundsPlayed >= ROUNDS) return { winner: 'guardian', reason: `撐過 ${ROUNDS} 回合，缸子還活著` }
  return null
}
