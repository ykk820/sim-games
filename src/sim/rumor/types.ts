import type { RumorText } from './text'

export const TAGS = ['八卦', '科技', '美食', '校園'] as const
export const TRAITS = ['inflame', 'credible', 'sticky'] as const
export type Trait = (typeof TRAITS)[number]

export const RUMOR_POINTS = 10
export const TRAIT_MAX = 6
export const MAX_STARTS = 3
export const MIN_PLAYERS = 2
/** 網路圖上同時要分得出來，所以比演化對戰少 */
export const MAX_PLAYERS = 6

export interface Person {
  name: string
  gullible: number
  share: number
  /** TAGS 的編號 */
  interests: readonly number[]
  friends: readonly number[]
}

export type NetworkKind = 'smallWorld' | 'scaleFree'

export interface Community {
  seed: number
  kind: NetworkKind
  people: readonly Person[]
  /** 可以當起點的人，所有玩家看到的名單一樣 */
  candidates: readonly number[]
}

export interface Rumor {
  player: string
  /** 謠言文字：[系, 人, 事] 在模板裡的編號 */
  text: RumorText
  traits: Record<Trait, number>
  tag: number
  starts: readonly number[]
}

/** 一個人對一則謠言：沒聽過、相信、聽過但不信 */
export const UNHEARD = 0
export const BELIEVES = 1
export const DOUBTS = 2
/** 看過闢謠，這一局都不會再信 */
export const IMMUNE = 3

/** 回合之間每個人秘密選一個。by 是玩家，也就是他那則謠言的編號。 */
export type RumorAction =
  | { by: number; type: 'boost'; person: number }
  | { by: number; type: 'debunk'; rumor: number; person: number }
  | { by: number; type: 'tag'; tag: number }

/** 第幾回合結束後 → 大家選的行動 */
export type Turns = Readonly<Record<number, readonly RumorAction[]>>

export interface RumorEvent {
  by: number
  type: RumorAction['type']
  /** 影響哪一則謠言 */
  rumor: number
  person: number | null
  /** 闢謠讓幾個人免疫 */
  immune: number
  /** 少了幾個相信的人 */
  lost: number
}

export interface Message {
  from: number
  to: number
  rumor: number
  convinced: boolean
}

export interface RumorState {
  community: Community
  rumors: readonly Rumor[]
  round: number
  /** status[人][謠言] */
  status: readonly (readonly number[])[]
  /** 每個人目前相信的謠言，舊的在前 */
  beliefs: readonly (readonly number[])[]
  /** 這回合傳了哪些話，給動畫用 */
  messages: readonly Message[]
  /** 這回合開始時生效的行動 */
  events: readonly RumorEvent[]
}
