import { dayOf, entryOwner, type Tank, type Who } from './game'
import { DAY } from './params'

/** 兩個人都有照顧的日子，連續幾天。今天還沒照顧完不算斷掉。 */
export function streaks(t: Tank, tick: number): { current: number; longest: number } {
  const today = dayOf(t, tick)
  const seen = new Map<number, number>()
  for (const e of t.log) {
    const d = dayOf(t, e.tick)
    if (e.tick <= tick) seen.set(d, (seen.get(d) ?? 0) + 1)
  }
  let run = 0, longest = 0
  for (let d = 0; d <= today; d++) {
    if (seen.get(d) === 2) run++
    else if (d < today) run = 0
    longest = Math.max(longest, run)
  }
  return { current: run, longest }
}

export const MILESTONES = [
  { days: 7, name: '小城堡' },
  { days: 30, name: '水母' },
  { days: 100, name: '夜光珊瑚' },
] as const

const PATIENCE = 3 * DAY
const FREEZE = 4 * DAY
const THAW = DAY

/**
 * 冷戰：有一方超過 3 天沒照顧就開始起霧，再 4 天全白；回來照顧後一天散掉。
 * level 是 0–1，who 是讓缸子起霧的人（還沒加入的不算）。
 */
export function coldness(t: Tank, tick: number): { level: number; who: Who | null; days: number } {
  let worst: { level: number; who: Who | null; days: number } = { level: 0, who: null, days: 0 }
  for (const who of [0, 1] as const) {
    if (t.names[who] === null) continue
    let level = 0, since = 0
    const at = (now: number) => Math.max(0, Math.min(1, Math.max(level - (now - since) / THAW, (now - since - PATIENCE) / FREEZE)))
    for (const e of t.log) {
      if (entryOwner(e) !== who || e.tick > tick) continue
      level = at(e.tick)
      since = e.tick
    }
    const now = at(tick)
    if (now > worst.level) worst = { level: now, who, days: Math.floor((tick - since) / DAY) }
  }
  return worst
}
