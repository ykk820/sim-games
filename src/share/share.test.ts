import { expect, it } from 'vitest'
import { decodePayload, encodePayload } from './codec'
import { mergeLogs } from './mergeLog'

it('壓縮後可以還原，壞掉的碼回傳 null', () => {
  const data = { 名稱: '小圓🐟', n: [1, 2.5, null] }
  expect(decodePayload(encodePayload(data))).toEqual(data)
  expect(decodePayload('!!!')).toBeNull()
  expect(decodePayload('')).toBeNull()
})

it('合併紀錄：取聯集、按 tick 排序、算出從哪裡重跑', () => {
  const a = { id: 'a', tick: 10 }, b = { id: 'b', tick: 20 }, c = { id: 'c', tick: 15 }
  expect(mergeLogs([a, b], [a, c])).toEqual({ log: [a, c, b], rerunFrom: 15 })
  expect(mergeLogs([a, c], [a, b]).log).toEqual(mergeLogs([a, b], [a, c]).log)
  expect(mergeLogs([a, b], [a])).toEqual({ log: [a, b], rerunFrom: null })
})

it('同 id 內容不同時，兩邊合併出同一個結果', () => {
  const x = { id: 'a', tick: 10, note: 'x' }, y = { id: 'a', tick: 5, note: 'y' }
  expect(mergeLogs([x], [y]).log).toEqual(mergeLogs([y], [x]).log)
})
