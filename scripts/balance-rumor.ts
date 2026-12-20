/** 跑很多局隨機謠言，看哪些配點太強。用法：npm run balance:rumor -- [局數] [參數=值 ...] */
import { botAction, randomRumor, suggestTargets } from '../src/sim/rumor/codes'
import { createCommunity } from '../src/sim/rumor/community'
import { RUMOR_PARAMS } from '../src/sim/rumor/params'
import { believers, initState, runAll, score, startCost, step } from '../src/sim/rumor/sim'
import { type RumorAction, type RumorState, TAGS, TRAITS } from '../src/sim/rumor/types'
import { mulberry32, type Rng, tickRng } from '../src/sim/rng'

const args = process.argv.slice(2)
const games = Number(args.find((a) => /^\d+$/.test(a)) ?? 1000)
const p: typeof RUMOR_PARAMS = { ...RUMOR_PARAMS }
for (const a of args.filter((x) => x.includes('='))) {
  const [k, v] = a.split('=')
  if (!(k in p)) throw new Error(`沒有這個參數：${k}`)
  p[k as keyof typeof p] = Number(v)
}

const tally = new Map<string, { n: number; wins: number; sum: number }>()
const add = (key: string, win: number, n: number) => {
  const t = tally.get(key) ?? { n: 0, wins: 0, sum: 0 }
  t.n++; t.wins += win; t.sum += n
  tally.set(key, t)
}
const curves = { smallWorld: Array(p.rounds + 1).fill(0), scaleFree: Array(p.rounds + 1).fill(0) }
const count = { smallWorld: 0, scaleFree: 0 }
let dead = 0
for (let g = 0; g < games; g++) {
  const rng = mulberry32(g + 1)
  const c = createCommunity(g * 7919 + 1, p)
  const rumors = Array.from({ length: 4 }, (_, i) => randomRumor(rng, c, `P${i}`))
  const states = runAll(c, rumors, {}, p)
  count[c.kind]++
  states.forEach((s, i) => { curves[c.kind][i] += believers(s).reduce((a, b) => a + b, 0) / 4 })
  const ranking = score(states[p.rounds])
  const winners = ranking.filter((r) => r.rank === 1).length
  for (const r of ranking) {
    const { traits, starts } = rumors[r.rumor]
    const win = r.rank === 1 ? 1 / winners : 0
    if (r.believers === 0) dead++
    for (const t of TRAITS) add(`${t} ${traits[t] <= 1 ? '0-1' : traits[t] <= 3 ? '2-3' : '4-6'}`, win, r.believers)
    add(`starts ${starts.length}`, win, r.believers)
    for (const s of starts) add(`startCost ${startCost(c, s)} ${c.kind}`, win, r.believers)
    add(`slot ${r.rumor}`, win, r.believers)
  }
}
for (const k of ['smallWorld', 'scaleFree'] as const) {
  console.log(`${k} ${count[k]} 局，每回合平均相信人數：${curves[k].map((v) => (v / count[k]).toFixed(0)).join(' ')}`)
}
console.log(`結束時沒人信的謠言 ${(100 * dead / games / 4).toFixed(1)}%（4 人局，平均勝率 25%）`)
for (const [k, t] of [...tally].sort(([a], [b]) => (a < b ? -1 : 1))) {
  console.log(k.padEnd(24), `n=${String(t.n).padEnd(5)} 勝率 ${(100 * t.wins / t.n).toFixed(0).padStart(3)}%  平均 ${(t.sum / t.n).toFixed(0)} 人`)
}

// 中途行動：0 號玩家固定一種打法，其他三個是電腦，看勝率差多少
type Policy = (s: RumorState, rng: Rng) => RumorAction | null
const leader = (s: RumorState) => {
  const n = believers(s).map((v, k) => (k === 0 ? -1 : v))
  return n.indexOf(Math.max(...n))
}
const policies: Record<string, Policy> = {
  不行動: () => null,
  只加碼: (s) => { const [person] = suggestTargets(s, 0, null, 1); return person === undefined ? null : { by: 0, type: 'boost', person } },
  只闢謠第一名: (s) => { const rumor = leader(s); const [person] = suggestTargets(s, 0, rumor, 1); return person === undefined ? null : { by: 0, type: 'debunk', rumor, person } },
  看準才換主題: (s) => {
    // 數還沒信、但身邊有人信的人，看他們最喜歡哪個主題
    const open = TAGS.map((_, t) => s.community.people.filter((x, i) =>
      s.status[i][0] !== 1 && s.status[i][0] !== 3 && x.interests.includes(t) && x.friends.some((f) => s.status[f][0] === 1)).length)
    const tag = open.indexOf(Math.max(...open))
    if (open[tag] > open[s.rumors[0].tag] * 1.5 + 5) return { by: 0, type: 'tag', tag }
    return policies.只加碼(s, mulberry32(0))
  },
  一直換主題: (_, rng) => ({ by: 0, type: 'tag', tag: rng.int(TAGS.length) }),
  跟電腦一樣: (s, rng) => botAction(s, 0, rng),
}
console.log('\n每回合都能行動（隨機勝率 25%）')
const rounds = Math.min(games, 400)
for (const [name, policy] of Object.entries(policies)) {
  let wins = 0, mine = 0, others = 0
  for (let g = 0; g < rounds; g++) {
    const c = createCommunity(g * 7919 + 1, p)
    const rng = mulberry32(g + 1)
    let s = initState(c, Array.from({ length: 4 }, (_, i) => randomRumor(rng, c, `P${i}`)))
    while (s.round < p.rounds) {
      const actions = s.round === 0 ? [] : [policy(s, rng), ...[1, 2, 3].map((k) => botAction(s, k, rng))].filter((a) => a !== null)
      s = step(s, actions, tickRng(c.seed, s.round), p)
    }
    const ranking = score(s)
    const top = ranking.filter((r) => r.rank === 1)
    if (top.some((r) => r.rumor === 0)) wins += 1 / top.length
    const n = believers(s)
    mine += n[0]; others += (n[1] + n[2] + n[3]) / 3
  }
  console.log(name.padEnd(8, '　'), `勝率 ${((100 * wins) / rounds).toFixed(0).padStart(3)}%  自己 ${(mine / rounds).toFixed(0)} 人，別人平均 ${(others / rounds).toFixed(0)} 人`)
}
