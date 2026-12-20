/** 闖關的難度：用固定的幾種配點和簡單的神之手自動打。用法：npm run balance:run -- [每種幾輪] */
import { mulberry32, tickRng } from '../src/sim/rng'
import { MAPS, mapParams } from '../src/sim/evo/maps'
import { type LoggedPower, manaAt, POWER_RULES } from '../src/sim/evo/powers'
import { initState, score, step } from '../src/sim/evo/sim'
import { finishStage, newRun, offeredCards, type Run, runMana, runPoints, stageOf, stageOver, takeCard } from '../src/sim/evo/run'
import { prepareMatch, randomSpecies, withRandomRules } from '../src/sim/evo/codes'
import { type Dna, type EvoState, GENES, type Species } from '../src/sim/evo/types'

const games = Number(process.argv[2] ?? 12)
const weights: Record<string, Dna> = {
  平均: { speed: 4, size: 4, vision: 4, efficiency: 4, repro: 4 },
  大隻: { speed: 4, size: 7, vision: 2, efficiency: 4, repro: 3 },
  小快: { speed: 6, size: 2, vision: 4, efficiency: 5, repro: 3 },
}
function spend(w: Dna, points: number): Dna {
  const dna = Object.fromEntries(GENES.map((g) => [g, 1])) as Dna
  for (let left = points - 5; left > 0; left--) {
    const g = GENES.filter((k) => dna[k] < (k === 'speed' ? 6 : 10)).sort((a, b) => dna[a] / w[a] - dna[b] / w[b])[0]
    if (g) dna[g]++
  }
  return dna
}
/** 在自己最密的地方灌能量、撒草；對手領先時打雷 */
function auto(s: EvoState, log: LoggedPower[], boost: number): LoggedPower | null {
  if (s.tick % 20) return null
  const mana = manaAt(log, s.tick, boost)
  const spot = (team: number) => {
    const list = s.animals.filter((a) => a.birth.team === team)
    return list.length ? list.map((a) => ({ a, n: list.filter((b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < 100).length })).sort((x, y) => y.n - x.n)[0].a : null
  }
  const rivals = s.teams.map((t, team) => ({ team, n: team === 0 ? -1 : t.alive })).sort((a, b) => b.n - a.n)
  const type = rivals[0].n > s.teams[0].alive ? 'bolt' : 'bless'
  if (mana < POWER_RULES[type].cost) return null
  const at = spot(type === 'bolt' ? rivals[0].team : 0)
  return at && { tick: s.tick, team: 0, type, x: Math.floor(at.x), y: Math.floor(at.y) }
}
const modes = [false, true].filter((h) => !process.argv.includes(h ? 'watch' : 'hands'))
const byStage = new Map<number, [number, number]>()
for (const hands of modes) for (const [name, w] of Object.entries(weights)) {
  const reached: number[] = []
  const first: number[] = []
  for (let g = 1; g <= games; g++) {
    const me: Species = { name: '我', color: '#338ced', dna: spend(w, 20), diet: 'both', flee: true, rules: [] }
    let run: Run = newRun(g * 977, me)
    while (run.lives > 0 && run.stage < 16) {
      run = { ...run, me: { ...me, dna: spend(w, runPoints(run)) } }
      const st = stageOf(run)
      let s = initState(st.species, st.seed, st.params, st.herds)
      const log: LoggedPower[] = []
      while (!stageOver(s, st.params.ticks)) {
        const use = hands ? auto(s, log, runMana(run)) : null
        if (use) log.push(use)
        s = step(s, use ? [use] : [], tickRng(st.seed, s.tick), st.params)
      }
      const won = score(s).ranking.some((r) => r.team === 0 && r.rank === 1)
      if (run.stage === 1 && run.tries === 0) first.push(won ? 1 : 0)
      const t = byStage.get(run.stage) ?? [0, 0]
      byStage.set(run.stage, [t[0] + (won ? 1 : 0), t[1] + 1])
      run = finishStage(run, won)
      if (won) run = takeCard(run, offeredCards(run)[run.stage % 2 ? 0 : 1])
    }
    reached.push(run.stage)
  }
  reached.sort((a, b) => a - b)
  console.log(`${hands ? '有神之手' : '只看著　'} ${name} 到第幾關：中位 ${reached[games >> 1]}，最少 ${reached[0]}，最多 ${reached[games - 1]}；第 1 關首勝 ${Math.round(100 * first.reduce((a, b) => a + b, 0) / games)}%`)
}
console.log('每關勝率', [...byStage].sort(([a], [b]) => a - b).map(([s, [w, n]]) => `${s}:${Math.round(100 * w / n)}%(${n})`).join(' '))
for (const map of process.argv.includes('maps') ? MAPS : []) {
  const p = mapParams(map)
  let peak = 0, time = 0, alive = 0, early = 0
  const diets: Record<string, number> = { predator: 0, pacifist: 0, both: 0 }
  for (let m = 0; m < games * 2; m++) {
    const rng = mulberry32(m + 1)
    const { species, seed } = prepareMatch(Array.from({ length: 6 }, () => withRandomRules(rng, randomSpecies(rng, '#000000'))))
    const t = performance.now()
    let s = initState(species, seed, p)
    while (s.tick < p.ticks) { s = step(s, [], tickRng(seed, s.tick), p); peak = Math.max(peak, s.animals.length) }
    time += performance.now() - t
    alive += s.animals.length
    early += s.animals.length ? 0 : 1
    for (const r of score(s).ranking) if (r.rank === 1) diets[species[r.team].diet]++
  }
  const n = games * 2
  console.log(map.padEnd(7), `每場 ${(time / n).toFixed(0)}ms 最多同時 ${peak} 隻 結束平均 ${(alive / n).toFixed(0)} 隻 全滅 ${early}/${n} 冠軍食性`, JSON.stringify(diets))
}
