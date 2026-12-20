/** 沒有玩家時缸子能不能自己活下去。用法：npm run balance:eco -- [缸數] [參數=值 ...] */
import { ECO_PARAMS } from '../src/sim/eco/params'
import { census, createWorld, ecoIndex, step } from '../src/sim/eco/world'
import { tickRng } from '../src/sim/rng'

const args = process.argv.slice(2)
const tanks = Number(args.find((a) => /^\d+$/.test(a)) ?? 10)
const p = { ...ECO_PARAMS }
for (const a of args.filter((x) => x.includes('='))) {
  const [k, v] = a.split('=')
  if (!(k in p) || Number.isNaN(Number(v))) throw new Error(`沒有這個參數：${k}`)
  p[k as keyof typeof p] = Number(v)
}
const TICKS = 2400, EVERY = 200
const rows = Array.from({ length: TICKS / EVERY + 1 }, () => ({ plants: 0, grazers: 0, hunters: 0, index: 0, low: 0 }))
let dead = 0
const deaths: Record<string, number> = {}
for (let s = 1; s <= tanks; s++) {
  let w = createWorld(s, p)
  for (let t = 0; t <= TICKS; t++) {
    if (t % EVERY === 0) {
      const c = census(w, undefined, p), i = ecoIndex(w, p), r = rows[t / EVERY]
      r.plants += c.plants; r.grazers += c.grazers; r.hunters += c.hunters; r.index += i; r.low += i <= 40 ? 1 : 0
    }
    w = step(w, tickRng(s, w.tick), p)
    for (const d of w.deaths) deaths[`${d.look}:${d.cause}`] = (deaths[`${d.look}:${d.cause}`] ?? 0) + 1
  }
  const c = census(w, undefined, p)
  if (c.grazers === 0 || c.hunters === 0) dead++
}
console.log(args.filter((x) => x.includes('=')).join(' ') || '預設')
for (const k of ['plants', 'grazers', 'hunters', 'index'] as const) {
  console.log(k.padEnd(8), rows.map((r) => String(Math.round(r[k] / tanks)).padStart(4)).join(' '))
}
console.log('低於40  ', rows.map((r) => String(r.low).padStart(4)).join(' '), ` 有物種滅絕 ${dead}/${tanks}`)
console.log(Object.entries(deaths).map(([k, v]) => `${k} ${(v / tanks).toFixed(0)}`).join('，'))
