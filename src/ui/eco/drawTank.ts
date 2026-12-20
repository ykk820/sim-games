import { ECO_PARAMS } from '../../sim/eco/params'
import { NO_PLANT, REGION_COLS, REGION_ROWS, REGIONS, type World } from '../../sim/eco/types'
import { looksLike } from '../../sim/eco/world'

const CELL = 24
export const W = ECO_PARAMS.width * CELL
export const H = ECO_PARAMS.height * CELL

export const LOOKS = { grazer: '#338ced', hunter: '#e76624', invader: '#e24d8b' }

export interface TankExtras {
  /** 秒數，讓停住的動物輕輕晃；0 是不晃 */
  sway?: number
  /** 植物枯黃的程度，0–1 */
  wither?: number
  /** 動物 id → 頭上的名字 */
  tags?: ReadonlyMap<number, string>
  /** 畫在動物後面、前面的東西 */
  under?: (ctx: CanvasRenderingContext2D) => void
  over?: (ctx: CanvasRenderingContext2D) => void
}

export const cellCenter = (cell: number) =>
  [(cell % ECO_PARAMS.width + 0.5) * CELL, (Math.floor(cell / ECO_PARAMS.width) + 0.5) * CELL] as const

/** time 是 frames 裡的位置，可以有小數。 */
export function drawTank(ctx: CanvasRenderingContext2D, frames: readonly World[], time: number, extras: TankExtras = {}) {
  const { sway = 0, wither = 0, tags } = extras
  if (ctx.canvas.width !== W) { ctx.canvas.width = W; ctx.canvas.height = H }
  const i = Math.floor(time)
  const t = time - i
  const world = frames[i]
  const next = frames[Math.min(i + 1, frames.length - 1)]
  const xy = cellCenter

  ctx.globalAlpha = 1
  ctx.fillStyle = '#12201f'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = `rgb(${72 + 108 * wither}, ${115 + 35 * wither}, ${63 - 5 * wither})`
  world.plants.forEach((v, cell) => {
    if (v === NO_PLANT) return
    const [x, y] = xy(cell)
    ctx.fillRect(x - 5, y - 5, 10, 10)
  })
  extras.under?.(ctx)
  ctx.globalAlpha = 1
  ctx.strokeStyle = 'rgba(255,255,255,.28)'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let c = 1; c < REGION_COLS; c++) { ctx.moveTo((W * c) / REGION_COLS, 0); ctx.lineTo((W * c) / REGION_COLS, H) }
  for (let r = 1; r < REGION_ROWS; r++) { ctx.moveTo(0, (H * r) / REGION_ROWS); ctx.lineTo(W, (H * r) / REGION_ROWS) }
  ctx.stroke()

  // 最近 12 tick 內自己倒下的，畫叉慢慢淡掉
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 3
  for (let k = Math.max(0, i - 12); k <= i; k++) {
    ctx.globalAlpha = 1 - (time - k) / 13
    for (const d of frames[k].deaths) {
      if (k === 0 || d.cause === 'eaten') continue
      const [x, y] = xy(d.cell)
      ctx.beginPath()
      ctx.moveTo(x - 8, y - 8); ctx.lineTo(x + 8, y + 8)
      ctx.moveTo(x + 8, y - 8); ctx.lineTo(x - 8, y + 8)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  const labels: [string, number, number][] = []
  const later = new Map(next.critters.map((c) => [c.id, c.cell]))
  for (const c of world.critters) {
    const [x0, y0] = xy(c.cell)
    const [x1, y1] = xy(later.get(c.id) ?? c.cell)
    const x = x0 + (x1 - x0) * t + (sway && Math.sin(sway * 1.4 + c.id * 2) * 4)
    const y = y0 + (y1 - y0) * t + (sway && Math.cos(sway * 1.1 + c.id) * 3)
    const look = looksLike(c, world.tick)
    ctx.fillStyle = LOOKS[look]
    ctx.beginPath()
    if (look === 'grazer') ctx.arc(x, y, 8, 0, Math.PI * 2)
    else { ctx.moveTo(x, y - 12); ctx.lineTo(x + 12, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 12, y) }
    ctx.fill()
    const tag = tags?.get(c.id)
    if (tag !== undefined) {
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 3
      ctx.stroke()
      labels.push([tag, x, y])
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.75)'
  ctx.font = '600 22px system-ui, sans-serif'
  REGIONS.forEach((name, r) => {
    ctx.fillText(name, (W * (r % REGION_COLS)) / REGION_COLS + 10, (H * Math.floor(r / REGION_COLS)) / REGION_ROWS + 28)
  })
  extras.over?.(ctx)
  ctx.globalAlpha = 1
  // 名字最後畫，才不會被別的動物蓋住
  ctx.font = '600 20px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.lineWidth = 5
  ctx.strokeStyle = '#12201f'
  ctx.fillStyle = '#fff'
  for (const [tag, x, y] of labels) {
    const half = ctx.measureText(tag).width / 2 + 4
    const at = Math.max(half, Math.min(W - half, x))
    const top = y < 40 ? y + 34 : y - 18
    ctx.strokeText(tag, at, top)
    ctx.fillText(tag, at, top)
  }
  ctx.textAlign = 'start'
}
