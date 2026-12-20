/** 所有平衡數值都在這裡。改了就把 codes.ts 的 RUMOR_VERSION 加 1。 */
export const RUMOR_PARAMS = {
  people: 300,
  rounds: 10,
  /** 小世界：每人先連左右各幾個，再有多少機率改連別人 */
  wsSide: 3,
  wsRewire: 0.1,
  /** 無尺度：每個新人連幾個舊人 */
  baLinks: 3,
  /** 興趣跟某個朋友一樣的機率，所以興趣會一群一群的 */
  homophily: 0.65,
  attention: 2,
  /** 相信的人每回合對每個鄰居講的機率 = 轉傳率 × 這個 × 煽動性加成 */
  shareScale: 0.65,
  inflamePerPoint: 0.14,
  /** 聽到後相信的機率 = 輕信度 × (基本 + 可信度) × 標籤 */
  believeBase: 0.6,
  crediblePerPoint: 0.14,
  /** 可信度每點讓傳播慢多少 */
  credibleSlow: 0.045,
  tagMatch: 1.5,
  tagMiss: 0.8,
  /** 聽過但不信的人，再聽到時比較難說服 */
  secondChance: 0.5,
  /** 已經相信 2 則時，擠掉舊謠言的機率 */
  displace: 0.2,
  /** 每回合忘記的機率，黏著度每點降多少 */
  forget: 0.24,
  stickPerPoint: 0.04,
  /** 黏著度在開局幾回合會拖慢傳播 */
  slowRounds: 3,
  stickSlow: 0.03,
  /** 加碼：那個人這回合轉傳的機率變幾倍 */
  boostShare: 2,
  /** 闢謠：那個人和最多幾個朋友，各有多少機率免疫；煽動性每點讓已經相信的人更容易清醒 */
  debunkReach: 10,
  debunkChance: 0.5,
  debunkInflame: 0.06,
  /** 換主題時，已經相信的人流失的機率 */
  switchLoss: 0.2,
}
export type RumorParams = typeof RUMOR_PARAMS
