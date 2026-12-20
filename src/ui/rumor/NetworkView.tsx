import { type MouseEvent, useEffect, useRef } from 'react'
import { DOUBTS, IMMUNE, type RumorState } from '../../sim/rumor/types'
import type { Spot } from './layout'

const VIEW = 720
const ROUND_MS = 1600

/** 有 to 的時候播放 from → to 這一回合的傳播，播完呼叫 onDone。 */
export function NetworkView({ from, to, spots, colors, focus, selected, showStarts, hideMessages, onDone, onSelect }: {
  from: RumorState; to: RumorState | null; spots: Spot[]; colors: string[]
  focus: number | null; selected: number | null
  showStarts: boolean; hideMessages: boolean
  onDone: () => void; onSelect: (person: number | null) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  const startedAt = useRef({ round: -1, time: 0 })
  useEffect(() => { done.current = onDone })

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const paint = (progress: number) =>
      draw(ctx, { from, to, spots, colors, focus, selected, showStarts, hideMessages, progress })
    if (!to) {
      startedAt.current.round = -1
      paint(0)
      return
    }
    // 播到一半點了別的東西會重跑這個 effect，記住開始時間才不會從頭播
    if (startedAt.current.round !== to.round) startedAt.current = { round: to.round, time: performance.now() }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const loop = () => {
      const progress = still ? 1 : Math.min(1, (performance.now() - startedAt.current.time) / ROUND_MS)
      paint(progress)
      if (progress < 1) frame = requestAnimationFrame(loop)
      else done.current()
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [from, to, spots, colors, focus, selected, showStarts, hideMessages])

  const pick = (e: MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    let best: number | null = null, bestD = 24 * 24
    spots.forEach((s, i) => {
      const d = (s.x * box.width - (e.clientX - box.left)) ** 2 + (s.y * box.height - (e.clientY - box.top)) ** 2
      if (d < bestD) { bestD = d; best = i }
    })
    onSelect(best)
  }
  return <canvas ref={ref} className="world" onClick={pick} role="img" aria-label="社群網路圖，點一個人可以看他的資料" />
}

interface Scene {
  from: RumorState; to: RumorState | null; spots: Spot[]; colors: string[]
  focus: number | null; selected: number | null
  showStarts: boolean; hideMessages: boolean; progress: number
}

function draw(ctx: CanvasRenderingContext2D, s: Scene) {
  const dpr = Math.min(2, devicePixelRatio || 1)
  if (ctx.canvas.width !== VIEW * dpr) ctx.canvas.width = ctx.canvas.height = VIEW * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalAlpha = 1
  ctx.fillStyle = '#161b19'
  ctx.fillRect(0, 0, VIEW, VIEW)
  const { people } = s.from.community
  const at = (i: number) => [s.spots[i].x * VIEW, s.spots[i].y * VIEW] as const

  ctx.strokeStyle = 'rgba(190,205,195,.13)'
  ctx.lineWidth = 1
  ctx.beginPath()
  people.forEach((p, i) => p.friends.forEach((f) => {
    if (f > i) { ctx.moveTo(...at(i)); ctx.lineTo(...at(f)) }
  }))
  ctx.stroke()

  if (s.selected !== null) {
    ctx.strokeStyle = 'rgba(255,255,255,.6)'
    ctx.beginPath()
    for (const f of people[s.selected].friends) { ctx.moveTo(...at(s.selected)); ctx.lineTo(...at(f)) }
    ctx.stroke()
  }

  // 訊息分批出發，到了才變色
  const arrival = new Map<number, number>()
  const total = s.to?.messages.length ?? 0
  const flights = (s.to?.messages ?? []).map((m, i) => {
    const start = (i / Math.max(1, total)) * 0.55
    const t = (s.progress - start) / 0.4
    if (m.convinced) arrival.set(m.to, Math.max(arrival.get(m.to) ?? 0, start + 0.4))
    return { m, t }
  })

  people.forEach((p, i) => {
    const switched = s.to && s.progress >= (arrival.get(i) ?? 0.95)
    const state = switched ? s.to! : s.from
    const beliefs = state.beliefs[i]
    const [x, y] = at(i)
    const r = 2.6 + Math.sqrt(p.friends.length) * 1.5
    if (beliefs.length === 0) {
      ctx.globalAlpha = 1
      // 聽過但不信：空心；沒聽過：實心灰
      const heard = state.status[i].some((v) => v === DOUBTS || v === IMMUNE)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = heard ? '#161b19' : '#59635d'
      ctx.fill()
      if (heard) { ctx.strokeStyle = '#7b867f'; ctx.lineWidth = 1.5; ctx.stroke() }
    }
    beliefs.forEach((rumor, k) => {
      const slice = (Math.PI * 2) / beliefs.length
      ctx.globalAlpha = s.focus === null || s.focus === rumor ? 1 : 0.15
      ctx.fillStyle = s.colors[rumor]
      ctx.beginPath()
      if (beliefs.length > 1) ctx.moveTo(x, y)
      ctx.arc(x, y, r + 1.5, k * slice - Math.PI / 2, (k + 1) * slice - Math.PI / 2)
      ctx.fill()
    })
    // 免疫的人中間有一個白點；選了一則謠言時只看那一則
    if (s.focus === null ? state.status[i].includes(IMMUNE) : state.status[i][s.focus] === IMMUNE) {
      ctx.globalAlpha = 1
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(x, y, Math.max(1.6, r * 0.4), 0, Math.PI * 2)
      ctx.fill()
    }
    if (i === s.selected) ring(ctx, x, y, r + 5, '#fff')
  })

  if (!s.hideMessages) {
    for (const { m, t } of flights) {
      if (t <= 0 || t >= 1 || (s.focus !== null && s.focus !== m.rumor)) continue
      const [x0, y0] = at(m.from), [x1, y1] = at(m.to)
      ctx.globalAlpha = m.convinced ? 1 : 0.7 * (1 - t)
      ctx.fillStyle = s.colors[m.rumor]
      ctx.beginPath()
      ctx.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, m.convinced ? 3.4 : 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // 這回合的加碼（謠言的顏色）和闢謠（白色）從那個人身上擴散出去
  for (const e of s.to?.events ?? []) {
    if (e.person === null || s.progress > 0.5) continue
    const size = 8 + s.progress * 70
    ring(ctx, ...at(e.person), size, e.type === 'debunk' ? '#fff' : s.colors[e.rumor])
  }
  ctx.globalAlpha = 1
  if (s.showStarts) {
    s.from.rumors.forEach((r, k) => {
      if (s.focus !== null && s.focus !== k) return
      for (const id of r.starts) ring(ctx, ...at(id), 12 + k * 3, s.colors[k])
    })
  }
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.globalAlpha = 1
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
}
