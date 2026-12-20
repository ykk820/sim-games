import { describe, expect, it } from 'vitest'
import { POISON_PLANT, type World } from '../eco/types'
import { census, regionOf, startWorld } from '../eco/world'
import {
  type Action, ACTION_PARAMS, afterSimulation, afterVote, assignRoles, type Card, playRound, type Role, tallyVotes,
} from './game'

const world = startWorld(11)
const act = (player: number, card: Card, region: number, dark = false): Action => ({ player, card, region, dark })
const last = (f: World[]) => f[f.length - 1]

describe('身分', () => {
  it('破壞者人數照規格，而且每個位子都有機會', () => {
    for (const [n, bad] of [[4, 1], [5, 1], [6, 2], [7, 2], [8, 2]]) {
      const hits = Array(n).fill(0)
      for (let seed = 0; seed < 400; seed++) {
        const roles = assignRoles(seed, n)
        expect(roles.filter((r) => r === 'saboteur')).toHaveLength(bad)
        expect(roles.filter((r) => r === 'researcher')).toHaveLength(n >= 6 ? 1 : 0)
        roles.forEach((r, i) => { if (r === 'saboteur') hits[i]++ })
      }
      const fair = (400 * bad) / n
      for (const h of hits) expect(Math.abs(h - fair)).toBeLessThan(fair * 0.45)
    }
  })
})

describe('一回合', () => {
  const actions = [act(0, 'feed', 1, true), act(1, 'feed', 1), act(2, 'release', 5, true), act(3, 'heat', 2)]

  it('同樣的行動結果一樣，跟輸入順序無關', () => {
    const a = playRound(world, 11, 0, actions)
    const b = playRound(world, 11, 0, [...actions].reverse())
    expect(b).toEqual(a)
    expect(a.frames).toHaveLength(301)
  })

  it('公開紀錄只有卡名和區域', () => {
    const { record } = playRound(world, 11, 0, actions)
    expect(record).toHaveLength(4)
    for (const r of record) expect(Object.keys(r).sort()).toEqual(['card', 'region'])
  })

  it('真相的順序跟公開紀錄對得上', () => {
    const { record, secret } = playRound(world, 11, 0, actions)
    expect(secret.map(({ card, region }) => ({ card, region }))).toEqual(record)
    expect([...secret].sort((a, b) => a.player - b.player)).toEqual(actions)
  })

  it('公開紀錄的順序不會洩漏誰先拿手機', () => {
    const first = new Set<string>()
    const cards: Card[] = ['feed', 'water', 'release', 'heat']
    for (let seed = 0; seed < 25; seed++) {
      first.add(playRound(world, seed, 0, cards.map((c, i) => act(i, c, i))).record[0].card)
    }
    expect(first.size).toBe(4)
  })

  it('毒飼料和一般飼料放的位置、數量一樣，毒發至少要 30 tick', () => {
    const good = playRound(world, 11, 0, [act(0, 'feed', 1)]).frames
    const bad = playRound(world, 11, 0, [act(0, 'feed', 1, true)]).frames
    expect(census(bad[0])).toEqual(census(good[0]))
    expect(bad[0].plants.map((v) => v > 0)).toEqual(good[0].plants.map((v) => v > 0))
    expect(bad[0].plants.filter((v) => v === POISON_PLANT)).toHaveLength(ACTION_PARAMS.feedPlants)
    const poisoned = bad.flatMap((f, i) => f.deaths.filter((d) => d.cause === 'poisoned').map(() => i))
    expect(poisoned.length).toBeGreaterThan(0)
    expect(Math.min(...poisoned)).toBeGreaterThanOrEqual(30)
  })

  it('入侵種一開始看起來跟一般放生一樣，之後才露出來', () => {
    const good = playRound(world, 11, 0, [act(0, 'release', 4)]).frames
    const bad = playRound(world, 11, 0, [act(0, 'release', 4, true)]).frames
    expect(census(bad[0])).toEqual(census(good[0]))
    expect(census(bad[ACTION_PARAMS.invaderDelayMin - 1]).invaders).toBe(0)
    expect(bad.some((f) => census(f).invaders > 0)).toBe(true)
  })

  it('污水讓那一區長不出新的草，其他區正常', () => {
    const bare: World = { ...world, critters: [] }
    const grow = (dark: boolean, region: number) => {
      const frames = playRound(bare, 11, 0, dark ? [act(0, 'water', 0, true)] : []).frames
      return census(last(frames), region).plants - census(bare, region).plants
    }
    expect(grow(true, 0)).toBe(0)
    expect(grow(false, 0)).toBeGreaterThan(0)
    expect(grow(true, 5)).toBeGreaterThan(0)
  })

  it('證據裡的死亡數跟實際一樣', () => {
    const r = playRound(world, 11, 0, actions)
    const deaths = r.frames.flatMap((f, i) => (i === 0 ? [] : f.deaths))
    r.regions.forEach((x, i) => {
      const here = deaths.filter((d) => regionOf(d.cell) === i)
      expect(x.eaten).toBe(here.filter((d) => d.cause === 'eaten').length)
      expect(x.collapsed).toBe(here.filter((d) => d.cause !== 'eaten').length)
      expect(x.timeline.reduce((a, b) => a + b, 0)).toBe(x.collapsed)
    })
  })
})

describe('投票和勝負', () => {
  it('最高票出局，平票和全部棄票沒人出局', () => {
    expect(tallyVotes([1, 1, 0, null], 4)).toEqual({ counts: [1, 2, 0, 0], out: 1 })
    expect(tallyVotes([1, 0, 1, 0], 4).out).toBeNull()
    expect(tallyVotes([null, null, null, null], 4).out).toBeNull()
  })

  it('勝負條件', () => {
    const roles: Role[] = ['guardian', 'saboteur', 'guardian', 'guardian']
    expect(afterSimulation(40)?.winner).toBe('saboteur')
    expect(afterSimulation(41)).toBeNull()
    expect(afterVote(roles, [], 1)).toBeNull()
    expect(afterVote(roles, [1], 1)?.winner).toBe('guardian')
    expect(afterVote(roles, [0, 2, 3], 3)?.winner).toBe('saboteur')
    expect(afterVote(roles, [0], 6)?.winner).toBe('guardian')
    expect(afterVote(['saboteur', 'researcher', 'guardian'], [2], 2)).toBeNull()
    expect(afterVote(['saboteur', 'saboteur', 'guardian'], [0], 2)).toBeNull()
  })
})
