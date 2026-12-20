import { describe, expect, it } from 'vitest'
import { mulberry32, tickRng } from '../rng'
import { BRUSHES, emptyWorld, GOALS, lawParams, NORMAL, packTank, paint, strike, trackGoals, unpackTank } from './sandbox'
import { ECO_PARAMS } from './params'
import { census, startWorld, step } from './world'

const CENTER = 15 * 40 + 20

describe('沙盒缸', () => {
  it('每種筆刷放出對的東西，動物不會疊在同一格', () => {
    let w = emptyWorld()
    const rng = mulberry32(1)
    for (let i = 0; i < 12; i++) for (const b of ['grazer', 'hunter', 'invader'] as const) w = paint(w, b, CENTER, 4, rng)
    w = paint(w, 'plant', 100, 2, rng)
    expect(census({ ...w, tick: 1 })).toMatchObject({ grazers: 12, hunters: 12, invaders: 12 })
    expect(census(w).plants).toBeGreaterThan(5)
    expect(new Set(w.critters.map((c) => c.cell)).size).toBe(36)
    expect(new Set(w.critters.map((c) => c.id)).size).toBe(36)
    expect(census(paint(w, 'erase', CENTER, 6, rng)).grazers).toBe(0)
    expect(strike(w, CENTER).critters.length).toBeLessThan(36)
  })

  it('貼著邊邊角角放也不會壞', () => {
    let w = emptyWorld()
    for (const b of BRUSHES) for (const cell of [0, 39, 1160, 1199]) w = paint(w, b, cell, 3, mulberry32(cell))
    for (let i = 0; i < 50; i++) w = step(w, tickRng(1, w.tick))
    expect(w.critters.every((c) => c.cell >= 0 && c.cell < 1200)).toBe(true)
  })

  it('規則都在 1 倍時，就是原本的生態缸', () => {
    expect(lawParams(NORMAL)).toEqual(ECO_PARAMS)
  })

  it('存檔讀得回來，壞掉的會被擋', () => {
    let w = startWorld(3)
    w = paint(paint(w, 'poison', 50, 1, mulberry32(1)), 'invader', 600, 2, mulberry32(2))
    const laws = { growth: 2.25, hunger: 0.5, babies: 1, mutation: 6 }
    const raw = JSON.parse(JSON.stringify(packTank(w, laws)))
    const back = unpackTank(raw)!
    expect(back.laws).toEqual(laws)
    expect(back.world.plants).toEqual(w.plants)
    expect(census(back.world)).toEqual(census(w))
    expect(() => step(back.world, tickRng(1, 0))).not.toThrow()
    const change = (i: number, v: unknown) => unpackTank(raw.map((x: unknown, k: number) => (k === i ? v : x)))
    for (const [i, v] of [[0, 9], [1, [1, 2]], [1, [900, 100, 100, 100]], [2, '012'], [3, [[0, 1200, 5, 5]]], [3, [[0, 5, 5, 5], [1, 5, 5, 5]]], [3, 'x']] as const) expect(change(i, v)).toBeNull()
    for (const x of [null, {}, 'a']) expect(unpackTank(x)).toBeNull()
  })

  it('挑戰要連續成立，斷掉就重算', () => {
    const peace = GOALS.findIndex((g) => g.id === 'peace')
    const herd = { ...startWorld(1) }
    const good = { ...herd, critters: herd.critters.filter((c) => c.kind === 'grazer') }
    const twice = trackGoals(trackGoals([], good), good)
    expect(twice[peace]).toBe(2)
    expect(trackGoals(twice, emptyWorld())[peace]).toBe(0)
  })
})
