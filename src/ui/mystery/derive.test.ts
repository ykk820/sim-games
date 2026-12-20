import { expect, it } from 'vitest'
import { type Action, assignRoles, MYSTERY_VERSION, ROUNDS } from '../../sim/mystery/game'
import { derive } from './derive'
import { decodeReplay, encodeReplay, type Game, parseGame, type RoundLog } from './save'

const players = ['甲', '乙', '丙', '丁']
const game = (seed: number, rounds: RoundLog[]): Game => ({ seed, players, reveal: true, stage: 'act', seen: 4, rounds })
const skipVotes = [null, null, null, null]

/** 全部人一直用同一招，沒有人出局，直到分出勝負。 */
function playOut(seed: number, pick: (player: number, round: number) => Action) {
  const rounds: RoundLog[] = []
  for (let r = 0; r < ROUNDS; r++) {
    rounds.push({ actions: players.map((_, i) => pick(i, r)), clues: [], votes: skipVotes })
    const d = derive(game(seed, rounds))
    if (d.verdict) return { d, rounds }
  }
  throw new Error('6 回合後一定要分出勝負')
}

it('大家好好養，撐過 6 回合守護者贏', () => {
  const { d, rounds } = playOut(21, (player, r) => ({ player, card: 'water', region: (player + r) % 6, dark: false }))
  expect(rounds).toHaveLength(ROUNDS)
  expect(d.verdict?.winner).toBe('guardian')
})

it('一直放入侵種，缸子會垮，破壞者贏', () => {
  const { d } = playOut(21, (player, r) => ({ player, card: 'release', region: (player + r) % 6, dark: true }))
  expect(d.verdict?.winner).toBe('saboteur')
})

it('出局的人下一回合不用行動，也不會再投票', () => {
  const seed = 21
  const good = assignRoles(seed, 4).indexOf('guardian')
  const actions = players.map((_, player): Action => ({ player, card: 'water', region: 0, dark: false }))
  const votes = players.map((_, i) => (i === good ? null : good))
  const d = derive(game(seed, [{ actions, clues: [], votes }, { actions: [], clues: [], votes: [] }]))
  expect(d.out).toEqual([good])
  expect(d.alive).not.toContain(good)
  expect(d.alive).toHaveLength(3)
  expect(d.verdict).toBeNull()
})

it('存檔可以還原，壞掉或舊版的存檔會作廢', () => {
  const g = game(5, [{ actions: [{ player: 0, card: 'feed', region: 2, dark: true }], clues: [{ player: 0, test: 1, witness: null }], votes: [] }])
  const saved = JSON.parse(JSON.stringify({ version: MYSTERY_VERSION, ...g }))
  expect(parseGame(saved)).toEqual(g)
  expect(parseGame({ ...saved, version: 0 })).toBeNull()
  expect(parseGame({ ...saved, players: ['甲'] })).toBeNull()
  expect(parseGame({ ...saved, rounds: [{ actions: [{ player: 9, card: 'feed', region: 2, dark: true }], clues: [], votes: [] }] })).toBeNull()
  expect(parseGame({ ...saved, rounds: [{ actions: [], clues: [{ player: 0, test: 9, witness: null }], votes: [] }] })).toBeNull()
  expect(parseGame(null)).toBeNull()
})

it('回放連結打開後是同一局，結果也一樣', () => {
  const { d, rounds } = playOut(21, (player, r) => ({ player, card: 'release', region: (player + r) % 6, dark: true }))
  const back = decodeReplay(encodeReplay(game(21, rounds)))!
  expect(back.rounds).toEqual(rounds)
  expect(derive(back).verdict).toEqual(d.verdict)
  expect(decodeReplay('garbage')).toBeNull()
})
