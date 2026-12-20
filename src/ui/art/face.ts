import { INK } from './fish'

export type Mood = 'asleep' | 'doubt' | 'believe'

/** 社群裡的一個人。colors 是他相信的謠言，兩個就一人一半。mask 是看過闢謠、免疫了。 */
export function drawFace(
  ctx: CanvasRenderingContext2D, x: number, y: number, r: number, mood: Mood, colors: readonly string[] = [], mask = false,
) {
  const slice = (Math.PI * 2) / Math.max(1, colors.length)
  if (colors.length === 0) {
    ctx.fillStyle = mood === 'doubt' ? '#fff' : '#cfc4dc'
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }
  colors.forEach((c, k) => {
    ctx.fillStyle = c
    ctx.beginPath()
    if (colors.length > 1) ctx.moveTo(x, y)
    ctx.arc(x, y, r, k * slice - Math.PI / 2, (k + 1) * slice - Math.PI / 2)
    ctx.fill()
  })
  ctx.strokeStyle = mood === 'asleep' ? '#a898bb' : INK
  ctx.lineWidth = Math.max(1, r * 0.13)
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()

  ctx.lineCap = 'round'
  ctx.strokeStyle = ctx.fillStyle = mood === 'asleep' ? '#7c6b92' : INK
  const ex = r * 0.36, ey = y - r * 0.12
  for (const side of [-1, 1]) {
    ctx.beginPath()
    if (mood === 'asleep') { ctx.moveTo(x + side * ex - r * 0.16, ey); ctx.lineTo(x + side * ex + r * 0.16, ey); ctx.stroke() }
    else { ctx.arc(x + side * ex, ey, r * 0.15, 0, Math.PI * 2); ctx.fill() }
  }
  if (mask) {
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.rect(x - r * 0.72, y + r * 0.1, r * 1.44, r * 0.6)
    ctx.fill()
    ctx.stroke()
  } else if (mood === 'believe') {
    ctx.beginPath(); ctx.arc(x, y + r * 0.2, r * 0.36, 0, Math.PI); ctx.fill()
  } else if (mood === 'doubt') {
    ctx.beginPath(); ctx.moveTo(x - r * 0.28, y + r * 0.45); ctx.lineTo(x + r * 0.28, y + r * 0.36); ctx.stroke()
  }
}

export function drawSpeech(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = r * 0.4
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.arc(x, y, r, Math.PI * 0.75, Math.PI * 2.5)
  ctx.lineTo(x - r * 0.9, y + r * 1.35)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
}
