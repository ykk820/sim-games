import { describe, expect, it } from 'vitest'
import { hashString, tickRng } from '../rng'
import { type World } from './types'
import { census, createWorld, ecoIndex, ln, newCritter, regionCells, step } from './world'

const run = (w: World, seed: number, ticks: number) => {
  for (let i = 0; i < ticks; i++) w = step(w, tickRng(seed, w.tick))
  return w
}
function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    Object.values(o).forEach(deepFreeze)
  }
  return o
}
const empty = (): World => {
  const w = createWorld(1)
  return { ...w, critters: [], plants: w.plants.map(() => 0) }
}

describe('生態缸引擎', () => {
  it('固定種子跑 600 步，跟快照一致', () => {
    const w = run(createWorld(7), 7, 600)
    expect({ census: census(w), index: ecoIndex(w), hash: hashString(JSON.stringify(w)) }).toMatchSnapshot()
  })

  it('step 不會改到傳進去的 world，從存檔點接著跑結果一樣', () => {
    const mid = deepFreeze(JSON.parse(JSON.stringify(run(createWorld(3), 3, 50))) as World)
    expect(run(mid, 3, 50)).toEqual(run(createWorld(3), 3, 100))
  })

  it('一格最多一隻動物，id 不重複，能量是正的', () => {
    let w = createWorld(5)
    for (let i = 0; i < 300; i++) {
      w = step(w, tickRng(5, w.tick))
      expect(new Set(w.critters.map((c) => c.cell)).size).toBe(w.critters.length)
      expect(new Set(w.critters.map((c) => c.id)).size).toBe(w.critters.length)
      expect(w.critters.every((c) => c.energy > 0 && c.cell >= 0 && c.cell < 1200)).toBe(true)
    }
  })

  it('沒人打擾時，1,500 tick 後三種都還在', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const c = census(run(createWorld(seed), seed, 1500))
      expect(Math.min(c.plants, c.grazers, c.hunters)).toBeGreaterThan(0)
    }
  })

  it('6 區大小一樣，剛好蓋滿整缸', () => {
    const all = [0, 1, 2, 3, 4, 5].flatMap((r) => regionCells(r))
    expect(new Set(all).size).toBe(1200)
    for (const r of [0, 1, 2, 3, 4, 5]) expect(Math.abs(regionCells(r).length - 200)).toBeLessThanOrEqual(15)
  })

  it('生態指數：平均是 100，只剩一種是 0，入侵種不算', () => {
    expect(ecoIndex(empty())).toBe(0)
    expect(ecoIndex({ ...empty(), critters: [newCritter(1, 'grazer', 0)] })).toBe(0)
    const invader = { ...newCritter(2, 'hunter', 1), invaderFrom: 0 }
    expect(ecoIndex({ ...empty(), critters: [newCritter(1, 'grazer', 0), invader] })).toBe(0)
    for (const x of [0.001, 0.3, 1, 3, 50]) expect(ln(x)).toBeCloseTo(Math.log(x), 10)
  })
})
