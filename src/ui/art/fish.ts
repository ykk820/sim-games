import type { Look } from '../../sim/eco/types'

type Ctx = CanvasRenderingContext2D

export const INK = '#2a2140'
const FIN = { grazer: '#1f6fca', hunter: '#b8430c', invader: '#b02163' }

export const LOOKS: Record<Look, string> = { grazer: '#338ced', hunter: '#e76624', invader: '#e24d8b' }

/** 生態缸裡的魚。face 是 1 朝右、-1 朝左；r 是身高的一半；beat 讓尾巴擺動。 */
export function drawFish(ctx: Ctx, look: Look, x: number, y: number, r: number, face = 1, beat = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(face, 1)
  const color = LOOKS[look]
  const long = look === 'grazer' ? 1.15 : look === 'hunter' ? 1.65 : 1.1
  const swish = Math.sin(beat) * r * 0.35
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = r * 0.32

  ctx.fillStyle = FIN[look]
  ctx.beginPath()
  ctx.moveTo(-r * long * 0.75, 0)
  ctx.lineTo(-r * long - r * 0.75, -r * 0.75 + swish)
  ctx.lineTo(-r * long - r * 0.4, swish)
  ctx.lineTo(-r * long - r * 0.75, r * 0.75 + swish)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  if (look === 'hunter') {
    ctx.beginPath()
    ctx.moveTo(r * 0.35, -r * 0.7); ctx.lineTo(-r * 0.55, -r * 1.5); ctx.lineTo(-r * 0.6, -r * 0.6)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
  }
  if (look === 'invader') {
    ctx.beginPath()
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, d = i % 2 ? 1.02 : 1.5
      ctx.lineTo(Math.cos(a) * r * d * long, Math.sin(a) * r * d)
    }
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
  }

  ctx.beginPath()
  if (look === 'hunter') {
    ctx.moveTo(r * long, r * 0.05)
    ctx.quadraticCurveTo(r * 0.5, -r * 1.05, -r * long * 0.9, 0)
    ctx.quadraticCurveTo(r * 0.4, r * 1.15, r * long, r * 0.05)
  } else ctx.ellipse(0, 0, r * long, r, 0, 0, Math.PI * 2)
  if (look !== 'invader') ctx.stroke()
  ctx.fillStyle = color
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,.38)'
  ctx.beginPath()
  ctx.ellipse(r * 0.1, r * 0.42, r * long * 0.6, r * 0.3, 0, 0, Math.PI * 2)
  ctx.fill()

  const ex = r * long * 0.45, ey = -r * 0.2
  ctx.fillStyle = '#fff'
  ctx.beginPath(); ctx.arc(ex, ey, r * 0.34, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = INK
  ctx.beginPath(); ctx.arc(ex + r * 0.08, ey, r * 0.2, 0, Math.PI * 2); ctx.fill()
  if (look !== 'grazer') {
    // 兇兇的眉毛
    ctx.strokeStyle = INK
    ctx.lineWidth = r * 0.16
    ctx.beginPath(); ctx.moveTo(ex - r * 0.35, ey - r * 0.46); ctx.lineTo(ex + r * 0.36, ey - r * 0.2); ctx.stroke()
  }
  ctx.restore()
}

/** 一叢水草，wither 0 是翠綠、1 是枯黃。 */
export function drawWeed(ctx: Ctx, x: number, y: number, size: number, lean: number, wither = 0, kind = 0) {
  const mix = (a: number, b: number) => Math.round(a + (b - a) * wither)
  ctx.lineCap = 'round'
  ctx.lineWidth = size * 0.2
  for (const [dx, h, dark] of kind % 3 === 0 ? [[-0.28, 0.6, 1], [0.3, 0.7, 1], [0, 1, 0]] : kind % 3 === 1 ? [[0.22, 0.65, 1], [-0.14, 0.95, 0]] : [[-0.25, 0.85, 0], [0.22, 0.6, 1]]) {
    ctx.strokeStyle = dark ? `rgb(${mix(38, 160)},${mix(148, 130)},${mix(96, 60)})` : `rgb(${mix(76, 196)},${mix(184, 164)},${mix(96, 78)})`
    ctx.beginPath()
    ctx.moveTo(x + dx * size * 0.5, y + size * 0.5)
    ctx.quadraticCurveTo(x + dx * size * 1.3, y, x + dx * size + lean, y + size * (0.5 - h))
    ctx.stroke()
  }
}

export function drawBubble(ctx: Ctx, x: number, y: number, r: number) {
  ctx.strokeStyle = 'rgba(255,255,255,.85)'
  ctx.lineWidth = Math.max(1, r * 0.22)
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,.8)'
  ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fill()
}
