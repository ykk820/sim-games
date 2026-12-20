/** 看缸子穩不穩、破壞者一直下黑手會怎樣。用法：npm run balance:mystery -- [局數] [參數=值 ...] */
import { ECO_PARAMS } from '../src/sim/eco/params'
import { census, ecoIndex, startWorld } from '../src/sim/eco/world'
import { ACTION_PARAMS, type Action, CARDS, type Card, DANGER, playRound, ROUNDS, saboteurCount } from '../src/sim/mystery/game'
import { mulberry32 } from '../src/sim/rng'

const args = process.argv.slice(2)
const games = Number(args.find((a) => /^\d+$/.test(a)) ?? 40)
const p = { ...ECO_PARAMS }, ap = { ...ACTION_PARAMS }
for (const a of args.filter((x) => x.includes('='))) {
  const [k, v] = a.split('=')
  const target = k in p ? p : k in ap ? ap : null
  if (!target) throw new Error(`沒有這個參數：${k}`)
  ;(target as Record<string, number>)[k] = Number(v)
}

function run(label: string, players: number, bad: number, darkCard: Card | null, idle = false) {
  const index = Array(ROUNDS + 1).fill(0), fell = Array(ROUNDS).fill(0)
  const last = { plants: 0, grazers: 0, hunters: 0, invaders: 0 }
  const collapsed = { n: 0 }
  for (let g = 0; g < games; g++) {
    const rng = mulberry32(g * 31 + players)
    let w = startWorld(g + 1, p)
    index[0] += ecoIndex(w, p)
    let down = false
    for (let r = 0; r < ROUNDS; r++) {
      const actions: Action[] = idle ? [] : Array.from({ length: players }, (_, player) => {
        const dark = player < bad
        return { player, dark, region: rng.int(6), card: dark && darkCard ? darkCard : CARDS[rng.int(4)] }
      })
      const res = playRound(w, g + 1, r, actions, p, ap)
      w = res.frames[res.frames.length - 1]
      index[r + 1] += res.indexAfter
      collapsed.n += res.regions.reduce((s, x) => s + x.collapsed, 0)
      if (!down && res.indexAfter <= DANGER) { down = true; fell[r]++ }
    }
    const c = census(w)
    last.plants += c.plants; last.grazers += c.grazers; last.hunters += c.hunters; last.invaders += c.invaders
  }
  const total = fell.reduce((a, b) => a + b, 0)
  console.log(`${label.padEnd(18)} 指數 ${index.map((v) => String(Math.round(v / games)).padStart(3)).join(' ')}  ` +
    `垮掉 ${String(Math.round((100 * total) / games)).padStart(3)}%（每回合 ${fell.join(' ')}）  ` +
    `最後 草${Math.round(last.plants / games)} 小${Math.round(last.grazers / games)} 大${Math.round(last.hunters / games)} 外${Math.round(last.invaders / games)}  倒下/回合 ${(collapsed.n / games / ROUNDS).toFixed(0)}`)
}

console.log(args.join(' '))
const t = performance.now()
run('沒人動', 4, 0, null, true)
for (const n of [4, 8]) run(`${n} 人全部好人`, n, 0, null)
for (const n of [4, 5, 6, 8]) run(`${n} 人 ${saboteurCount(n)} 壞`, n, saboteurCount(n), null)
for (const c of CARDS) run(`4 人只用 ${c}`, 4, 1, c)
console.log(`${((performance.now() - t) / 1000).toFixed(1)} 秒`)
