import type { World } from '../../sim/eco/types'
import { startWorld } from '../../sim/eco/world'
import {
  afterSimulation, afterVote, assignRoles, playRound, type Role, type RoundResult, tallyVotes, type Verdict,
} from '../../sim/mystery/game'
import type { Game } from './save'

export interface Derived {
  roles: Role[]
  start: World
  /** 行動都選好的回合 */
  results: RoundResult[]
  /** 到目前為止出局的人，依出局順序 */
  out: number[]
  /** 這回合還在場、要輪流拿手機的人 */
  alive: number[]
  verdict: Verdict | null
}

/** 已經跑完的回合不會再變，記下來，不然每按一下都要從頭跑。 */
const cache = new Map<string, RoundResult>()
const starts = new Map<number, World>()

function once<K, V>(map: Map<K, V>, key: K, make: () => V): V {
  let v = map.get(key)
  if (v === undefined) {
    if (map.size > 12) map.clear()
    v = make()
    map.set(key, v)
  }
  return v
}

/** 從種子和操作算出整局現在的樣子。 */
export function derive(g: Game): Derived {
  const n = g.players.length
  const roles = assignRoles(g.seed, n)
  const start = once(starts, g.seed, () => startWorld(g.seed))
  const everyone = g.players.map((_, i) => i)
  const out: number[] = []
  const results: RoundResult[] = []
  let alive = everyone
  let verdict: Verdict | null = null
  let world = start
  let key = String(g.seed)
  for (const [r, log] of g.rounds.entries()) {
    alive = everyone.filter((i) => !out.includes(i))
    if (log.actions.length < alive.length) break
    key += JSON.stringify(log.actions)
    const from = world
    const result = once(cache, key, () => playRound(from, g.seed, r, log.actions))
    results.push(result)
    world = result.frames[result.frames.length - 1]
    verdict = afterSimulation(result.indexAfter)
    if (verdict || log.votes.length < alive.length) break
    const voted = tallyVotes(log.votes, n).out
    if (voted !== null) out.push(voted)
    verdict = afterVote(roles, out, r + 1)
    if (verdict) break
  }
  return { roles, start, results, out, alive, verdict }
}
