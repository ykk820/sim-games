import type { Diet, Dna } from '../../sim/evo/types'
import { INK } from '../art/fish'

export interface Look { dna: Dna; diet: Diet; color: string }

/** 身體半徑（世界單位）。地圖上和預覽用同一套畫法。 */
export const bodyRadius = (dna: Dna) => 0.55 + dna.size * 0.17

/** 畫一隻面向 (dx, dy) 的生物。size 太小時省略細節。blink 是閉眼；detail 關掉會快很多。 */
export function drawCreature(
  ctx: CanvasRenderingContext2D, look: Look, x: number, y: number,
  dx: number, dy: number, scale: number, wiggle = 0, blink = false, detail = true,
) {
  const { dna, diet, color } = look
  const r = bodyRadius(dna) * scale
  const long = 1 + dna.speed * 0.05
  const detailed = detail && r > 14
  ctx.save()
  ctx.translate(x, y)
  // 往左走時上下翻過來，肚子才不會朝天
  const up = dx < 0 ? -1 : 1
  ctx.transform(dx, dy, -dy * up, dx * up, 0, 0)
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = INK
  ctx.lineWidth = Math.max(0.8, r * 0.09)
  ctx.fillStyle = color

  // 速度：尾巴越長越快
  const tail = r * (0.5 + dna.speed * 0.16)
  const tip = -r * long * 0.7 - tail, swing = wiggle * r * 0.5
  ctx.beginPath()
  ctx.moveTo(-r * long * 0.6, -r * 0.45)
  if (detailed) {
    ctx.quadraticCurveTo(tip * 0.75, -r * 0.2 + swing * 0.4, tip, -r * 0.5 + swing)
    ctx.quadraticCurveTo(tip * 0.86, swing, tip, r * 0.5 + swing)
    ctx.quadraticCurveTo(tip * 0.75, r * 0.2 + swing * 0.4, -r * long * 0.6, r * 0.45)
  } else { ctx.lineTo(tip, swing); ctx.lineTo(-r * long * 0.6, r * 0.45) }
  ctx.fill()
  ctx.stroke()

  // 吃肉的有牙齒
  if (diet !== 'pacifist' && r > 3) {
    ctx.fillStyle = '#fff'
    for (const side of diet === 'predator' ? [-1, 1] : [1]) {
      ctx.beginPath()
      ctx.moveTo(r * long * 0.86, side * r * 0.08)
      ctx.lineTo(r * long * 0.86 + r * 0.42, side * r * 0.24)
      ctx.lineTo(r * long * 0.72, side * r * 0.55)
      ctx.fill()
      ctx.stroke()
    }
  }

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(0, 0, r * long, r, 0, 0, Math.PI * 2)
  ctx.fill()
  if (detailed) {
    ctx.save()
    ctx.clip()
    // 代謝效率：肚子越大塊越會吸收；繁殖門檻：斑點越多小孩越強
    ctx.fillStyle = 'rgba(255,255,255,.45)'
    ctx.beginPath()
    ctx.ellipse(r * 0.05, r * 0.78, r * long * (0.42 + dna.efficiency * 0.05), r * (0.3 + dna.efficiency * 0.045), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(42,33,64,.28)'
    for (let i = 0; i < Math.round(dna.repro); i++) {
      ctx.beginPath()
      ctx.arc(-r * long * 0.7 + (i % 5) * r * 0.25, -r * (0.28 + 0.3 * Math.floor(i / 5)) - (i % 2) * r * 0.08, r * 0.085, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.beginPath()
  ctx.ellipse(0, 0, r * long, r, 0, 0, Math.PI * 2)
  ctx.stroke()
  if (detailed) {
    // 側鰭、腮紅和嘴
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(-r * 0.12, r * 0.15)
    ctx.quadraticCurveTo(-r * 0.7, r * (0.35 + wiggle * 0.15), -r * 0.62, r * (0.72 + wiggle * 0.15))
    ctx.quadraticCurveTo(-r * 0.1, r * 0.75, r * 0.08, r * 0.3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,.4)'
    ctx.beginPath(); ctx.ellipse(r * long * 0.36, r * 0.2, r * 0.17, r * 0.1, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath()
    ctx.arc(r * long * 0.72, r * 0.05, r * 0.18, diet === 'predator' ? Math.PI * 1.1 : 0.2, diet === 'predator' ? Math.PI * 1.8 : Math.PI * 0.85)
    ctx.stroke()
  }

  // 視野：眼睛越大看越遠
  const eye = r * (0.2 + dna.vision * 0.032)
  const ex = r * long * 0.42, ey = -r * 0.32
  ctx.fillStyle = blink ? color : '#fff'
  ctx.beginPath()
  ctx.arc(ex, ey, eye, 0, Math.PI * 2)
  ctx.fill()
  if (detailed) ctx.stroke()
  if (blink) {
    ctx.beginPath(); ctx.moveTo(ex - eye * 0.7, ey); ctx.lineTo(ex + eye * 0.7, ey); ctx.stroke()
  } else {
    ctx.fillStyle = INK
    ctx.beginPath(); ctx.arc(ex + eye * 0.25, ey, eye * 0.58, 0, Math.PI * 2); ctx.fill()
    if (detailed) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + eye * 0.42, ey - eye * 0.24, eye * 0.2, 0, Math.PI * 2); ctx.fill() }
  }
  ctx.restore()
}
