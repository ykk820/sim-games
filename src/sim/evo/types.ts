export const GENES = ['speed', 'size', 'vision', 'efficiency', 'repro'] as const
export type Gene = (typeof GENES)[number]
export type Dna = Record<Gene, number>

export const DIETS = ['predator', 'pacifist', 'both'] as const
export type Diet = (typeof DIETS)[number]

export const DNA_POINTS = 20
export const GENE_MIN = 1
export const GENE_MAX = 10
/** 再多顏色就分不出來了 */
export const MAX_PLAYERS = 8

/** 行為規則積木：「如果 when，就 then」。由上往下看，第一條做得到的生效，都不成立就照個性走。 */
export const WHENS = ['hungry', 'full', 'danger', 'crowded'] as const
export const THENS = ['food', 'hunt', 'flee', 'spread', 'rest'] as const
export type When = (typeof WHENS)[number]
export type Then = (typeof THENS)[number]
export interface Rule { when: When; then: Then }
export const MAX_RULES = 2

export interface Species {
  name: string
  /** #rrggbb */
  color: string
  dna: Dna
  diet: Diet
  /** 遇到大隻：true 逃跑，false 不理 */
  flee: boolean
  rules: readonly Rule[]
}

/** 不會變的出生資料。parent 一路連回第一代，就是家譜。 */
export interface Birth {
  id: number
  team: number
  dna: Dna
  tick: number
  generation: number
  parent: Birth | null
}

export interface Animal {
  birth: Birth
  x: number
  y: number
  /** 目前方向（單位向量），沒目標時沿著走 */
  dx: number
  dy: number
  energy: number
  kills: number
  /** 這個 tick 停著不動，不用付速度的耗能 */
  resting?: boolean
}

export interface Plant {
  x: number
  y: number
}

export interface TeamStats {
  alive: number
  /** 吃掉幾隻別隊的 */
  kills: number
  /** 滅絕的 tick，還活著就是 null */
  extinctAt: number | null
  peak: number
}

export interface EvoState {
  seed: number
  tick: number
  nextId: number
  species: readonly Species[]
  animals: readonly Animal[]
  plants: readonly Plant[]
  teams: readonly TeamStats[]
}
