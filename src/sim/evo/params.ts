/** 所有平衡數值都在這裡，除錯頁（#/debug）可以即時拉。 */
export const DEFAULT_PARAMS = {
  ticks: 5000,
  world: 120,
  startCount: 20,
  startEnergy: 40,
  /** 每 tick 長出的植物 = 基本 + 每位玩家，人多時食物才夠分 */
  plantRate: 3,
  plantPerPlayer: 1,
  plantMax: 400,
  plantStart: 400,
  plantEnergy: 10,
  /** 每點速度每 tick 走多遠 */
  moveScale: 0.11,
  visionBase: 0,
  visionScale: 1.8,
  /** 每 tick 耗能 = 基本 + 速度² + 體型 + 視野 */
  costBase: 0.08,
  costSpeed: 0.003,
  costSize: 0.025,
  costVision: 0.001,
  /** 吸收率 = 基本 + 每點代謝效率 */
  effBase: 0.4,
  effScale: 0.1,
  /** 體型要大幾倍才吃得掉 */
  eatRatio: 1.3,
  /** 獵物的能量（身體 + 身上存的一部分） */
  meatPerSize: 4,
  meatStored: 0.6,
  /** 純掠食者專吃肉，拿到的能量加成；平常耗能也比較省 */
  predatorMeat: 2,
  predatorUpkeep: 0.2,
  /** 兩者都做的吃植物、吃肉都打折 */
  omnivorePenalty: 0.8,
  /** 繁殖門檻 = (基本 + 每點繁殖門檻) × 體型係數 */
  reproBase: 10,
  reproScale: 4,
  reproSizeScale: 0.1,
  /** 每次生產固定浪費掉的能量，生太勤會虧 */
  birthCost: 5,
  /** 行為規則：能量低於／高於繁殖門檻的幾成算餓、算飽；附近幾格內有幾隻同隊算太擠 */
  ruleHungry: 0.3,
  ruleFull: 0.7,
  ruleCrowdRange: 8,
  ruleCrowd: 5,
  /** 每次突變最多搬動幾點 */
  mutation: 0.5,
}
export type EvoParams = typeof DEFAULT_PARAMS
