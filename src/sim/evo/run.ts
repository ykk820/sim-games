import { type Rng, tickRng } from '../rng'
import { pack, randomSpecies, totalPoints, unpack, withRandomRules } from './codes'
import { type MapId, mapParams } from './maps'
import type { EvoParams } from './params'
import { DNA_POINTS, type EvoState, GENE_MAX, GENES, MAX_RULES, type Species } from './types'

/** 闖關：一關一關打，贏了挑一張強化卡，輸三次結束。 */
export const CARDS = ['points', 'herd', 'mana', 'rule', 'life'] as const
export type RunCard = (typeof CARDS)[number]

export interface Run {
  seed: number
  stage: number
  lives: number
  /** 這一關打過幾次，重打時換一批站位 */
  tries: number
  cards: RunCard[]
  me: Species
  /** 剛過關，還沒挑卡 */
  choosing: boolean
}

/** 我方滅絕或對手全滅就不用等到時間到。 */
export const stageOver = (s: EvoState, ticks: number) =>
  s.tick >= ticks || s.teams[0].alive === 0 || s.teams.every((t, i) => i === 0 || t.alive === 0)

export const START_LIVES = 3
export const STAGE_TICKS = 2400
const STAGE_MAPS: readonly MapId[] = ['meadow', 'jungle', 'island', 'desert', 'swamp', 'ice']
const COLORS = ['#e76624', '#00a888', '#e24d8b', '#9887ef', '#d28e05', '#338ced']
const BOSSES = ['暴君', '山大王', '吞天', '鐵胃', '老祖宗']

export const newRun = (seed: number, me: Species): Run =>
  ({ seed, stage: 1, lives: START_LIVES, tries: 0, cards: [], me: { ...me, rules: me.rules.slice(0, MAX_RULES) }, choosing: false })

const count = (run: Pick<Run, 'cards'>, card: RunCard) => run.cards.filter((c) => c === card).length
export const runPoints = (run: Pick<Run, 'cards'>) => DNA_POINTS + count(run, 'points') * 3
export const runRules = (run: Pick<Run, 'cards'>) => MAX_RULES + count(run, 'rule')
export const runHerd = (run: Pick<Run, 'cards'>) => count(run, 'herd') * 6
export const runMana = (run: Pick<Run, 'cards'>) => count(run, 'mana')

export const isBoss = (stage: number) => stage % 4 === 0

export interface Stage { map: MapId; params: EvoParams; species: Species[]; herds: number[]; seed: number; boss: boolean }

/** 0 號永遠是玩家。同一個種子同一關，對手永遠一樣。 */
export function stageOf(run: Run): Stage {
  const { seed, stage } = run
  const rng = tickRng(seed, 3_000_000 + stage)
  const map = STAGE_MAPS[(stage - 1) % STAGE_MAPS.length]
  const boss = isBoss(stage)
  const enemies: Species[] = []
  const herds = [runHerd(run)]
  const colors = COLORS.filter((c) => c !== run.me.color)
  if (boss) {
    enemies.push(bossSpecies(rng, 22 + stage, BOSSES[(stage / 4 - 1) % BOSSES.length], colors[0]))
    herds.push(-12)
  }
  const helpers = boss ? 1 + Math.floor(stage / 8) : 3 + Math.floor(stage / 4)
  const points = Math.min(40, 15 + stage * 2)
  while (enemies.length < Math.min(5, helpers + (boss ? 1 : 0))) {
    const s = withRandomRules(rng, randomSpecies(rng, colors[enemies.length], [...enemies.map((e) => e.name), run.me.name], points))
    enemies.push(s)
    herds.push(Math.min(12, stage - 1))
  }
  return {
    map, boss, herds, species: [run.me, ...enemies],
    params: { ...mapParams(map), ticks: STAGE_TICKS }, seed: tickRng(seed, 4_000_000 + stage * 100 + run.tries).int(2 ** 32),
  }
}

function bossSpecies(rng: Rng, points: number, name: string, color: string): Species {
  const dna = { speed: 5, size: GENE_MAX, vision: 4, efficiency: 4, repro: 2 }
  for (let left = points - totalPoints(dna); left > 0;) {
    const open = GENES.filter((g) => dna[g] < GENE_MAX)
    if (open.length === 0) break
    dna[open[rng.int(open.length)]]++
    left--
  }
  return { name, color, dna, diet: 'both', flee: false, rules: [{ when: 'hungry', then: 'hunt' }] }
}

/** 過關後的三張卡，同一關重新整理也不會變。 */
export function offeredCards(run: Run): RunCard[] {
  const rng = tickRng(run.seed, 5_000_000 + run.stage)
  const pool = CARDS.filter((c) => c !== 'rule' || runRules(run) < 4)
  // 加點數一定會出現，另外兩張隨機
  const rest = pool.filter((c) => c !== 'points')
  const a = rest.splice(rng.int(rest.length), 1)[0]
  const b = rest[rng.int(rest.length)]
  return ['points', a, b]
}

/** 打完一關。贏了先去挑卡，輸了扣一條命。 */
export const finishStage = (run: Run, won: boolean): Run =>
  won ? { ...run, choosing: true } : { ...run, lives: run.lives - 1, tries: run.tries + 1 }

export const takeCard = (run: Run, card: RunCard): Run => ({
  ...run, cards: [...run.cards, card], stage: run.stage + 1, tries: 0, choosing: false, lives: run.lives + (card === 'life' ? 1 : 0),
})

export const packRun = (r: Run) => ({ ...r, me: pack(r.me) })

/** 讀存檔時檢查，壞掉或被改過就回傳 null。 */
export function unpackRun(raw: unknown): Run | null {
  if (!raw || typeof raw !== 'object') return null
  const { seed, stage, lives, tries, cards, me, choosing } = raw as Record<string, unknown>
  const count = (v: unknown, min: number): v is number => Number.isInteger(v) && (v as number) >= min
  if (!count(seed, 0) || !count(stage, 1) || !count(lives, 0) || !count(tries, 0) || typeof choosing !== 'boolean') return null
  if (!Array.isArray(cards) || cards.length !== stage - 1 || !cards.every((c) => CARDS.includes(c))) return null
  const species = unpack(me, runPoints({ cards }), runRules({ cards }))
  return species && { seed, stage, lives, tries, cards, me: species, choosing }
}
