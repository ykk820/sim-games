import type { Card, Role } from '../../sim/mystery/game'

export const CARD_INFO: Record<Card, { name: string; good: string; dark: string; darkText: string }> = {
  feed: { name: '撒飼料', good: '這區長出植物', dark: '有毒飼料', darkText: '吃到的動物過一陣子會倒下，吃牠的也會中毒' },
  water: { name: '換水', good: '這區動物恢復能量', dark: '污水', darkText: '這區植物停止生長，會拖到後面的回合' },
  release: { name: '放生', good: '放 3 隻草食動物', dark: '入侵種', darkText: '一開始像草食動物，之後見什麼吃什麼' },
  heat: { name: '調溫', good: '這區動物耗能變低', dark: '亂調溫', darkText: '這區動物耗能暴增，會拖到後面的回合' },
}

export const ROLE_INFO: Record<Role, { name: string; goal: string }> = {
  guardian: { name: '守護者', goal: '投票趕走所有破壞者，或讓缸子撐過 6 回合。' },
  researcher: { name: '研究員', goal: '你跟守護者同一隊。每回合可以化驗一筆行動，看它有沒有害。' },
  saboteur: { name: '破壞者', goal: '偷偷下黑手，讓生態指數掉到 40 以下，別被趕走。' },
}
