import { ECO_PARAMS, type EcoParams } from '../eco/params'

/** 這個缸要活好幾個月，所以突變小一點，草食動物也不會被吃到一隻不剩。 */
export const COUPLE_ECO: EcoParams = { ...ECO_PARAMS, mutation: 0.02, preyRefuge: 20 }

export const DAY = 1440

/** 同時最多幾隻有名字的動物，太多會影響生態 */
export const MAX_PETS = 5

export const CARE_PARAMS = {
  /** 調光照、調水溫維持幾 tick */
  weatherTicks: DAY,
  lightUp: 1.9,
  lightDown: 0.6,
  heatUp: 1.6,
  heatDown: 0.65,
  /** 下雨冒出幾株植物；放晴曬乾幾成 */
  rainPlants: 120,
  sunDry: 0.25,
  feedPlants: 60,
  releaseGrazers: 14,
  releaseHunters: 4,
  moveCount: 10,
  /** 每種天氣持續幾天 */
  spellDays: 2,
  gloomGrowth: 0.5,
  glareGrowth: 1.7,
  muggyUpkeep: 1.5,
  chillUpkeep: 0.6,
}
export type CareParams = typeof CARE_PARAMS
