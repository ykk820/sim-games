import { decodePayload, encodePayload } from '../../share/codec'
import { load, save } from '../../share/storage'
import { cleanName } from '../../sim/names'
import { type Action, CARDS, type Clue, MAX_PLAYERS, MIN_PLAYERS, MYSTERY_VERSION, ROUNDS } from '../../sim/mystery/game'

/** 輪流傳的階段（identity、act、clue、vote）輪到誰，由已經收到幾筆算出來。 */
export const STAGES = ['identity', 'act', 'watch', 'evidence', 'clue', 'discuss', 'vote', 'result', 'over'] as const
export type Stage = (typeof STAGES)[number]

export interface RoundLog { actions: Action[]; clues: Clue[]; votes: (number | null)[] }

/** 存檔只有種子和操作，缸子每次都重跑出來。 */
export interface Game {
  seed: number
  players: string[]
  /** 出局時公開身分 */
  reveal: boolean
  stage: Stage
  /** 幾個人看過身分了 */
  seen: number
  rounds: RoundLog[]
}

const KEY = 'mystery:game'

export const saveGame = (g: Game | null) => save(KEY, g && { version: MYSTERY_VERSION, ...g })

const isInt = (v: unknown, below: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < below

export function parseGame(raw: unknown): Game | null {
  const g = raw as (Game & { version: number }) | null
  if (!g || g.version !== MYSTERY_VERSION || !isInt(g.seed, 2 ** 32) || typeof g.reveal !== 'boolean') return null
  if (!Array.isArray(g.players) || g.players.length < MIN_PLAYERS || g.players.length > MAX_PLAYERS) return null
  const n = g.players.length
  if (!g.players.every((p) => typeof p === 'string' && p !== '' && cleanName(p) === p)) return null
  if (!STAGES.includes(g.stage) || !isInt(g.seen, n + 1)) return null
  if (!Array.isArray(g.rounds) || g.rounds.length < 1 || g.rounds.length > ROUNDS) return null
  const ok = g.rounds.every((r) => r && Array.isArray(r.actions) && Array.isArray(r.votes) && Array.isArray(r.clues) &&
    new Set(r.actions.map((a) => a?.player)).size === r.actions.length &&
    r.clues.every((c) => c && isInt(c.player, n) && (c.test === null || isInt(c.test, n)) && (c.witness === null || isInt(c.witness, 6))) &&
    r.actions.every((a) => a && isInt(a.player, n) && isInt(a.region, 6) && CARDS.includes(a.card) && typeof a.dark === 'boolean') &&
    r.votes.every((v) => v === null || isInt(v, n)))
  if (!ok) return null
  const { seed, players, reveal, stage, seen, rounds } = g
  return { seed, players, reveal, stage, seen, rounds }
}

export const loadGame = () => parseGame(load(KEY))

/** 回放連結：種子加上所有行動，打開的人會看到全部真相。 */
export const encodeReplay = (g: Game) => encodePayload({ version: MYSTERY_VERSION, ...g, stage: 'over', seen: g.players.length })
export const decodeReplay = (code: string): Game | null => parseGame(decodePayload(code))
