import { decodePayload, encodePayload } from '../../share/codec'
import { cleanName } from '../names'
import type { Rng } from '../rng'
import { createCommunity } from './community'
import { RUMOR_PARAMS } from './params'
import { canBoost, rumorCost, startCost } from './sim'
import { cleanText, type RumorText, TEMPLATES } from './text'
import {
  BELIEVES, type Community, IMMUNE, MAX_PLAYERS, MAX_STARTS, MIN_PLAYERS, type Rumor, RUMOR_POINTS, type RumorAction,
  type RumorState, TAGS, TRAIT_MAX, TRAITS, type Turns,
} from './types'

/** 改到會影響模擬結果的東西（規則、數值、模板順序）就要加 1。 */
export const RUMOR_VERSION = 2

export const packRumor = (r: Rumor): unknown[] =>
  [r.player, r.text, TRAITS.map((t) => r.traits[t]), r.tag, r.starts]

const isIndex = (v: unknown, length: number): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < length

/** 外面來的資料一律檢查，超過點數或格式不對就回傳 null。 */
export function unpackRumor(raw: unknown, community: Community): Rumor | null {
  if (!Array.isArray(raw) || raw.length !== 5) return null
  const [player, text, traits, tag, starts] = raw
  if (typeof player !== 'string' || !player || cleanName(player) !== player) return null
  if (typeof text === 'string' ? !text || cleanText(text) !== text
    : !Array.isArray(text) || text.length !== 3 || !text.every((v, i) => isIndex(v, TEMPLATES[i].length))) return null
  if (!Array.isArray(traits) || traits.length !== TRAITS.length || !traits.every((v) => isIndex(v, TRAIT_MAX + 1))) return null
  if (!isIndex(tag, TAGS.length)) return null
  if (!Array.isArray(starts) || starts.length < 1 || starts.length > MAX_STARTS) return null
  if (new Set(starts).size !== starts.length || !starts.every((s) => community.candidates.includes(s))) return null
  const rumor: Rumor = {
    player, text: text as RumorText, tag, starts,
    traits: { inflame: traits[0], credible: traits[1], sticky: traits[2] },
  }
  return rumorCost(community, rumor) <= RUMOR_POINTS ? rumor : null
}

const packAction = (a: RumorAction): number[] =>
  a.type === 'boost' ? [a.by, 0, a.person] : a.type === 'debunk' ? [a.by, 1, a.rumor, a.person] : [a.by, 2, a.tag]

function unpackAction(raw: unknown, community: Community, players: number): RumorAction | null {
  if (!Array.isArray(raw) || !isIndex(raw[0], players)) return null
  const [by, type, x, y] = raw
  const people = community.people.length
  if (type === 0 && isIndex(x, people)) return { by, type: 'boost', person: x }
  if (type === 1 && isIndex(x, players) && x !== by && isIndex(y, people)) return { by, type: 'debunk', rumor: x, person: y }
  if (type === 2 && isIndex(x, TAGS.length)) return { by, type: 'tag', tag: x }
  return null
}

export const packTurns = (turns: Turns): unknown[] =>
  Object.entries(turns).map(([round, actions]) => [Number(round), actions.map(packAction)])

export function unpackTurns(raw: unknown, community: Community, players: number): Turns | null {
  if (!Array.isArray(raw)) return null
  const turns: Record<number, RumorAction[]> = {}
  for (const item of raw) {
    if (!Array.isArray(item) || !isIndex(item[0], RUMOR_PARAMS.rounds) || item[0] === 0 || !Array.isArray(item[1])) return null
    const actions = item[1].map((a) => unpackAction(a, community, players))
    // 一個人一回合只能有一個行動
    if (actions.some((a) => a === null) || new Set(actions.map((a) => a!.by)).size !== actions.length) return null
    turns[item[0]] = actions as RumorAction[]
  }
  return turns
}

export interface RumorGame { community: Community; rumors: Rumor[]; turns: Turns }

export const encodeGame = ({ community, rumors, turns }: RumorGame) =>
  encodePayload([RUMOR_VERSION, community.seed, rumors.map(packRumor), packTurns(turns)])

export type GameResult = ({ ok: true } & RumorGame) | { ok: false; error: string }

export function decodeGame(code: string): GameResult {
  const raw = decodePayload(code)
  if (!Array.isArray(raw) || !isIndex(raw[1], 2 ** 32) || !Array.isArray(raw[2])) {
    return { ok: false, error: '回放連結壞掉了，可能沒有複製完整。' }
  }
  if (raw[0] !== RUMOR_VERSION) {
    return { ok: false, error: '這一局是用不同版本的規則跑的，現在重播會得到不同結果。' }
  }
  const community = createCommunity(raw[1])
  const rumors = raw[2].slice(0, MAX_PLAYERS + 1).map((r) => unpackRumor(r, community))
  if (rumors.length < MIN_PLAYERS || rumors.length > MAX_PLAYERS || rumors.some((r) => r === null)) {
    return { ok: false, error: '回放連結裡的謠言資料不合法。' }
  }
  const turns = unpackTurns(raw[3], community, rumors.length)
  if (!turns) return { ok: false, error: '回放連結裡的行動資料不合法。' }
  return { ok: true, community, rumors: rumors as Rumor[], turns }
}

export const randomText = (rng: Rng) =>
  TEMPLATES.map((list) => rng.int(list.length)) as [number, number, number]

/** 電腦玩家：先挑起點，主題跟著第一個起點的興趣，剩下的點數亂配。 */
export function randomRumor(rng: Rng, community: Community, player: string): Rumor {
  const starts: number[] = []
  let left = RUMOR_POINTS
  const wanted = 1 + rng.int(MAX_STARTS)
  for (let tries = 0; starts.length < wanted && tries < 20; tries++) {
    const pick = community.candidates[rng.int(community.candidates.length)]
    const cost = startCost(community, pick)
    if (!starts.includes(pick) && cost <= left) { starts.push(pick); left -= cost }
  }
  const traits = { inflame: 0, credible: 0, sticky: 0 }
  while (left > 0) {
    const t = TRAITS[rng.int(TRAITS.length)]
    if (traits[t] < TRAIT_MAX) { traits[t]++; left-- }
  }
  const liked = community.people[starts[0]].interests
  return { player, text: randomText(rng), traits, tag: liked[rng.int(liked.length)], starts }
}

/** 行動的好對象：加碼挑朋友多、還有很多朋友沒信的；闢謠挑身邊信的人最多的。 */
export function suggestTargets(s: RumorState, by: number, debunk: number | null, count: number): number[] {
  const { people } = s.community
  const value = (i: number) => {
    const rumor = debunk ?? by
    const believing = people[i].friends.filter((f) => s.status[f][rumor] === BELIEVES).length
    if (debunk !== null) return s.status[i][rumor] === IMMUNE ? 0 : Math.min(believing, RUMOR_PARAMS.debunkReach) + (s.status[i][rumor] === BELIEVES ? 1 : 0)
    const open = people[i].friends.filter((f) => s.status[f][rumor] !== BELIEVES && s.status[f][rumor] !== IMMUNE).length
    return canBoost(s, by, i) ? open * people[i].share : 0
  }
  return people.map((_, i) => ({ i, v: value(i) })).filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v || a.i - b.i).slice(0, count).map((x) => x.i)
}

/** 電腦玩家：多半加碼，有時候闢謠最紅的對手，偶爾換主題。 */
export function botAction(s: RumorState, by: number, rng: Rng): RumorAction | null {
  const roll = rng.next()
  const one = (list: number[]) => (list.length ? list[rng.int(list.length)] : null)
  if (roll < 0.08) return { by, type: 'tag', tag: rng.int(TAGS.length) }
  if (roll < 0.5) {
    const crowd = s.rumors.map((_, k) => (k === by ? -1 : s.beliefs.filter((b) => b.includes(k)).length))
    const rumor = crowd.indexOf(Math.max(...crowd))
    const person = one(suggestTargets(s, by, rumor, 4))
    if (person !== null) return { by, type: 'debunk', rumor, person }
  }
  const person = one(suggestTargets(s, by, null, 4))
  return person === null ? null : { by, type: 'boost', person }
}
