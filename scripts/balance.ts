/** 跑很多場隨機比賽，看哪些配點太強。用法：npm run balance -- [場數] [參數=值 ...] */
import { mulberry32 } from '../src/sim/rng'
import { prepareMatch, randomSpecies, withRandomRules } from '../src/sim/evo/codes'
import { DEFAULT_PARAMS } from '../src/sim/evo/params'
import { initState, runTo, score } from '../src/sim/evo/sim'
import { DIETS, GENES } from '../src/sim/evo/types'

const args = process.argv.slice(2)
const matches = Number(args.find((a) => /^\d+$/.test(a)) ?? 60)
const params: Record<string, number> = { ...DEFAULT_PARAMS }
for (const a of args.filter((x) => x.includes('='))) {
  const [k, v] = a.split('=')
  if (!(k in params)) throw new Error(`沒有這個參數：${k}`)
  params[k] = Number(v)
}
const p = params as typeof DEFAULT_PARAMS

const tally = new Map<string, { n: number; wins: number; pop: number }>()
const add = (key: string, win: boolean, pop: number) => {
  const t = tally.get(key) ?? { n: 0, wins: 0, pop: 0 }
  t.n++; t.wins += win ? 1 : 0; t.pop += pop
  tally.set(key, t)
}
let survivors = 0, total = 0, early = 0, kills = 0, gen = 0
const start = performance.now()
for (let m = 0; m < matches; m++) {
  const rng = mulberry32(m + 1)
  const { species, seed } = prepareMatch(Array.from({ length: 6 }, () => withRandomRules(rng, randomSpecies(rng, '#000000'))))
  const end = runTo(initState(species, seed, p), p.ticks, p)
  const { ranking } = score(end)
  survivors += end.teams.filter((t) => t.alive > 0).length
  early += end.teams.filter((t) => t.extinctAt !== null && t.extinctAt <= 100).length
  kills += end.teams.reduce((s, t) => s + t.kills, 0)
  total += end.animals.length
  gen += Math.max(0, ...end.animals.map((a) => a.birth.generation))
  for (const r of ranking) {
    const s = species[r.team]
    const win = r.rank === 1
    for (const g of GENES) add(`${g} ${s.dna[g] <= 2 ? '1-2' : s.dna[g] <= 4 ? '3-4' : s.dna[g] <= 6 ? '5-6' : '7+'}`, win, r.alive)
    add(`diet ${s.diet}`, win, r.alive)
    add(`flee ${s.flee}`, win, r.alive)
    add(`rules ${s.rules.length}`, win, r.alive)
    for (const x of s.rules) { add(`rule ${x.when}→${x.then}`, win, r.alive); add(`then ${x.then}`, win, r.alive) }
  }
}
console.log(`${matches} 場，每場 ${((performance.now() - start) / matches).toFixed(0)}ms`)
console.log(`平均存活隊伍 ${(survivors / matches).toFixed(2)}，總數 ${(total / matches).toFixed(0)}，` +
  `100 tick 內滅絕 ${(early / matches).toFixed(2)} 隊，擊殺 ${(kills / matches).toFixed(0)}，最深世代 ${(gen / matches).toFixed(0)}`)
console.log(`（隨機勝率約 17%；食性 ${DIETS.join(' / ')}）`)
for (const [k, t] of [...tally].sort(([a], [b]) => (a < b ? -1 : 1))) {
  console.log(k.padEnd(18), `n=${String(t.n).padEnd(4)} 勝率 ${(100 * t.wins / t.n).toFixed(0).padStart(3)}%  平均存活 ${(t.pop / t.n).toFixed(0)}`)
}
