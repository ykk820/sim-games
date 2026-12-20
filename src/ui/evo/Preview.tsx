import { useEffect, useRef } from 'react'
import type { Species } from '../../sim/evo/types'
import { drawCreature } from './creature'

export function Preview({ species, width, height, scale }: {
  species: Species; width: number; height: number; scale: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const dpr = devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      const pace = t / 1000 * (1 + species.dna.speed * 0.8)
      drawCreature(ctx, species, width * 0.56, height / 2 + (still ? 0 : Math.sin(pace) * scale * 0.08),
        1, 0, scale, still ? 0 : Math.sin(pace * 2), !still && t % 3400 < 140)
      if (!still) frame = requestAnimationFrame(draw)
    }
    draw(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [species, width, height, scale])
  return <canvas ref={ref} style={{ width, height }} role="img" aria-label={`${species.name || '你的物種'}的樣子`} />
}
