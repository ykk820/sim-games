import { REGIONS } from '../../sim/eco/types'
import type { Care, Spell, Who } from '../../sim/couple/game'

export const ROLES: Record<Who, { name: string; text: string }> = {
  0: { name: '天氣師', text: '管光照、下雨和水溫，但不能餵食或放生。' },
  1: { name: '園丁', text: '撒食物、放生、幫動物搬家，但不能改環境。' },
}

export const SPELL_TEXT: Record<Spell, string> = {
  calm: '天氣平穩',
  gloom: '陰天，植物長得慢',
  glare: '大太陽，植物長得特別快',
  muggy: '悶熱，動物餓得快',
  chill: '寒流，動物餓得慢',
}

const ANIMAL = { grazer: '草食動物', hunter: '肉食動物' }

export function careText(c: Care): string {
  switch (c.type) {
    case 'light': return c.up ? '把光照調亮' : '把光照調暗'
    case 'sky': return c.rain ? '下了一場雨' : '放晴'
    case 'heat': return c.up ? '把水溫調高' : '把水溫調低'
    case 'feed': return `在${REGIONS[c.region]}撒食物`
    case 'release': return `在${REGIONS[c.region]}放生${ANIMAL[c.kind]}`
    case 'move': return `把${REGIONS[c.from]}的動物搬到${REGIONS[c.to]}`
  }
}
