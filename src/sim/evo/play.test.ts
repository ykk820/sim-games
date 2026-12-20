import { describe, expect, it } from 'vitest'
import { encodePayload } from '../../share/codec'
import { mulberry32 } from '../rng'
import { decodeMatch, encodeMatch, pack, prepareMatch, randomSpecies, SIM_VERSION, totalPoints } from './codes'
import { MAPS, mapParams } from './maps'
import { DEFAULT_PARAMS } from './params'
import { applyPowers, type LoggedPower, MANA, manaAt, POWER_RULES, POWERS } from './powers'
import { CARDS, finishStage, isBoss, newRun, offeredCards, packRun, type Run, runPoints, stageOf, stageOver, takeCard, unpackRun } from './run'
import { initState, runTo } from './sim'

const rng = mulberry32(11)
const players = Array.from({ length: 4 }, (_, i) => randomSpecies(rng, `#00000${i}`))
const { species, seed } = prepareMatch(players)
const log: LoggedPower[] = [
  { tick: 40, team: 1, type: 'bless', x: 60, y: 60 },
  { tick: 260, team: 1, type: 'bolt', x: 20, y: 70 },
]

describe('神之手', () => {
  it('同樣的紀錄重播，結果一模一樣；沒出手就跟以前一樣', () => {
    const play = (l: readonly LoggedPower[]) => JSON.stringify(runTo(initState(species, seed), 400, DEFAULT_PARAMS, l).animals.map((a) => [a.birth.id, a.x, a.y, a.energy]))
    expect(play(log)).toBe(play(log))
    expect(play(log)).not.toBe(play([]))
    // 第一次出手之前完全不受影響
    const until = (l: readonly LoggedPower[]) => runTo(initState(species, seed), 40, DEFAULT_PARAMS, l)
    expect(until(log)).toEqual(until([]))
  })

  it('四種招式各做各的事，也不會改到原本的 state', () => {
    const s = initState(species, seed)
    const before = JSON.stringify(s)
    const use = (type: (typeof POWERS)[number]) => applyPowers(s, [{ type, team: 0, x: 2, y: 2 }], mulberry32(1), DEFAULT_PARAMS)
    expect(use('feast').plants.length).toBeGreaterThan(s.plants.length)
    const blessed = use('bless').animals.filter((a, i) => a.energy !== s.animals[i].energy)
    expect(blessed.length).toBeGreaterThan(0)
    expect(blessed.every((a) => a.birth.team === 0)).toBe(true)
    expect(use('bolt').animals.length).toBeLessThan(s.animals.length)
    for (const type of POWERS) for (const a of [...use(type).animals, ...use(type).plants]) {
      expect(a.x >= 0 && a.x < DEFAULT_PARAMS.world && a.y >= 0 && a.y < DEFAULT_PARAMS.world).toBe(true)
    }
    expect(JSON.stringify(s)).toBe(before)
  })

  it('神力不夠就不合法，也不會超過上限', () => {
    expect(manaAt([], 0)).toBe(MANA.start)
    expect(manaAt([], 99999)).toBe(MANA.max)
    const bolt = (tick: number): LoggedPower => ({ tick, team: 0, type: 'bolt', x: 1, y: 1 })
    expect(manaAt([bolt(0)], 0)).toBe(MANA.start - POWER_RULES.bolt.cost)
    expect(manaAt([bolt(0), bolt(1)], 1)).toBe(-1)
  })
})

describe('比賽連結的地圖和操作', () => {
  it('編碼後解得回來；舊的連結還是草原、沒有操作', () => {
    for (const map of MAPS) expect(decodeMatch(encodeMatch(players, { map, log }))).toEqual({ ok: true, species, map, log })
    const old = encodePayload([SIM_VERSION, {}, species.map(pack)])
    expect(encodeMatch(players)).toBe(old)
    expect(decodeMatch(old)).toEqual({ ok: true, species, map: 'meadow', log: [] })
  })

  it('擋掉偷改的紀錄', () => {
    const bad = (extras: unknown) => decodeMatch(encodePayload([SIM_VERSION, extras, species.map(pack)])).ok
    expect(bad({ g: [[0, 3, 5, 5]] })).toBe(true)
    for (const x of [null, { m: 99 }, { t: 4 }, { g: [[0, 9, 5, 5]] }, { g: [[0, 0, 120, 5]] }, { g: [[5000, 0, 1, 1]] },
      { g: [[9, 0, 1, 1], [8, 0, 1, 1]] }, { g: [[0, 3, 5, 5], [1, 3, 5, 5]] }, { m: 4, g: [[0, 0, 100, 5]] }]) expect(bad(x)).toBe(false)
  })

  it('每張地圖都跑得動，不會一開始就死光', () => {
    for (const map of MAPS) expect(runTo(initState(species, seed, mapParams(map)), 300, mapParams(map)).animals.length).toBeGreaterThan(0)
  })
})

describe('闖關', () => {
  const start = newRun(5, species[0])
  const at = (stage: number): Run => ({ ...start, stage, cards: Array.from({ length: stage - 1 }, () => 'points') })

  it('同一關永遠一樣，重打才換站位；魔王每 4 關一隻', () => {
    for (let n = 1; n <= 30; n++) {
      const s = stageOf(at(n))
      expect(s).toEqual(stageOf(at(n)))
      expect(s.species.length).toBeLessThanOrEqual(6)
      expect(s.herds.length).toBe(s.species.length)
      expect(new Set(s.species.map((x) => x.color)).size).toBe(s.species.length)
      expect(s.boss).toBe(isBoss(n))
      expect(initState(s.species, s.seed, s.params, s.herds).teams.every((t) => t.alive > 0)).toBe(true)
    }
    const again = stageOf({ ...at(3), tries: 1 })
    expect(again.species).toEqual(stageOf(at(3)).species)
    expect(again.seed).not.toBe(stageOf(at(3)).seed)
  })

  it('贏了挑卡、輸了扣命，卡片真的有效', () => {
    const won = finishStage(start, true)
    expect(won).toMatchObject({ stage: 1, choosing: true, lives: 3 })
    const offer = offeredCards(won)
    expect(new Set(offer).size).toBe(3)
    expect(offer.every((c) => CARDS.includes(c))).toBe(true)
    expect(runPoints(takeCard(won, 'points'))).toBe(23)
    expect(takeCard(won, 'life')).toMatchObject({ stage: 2, lives: 4, choosing: false })
    expect(stageOf(takeCard(won, 'herd')).herds[0]).toBe(6)
    expect(finishStage(start, false)).toMatchObject({ stage: 1, lives: 2, tries: 1 })
  })

  it('存檔讀得回來，多配點數或亂改會被擋', () => {
    let run = takeCard(finishStage(start, true), 'points')
    const dna = { ...run.me.dna }
    const room = (Object.keys(dna) as (keyof typeof dna)[]).find((g) => dna[g] <= 7)!
    dna[room] += 23 - totalPoints(dna)
    run = { ...run, me: { ...run.me, dna } }
    expect(unpackRun(JSON.parse(JSON.stringify(packRun(run))))).toEqual(run)
    expect(unpackRun(packRun({ ...run, cards: ['herd'] }))).toBeNull()
    expect(unpackRun(packRun({ ...run, stage: 9 }))).toBeNull()
    for (const x of [null, 3, {}, []]) expect(unpackRun(x)).toBeNull()
  })

  it('我方滅絕或對手全滅就結束', () => {
    const s = initState(species, seed)
    const alive = (...n: number[]) => ({ ...s, teams: s.teams.map((t, i) => ({ ...t, alive: n[i] })) })
    expect(stageOver(alive(5, 5, 0, 0), 100)).toBe(false)
    expect(stageOver(alive(0, 5, 0, 0), 100)).toBe(true)
    expect(stageOver(alive(5, 0, 0, 0), 100)).toBe(true)
  })
})
