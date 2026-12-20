import { expect, it } from 'vitest'
import { mulberry32 } from '../rng'
import { decodeGame, encodeGame, packRumor, randomRumor, unpackRumor } from './codes'
import { createCommunity } from './community'
import { cleanText, rumorText, TEXT_MAX } from './text'

const community = createCommunity(9)
const rng = mulberry32(2)
const rumors = ['甲', '乙'].map((n) => randomRumor(rng, community, n))

it('自己打的謠言可以存進連結，現成的句子也還能用', () => {
  const own = { ...rumors[0], text: '圖書館的椅子晚上會自己走路' }
  const back = decodeGame(encodeGame({ community, rumors: [own, rumors[1]], turns: {} }))
  expect(back.ok && back.rumors).toEqual([own, rumors[1]])
  expect(rumorText(own.text)).toBe(own.text)
  expect(rumorText(rumors[1].text).length).toBeGreaterThan(5)
})

it('擋掉空的、太長的和有控制字元的', () => {
  const read = (text: unknown) => unpackRumor(packRumor({ ...rumors[0], text: text as string }), community)
  for (const bad of ['', ' 空白', 'a\u0000b', '字'.repeat(TEXT_MAX + 1), 5, null]) expect(read(bad)).toBeNull()
  expect(read('字'.repeat(TEXT_MAX))).not.toBeNull()
  expect(cleanText(`  ${'字'.repeat(60)}`)).toHaveLength(TEXT_MAX)
})
