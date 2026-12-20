import { expect, it } from 'vitest'
import { addCare, advance, mergeTanks, startTank, type Tank } from '../../sim/couple/game'
import { DAY } from '../../sim/couple/params'
import { openPhoto } from './album'
import { catchUp, REPLAY } from './catchUp'

const tank: Tank = { seed: 9, created: 29_960_000, offset: 600, names: ['小魚', '阿草'], log: [], pets: [], notes: {} }
const go = (t: Tank, target: number, recent = [] as never[] | Awaited<ReturnType<typeof run>>['recent'], saved = recent) =>
  run(t, target, recent, saved)
async function run(t: Tank, target: number, recent: Parameters<typeof catchUp>[2], saved: Parameters<typeof catchUp>[3]) {
  return (await catchUp(t, target, recent, saved, () => {}, () => false))!
}

it('接著跑、從存檔跑、收到舊操作後重跑，都跟從頭跑一樣', async () => {
  const mine = addCare(tank, DAY + 50, 2, '')
  const first = await go(mine, DAY * 2 + 10)
  expect(first.recent).toHaveLength(REPLAY + 1)

  // 對方兩天前就照顧過，今天才收到連結
  const merged = mergeTanks(mine, addCare(tank, DAY + 300, 8, ''))
  let w = startTank(tank.seed)
  for (let i = 0; i < DAY * 2 + 200; i++) w = advance(w, merged)

  const scratch = await go(merged, DAY * 2 + 200)
  const resumed = await run(merged, DAY * 2 + 200, first.recent, JSON.parse(JSON.stringify(first.marks)))
  expect(scratch.recent.at(-1)!.world).toEqual(w)
  expect(resumed.recent.at(-1)!.world).toEqual(w)
  // 只需要從第一天半夜重跑
  expect(resumed.ran).toBe(DAY + 200)
  expect((await run(merged, DAY * 2 + 201, resumed.recent, [])).ran).toBe(1)
})

it('每個半夜拍一張，照片還原後跟當時一樣', async () => {
  const { photos } = await go(tank, DAY * 3)
  // 600 分鐘時建立，所以三天內過了三次半夜
  expect(Object.keys(photos)).toEqual(['1', '2', '3'])
  let w = startTank(tank.seed)
  while (w.tick - 300 < DAY - 600) w = advance(w, tank)
  const back = openPhoto(photos[1])!
  expect(back.plants.map((v) => v > 0)).toEqual(w.plants.map((v) => v > 0))
  const spots = (l: readonly { kind: string; cell: number }[]) => l.map((c) => `${c.kind}${c.cell}`).sort()
  expect(spots(back.critters)).toEqual(spots(w.critters))
  expect(photos[1].length).toBeLessThan(1000)
  expect(openPhoto('壞掉')).toBeNull()
})
