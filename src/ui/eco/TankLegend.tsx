import { useEffect, useRef } from 'react'
import type { Look } from '../../sim/eco/types'
import { drawFish, drawWeed } from '../art/fish'

function Sample({ look }: { look: Look | 'plant' }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.clearRect(0, 0, 34, 26)
    if (look === 'plant') drawWeed(ctx, 17, 13, 20, 0)
    else drawFish(ctx, look, 18, 14, look === 'invader' ? 7 : 8)
  }, [look])
  return <canvas ref={ref} width={68} height={52} aria-hidden="true" />
}

export function TankLegend({ invaders = false }: { invaders?: boolean }) {
  return (
    <p className="legend">
      <span><Sample look="plant" />植物</span>
      <span><Sample look="grazer" />草食動物</span>
      <span><Sample look="hunter" />肉食動物</span>
      {invaders && <span><Sample look="invader" />入侵種</span>}
      <span><b>×</b> 倒下</span>
    </p>
  )
}
