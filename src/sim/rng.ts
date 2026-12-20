/** 所有隨機都從這裡來，模擬裡不准用 Math.random()。 */
export interface Rng {
  /** [0, 1) */
  next(): number
  /** [min, max) */
  range(min: number, max: number): number
  /** 0 .. n-1 */
  int(n: number): number
}

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (n) => Math.floor(next() * n),
  }
}

/** 字串 → 32 位元雜湊（FNV-1a 加上 murmur3 的收尾混合）。 */
export function hashString(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  }
  return mix(h)
}

function mix(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * 每個 tick 用自己的亂數流。亂數只跟 (種子, tick) 有關，
 * 所以從任何一個存檔點都能接著重跑，不用另外存亂數狀態。
 */
export function tickRng(seed: number, tick: number): Rng {
  return mulberry32(mix(seed ^ Math.imul(tick + 1, 0x9e3779b1)))
}
