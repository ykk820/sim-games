import { type MouseEvent, useEffect, useRef } from 'react'
import { ECO_PARAMS } from '../../sim/eco/params'
import type { CoupleWorld } from '../../sim/couple/game'
import { drawTank } from '../eco/drawTank'
import { drawFog, drawGraves, drawUnlocked } from './decor'

const TICKS_PER_SECOND = 12

export interface Look {
  /** 有名字的動物 */
  tags: ReadonlyMap<number, string>
  /** 最長連續天數，決定有哪些裝飾 */
  longest: number
  fog: number
}

/** 先重播 frames，播完停在現在，動物輕輕晃。有新的 tick 進來就接著播。hold：直接停在現在，方便點選。 */
export function TankCanvas({ frames, replay, look, hold, onPick }: {
  frames: readonly CoupleWorld[]; replay: number; look: Look; hold: boolean; onPick: (cell: number) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const tick = useRef(0)
  const latest = useRef({ frames, look, hold })
  useEffect(() => { latest.current = { frames, look, hold } }, [frames, look, hold])
  useEffect(() => { tick.current = latest.current.frames[0].tick }, [replay])

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, before = performance.now()
    const loop = (now: number) => {
      const passed = Math.max(0, Math.min(now - before, 100)) / 1000
      before = now
      const { frames: list, look: l, hold: held } = latest.current
      const still = reduced.matches
      const first = list[0].tick, last = first + list.length - 1
      tick.current = still || held ? last : Math.max(first, Math.min(last, tick.current + passed * TICKS_PER_SECOND))
      const seconds = still ? 0 : now / 1000
      const at = tick.current - first
      drawTank(ctx, list, at, {
        sway: held ? 0 : seconds, wither: l.fog, tags: l.tags,
        under: (c) => { drawUnlocked(c, l.longest, seconds); drawGraves(c, list[Math.floor(at)]) },
        over: (c) => drawFog(c, l.fog),
      })
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  const pick = (e: MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = Math.min(ECO_PARAMS.width - 1, Math.floor(((e.clientX - box.left) / box.width) * ECO_PARAMS.width))
    const y = Math.min(ECO_PARAMS.height - 1, Math.floor(((e.clientY - box.top) / box.height) * ECO_PARAMS.height))
    onPick(Math.max(0, y) * ECO_PARAMS.width + Math.max(0, x))
  }
  return <canvas ref={ref} className="tank" role="img" onClick={pick} aria-label="你們的生態缸，數量、名字和墓碑也寫在旁邊" />
}
