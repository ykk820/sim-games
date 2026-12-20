/** 全部是虛構的系所和角色，避免變成真的在八卦同學。只能往後加，不能改順序，舊連結才不會變。 */
export const DEPARTMENTS = ['睡眠工程系', '恐龍飼養系', '泡麵科學系', '時光旅行系', '外星語文系', '貓咪管理系', '拖延學系', '隱形技術系']
export const CHARACTERS = ['迷糊教授', '隱形學長', '圓滾滾助教', '蒙面系主任', '機器人工友', '萬年大五生', '會飛的學姊', '三頭身院長']
export const FACTS = [
  '是三隻貓疊起來假扮的', '把期末考卷拿去包蔥油餅', '偷偷在頂樓養了一隻暴龍', '每天靠喝珍奶光合作用',
  '已經連續睡了四年', '其實是從 3024 年來補學分的', '用念力讓停車場永遠客滿', '把校長的假髮當抹布',
  '發明了會自己逃走的作業', '跟學校的鴿子簽了祕密協議',
]
export const TEMPLATES = [DEPARTMENTS, CHARACTERS, FACTS] as const

export const TEXT_MAX = 40
/** 自己打的謠言：拿掉控制字元和前後空白，最多 40 個字。 */
export const cleanText = (text: string) => [...text.replace(/\p{C}/gu, '').trim()].slice(0, TEXT_MAX).join('').trim()

export type RumorText = readonly [number, number, number] | string

export const rumorText = (text: RumorText) => (typeof text === 'string' ? text : fill(text))
const fill = ([d, c, f]: readonly [number, number, number]) =>
  `${DEPARTMENTS[d]}的${CHARACTERS[c]}${FACTS[f].startsWith('其實') ? '' : '其實'}${FACTS[f]}`
