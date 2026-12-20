import { advance, type CoupleWorld, dayOf, historyKey, startTank, type Tank, tankTick } from '../../sim/couple/game'
import { DAY } from '../../sim/couple/params'
import { type Album, takePhoto } from './album'
import type { Mark } from './save'

/** 打開時重播最近幾個 tick */
export const REPLAY = 90
const KEEP_DAYS = 8
const SLICE_MS = 30

export interface CaughtUp {
  /** 最近 REPLAY 個 tick，最後一個就是現在 */
  recent: Mark[]
  /** 要存起來的：最近幾天的半夜，加上 recent 的第一個 */
  marks: Mark[]
  /** 這次跑過的每個半夜各一張 */
  photos: Album
  ran: number
}

/**
 * 從手上還能用的世界接著跑到 target。分段跑，畫面才不會卡住。
 * stop() 變成 true 就放棄，回傳 null。
 */
export async function catchUp(
  t: Tank, target: number, recent: readonly Mark[], saved: readonly Mark[],
  onProgress: (done: number) => void, stop: () => boolean,
): Promise<CaughtUp | null> {
  const usable = (m: Mark) => tankTick(m.world) <= target && historyKey(t, tankTick(m.world)) === m.key
  let frames = recent.filter(usable).map((m) => m.world)
  const days = new Map(saved.filter(usable).map((m) => [tankTick(m.world), m.world]))
  if (frames.length === 0) {
    const before = [...days.keys()].filter((tick) => tick <= Math.max(0, target - REPLAY))
    frames = [before.length ? days.get(Math.max(...before))! : startTank(t.seed)]
  }
  let w = frames[frames.length - 1]
  const from = tankTick(w)
  const photos: Album = {}
  let pause = performance.now() + SLICE_MS
  while (tankTick(w) < target) {
    w = advance(w, t)
    frames.push(w)
    if (frames.length > 2 * REPLAY) frames = frames.slice(-REPLAY)
    if (tankTick(w) % DAY === 0) days.set(tankTick(w), w)
    if ((tankTick(w) + t.offset) % DAY === 0) photos[dayOf(t, tankTick(w))] = takePhoto(w)
    if (performance.now() > pause) {
      onProgress((tankTick(w) - from) / (target - from))
      await new Promise((r) => setTimeout(r))
      if (stop()) return null
      pause = performance.now() + SLICE_MS
    }
  }
  frames = frames.slice(-REPLAY - 1)
  const mark = (world: CoupleWorld): Mark => ({ world, key: historyKey(t, tankTick(world)) })
  const midnights = [...days].filter(([tick]) => tick % DAY === 0).sort(([a], [b]) => a - b).slice(-KEEP_DAYS).map(([, world]) => world)
  return { recent: frames.map(mark), marks: [...midnights, frames[0]].map(mark), photos, ran: target - from }
}
