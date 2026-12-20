import { describe, expect, it } from 'vitest'
import { hashString, mulberry32, tickRng } from '../rng'
import { decodeMatch, decodeSpecies, encodeMatch, encodeSpecies, findCodes, prepareMatch, randomSpecies, totalPoints, unpack, withRandomRules } from './codes'
import { DEFAULT_PARAMS } from './params'
import { initState, mutate, runTo, score, step } from './sim'
import { type EvoState, GENES, type Rule, type Species } from './types'

const rng = mulberry32(7)
const players = Array.from({ length: 6 }, (_, i) => randomSpecies(rng, `#00000${i}`))
const { species, seed } = prepareMatch(players)

/** 把每隻的位置、能量、基因全部算進去，差一點點就會不同。 */
const digest = (s: EvoState) => ({
  tick: s.tick,
  alive: s.teams.map((t) => t.alive),
  kills: s.teams.map((t) => t.kills),
  plants: s.plants.length,
  hash: hashString(JSON.stringify([
    s.animals.map((a) => [a.birth.id, a.x, a.y, a.energy, Object.values(a.birth.dna)]), s.plants])),
})

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    Object.values(o).forEach(deepFreeze)
  }
  return o
}

describe('演化對戰模擬', () => {
  it('固定種子跑 1000 步，跟快照一致', () => {
    expect(digest(runTo(initState(species, seed), 1000))).toMatchSnapshot()
  })

  it('從中途的存檔點接著跑，結果一樣', () => {
    const mid = JSON.parse(JSON.stringify(runTo(initState(species, seed), 150))) as EvoState
    expect(digest(runTo(mid, 300))).toEqual(digest(runTo(initState(species, seed), 300)))
  })

  it('step 不會改到傳進去的 state', () => {
    let s = initState(species, seed)
    for (let i = 0; i < 50; i++) s = step(deepFreeze(s), [], tickRng(seed, i))
    expect(s.tick).toBe(50)
  })

  it('突變後總點數不變，每個基因都在 1–10，變動不超過 0.5', () => {
    let dna = species[0].dna
    const total = totalPoints(dna)
    for (let i = 0; i < 2000; i++) {
      const child = mutate(dna, rng, DEFAULT_PARAMS)
      for (const g of GENES) {
        expect(child[g]).toBeGreaterThanOrEqual(1)
        expect(child[g]).toBeLessThanOrEqual(10)
        expect(Math.abs(child[g] - dna[g])).toBeLessThanOrEqual(0.5 + 1e-9)
      }
      dna = child
    }
    expect(totalPoints(dna)).toBeCloseTo(total, 6)
  })

  it('同分時比滅絕時間，完全一樣就並列', () => {
    const base = initState(species.slice(0, 4), seed)
    const t = (alive: number, extinctAt: number | null) => ({ alive, extinctAt, kills: 0, peak: 20 })
    const { ranking, awards } = score({ ...base, teams: [t(0, 80), t(0, 900), t(5, null), t(5, null)] })
    expect(ranking.map((r) => [r.team, r.rank])).toEqual([[2, 1], [3, 1], [1, 3], [0, 4]])
    expect(awards.map((a) => [a.team, a.title])).toEqual([[0, '達爾文獎'], [1, '蟑螂獎']])
  })
})

describe('行為規則', () => {
  const duel = (rules: Rule[], enemySize: number): EvoState => {
    const make = (name: string, size: number, r: Rule[]): Species =>
      ({ name, color: '#000000', dna: { speed: 5, size, vision: 10, efficiency: 1, repro: 1 }, diet: 'pacifist', flee: false, rules: r })
    const s = initState([make('a', 2, rules), make('b', enemySize, [])], 1)
    const [a, b] = [s.animals[0], s.animals[20]]
    return { ...s, plants: [{ x: 62, y: 60 }], animals: [{ ...a, x: 60, y: 60, energy: 2 }, { ...b, x: 63, y: 60 }] }
  }
  const after = (rules: Rule[], size = 9) => step(duel(rules, size), [], tickRng(1, 0), { ...DEFAULT_PARAMS, plantRate: 0, plantPerPlayer: 0 }).animals.find((x) => x.birth.team === 0)!

  it('危險時逃跑；餓了就不管危險去找食物；先寫的優先', () => {
    const flee: Rule = { when: 'danger', then: 'flee' }, eat: Rule = { when: 'hungry', then: 'food' }
    expect(after([flee]).x).toBeLessThan(60)
    expect(after([eat]).x).toBeGreaterThan(60)
    expect(after([flee, eat]).x).toBeLessThan(60)
    expect(after([eat, flee]).x).toBeGreaterThan(60)
    // 沒有危險時，逃跑那條不成立
    expect(after([flee], 2).x).toBeGreaterThan(60)
  })
  it('休息就不動，而且比較省能量', () => {
    const rest = after([{ when: 'hungry', then: 'rest' }])
    expect(rest.x).toBe(60)
    expect(rest.energy).toBeGreaterThan(after([]).energy)
  })
  it('參賽碼帶著規則；沒有規則的參賽碼跟以前一樣長', () => {
    for (let i = 0; i < 100; i++) {
      const s = withRandomRules(mulberry32(i), players[i % 6])
      expect(decodeSpecies(encodeSpecies(s))).toEqual(s)
    }
    const raw = ['a', 'ffffff', [4, 4, 4, 4, 4], 0, 1]
    expect(unpack(raw)?.rules).toEqual([])
    expect(unpack([...raw, [0, 19]])?.rules).toHaveLength(2)
    for (const bad of [[], [20], [0, 1, 2], [0.5], 'x']) expect(unpack([...raw, bad])).toBeNull()
  })
})

describe('參賽碼和比賽連結', () => {
  it('編碼再解碼，拿回一樣的物種', () => {
    for (const s of players) expect(decodeSpecies(encodeSpecies(s))).toEqual(s)
  })

  it('貼上的順序不影響種子和隊伍', () => {
    expect(prepareMatch([...players].reverse())).toEqual({ species, seed })
  })

  it('比賽連結打開後是同一場比賽', () => {
    const r = decodeMatch(encodeMatch(players))
    expect(r.ok && prepareMatch(r.species)).toEqual({ species, seed })
  })

  it('從聊天紀錄裡撈出參賽碼', () => {
    const text = `阿明：${encodeSpecies(players[0])}\n小美：我的是${encodeSpecies(players[1])} 加油！ EVO1.壞掉 EVO1.abc`
    expect(findCodes(text)).toEqual({ species: [players[0], players[1]], invalid: 1 })
  })

  it('拒絕作弊或壞掉的資料', () => {
    const bad = (genes: unknown, name: unknown = 'a', color: unknown = 'ffffff') => unpack([name, color, genes, 0, 1])
    expect(bad([4, 4, 4, 4, 4])).not.toBeNull()
    expect(bad([10, 10, 10, 10, 10])).toBeNull()
    expect(bad([0, 5, 5, 5, 5])).toBeNull()
    expect(bad([4.5, 4, 4, 4, 3])).toBeNull()
    expect(bad([4, 4, 4, 4, 4], '')).toBeNull()
    expect(bad([4, 4, 4, 4, 4], 'a', 'red')).toBeNull()
    expect(decodeMatch('garbage').ok).toBe(false)
  })
})
