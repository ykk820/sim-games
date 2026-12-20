import type { Diet, Dna } from '../../sim/evo/types'

export interface Look { dna: Dna; diet: Diet; color: string }

/** 身體半徑（世界單位）。地圖上和預覽用同一套畫法。 */
export const bodyRadius = (dna: Dna) => 0.55 + dna.size * 0.17

/** 畫一隻面向 (dx, dy) 的生物。size 太小時省略細節。 */
export function drawCreature(
  ctx: CanvasRenderingContext2D, look: Look, x: number, y: number,
  dx: number, dy: number, scale: number, wiggle = 0,
) {
  const { dna, diet, color } = look
  const r = bodyRadius(dna) * scale
  const long = 1 + dna.speed * 0.05
  ctx.save()
  ctx.translate(x, y)
  ctx.transform(dx, dy, -dy, dx, 0, 0)

  // 速度：尾巴越長越快
  ctx.fillStyle = color
  ctx.beginPath()
  const tail = r * (0.5 + dna.speed * 0.16)
  ctx.moveTo(-r * long * 0.7, -r * 0.45)
  ctx.lineTo(-r * long * 0.7 - tail, wiggle * r * 0.5)
  ctx.lineTo(-r * long * 0.7, r * 0.45)
  ctx.fill()

  ctx.beginPath()
  ctx.ellipse(0, 0, r * long, r, 0, 0, Math.PI * 2)
  ctx.fill()

  if (r > 14) {
    // 代謝效率：肚子越大塊越會吸收；繁殖門檻：斑點越多小孩越強
    ctx.fillStyle = 'rgba(255,255,255,.22)'
    ctx.beginPath()
    ctx.ellipse(-r * 0.1, r * 0.42, r * long * (0.25 + dna.efficiency * 0.045), r * (0.12 + dna.efficiency * 0.025), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(0,0,0,.22)'
    for (let i = 0; i < Math.round(dna.repro); i++) {
      ctx.beginPath()
      ctx.arc(-r * long * 0.65 + (i % 5) * r * 0.24, -r * (0.25 + 0.28 * Math.floor(i / 5)), r * 0.075, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 吃肉的有牙齒
  if (diet !== 'pacifist' && r > 3) {
    ctx.fillStyle = '#fff'
    for (const side of diet === 'predator' ? [-1, 1] : [1]) {
      ctx.beginPath()
      ctx.moveTo(r * long * 0.86, side * r * 0.12)
      ctx.lineTo(r * long * 0.86 + r * 0.42, side * r * 0.24)
      ctx.lineTo(r * long * 0.72, side * r * 0.5)
      ctx.fill()
    }
  }

  // 視野：眼睛越大看越遠
  const eye = r * (0.16 + dna.vision * 0.03)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(r * long * 0.42, -r * 0.3, eye, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#111'
  ctx.beginPath()
  ctx.arc(r * long * 0.42 + eye * 0.3, -r * 0.3, eye * 0.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
