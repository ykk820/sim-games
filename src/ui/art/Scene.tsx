import { useEffect, useRef } from 'react'
import type { Species } from '../../sim/evo/types'
import { drawCreature } from '../evo/creature'
import { drawFace, drawSpeech } from './face'
import { drawBubble, drawFish, drawWeed, INK } from './fish'

export type GameKind = 'evo' | 'rumor' | 'mystery' | 'couple' | 'sandbox'
type Ctx = CanvasRenderingContext2D
type Painter = (ctx: Ctx, w: number, h: number, t: number) => void

const beast = (color: string, diet: Species['diet'], speed: number, size: number, vision: number) =>
  ({ color, diet, dna: { speed, size, vision, efficiency: 5, repro: 4 } })
const BEASTS = [
  { look: beast('#e76624', 'predator', 7, 9, 5), at: 0.5, lane: 0.5, pace: 0.085, scale: 15 },
  { look: beast('#338ced', 'pacifist', 5, 4, 9), at: 0.79, lane: 0.45, pace: 0.085, scale: 15 },
  { look: beast('#e24d8b', 'both', 3, 5, 6), at: 0.1, lane: 0.62, pace: -0.05, scale: 14 },
  { look: beast('#9887ef', 'pacifist', 9, 2, 5), at: 0.35, lane: 0.3, pace: -0.11, scale: 15 },
]

const evo: Painter = (ctx, w, h, t) => {
  ctx.fillStyle = '#bfe8f2'; ctx.fillRect(0, 0, w, h)
  for (const [color, base, size, shift] of [['#a5d977', 0.36, 0.1, 0], ['#8bcb5a', 0.62, 0.08, 2], ['#6fb646', 0.88, 0.05, 4]] as const) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, h * (base + Math.sin(x / 70 + shift) * size * 0.5))
    ctx.lineTo(w, h)
    ctx.fill()
  }
  for (let i = 0; i < w / 34; i++) drawWeed(ctx, i * 34 + 12, h * (0.5 + ((i * 37) % 45) / 100), 13, Math.sin(t * 1.5 + i) * 2, 0, i)
  for (const b of BEASTS) {
    const span = w + 160
    const x = ((((b.at * w + b.pace * t * 420) % span) + span) % span) - 80
    const hop = Math.abs(Math.sin(t * 4 + b.at * 9)) * 7
    const dir = Math.sign(b.pace)
    ctx.fillStyle = 'rgba(42,33,64,.16)'
    ctx.beginPath(); ctx.ellipse(x, b.lane * h + 32, 26, 6, 0, 0, Math.PI * 2); ctx.fill()
    drawCreature(ctx, b.look, x, b.lane * h - hop, dir, 0, b.scale, Math.sin(t * 9 + b.at * 5))
  }
}

const COLORS = ['#e24d8b', '#338ced', '#d28e05']
const rumor: Painter = (ctx, w, h, t) => {
  ctx.fillStyle = '#ffe9e2'; ctx.fillRect(0, 0, w, h)
  const gap = 66, cols = Math.max(3, Math.round(w / gap)), rows = Math.max(3, Math.round(h / gap))
  const at = (c: number, r: number) => [
    ((c + 0.5 + (r % 2 ? 0.22 : -0.22)) / cols) * w + Math.sin(c * 5 + r * 3) * 7, ((r + 0.5) / rows) * h + Math.cos(c * 3 + r * 7) * 7] as const
  // 每 7 秒換一則，從中間一圈一圈傳出去
  const lap = Math.floor(t / 7), age = t % 7
  const c0 = Math.floor(cols / 2), r0 = Math.floor(rows / 2)
  const when = (c: number, r: number) => 0.6 + Math.hypot(c - c0, r - r0) * 0.75
  ctx.strokeStyle = 'rgba(42,33,64,.16)'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (c + 1 < cols) { ctx.moveTo(...at(c, r)); ctx.lineTo(...at(c + 1, r)) }
    if (r + 1 < rows) { ctx.moveTo(...at(c, r)); ctx.lineTo(...at(c, r + 1)) }
  }
  ctx.stroke()
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [x, y] = at(c, r)
    const since = age - when(c, r)
    const stubborn = (c * 7 + r * 5 + lap) % 6 === 0
    const pop = since > 0 && since < 0.35 ? 1 + Math.sin((since / 0.35) * Math.PI) * 0.35 : 1
    const size = (17 + ((c * 5 + r * 3) % 3) * 3) * pop
    drawFace(ctx, x, y, size, since < 0 ? 'asleep' : stubborn ? 'doubt' : 'believe', since >= 0 && !stubborn ? [COLORS[lap % 3]] : [])
    if (since > 0.15 && since < 1.3 && !stubborn) drawSpeech(ctx, x + size * 0.9, y - size * 1.1 - since * 5, 8, COLORS[lap % 3])
  }
}

function water(ctx: Ctx, w: number, h: number, top: string, bottom: string, sand: string) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, top); g.addColorStop(1, bottom)
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = sand
  ctx.beginPath(); ctx.moveTo(0, h)
  for (let x = 0; x <= w + 10; x += 10) ctx.lineTo(x, h - 24 + Math.sin(x / 45) * 6)
  ctx.lineTo(w, h); ctx.fill()
}
function rising(ctx: Ctx, w: number, h: number, t: number) {
  for (let i = 0; i < w / 45; i++) {
    const p = (t * (0.07 + (i % 3) * 0.03) + i * 0.37) % 1
    drawBubble(ctx, ((i * 97) % 100) / 100 * w + Math.sin(t + i) * 5, h * (1 - p), 3 + (i % 3) * 2)
  }
}

const mystery: Painter = (ctx, w, h, t) => {
  water(ctx, w, h, '#17657a', '#0b3949', '#335c5c')
  // 探照燈跟著可疑的那一條
  const sx = w / 2 + Math.sin(t * 0.5) * w * 0.28, sy = h * 0.47 + Math.sin(t * 1.1) * 10
  ctx.fillStyle = 'rgba(255,226,130,.28)'
  ctx.beginPath(); ctx.moveTo(w / 2 - 9, -10); ctx.lineTo(sx - 56, sy + 34); ctx.lineTo(sx + 56, sy + 34); ctx.lineTo(w / 2 + 9, -10); ctx.fill()
  ctx.beginPath(); ctx.ellipse(sx, sy + 34, 56, 13, 0, 0, Math.PI * 2); ctx.fill()
  for (let i = 0; i < w / 26; i++) drawWeed(ctx, i * 26 + 8, h - 34, 26, Math.sin(t * 1.2 + i) * 4, 0.15, i)
  for (let i = 0; i < Math.max(3, w / 90); i++) {
    const dir = i % 2 ? 1 : -1, span = w + 80
    const x = ((((i * 131 + dir * t * (16 + i * 2)) % span) + span) % span) - 40
    drawFish(ctx, i % 3 === 2 ? 'hunter' : 'grazer', x, h * (0.17 + (i % 3) * 0.14 + (i % 2) * 0.36), 12, dir, t * 7 + i)
  }
  const face = Math.cos(t * 0.5) >= 0 ? 1 : -1
  drawFish(ctx, 'grazer', sx, sy, 24, face, t * 8)
  // 小偷眼罩
  ctx.save()
  ctx.translate(sx, sy); ctx.scale(face, 1)
  ctx.fillStyle = INK
  ctx.beginPath(); ctx.roundRect(-4, -13, 32, 15, 7); ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.beginPath(); ctx.ellipse(14, -5.5, 6, 4.4, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = INK
  ctx.beginPath(); ctx.arc(14 + Math.sin(t * 2.3) * 3, -5.5, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  rising(ctx, w, h, t)
}

export function drawHeart(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y + r)
  ctx.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.4)
  ctx.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r)
  ctx.fill()
}

const couple: Painter = (ctx, w, h, t) => {
  water(ctx, w, h, '#dceeff', '#b9a7f2', '#f6dcae')
  for (let i = 0; i < w / 24; i++) if (Math.abs(i * 24 - w / 2) > 50) drawWeed(ctx, i * 24 + 8, h - 34, 24, Math.sin(t * 1.1 + i) * 4, 0, i)
  const near = 33 + Math.sin(t * 0.9) * 9, y = h * 0.46
  drawFish(ctx, 'grazer', w / 2 - near, y + Math.sin(t * 1.6) * 6, 22, 1, t * 6)
  drawFish(ctx, 'hunter', w / 2 + near + 8, y + Math.sin(t * 1.6 + 1) * 6, 20, -1, t * 6)
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.22 + i / 4) % 1
    ctx.globalAlpha = Math.min(1, (1 - p) * 2)
    drawHeart(ctx, w / 2 + Math.sin(t * 1.4 + i * 2) * 13, y - 22 - p * h * 0.42, 5 + p * 7, '#e24d8b')
  }
  ctx.globalAlpha = 1
  rising(ctx, w, h, t)
}

const DROPS = ['grazer', 'weed', 'hunter', 'invader', 'grazer', 'weed'] as const
const sandbox: Painter = (ctx, w, h, t) => {
  water(ctx, w, h, '#c9f0fb', '#7cc9e8', '#f6dcae')
  for (let i = 0; i < w / 30; i++) drawWeed(ctx, i * 30 + 10, h - 34, 24, Math.sin(t * 1.1 + i) * 4, 0, i)
  // 各種東西一直從上面掉進來
  DROPS.forEach((kind, i) => {
    const p = (t * 0.13 + i / DROPS.length) % 1
    const x = w * (0.16 + ((i * 41) % 70) / 100) + Math.sin(t * 1.3 + i * 2) * 10
    const y = -30 + p * (h + 60)
    if (kind === 'weed') drawWeed(ctx, x, y, 26, Math.sin(t * 2 + i) * 5, 0, i)
    else drawFish(ctx, kind, x, y, kind === 'hunter' ? 20 : 16, i % 2 ? 1 : -1, t * 8 + i)
  })
  // 偶爾打雷
  const flash = t % 5
  if (flash < 0.35) {
    const x = w * (0.3 + (Math.floor(t / 5) % 3) * 0.2)
    ctx.lineJoin = 'round'
    for (const [color, width] of [[INK, 11], ['#ffd93b', 6]] as const) {
      ctx.strokeStyle = color; ctx.lineWidth = width
      ctx.beginPath()
      for (let k = 0; k <= 5; k++) ctx.lineTo(x + (k % 2 ? 12 : -12), k * h * 0.13)
      ctx.stroke()
    }
  }
  rising(ctx, w, h, t)
}

const PAINT: Record<GameKind, Painter> = { evo, rumor, mystery, couple, sandbox }

/** 每款遊戲的小動畫。純裝飾，螢幕報讀器會略過。 */
export function Scene({ kind, className = 'scene' }: { kind: GameKind; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0, visible = true
    const paint = (now: number) => {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1)
      if (w && h) {
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
        }
        // 窄的罐子縮小一點，主角才不會被貼紙蓋住
        const zoom = w < 220 ? 0.75 : 1
        ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0)
        PAINT[kind](ctx, w / zoom, h / zoom, still ? 3 : now / 1000)
      }
      if (!still && visible) frame = requestAnimationFrame(paint)
    }
    const start = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paint) }
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start() })
    const resized = new ResizeObserver(start)
    seen.observe(canvas)
    resized.observe(canvas)
    return () => { cancelAnimationFrame(frame); seen.disconnect(); resized.disconnect() }
  }, [kind])
  return <canvas ref={ref} className={className} aria-hidden="true" />
}
