/** 生態缸的平衡數值，推理遊戲、情侶生態缸和沙盒缸共用。 */
export const ECO_PARAMS = {
  width: 40,
  height: 30,
  startPlants: 430,
  startGrazers: 110,
  startHunters: 14,
  /** 每株植物每 tick 往旁邊長的機率；周圍 8 格超過 plantCrowd 株就停 */
  plantSpread: 0.03,
  plantCrowd: 5,
  /** 每 tick 隨機落下一顆種子的機率，避免整缸植物死光就回不來 */
  strayseed: 0.05,
  /** 屍體變養分：維持幾 tick、長得快幾倍 */
  nutrientTicks: 60,
  nutrientBoost: 3,
  /** 草食動物 */
  grazerUpkeep: 0.4,
  grazerBite: 4,
  /** 周圍少於幾株的草太稀疏，吃不到；草才不會被吃到絕種 */
  grazeMin: 3,
  grazerRepro: 22,
  /** 生完要隔幾 tick 才能再生（小孩也要等），決定族群恢復得多快 */
  grazerRest: 160,
  grazerMax: 30,
  grazerLife: 2500,
  grazerVision: 4,
  /** 看到多近的肉食動物會逃 */
  fearRange: 2,
  /** 肉食動物 */
  hunterUpkeep: 0.1,
  hunterGain: 0.7,
  hunterBody: 8,
  hunterRepro: 32,
  hunterRest: 320,
  hunterMax: 40,
  /** 能量低於這個才會去獵食，吃飽就不追 */
  hunterHungry: 25,
  hunterLife: 3500,
  hunterVision: 7,
  /** 草食動物剩這麼少時就很難抓到；0 是沒有保護，可能被吃到絕種 */
  preyRefuge: 0,
  /** 這個距離內有幾隻同類就不生 */
  grazerCrowdRange: 5,
  grazerCrowd: 2,
  hunterCrowdRange: 10,
  hunterCrowd: 1,
  /** 入侵種：連肉食動物也吃，吃得兇、生得快 */
  invaderUpkeep: 0.15,
  invaderRepro: 18,
  invaderRest: 200,
  invaderCrowd: 2,
  /** 不適應這裡的環境，活不久 */
  invaderLife: 250,
  /** 有名字的動物不會被獵食，壽命是平常的幾倍 */
  petLife: 6,
  mutation: 0.08,
  /** 生態指數的權重：植物本來就比較多，要先換算成差不多的份量 */
  plantWeight: 0.4,
  hunterWeight: 4,
}
export type EcoParams = typeof ECO_PARAMS
