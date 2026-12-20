/** 缸子切成 3 × 2 區 */
export const REGION_COLS = 3
export const REGION_ROWS = 2
export const REGIONS = ['左上', '中上', '右上', '左下', '中下', '右下'] as const

export const NO_PLANT = 0
export const PLANT = 1
/** 外表跟一般植物一樣 */
export const POISON_PLANT = 2

export type Kind = 'grazer' | 'hunter'
/** 看起來像什麼。入侵種露出真面目後是 invader */
export type Look = Kind | 'invader'

/** 1 是標準值，會遺傳並小幅突變 */
export interface Genes { speed: number; vision: number; repro: number }

export interface Critter {
  id: number
  kind: Kind
  cell: number
  energy: number
  age: number
  genes: Genes
  /** 這個 tick 之前不能生 */
  restUntil: number
  /** 中毒的話，會在這個 tick 倒下 */
  diesAt: number | null
  /** 入侵種：在這個 tick 之前長得像草食動物，之後開始獵食 */
  invaderFrom: number | null
  /** 有名字的（情侶生態缸），小孩不會繼承 */
  pet?: true
}

export type DeathCause = 'eaten' | 'starved' | 'old' | 'poisoned'

export interface Death { id: number; cell: number; look: Look; cause: DeathCause }

/** 一區的環境倍率，1 是正常。until 之後恢復正常。 */
export interface Climate { growth: number; upkeep: number; until: number }

export interface World {
  tick: number
  nextId: number
  /** 每格的植物 */
  plants: readonly number[]
  /** 每格的養分到哪個 tick 為止 */
  nutrients: readonly number[]
  critters: readonly Critter[]
  /** 每區的環境效果，可以疊加 */
  climate: readonly (readonly Climate[])[]
  /** 這個 tick 發生的死亡 */
  deaths: readonly Death[]
}

export interface Census { plants: number; grazers: number; hunters: number; invaders: number }
