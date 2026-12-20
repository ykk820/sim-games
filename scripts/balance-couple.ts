/** 情侶生態缸的平衡：不同照顧方式下，指數每天怎麼變。用法：npm run balance:couple -- [缸數] [天數] [參數=值 ...] */
import { census, ecoIndex } from '../src/sim/eco/world'
import type { World } from '../src/sim/eco/types'
import { addCare, advance, careIndex, CARES, type Care, type Spell, spellOn, startTank, type Tank, type Who } from '../src/sim/couple/game'
import { CARE_PARAMS, COUPLE_ECO, DAY } from '../src/sim/couple/params'
import { mulberry32, type Rng } from '../src/sim/rng'

const args = process.argv.slice(2)
const [tanks = 8, days = 30] = args.filter((a) => /^\d+$/.test(a)).map(Number)
const p = { ...COUPLE_ECO }, cp = { ...CARE_PARAMS }
for (const a of args.filter((x) => x.includes('='))) {
  const [k, v] = a.split('=')
  if (Number.isNaN(Number(v))) throw new Error(`不是數字：${a}`)
  if (k in p) p[k as keyof typeof p] = Number(v)
  else if (k in cp) cp[k as keyof typeof cp] = Number(v)
  else throw new Error(`沒有這個參數：${k}`)
}

/** 普通人的玩法：看哪一種太多或太少，就挑對應的操作。 */
function sensible(w: World, who: Who, rng: Rng, spell: Spell): Care {
  const c = census(w, undefined, p)
  const parts = [c.plants * p.plantWeight, c.grazers, c.hunters * p.hunterWeight]
  const total = parts[0] + parts[1] + parts[2] || 1
  const [plants, grazers, hunters] = parts.map((x) => x / total)
  const region = rng.int(6)
  if (who === 0) {
    if (spell === 'gloom' || spell === 'glare') return { type: 'light', up: spell === 'gloom' }
    if (spell === 'muggy' || spell === 'chill') return { type: 'heat', up: spell === 'chill' }
    if (plants > 0.42) return { type: 'sky', rain: false }
    if (grazers < 0.26) return { type: 'heat', up: false }
    if (grazers > 0.42) return { type: 'heat', up: true }
    return { type: 'sky', rain: true }
  }
  if (grazers < 0.26) return { type: 'release', region, kind: 'grazer' }
  if (hunters < 0.28) return { type: 'release', region, kind: 'hunter' }
  return { type: 'feed', region }
}
const random = (_: World, who: Who, rng: Rng): Care => (who === 0 ? CARES[rng.int(6)] : CARES[6 + rng.int(CARES.length - 6)])

type Plan = [string, readonly Who[], typeof sensible]
const plans: Plan[] = [
  ['沒人照顧', [], sensible], ['兩人認真', [0, 1], sensible], ['只有天氣師', [0], sensible],
  ['只有園丁', [1], sensible], ['兩人亂按', [0, 1], random],
]
console.log(args.filter((a) => a.includes('=')).join(' ') || '預設')
for (const [name, carers, pick] of plans) {
  const perDay: number[][] = Array.from({ length: days }, () => [])
  const bySpell: Record<string, number[]> = {}
  const end = { plants: 0, grazers: 0, hunters: 0 }
  let lost = 0
  for (let s = 1; s <= tanks; s++) {
    let t: Tank = { seed: s * 7919, created: 0, offset: 0, names: ['甲', '乙'], log: [], pets: [], notes: {} }
    const rng = mulberry32(s)
    let w = startTank(t.seed)
    let missing = false
    for (let i = 0; i < days * DAY; i++) {
      if (i % DAY === DAY / 2) for (const who of carers) t = addCare(t, i, careIndex(pick(w, who, rng, spellOn(t.seed, Math.floor(i / DAY), cp))), '')
      w = advance(w, t, p, cp)
      if ((i + 1) % DAY === 0) {
        const d = (i + 1) / DAY - 1, index = ecoIndex(w, p), c = census(w, undefined, p)
        perDay[d].push(index)
        ;(bySpell[spellOn(t.seed, d, cp)] ??= []).push(index)
        if (c.grazers === 0 || c.hunters === 0) missing = true
      }
    }
    if (missing) lost++
    const c = census(w, undefined, p)
    end.plants += c.plants / tanks; end.grazers += c.grazers / tanks; end.hunters += c.hunters / tanks
  }
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
  console.log(name.padEnd(6, '　'), '每天', perDay.map((d) => Math.round(mean(d))).join(' '))
  console.log('        最低', Math.min(...perDay.flat()), '平均', mean(perDay.flat()).toFixed(1), '曾有動物絕種', `${lost}/${tanks}`,
    '最後', `草${Math.round(end.plants)} 小${Math.round(end.grazers)} 大${Math.round(end.hunters)}`,
    Object.entries(bySpell).map(([k, v]) => `${k} ${Math.round(mean(v))}`).join(' '))
}
