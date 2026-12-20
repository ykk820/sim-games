import { ECO_PARAMS } from '../../sim/eco/params'
import { NO_PLANT, REGION_COLS, REGION_ROWS, REGIONS, type World } from '../../sim/eco/types'
import { looksLike } from '../../sim/eco/world'
import { drawBubble, drawFish, drawWeed, INK } from '../art/fish'

const CELL = 24
export const W = ECO_PARAMS.width * CELL
export const H = ECO_PARAMS.height * CELL

export interface TankExtras {
  /** 秒數，讓水草、氣泡和停住的動物輕輕晃；0 是不晃 */
  sway?: number
  /** 植物枯黃的程度，0–1 */
  wither?: number
  /** 不畫分區的線和名字 */
  plain?: boolean
  /** 動物 id → 頭上的名字 */
  tags?: ReadonlyMap<number, string>
  /** 畫在動物後面、前面的東西 */
  under?: (ctx: CanvasRenderingContext2D) => void
  over?: (ctx: CanvasRenderingContext2D) => void
}

export const cellCenter = (cell: number) =>
  [(cell % ECO_PARAMS.width + 0.5) * CELL, (Math.floor(cell / ECO_PARAMS.width) + 0.5) * CELL] as const

function layer(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  return canvas
}

let waterLayer: HTMLCanvasElement | null = null
const water = () => waterLayer ??= layer(W, H, (ctx) => {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#d8f5f4'); g.addColorStop(0.55, '#b2e5ea'); g.addColorStop(1, '#9ad3e2')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // 從水面照進來的光
  ctx.fillStyle = 'rgba(255,255,255,.2)'
  for (const [x, wide] of [[90, 70], [330, 120], [610, 60], [780, 100]]) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + wide, 0); ctx.lineTo(x + wide * 1.7 - 190, H); ctx.lineTo(x - 230, H); ctx.fill()
  }
  // 沙地和小石頭
  ctx.fillStyle = 'rgba(246,224,172,.85)'
  ctx.beginPath(); ctx.moveTo(0, H)
  for (let x = 0; x <= W; x += 12) ctx.lineTo(x, H - 26 + Math.sin(x / 70) * 9)
  ctx.lineTo(W, H); ctx.fill()
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(190,150,110,.45)' : 'rgba(255,255,255,.6)'
    ctx.beginPath(); ctx.ellipse((i * 173) % W, H - 5 - (i * 7) % 14, 5 + i % 4, 3.5, 0, 0, Math.PI * 2); ctx.fill()
  }
})

/** 水草先畫成小圖再貼，一缸有好幾百叢。 */
const weeds = new Map<string, HTMLCanvasElement>()
function weed(kind: number, lean: number, wither: number) {
  const key = `${kind}/${lean}/${wither}`
  let found = weeds.get(key)
  if (!found) weeds.set(key, found = layer(32, 32, (ctx) => drawWeed(ctx, 16, 16, 18, lean * 2, wither / 5, kind)))
  return found
}

const cells = new WeakMap<World, Map<number, number>>()
function cellsOf(world: World) {
  let found = cells.get(world)
  if (!found) cells.set(world, found = new Map(world.critters.map((c) => [c.id, c.cell])))
  return found
}
/** 最近一次左右移動的方向 */
function facing(frames: readonly World[], i: number, id: number): number {
  for (let k = Math.min(i + 1, frames.length - 1); k > Math.max(0, i - 5); k--) {
    const a = cellsOf(frames[k - 1]).get(id), b = cellsOf(frames[k]).get(id)
    if (a === undefined || b === undefined) continue
    const dx = b % ECO_PARAMS.width - a % ECO_PARAMS.width
    if (dx !== 0 && Math.abs(dx) < ECO_PARAMS.width / 2) return Math.sign(dx)
  }
  return id % 2 ? 1 : -1
}

/** time 是 frames 裡的位置，可以有小數。 */
export function drawTank(ctx: CanvasRenderingContext2D, frames: readonly World[], time: number, extras: TankExtras = {}) {
  const { sway = 0, wither = 0, tags, plain = false } = extras
  if (ctx.canvas.width !== W) { ctx.canvas.width = W; ctx.canvas.height = H }
  const i = Math.floor(time)
  const t = time - i
  const world = frames[i]
  const next = frames[Math.min(i + 1, frames.length - 1)]
  const xy = cellCenter

  ctx.globalAlpha = 1
  ctx.drawImage(water(), 0, 0)
  const dry = Math.round(wither * 5)
  world.plants.forEach((v, cell) => {
    if (v === NO_PLANT) return
    const [x, y] = xy(cell)
    const lean = sway ? Math.round(Math.sin(sway * 1.3 + cell * 0.7) * 2) : 0
    ctx.drawImage(weed((cell * 7 + (cell >> 4)) % 3, lean, dry), x - 16, y - 16)
  })
  extras.under?.(ctx)
  ctx.globalAlpha = 1
  ctx.strokeStyle = 'rgba(255,255,255,.75)'
  ctx.lineWidth = 3
  ctx.setLineDash([3, 11])
  ctx.lineCap = 'round'
  ctx.beginPath()
  if (!plain) for (let c = 1; c < REGION_COLS; c++) { ctx.moveTo((W * c) / REGION_COLS, 0); ctx.lineTo((W * c) / REGION_COLS, H) }
  if (!plain) for (let r = 1; r < REGION_ROWS; r++) { ctx.moveTo(0, (H * r) / REGION_ROWS); ctx.lineTo(W, (H * r) / REGION_ROWS) }
  ctx.stroke()
  ctx.setLineDash([])

  // 最近 12 tick 內自己倒下的，畫叉慢慢淡掉
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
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
  const later = cellsOf(next)
  for (const c of world.critters) {
    const [x0, y0] = xy(c.cell)
    let [x1, y1] = xy(later.get(c.id) ?? c.cell)
    // 從一邊游出去、另一邊游回來的，不要橫越整個畫面
    if (Math.abs(x1 - x0) > W / 2) x1 = x0
    if (Math.abs(y1 - y0) > H / 2) y1 = y0
    const x = x0 + (x1 - x0) * t + (sway && Math.sin(sway * 1.4 + c.id * 2) * 4)
    const y = y0 + (y1 - y0) * t + (sway && Math.cos(sway * 1.1 + c.id) * 3)
    const look = looksLike(c, world.tick)
    const tag = tags?.get(c.id)
    if (tag !== undefined) {
      ctx.fillStyle = 'rgba(255,255,255,.85)'
      ctx.beginPath(); ctx.arc(x, y, 23, 0, Math.PI * 2); ctx.fill()
      labels.push([tag, x, y])
    }
    drawFish(ctx, look, x, y, look === 'grazer' ? 10 : 12, facing(frames, i, c.id), sway * 8 + time * 2 + c.id)
  }
  if (sway) {
    for (let k = 0; k < 16; k++) {
      const p = (sway * (0.04 + (k % 4) * 0.015) + k * 0.37) % 1
      drawBubble(ctx, ((k * 211) % W) + Math.sin(sway + k) * 8, H * (1 - p), 4 + (k % 3) * 3)
    }
  }
  ctx.font = '22px Huninn, system-ui, sans-serif'
  if (!plain) REGIONS.forEach((name, r) => {
    const x = (W * (r % REGION_COLS)) / REGION_COLS + 10, y = (H * Math.floor(r / REGION_COLS)) / REGION_ROWS + 10
    ctx.fillStyle = 'rgba(255,255,255,.8)'
    ctx.beginPath(); ctx.roundRect(x, y, 60, 32, 16); ctx.fill()
    ctx.fillStyle = INK
    ctx.fillText(name, x + 8, y + 24)
  })
  extras.over?.(ctx)
  ctx.globalAlpha = 1
  // 名字最後畫，才不會被別的動物蓋住
  ctx.font = '22px Huninn, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.lineWidth = 6
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#fff'
  ctx.fillStyle = INK
  for (const [tag, x, y] of labels) {
    const half = ctx.measureText(tag).width / 2 + 4
    const at = Math.max(half, Math.min(W - half, x))
    const top = y < 50 ? y + 42 : y - 26
    ctx.strokeText(tag, at, top)
    ctx.fillText(tag, at, top)
  }
  ctx.textAlign = 'start'
}
