import { describe, expect, it } from 'vitest'
import { encodePayload } from '../../share/codec'
import { census, ecoIndex } from '../eco/world'
import { decodeTank, encodeTank, NOTE_MAX, packTank, unpackTank } from './codes'
import {
  addCare, addPet, advance, careIndex, careOwner, CARES, historyKey, makeEntry, mergeTanks, spellOn, startTank, type Tank, tend, todaysEntry,
} from './game'
import { coldness, streaks } from './bond'
import { DAY } from './params'

const tank: Tank = { seed: 42, created: 29_960_000, offset: 1300, names: ['小魚', '阿草'], log: [], pets: [], notes: {} }
const care = (c: Parameters<typeof careIndex>[0]) => careIndex(c)
const rain = care({ type: 'sky', rain: true })
const feed = care({ type: 'feed', region: 2 })
const run = (t: Tank, ticks: number, from = startTank(t.seed)) => {
  let w = from
  for (let i = 0; i < ticks; i++) w = advance(w, t)
  return w
}

describe('每天一次', () => {
  it('同一天第二次不算，過了半夜就可以再來', () => {
    const once = addCare(tank, 10, rain, '早安')
    expect(addCare(once, 139, rain, '再一次')).toBe(once)
    expect(addCare(once, 140, rain, '').log).toHaveLength(2)
    expect(todaysEntry(once, 0, 139)?.tick).toBe(10)
    expect(todaysEntry(once, 1, 139)).toBeUndefined()
  })
  it('兩個角色各有自己的操作', () => {
    expect(careOwner(rain)).toBe(0)
    expect(careOwner(feed)).toBe(1)
    expect(CARES.map(careIndex)).toEqual(CARES.map((_, i) => i))
    expect(CARES[careIndex({ kind: 'hunter', region: 3, type: 'release' })]).toEqual({ type: 'release', region: 3, kind: 'hunter' })
    expect(new Set(CARES.map((c) => JSON.stringify(c))).size).toBe(CARES.length)
  })
})

describe('合併', () => {
  const mine = addCare(tank, 20, rain, '下雨囉')
  const theirs = addCare({ ...tank, names: ['小魚', null] }, 60, feed, '餵飽了')
  it('誰合併誰都一樣，重複合併也不變', () => {
    const a = mergeTanks(mine, theirs), b = mergeTanks(theirs, mine)
    expect(a).toEqual(b)
    expect(mergeTanks(a, mine)).toEqual(a)
    expect(a.log.map((e) => e.tick)).toEqual([20, 60])
    expect(a.names).toEqual(['小魚', '阿草'])
  })
  it('同一人在兩台裝置同一天都照顧，只留一筆，兩邊一樣', () => {
    const other = addCare(tank, 50, care({ type: 'light', up: true }), '')
    expect(mergeTanks(mine, other).log).toHaveLength(1)
    expect(mergeTanks(mine, other)).toEqual(mergeTanks(other, mine))
  })
})

describe('分享碼', () => {
  it('可以還原', () => {
    const t = addCare(addCare(tank, 20, rain, '下雨囉🌧'), 1600, feed, '')
    expect(decodeTank(encodeTank(t))).toEqual({ ok: true, tank: t })
    expect(unpackTank(JSON.parse(JSON.stringify(packTank(t))))).toEqual({ ok: true, tank: t })
  })
  it('養一年，連結還是貼得進聊天室（LINE 一則上限 10,000 字）', () => {
    let t = tank
    for (let d = 0; d < 365; d++) {
      const note = Array.from({ length: NOTE_MAX }, (_, i) => String.fromCharCode(0x4e00 + ((d * 977 + i * 331) % 9000))).join('')
      t = addCare(addCare(t, d * DAY + ((d * 37) % 600), (d * 5) % 6, note), d * DAY + 100 + ((d * 53) % 600), 6 + ((d * 7) % (CARES.length - 6)), note)
      if (d % 2) t = addPet(t, d * DAY + 120, 100 + d * 160 + ((d * 91) % 70), (d * 463) % 1200, `麻糬${d}`)
    }
    const code = encodeTank(t)
    expect(code.length).toBeLessThan(9900)
    const back = decodeTank(code)
    expect(back.ok && [back.tank.log, back.tank.pets]).toEqual([t.log, t.pets])
  })
  it('壞掉的內容不會當掉', () => {
    const good = packTank(addCare(tank, 20, rain, '嗨'))
    const swap = (i: number, v: unknown) => good.map((x, k) => (k === i ? v : x))
    for (const x of ['', 'abc', encodePayload(null), encodePayload({}), encodePayload(swap(0, 99)), encodePayload(swap(1, -1)),
      encodePayload(swap(2, 5)), encodePayload(swap(3, 1.5)), encodePayload(swap(6, '1.zz')), encodePayload(swap(6, 'zzzzzz.1')), encodePayload(swap(7, 3))]) {
      expect(decodeTank(x).ok).toBe(false)
    }
  })
})

describe('世界', () => {
  it('每一種操作都真的改到世界，而且不動原本的', () => {
    const w = run(tank, 30)
    const copy = JSON.stringify(w)
    CARES.forEach((_, i) => {
      const t = { ...tank, log: [makeEntry(tank, 30, i)] }
      expect(JSON.stringify(tend(w, t))).not.toBe(copy)
    })
    expect(JSON.stringify(w)).toBe(copy)
  })
  it('搬家不會多也不會少，也不會疊在一起', () => {
    const w = run(tank, 30)
    for (let i = 24; i < CARES.length; i++) {
      const after = tend(w, { ...tank, log: [makeEntry(tank, 30, i)] })
      expect(after.critters).toHaveLength(w.critters.length)
      expect(new Set(after.critters.map((c) => c.cell)).size).toBe(after.critters.length)
    }
  })
  it('收到比較晚到的舊操作，從中間重跑跟從頭跑一樣', () => {
    const t = mergeTanks(addCare(tank, 300, feed, ''), addCare(tank, 200, rain, ''))
    const middle = run(tank, 200)
    expect(historyKey(t, 200)).toBe(historyKey(tank, 200))
    expect(historyKey(t, 201)).not.toBe(historyKey(tank, 201))
    expect(run(t, 200, middle)).toEqual(run(t, 400))
  })
  it('固定種子跑三天，結果跟快照一致', () => {
    const t = addCare(addCare(addCare(tank, 20, rain, ''), 60, feed, ''), 1500, care({ type: 'heat', up: false }), '')
    const w = run(t, 3 * DAY)
    expect({ index: ecoIndex(w), ...census(w), nextId: w.nextId }).toMatchSnapshot()
  })
  it('天氣：前兩天平穩，同一段固定，壞天氣不會連續兩段一樣', () => {
    for (let seed = 1; seed < 40; seed++) {
      expect([spellOn(seed, 0), spellOn(seed, 1)]).toEqual(['calm', 'calm'])
      for (let b = 1; b < 20; b++) {
        expect(spellOn(seed, b * 2)).toBe(spellOn(seed, b * 2 + 1))
        if (spellOn(seed, b * 2) !== 'calm') expect(spellOn(seed, b * 2)).not.toBe(spellOn(seed, b * 2 - 1))
      }
    }
  })
})

describe('取名和墓碑', () => {
  const start = run(tank, 40)
  const target = start.critters[5]
  const named = addPet(tank, 40, target.id, target.cell, '麻糬')

  it('一天取一個，合併和分享碼都帶著名字', () => {
    expect(addPet(named, 60, target.id, target.cell, '再一個')).toBe(named)
    expect(decodeTank(encodeTank(named))).toEqual({ ok: true, tank: named })
    expect(mergeTanks(tank, named)).toEqual(mergeTanks(named, tank))
    expect(historyKey(named, 41)).not.toBe(historyKey(tank, 41))
  })
  it('有名字的不會被吃，死掉時在原地留下墓碑，小孩沒有名字', () => {
    let w = start
    let alive = 0
    while (w.graves.length === 0 && alive < 20 * DAY) {
      w = advance(w, named)
      expect(w.critters.filter((c) => c.pet).length).toBe(w.pets.length)
      alive++
    }
    const [g] = w.graves
    expect(g.id).toBe(named.pets[0].id)
    expect(g.cause).not.toBe('eaten')
    expect(g.died - g.born).toBeGreaterThan(0)
    expect(w.pets).toEqual([])
    expect(w.deaths.find((d) => d.id === target.id)?.cell).toBe(g.cell)
  })
  it('重跑後那隻不在了，就換成最近的', () => {
    const gone = tend(start, { ...tank, pets: [{ id: 'p-0', tick: 40, critter: 999_999, cell: target.cell }] })
    expect(gone.pets[0].critter).toBe(target.id)
  })
  it('同時最多 5 隻', () => {
    const pets = start.critters.slice(0, 8).map((c, i) => ({ id: `p-${i}`, tick: 40, critter: c.id, cell: c.cell }))
    expect(tend(start, { ...tank, pets }).pets).toHaveLength(5)
  })
})

describe('連續天數和冷戰', () => {
  const together = (days: number[]) => days.reduce((t, d) => addCare(addCare(t, d * DAY + 5, rain, ''), d * DAY + 9, feed, ''), { ...tank, offset: 0 } as Tank)
  it('兩個人都照顧才算一天，今天還沒做完不算斷', () => {
    const t = together([0, 1, 2, 4, 5])
    expect(streaks(t, 5 * DAY + 20)).toEqual({ current: 2, longest: 3 })
    expect(streaks(t, 6 * DAY + 20)).toEqual({ current: 2, longest: 3 })
    expect(streaks(t, 7 * DAY + 20)).toEqual({ current: 0, longest: 3 })
    expect(streaks(addCare(t, 6 * DAY, rain, ''), 7 * DAY).current).toBe(0)
  })
  it('三天內沒事，之後慢慢起霧，回來一天就散', () => {
    const t = together([0])
    expect(coldness(t, 3 * DAY).level).toBe(0)
    expect(coldness(t, 5 * DAY).level).toBeCloseTo(0.5, 1)
    expect(coldness(t, 20 * DAY).level).toBe(1)
    const back = addCare(addCare(t, 20 * DAY, rain, ''), 20 * DAY, feed, '')
    expect(coldness(back, 20 * DAY).level).toBe(1)
    expect(coldness(back, 20 * DAY + DAY / 2).level).toBeCloseTo(0.5)
    expect(coldness(back, 21 * DAY).level).toBe(0)
  })
  it('還沒加入的人不會害缸子起霧', () => {
    const solo = addCare({ ...tank, names: ['小魚', null] }, 6 * DAY, rain, '')
    expect(coldness(solo, 8 * DAY).level).toBe(0)
  })
})
