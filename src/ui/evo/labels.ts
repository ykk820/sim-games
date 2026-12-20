import type { MapId } from '../../sim/evo/maps'
import type { Power } from '../../sim/evo/powers'
import type { RunCard } from '../../sim/evo/run'
import type { IconName } from '../art/Icon'
import type { Diet, Gene, Rule, Species, Then, When } from '../../sim/evo/types'
import { PALETTE } from '../palette'

export const GENE_INFO: Record<Gene, { name: string; good: string; cost: string }> = {
  speed: { name: '速度', good: '找食物、追獵物、逃跑都更快', cost: '耗能跟速度平方成正比' },
  size: { name: '體型', good: '是對方 1.3 倍大就能吃掉對方', cost: '更耗能，繁殖也更貴' },
  vision: { name: '視野', good: '看得到更遠的食物和敵人', cost: '耗能小幅增加' },
  efficiency: { name: '代謝效率', good: '同樣的食物拿到更多能量', cost: '只佔點數' },
  repro: { name: '繁殖門檻', good: '高：生得慢但小孩強', cost: '低：生得快但小孩弱' },
}

export const DIET_INFO: Record<Diet, { name: string; text: string }> = {
  predator: { name: '掠食者', text: '只吃比自己小的別隊。平常很省能量，但獵物吃光就會餓死。' },
  pacifist: { name: '和平主義', text: '只吃植物，吸收率最好。' },
  both: { name: '兩者都做', text: '植物和肉都吃，但吸收率打八折。' },
}

export const WHEN_INFO: Record<When, string> = {
  hungry: '能量不到繁殖所需的 30%', full: '能量超過繁殖所需的 70%', danger: '看到能吃掉自己的', crowded: '身邊有 5 隻以上同伴',
}
export const THEN_INFO: Record<Then, string> = {
  food: '只管找食物，不逃', hunt: '追最近的獵物', flee: '逃跑', spread: '離同伴遠一點', rest: '停下來省能量',
}
export const MAP_INFO: Record<MapId, { name: string; text: string; ground: readonly [string, string, string] }> = {
  meadow: { name: '草原', text: '什麼都剛剛好', ground: ['#dff3bd', '#cfeaa5', '#eaf8d2'] },
  desert: { name: '沙漠', text: '草很少，但一口抵一口半', ground: ['#f8e3b0', '#f1d491', '#fdf0cd'] },
  jungle: { name: '叢林', text: '到處都是草，擠到不行', ground: ['#b9e39a', '#a2d681', '#cdeeb3'] },
  ice: { name: '冰原', text: '光站著就很耗能量', ground: ['#dcf0fa', '#c5e4f3', '#f1fafe'] },
  island: { name: '小島', text: '地方只有三分之一，躲不掉', ground: ['#f6ecc9', '#d3eaa8', '#fbf6e2'] },
  swamp: { name: '怪沼澤', text: '突變快五倍，生出來都不太像', ground: ['#d6dfb4', '#c9c3dd', '#e4ead0'] },
}
export const POWER_INFO: Record<Power, { name: string; text: string; icon: IconName }> = {
  feast: { name: '撒草', text: '一大片草，誰都能吃', icon: 'feed' },
  bless: { name: '灌能量', text: '圈內自己人更快生小孩', icon: 'heart' },
  gust: { name: '吹風', text: '把圈內全部吹開', icon: 'gust' },
  bolt: { name: '落雷', text: '圈內全滅，包括自己人', icon: 'bolt' },
}
export const CARD_INFO: Record<RunCard, { name: string; text: string; icon: IconName }> = {
  points: { name: '長大', text: '多 3 點可以配', icon: 'plant' },
  herd: { name: '生力軍', text: '每關開場多 6 隻', icon: 'release' },
  mana: { name: '神力', text: '開場多 10 神力，恢復快 25%', icon: 'bolt' },
  rule: { name: '變聰明', text: '多一條行為規則', icon: 'debunk' },
  life: { name: '多一條命', text: '可以多輸一次', icon: 'heart' },
}
export const ruleText = (r: Rule) => `${WHEN_INFO[r.when]}，就${THEN_INFO[r.then]}`

/** 兩人選同一色時，後面的人換成還沒用到的顏色（只影響畫面，不影響模擬）。 */
export function displayColors(species: readonly Species[]): string[] {
  const used = new Set<string>()
  const wanted = new Set(species.map((s) => s.color))
  return species.map((s) => {
    const color = used.has(s.color)
      ? PALETTE.find((c) => !used.has(c) && !wanted.has(c)) ?? PALETTE.find((c) => !used.has(c)) ?? s.color
      : s.color
    used.add(color)
    return color
  })
}
