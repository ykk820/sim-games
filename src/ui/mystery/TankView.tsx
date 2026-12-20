import { useEffect, useRef, useState } from 'react'
import type { World } from '../../sim/eco/types'
import { drawTank } from '../eco/drawTank'
import { TankLegend } from '../eco/TankLegend'

const TICKS_PER_SECOND = 10

/** 播放一回合的 frames；播完呼叫 onEnd 一次。 */
export function TankView({ frames, onEnd }: { frames: World[]; onEnd: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const time = useRef(0)
  const ended = useRef(false)
  const end = useRef(onEnd)
  const [speed, setSpeed] = useState(1)
  const [shown, setShown] = useState(0)
  const last = frames.length - 1
  useEffect(() => { end.current = onEnd })

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0, before = performance.now()
    const loop = (now: number) => {
      const passed = Math.max(0, Math.min(now - before, 100)) / 1000
      before = now
      time.current = speed === Infinity ? last : Math.min(last, time.current + passed * TICKS_PER_SECOND * speed)
      drawTank(ctx, frames, time.current, { sway: still ? 0 : now / 1000 })
      setShown(Math.floor(time.current))
      if (time.current < last) frame = requestAnimationFrame(loop)
      else if (!ended.current) { ended.current = true; end.current() }
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [frames, speed, last])

  return (
    <>
      <div className="controls">
        <div className="speeds" role="group" aria-label="播放速度">
          {[1, 3, 8].map((s) => <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>)}
          <button aria-pressed={speed === Infinity} onClick={() => setSpeed(Infinity)}>跳到最後</button>
        </div>
        <span className="tick">{shown}／{last} tick</span>
      </div>
      <canvas ref={ref} className="tank" role="img" aria-label="生態缸，切成 3 × 2 區" />
      <TankLegend invaders />
    </>
  )
}
