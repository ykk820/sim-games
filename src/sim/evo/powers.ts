import type { Rng } from '../rng'
import type { EvoParams } from './params'
import type { Animal, EvoState, Plant } from './types'

// 跟 sim.ts 一樣，只能用 + - * / 和 Math.sqrt/floor/min/max。

export const POWERS = ['feast', 'bless', 'gust', 'bolt'] as const
export type Power = (typeof POWERS)[number]
/** 玩家中途介入。team 是出手的人，灌能量只對自己的有效。 */
export interface PowerUse { team: number; type: Power; x: number; y: number }
/** 記在比賽紀錄裡，同樣的紀錄重播會得到同樣的結果。 */
export interface LoggedPower extends PowerUse { tick: number }

export const POWER_RULES: Record<Power, { cost: number; radius: number }> = {
  feast: { cost: 25, radius: 11 },
  bless: { cost: 35, radius: 14 },
  gust: { cost: 20, radius: 16 },
  bolt: { cost: 45, radius: 14 },
}
export const MANA = { start: 50, max: 100, regen: 0.15 }
const FEAST_PLANTS = 35
const BLESS_ENERGY = 30
const GUST_PUSH = 18

/** 出到 log 這裡為止，第 tick 時還有多少神力。中間任何一次付不出來就回傳 -1。 */
export function manaAt(log: readonly LoggedPower[], tick: number, boost = 0): number {
  let mana = Math.min(MANA.max, MANA.start + boost * 10), at = 0
  const regen = MANA.regen * (1 + boost * 0.25)
  for (const use of log) {
    mana = Math.min(MANA.max, mana + (use.tick - at) * regen) - POWER_RULES[use.type].cost
    at = use.tick
    if (mana < 0) return -1
  }
  return Math.min(MANA.max, mana + (tick - at) * regen)
}

export function applyPowers(state: EvoState, uses: readonly PowerUse[], rng: Rng, p: EvoParams): EvoState {
  let animals = state.animals
  let plants = state.plants
  const wrap = (v: number) => {
    const r = v < 0 ? v + p.world : v >= p.world ? v - p.world : v
    return r >= p.world ? 0 : r
  }
  const gap = (from: number, to: number) => {
    const d = to - from
    return d > p.world / 2 ? d - p.world : d < -p.world / 2 ? d + p.world : d
  }
  for (const { type, team, x, y } of uses) {
    const { radius } = POWER_RULES[type]
    const inside = (a: Plant) => {
      const dx = gap(x, a.x), dy = gap(y, a.y)
      return dx * dx + dy * dy <= radius * radius
    }
    switch (type) {
      case 'feast': {
        const added: Plant[] = []
        while (added.length < FEAST_PLANTS) {
          const dx = rng.range(-radius, radius), dy = rng.range(-radius, radius)
          if (dx * dx + dy * dy <= radius * radius) added.push({ x: wrap(x + dx), y: wrap(y + dy) })
        }
        plants = [...plants, ...added]
        break
      }
      case 'bless':
        animals = animals.map((a) => (a.birth.team === team && inside(a) ? { ...a, energy: a.energy + BLESS_ENERGY } : a))
        break
      case 'gust':
        animals = animals.map((a): Animal => {
          if (!inside(a)) return a
          const dx = gap(x, a.x), dy = gap(y, a.y)
          const d = Math.sqrt(dx * dx + dy * dy)
          const ux = d > 0.001 ? dx / d : 1, uy = d > 0.001 ? dy / d : 0
          return { ...a, x: wrap(a.x + ux * GUST_PUSH), y: wrap(a.y + uy * GUST_PUSH), dx: ux, dy: uy }
        })
        break
      case 'bolt':
        animals = animals.filter((a) => !inside(a))
    }
  }
  return { ...state, animals, plants }
}
