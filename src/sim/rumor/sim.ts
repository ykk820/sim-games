import { type Rng, tickRng } from '../rng'
import { RUMOR_PARAMS, type RumorParams } from './params'
import {
  BELIEVES, type Community, DOUBTS, IMMUNE, type Message, type Rumor, type RumorAction, type RumorEvent, type RumorState,
  TAGS, TRAITS, type Turns, UNHEARD,
} from './types'

// 跟演化對戰一樣：只能用 + - * / 和 Math.floor/min/max，各瀏覽器結果才會一致。

/** 連結越多的人當起點越貴。 */
export function startCost(community: Community, person: number): number {
  const n = community.people[person].friends.length
  return n <= 6 ? 1 : n <= 12 ? 2 : 3
}

export const rumorCost = (community: Community, r: Pick<Rumor, 'traits' | 'starts'>) =>
  TRAITS.reduce((sum, t) => sum + r.traits[t], 0) +
  r.starts.reduce((sum, s) => sum + startCost(community, s), 0)

/** 起點一定相信，就算好幾個玩家選到同一個人、超過注意力上限也一樣。 */
export function initState(community: Community, rumors: readonly Rumor[]): RumorState {
  const beliefs = community.people.map((_, i) => rumors.flatMap((r, k) => (r.starts.includes(i) ? [k] : [])))
  return {
    community, rumors, round: 0, beliefs, messages: [], events: [],
    status: beliefs.map((b) => rumors.map((_, k) => (b.includes(k) ? BELIEVES : UNHEARD))),
  }
}

/** 加碼的對象要聽過這則謠言，而且沒有免疫。 */
export const canBoost = (s: RumorState, rumor: number, person: number): boolean =>
  s.status[person]?.[rumor] === BELIEVES || s.status[person]?.[rumor] === DOUBTS

/** 行動同時生效：先換主題，再加碼，最後闢謠。不合規則的直接略過。 */
function applyActions(state: RumorState, actions: readonly RumorAction[], rng: Rng, p: RumorParams): RumorState {
  if (actions.length === 0) return { ...state, events: [] }
  const status = state.status.map((s) => s.slice())
  const beliefs = state.beliefs.map((b) => b.slice())
  const rumors = state.rumors.slice()
  const events: RumorEvent[] = []
  const leave = (person: number, rumor: number, to: number) => {
    status[person][rumor] = to
    beliefs[person] = beliefs[person].filter((k) => k !== rumor)
  }
  const sorted = actions.slice().sort((a, b) => a.by - b.by)
  for (const a of sorted) {
    if (a.type !== 'tag' || !rumors[a.by] || !TAGS[a.tag] || rumors[a.by].tag === a.tag) continue
    rumors[a.by] = { ...rumors[a.by], tag: a.tag }
    let lost = 0
    beliefs.forEach((list, i) => {
      if (list.includes(a.by) && rng.next() < p.switchLoss) { leave(i, a.by, DOUBTS); lost++ }
    })
    events.push({ by: a.by, type: 'tag', rumor: a.by, person: null, immune: 0, lost })
  }
  for (const a of sorted) {
    if (a.type !== 'boost' || !canBoost(state, a.by, a.person)) continue
    if (!beliefs[a.person].includes(a.by)) {
      if (beliefs[a.person].length >= p.attention) leave(a.person, beliefs[a.person][0], DOUBTS)
      beliefs[a.person].push(a.by)
      status[a.person][a.by] = BELIEVES
    }
    events.push({ by: a.by, type: 'boost', rumor: a.by, person: a.person, immune: 0, lost: 0 })
  }
  for (const a of sorted) {
    if (a.type !== 'debunk' || a.rumor === a.by || !rumors[a.rumor] || !status[a.person]) continue
    const audience = [a.person, ...shuffle(state.community.people[a.person].friends.slice(), rng).slice(0, p.debunkReach)]
    let immune = 0, lost = 0
    for (const i of audience) {
      const believed = status[i][a.rumor] === BELIEVES
      const chance = p.debunkChance + (believed ? p.debunkInflame * rumors[a.rumor].traits.inflame : 0)
      if (status[i][a.rumor] === IMMUNE || rng.next() >= chance) continue
      leave(i, a.rumor, IMMUNE)
      immune++
      if (believed) lost++
    }
    events.push({ by: a.by, type: 'debunk', rumor: a.rumor, person: a.person, immune, lost })
  }
  return { ...state, rumors, status, beliefs, events }
}

/** 純函式：不改 state。actions 是上一回合結束後大家選的行動。 */
export function step(
  before: RumorState, actions: readonly RumorAction[], rng: Rng, p: RumorParams = RUMOR_PARAMS,
): RumorState {
  const state = applyActions(before, actions, rng, p)
  const { people } = state.community
  const round = state.round + 1
  const status = state.status.map((s) => s.slice())
  const beliefs = state.beliefs.map((b) => b.slice())

  // 1. 忘記。起點也會忘，黏著度才有用
  beliefs.forEach((list, i) => {
    beliefs[i] = list.filter((k) => {
      const chance = p.forget - p.stickPerPoint * state.rumors[k].traits.sticky
      if (rng.next() >= chance) return true
      status[i][k] = DOUBTS
      return false
    })
  })

  // 2. 回合開始時相信的人，對每個還不信的朋友講一次
  const talks: { from: number; to: number; rumor: number }[] = []
  state.beliefs.forEach((list, from) => {
    for (const rumor of list) {
      for (const to of people[from].friends) {
        const known = state.status[to][rumor]
        if (known !== BELIEVES && known !== IMMUNE && rng.next() < tellChance(state, from, rumor, round, p)) {
          talks.push({ from, to, rumor })
        }
      }
    }
  })

  // 3. 洗牌決定誰先講到，排前面的玩家才不會先搶到注意力
  const messages: Message[] = []
  for (const { from, to, rumor } of shuffle(talks, rng)) {
    if (status[to][rumor] === BELIEVES) continue
    let chance = believeChance(state, to, rumor, p)
    if (status[to][rumor] === DOUBTS) chance *= p.secondChance
    const full = beliefs[to].length >= p.attention
    if (full) chance *= p.displace
    const convinced = rng.next() < chance
    messages.push({ from, to, rumor, convinced })
    status[to][rumor] = convinced ? BELIEVES : DOUBTS
    if (!convinced) continue
    if (full) status[to][beliefs[to].shift()!] = DOUBTS
    beliefs[to].push(rumor)
  }
  return { ...state, round, status, beliefs, messages }
}

/** 從開局到最後一回合的每個 state，第 0 個是開局。 */
export function runAll(
  community: Community, rumors: readonly Rumor[], turns: Turns = {}, p: RumorParams = RUMOR_PARAMS,
): RumorState[] {
  const states = [initState(community, rumors)]
  while (states.length <= p.rounds) {
    const last = states[states.length - 1]
    states.push(step(last, turns[last.round] ?? [], tickRng(community.seed, last.round), p))
  }
  return states
}

export const believers = (s: RumorState): number[] =>
  s.rumors.map((_, k) => s.beliefs.reduce((n, b) => n + (b.includes(k) ? 1 : 0), 0))

/** 比相信人數，一樣多就並列。 */
export function score(s: RumorState): { rumor: number; rank: number; believers: number }[] {
  const counts = believers(s)
  return counts
    .map((n, rumor) => ({ rumor, rank: 1 + counts.filter((m) => m > n).length, believers: n }))
    .sort((a, b) => a.rank - b.rank || a.rumor - b.rumor)
}

export interface RumorAward { rumor: number; title: '病毒王' | '事實查核員' | '假新聞翻車獎'; reason: string }

/** 開局幾回合內被闢謠算翻車 */
const EARLY = 4

export function awards(states: readonly RumorState[]): RumorAward[] {
  const n = states[0].rumors.length
  const list: RumorAward[] = []
  const best = (values: readonly number[], least: number) => {
    const top = Math.max(...values)
    return top < least ? [] : values.flatMap((v, i) => (v === top ? [i] : []))
  }
  // 聽過的人：起點加上收過訊息的
  const heard = states[0].rumors.map((r) => new Set(r.starts))
  const half: number[] = Array(n).fill(Infinity)
  for (const s of states) {
    for (const m of s.messages) heard[m.rumor].add(m.to)
    heard.forEach((h, k) => { if (h.size * 2 >= s.community.people.length) half[k] = Math.min(half[k], s.round) })
  }
  const first = Math.min(...half)
  if (first < Infinity) {
    half.forEach((r, rumor) => { if (r === first) list.push({ rumor, title: '病毒王', reason: `第 ${first} 回合就傳遍一半的人` }) })
  }
  const checked: number[] = Array(n).fill(0), crashed: number[] = Array(n).fill(0)
  for (const s of states) {
    for (const e of s.events) {
      if (e.type !== 'debunk') continue
      checked[e.by] += e.immune
      if (s.round <= EARLY) crashed[e.rumor] += e.lost
    }
  }
  for (const rumor of best(checked, 1)) list.push({ rumor, title: '事實查核員', reason: `讓 ${checked[rumor]} 人免疫` })
  for (const rumor of best(crashed, 3)) list.push({ rumor, title: '假新聞翻車獎', reason: `前 ${EARLY} 回合就被闢謠掉 ${crashed[rumor]} 人` })
  return list
}

function tellChance(s: RumorState, from: number, rumor: number, round: number, p: RumorParams): number {
  const { inflame, credible, sticky } = s.rumors[rumor].traits
  const early = round <= p.slowRounds ? 1 - p.stickSlow * sticky : 1
  const loud = s.events.some((e) => e.type === 'boost' && e.rumor === rumor && e.person === from) ? p.boostShare : 1
  return s.community.people[from].share * p.shareScale * loud *
    (1 + p.inflamePerPoint * inflame) * (1 - p.credibleSlow * credible) * early
}

function believeChance(s: RumorState, to: number, rumor: number, p: RumorParams): number {
  const r = s.rumors[rumor]
  const person = s.community.people[to]
  return person.gullible * (p.believeBase + p.crediblePerPoint * r.traits.credible) *
    (person.interests.includes(r.tag) ? p.tagMatch : p.tagMiss)
}

function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1)
    const t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}
