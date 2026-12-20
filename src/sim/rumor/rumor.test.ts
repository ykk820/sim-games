import { describe, expect, it } from 'vitest'
import { hashString, mulberry32, tickRng } from '../rng'
import { botAction, decodeGame, encodeGame, packRumor, randomRumor, suggestTargets, unpackRumor, unpackTurns } from './codes'
import { createCommunity } from './community'
import { RUMOR_PARAMS } from './params'
import { awards, believers, canBoost, initState, rumorCost, runAll, score, step } from './sim'
import { BELIEVES, IMMUNE, RUMOR_POINTS, type RumorAction, type RumorState, type Turns } from './types'

const community = createCommunity(12345)
const rumors = ['甲', '乙', '丙', '丁'].map((n, i) => randomRumor(mulberry32(i + 1), community, n))

/** 四個電腦每回合都行動的一局 */
const turns: Turns = (() => {
  const all: Record<number, RumorAction[]> = {}
  for (let r = 1; r < RUMOR_PARAMS.rounds; r++) {
    const s = runAll(community, rumors, all)[r]
    all[r] = rumors.flatMap((_, k) => botAction(s, k, mulberry32(r * 10 + k)) ?? [])
  }
  return all
})()

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    Object.values(o).forEach(deepFreeze)
  }
  return o
}

describe('社群網路', () => {
  it('兩種網路都會出現，而且每個人都連得到', () => {
    const kinds = new Set<string>()
    for (let seed = 0; seed < 60; seed++) {
      const c = createCommunity(seed)
      kinds.add(c.kind)
      expect(c.people).toHaveLength(300)
      const seen = new Set([0])
      for (const i of seen) for (const f of c.people[i].friends) seen.add(f)
      expect(seen.size).toBe(300)
      c.people.forEach((p, i) => {
        expect(p.friends).not.toContain(i)
        for (const f of p.friends) expect(c.people[f].friends).toContain(i)
      })
      expect(new Set(c.candidates).size).toBe(c.candidates.length)
    }
    expect(kinds).toEqual(new Set(['smallWorld', 'scaleFree']))
  })

  it('無尺度網路有網紅，小世界沒有', () => {
    for (let seed = 0; seed < 30; seed++) {
      const c = createCommunity(seed)
      const top = Math.max(...c.people.map((p) => p.friends.length))
      if (c.kind === 'scaleFree') expect(top).toBeGreaterThan(20)
      else expect(top).toBeLessThan(14)
    }
  })
})

describe('謠言傳播', () => {
  it('固定種子跑 10 回合，跟快照一致', () => {
    const states = runAll(community, rumors)
    expect({
      kind: community.kind,
      believers: states.map(believers),
      hash: hashString(JSON.stringify([community, states.map((s) => [s.status, s.beliefs, s.messages])])),
    }).toMatchSnapshot()
  })

  it('step 不會改到傳進去的 state，也能從中途接著跑', () => {
    const states = runAll(community, rumors)
    const mid = deepFreeze(JSON.parse(JSON.stringify(states[4])) as RumorState)
    expect(step(mid, [], tickRng(community.seed, 4))).toEqual(states[5])
  })

  it('除了起點，沒有人同時信超過 2 則；狀態和相信名單一致', () => {
    for (const s of runAll(community, rumors)) {
      s.beliefs.forEach((b, i) => {
        if (!rumors.some((r) => r.starts.includes(i))) expect(b.length).toBeLessThanOrEqual(RUMOR_PARAMS.attention)
        rumors.forEach((_, k) => expect(s.status[i][k] === BELIEVES).toBe(b.includes(k)))
      })
    }
  })

  it('好幾個人選同一個起點，開局都算相信', () => {
    const same = rumors.map((r) => ({ ...r, starts: [community.candidates[0]] }))
    expect(believers(initState(community, same))).toEqual([1, 1, 1, 1])
    expect(score(initState(community, same)).map((r) => r.rank)).toEqual([1, 1, 1, 1])
  })
})

describe('中途行動', () => {
  const states = runAll(community, rumors)
  const mid = states[4]
  const act = (...actions: RumorAction[]) => step(mid, actions, tickRng(community.seed, 4))

  it('不行動時跟以前一樣；有行動時固定種子結果固定', () => {
    expect(act()).toEqual(states[5])
    expect(runAll(community, rumors, turns).map(believers)).toMatchSnapshot()
  })
  it('闢謠讓人免疫，免疫的人之後都不會再信', () => {
    const [person] = suggestTargets(mid, 0, 1, 1)
    let s = act({ by: 0, type: 'debunk', rumor: 1, person })
    const immune = s.status.flatMap((row, i) => (row[1] === IMMUNE ? [i] : []))
    expect(immune).toHaveLength(s.events[0].immune)
    expect(immune.length).toBeGreaterThan(0)
    for (let r = 5; r < 10; r++) s = step(s, [], tickRng(community.seed, r))
    for (const i of immune) {
      expect(s.status[i][1]).toBe(IMMUNE)
      expect(s.beliefs[i]).not.toContain(1)
    }
  })
  it('加碼只能選聽過的人，闢謠不能對自己', () => {
    const stranger = mid.status.findIndex((row) => row[0] === 0)
    expect(canBoost(mid, 0, stranger)).toBe(false)
    expect(act({ by: 0, type: 'boost', person: stranger }).events).toEqual([])
    expect(act({ by: 0, type: 'debunk', rumor: 0, person: 3 }).events).toEqual([])
    const [person] = suggestTargets(mid, 0, null, 1)
    expect(act({ by: 0, type: 'boost', person }).events).toHaveLength(1)
  })
  it('換主題會改標籤，也會流失一部分人', () => {
    const tag = (mid.rumors[2].tag + 1) % 4
    const s = act({ by: 2, type: 'tag', tag })
    expect(s.rumors[2].tag).toBe(tag)
    expect(mid.rumors[2].tag).not.toBe(tag)
    expect(s.events[0].lost).toBeLessThanOrEqual(believers(mid)[2])
  })
  it('選行動的先後不影響結果，狀態和相信名單一致', () => {
    const a = turns[4]
    expect(step(mid, a, tickRng(community.seed, 4))).toEqual(step(mid, [...a].reverse(), tickRng(community.seed, 4)))
    for (const s of runAll(community, rumors, turns)) {
      s.beliefs.forEach((b, i) => rumors.forEach((_, k) => expect(s.status[i][k] === BELIEVES).toBe(b.includes(k))))
    }
  })
  it('稱號跟實際發生的事對得上', () => {
    const played = runAll(community, rumors, turns)
    const checker = awards(played).find((a) => a.title === '事實查核員')!
    const total = (k: number) => played.flatMap((s) => s.events).filter((e) => e.by === k).reduce((n, e) => n + e.immune, 0)
    expect(total(checker.rumor)).toBe(Math.max(...rumors.map((_, k) => total(k))))
    expect(awards(states).every((a) => a.title === '病毒王')).toBe(true)
  })
  it('拒絕不合法的行動資料', () => {
    const check = (a: unknown) => unpackTurns([[3, [a]]], community, 4)
    expect(check([0, 0, 5])).not.toBeNull()
    for (const bad of [[9, 0, 5], [0, 0, 300], [0, 1, 0, 5], [0, 2, 9], [0, 7, 1], 'x']) expect(check(bad)).toBeNull()
    expect(unpackTurns([[0, []]], community, 4)).toBeNull()
    expect(unpackTurns([[2, [[0, 0, 5], [0, 0, 6]]]], community, 4)).toBeNull()
  })
})

describe('回放連結', () => {
  it('打開後是同一局', () => {
    expect(decodeGame(encodeGame({ community, rumors, turns }))).toEqual({ ok: true, community, rumors, turns })
  })

  it('電腦玩家不會超過點數', () => {
    for (let i = 0; i < 300; i++) {
      const r = randomRumor(mulberry32(i), community, 'x')
      expect(rumorCost(community, r)).toBe(RUMOR_POINTS)
      expect(unpackRumor(packRumor(r), community)).toEqual(r)
    }
  })

  it('拒絕作弊或壞掉的資料', () => {
    const cheap = [...community.candidates].sort((a, b) => community.people[a].friends.length - community.people[b].friends.length)[0]
    const make = (traits: unknown, starts: unknown, text: unknown = [0, 0, 0]) => unpackRumor(['a', text, traits, 0, starts], community)
    expect(make([3, 3, 3], [cheap])).not.toBeNull()
    expect(make([6, 6, 6], [cheap])).toBeNull()
    expect(make([-5, 6, 6], [cheap])).toBeNull()
    expect(make([1, 1, 1], [])).toBeNull()
    expect(make([1, 1, 1], [cheap, cheap])).toBeNull()
    expect(make([1, 1, 1], [299.5])).toBeNull()
    expect(make([1, 1, 1], [cheap], [99, 0, 0])).toBeNull()
    expect(decodeGame('garbage').ok).toBe(false)
  })
})
