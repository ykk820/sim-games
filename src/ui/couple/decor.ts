import { type CoupleWorld } from '../../sim/couple/game'
import { cellCenter, H, W } from '../eco/drawTank'

type Ctx = CanvasRenderingContext2D

function castle(ctx: Ctx) {
  ctx.fillStyle = '#6d6a86'
  const x = 64, base = H - 8
  ctx.fillRect(x, base - 70, 120, 70)
  ctx.fillRect(x - 16, base - 110, 38, 110)
  ctx.fillRect(x + 98, base - 110, 38, 110)
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 26 + i * 19, base - 82, 11, 12)
  ctx.fillStyle = '#8d5f78'
  for (const left of [x - 22, x + 92]) {
    ctx.beginPath()
    ctx.moveTo(left, base - 110); ctx.lineTo(left + 25, base - 152); ctx.lineTo(left + 50, base - 110)
    ctx.fill()
  }
  ctx.fillStyle = '#12201f'
  ctx.beginPath()
  ctx.arc(x + 60, base - 26, 17, Math.PI, 0)
  ctx.lineTo(x + 77, base); ctx.lineTo(x + 43, base)
  ctx.fill()
}

function coral(ctx: Ctx, seconds: number) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.shadowBlur = 14 + 8 * Math.sin(seconds * 0.9)
  const branch = (x: number, y: number, angle: number, length: number, depth: number) => {
    const x1 = x + Math.cos(angle) * length, y1 = y + Math.sin(angle) * length
    ctx.lineWidth = depth * 3
    ctx.beginPath()
    ctx.moveTo(x, y); ctx.lineTo(x1, y1)
    ctx.stroke()
    if (depth > 1) for (const turn of [-0.5, 0.45]) branch(x1, y1, angle + turn, length * 0.74, depth - 1)
  }
  for (const [x, color, size] of [[W - 90, '#7fe3d4', 46], [W - 180, '#f2a6e0', 34]] as const) {
    ctx.strokeStyle = ctx.shadowColor = color
    ctx.globalAlpha = 0.8
    branch(x, H - 6, -Math.PI / 2, size, 4)
  }
  ctx.restore()
}

function jellies(ctx: Ctx, seconds: number) {
  ctx.save()
  for (let i = 0; i < 3; i++) {
    const x = ((seconds * (9 + i * 3) + i * 370) % (W + 120)) - 60
    const y = 130 + i * 190 + Math.sin(seconds * 0.5 + i * 2) * 46
    const pulse = 1 + Math.sin(seconds * 2 + i) * 0.08
    ctx.globalAlpha = 0.5
    ctx.fillStyle = ctx.strokeStyle = '#c9b8ff'
    ctx.beginPath()
    ctx.ellipse(x, y, 25 * pulse, 21 / pulse, 0, Math.PI, 0)
    ctx.fill()
    ctx.lineWidth = 2.5
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath()
      ctx.moveTo(x + k * 9, y)
      ctx.quadraticCurveTo(x + k * 9 + Math.sin(seconds * 1.7 + k + i) * 9, y + 20, x + k * 8, y + 38)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** 連續照顧解鎖的裝飾。水母只是路過，不影響生態。 */
export function drawUnlocked(ctx: Ctx, longest: number, seconds: number) {
  if (longest >= 7) castle(ctx)
  if (longest >= 100) coral(ctx, seconds)
  if (longest >= 30) jellies(ctx, seconds)
}

export function drawGraves(ctx: Ctx, world: CoupleWorld) {
  for (const g of world.graves) {
    const [x, y] = cellCenter(g.cell)
    ctx.fillStyle = '#c3cac5'
    ctx.beginPath()
    ctx.arc(x, y - 4, 11, Math.PI, 0)
    ctx.lineTo(x + 11, y + 13); ctx.lineTo(x - 11, y + 13)
    ctx.fill()
    ctx.fillStyle = '#39423d'
    ctx.fillRect(x - 1.5, y - 9, 3, 14)
    ctx.fillRect(x - 5.5, y - 5, 11, 3)
  }
}

/** 玻璃起霧：邊緣最濃，中間還看得到一點。 */
export function drawFog(ctx: Ctx, level: number) {
  if (level <= 0) return
  const fog = ctx.createRadialGradient(W / 2, H / 2, H * 0.1, W / 2, H / 2, W * 0.62)
  fog.addColorStop(0, `rgba(214,224,226,${0.5 * level})`)
  fog.addColorStop(1, `rgba(214,224,226,${0.9 * level})`)
  ctx.globalAlpha = 1
  ctx.fillStyle = fog
  ctx.fillRect(0, 0, W, H)
}
