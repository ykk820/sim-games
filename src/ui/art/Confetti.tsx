import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const LIFE = 3.2

/** 分出勝負時撒一次彩帶，撒完就停。 */
export function Confetti({ colors }: { colors: readonly string[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const palette = useRef(colors)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const w = canvas.width = innerWidth, h = canvas.height = innerHeight
    const bits = Array.from({ length: 130 }, (_, i) => ({
      x: i % 2 ? 0 : w, y: h * 0.75, vx: (i % 2 ? 1 : -1) * (0.15 + Math.random() * 0.75) * Math.min(w, 1100), vy: -(0.7 + Math.random() * 0.8) * h,
      size: 7 + Math.random() * 8, spin: (Math.random() - 0.5) * 14, color: palette.current[i % palette.current.length], round: i % 3 === 0,
    }))
    const begin = performance.now()
    let frame = 0
    const loop = (now: number) => {
      const t = Math.max(0, now - begin) / 1000
      ctx.clearRect(0, 0, w, h)
      if (t > LIFE) return
      ctx.globalAlpha = Math.min(1, (LIFE - t) * 1.5)
      for (const b of bits) {
        const slow = (1 - Math.exp(-1.6 * t)) / 1.6
        ctx.save()
        ctx.translate(b.x + b.vx * slow, b.y + b.vy * slow + h * 0.32 * t * t)
        ctx.rotate(b.spin * t)
        ctx.fillStyle = b.color
        if (b.round) { ctx.beginPath(); ctx.arc(0, 0, b.size / 2, 0, Math.PI * 2); ctx.fill() }
        else ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2)
        ctx.restore()
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])
  // 掛在 body 底下，才不會被外層的動畫和樣式影響
  return createPortal(<canvas ref={ref} className="confetti" aria-hidden="true" />, document.body)
}
