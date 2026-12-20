import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import { decodePayload, encodePayload } from '../../share/codec'
import { load, save } from '../../share/storage'
import { ECO_PARAMS } from '../../sim/eco/params'
import { type Brush, CRITTER_MAX, emptyWorld, GOALS, LAW_RANGE, lawParams, type Laws, NORMAL, packTank, paint, strike, trackGoals, unpackTank } from '../../sim/eco/sandbox'
import { POISON_PLANT, type World } from '../../sim/eco/types'
import { census, ecoIndex, startWorld, step } from '../../sim/eco/world'
import { mulberry32, tickRng } from '../../sim/rng'
import { Confetti } from '../art/Confetti'
import { INK } from '../art/fish'
import { Icon, type IconName } from '../art/Icon'
import { CopyBox } from '../CopyBox'
import { cellCenter, drawTank, H, W } from '../eco/drawTank'

type Tool = Brush | 'bolt'
const TOOLS: { id: Tool; name: string; icon: IconName }[] = [
  { id: 'plant', name: '植物', icon: 'plant' }, { id: 'grazer', name: '草食', icon: 'release' },
  { id: 'hunter', name: '肉食', icon: 'hunter' }, { id: 'invader', name: '入侵種', icon: 'invader' },
  { id: 'poison', name: '毒草', icon: 'poison' }, { id: 'bolt', name: '落雷', icon: 'bolt' }, { id: 'erase', name: '清掉', icon: 'erase' },
]
const LAW_INFO: Record<keyof Laws, string> = { growth: '植物生長', hunger: '肚子餓', babies: '生小孩', mutation: '突變' }
const SPEEDS = [1, 3, 10] as const
const TICKS_PER_SECOND = 12
const BUDGET_MS = 12
/** 留著最近幾個 tick，動物才游得順、也知道面向哪邊 */
const KEEP = 14
const FLASH_MS = 500

const anySeed = () => crypto.getRandomValues(new Uint32Array(1))[0]
interface Tank { world: World; laws: Laws }

const readWon = () => { const w = load('sandbox:won'); return Array.isArray(w) ? GOALS.map((g) => g.id).filter((id) => w.includes(id)) : [] }

export function SandboxPage() {
  const first = useMemo<Tank>(() => unpackTank(load('sandbox:tank')) ?? { world: startWorld(anySeed()), laws: NORMAL }, [])
  return <Sandbox first={first} keep />
}

export function SharedTank({ code }: { code: string }) {
  const tank = useMemo(() => unpackTank(decodePayload(code)), [code])
  if (!tank) return <section><h1>打不開這個缸子</h1><p>連結壞掉了，可能沒有複製完整。</p><a className="btn" href="#/sandbox">自己弄一缸</a></section>
  return <Sandbox first={tank} />
}

/** keep：要不要自動存檔。別人分享的缸子不存，才不會蓋掉自己的。 */
function Sandbox({ first, keep = false }: { first: Tank; keep?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const frames = useRef<World[]>([first.world])
  const seed = useRef(0)
  const held = useRef<number[]>([])
  const flashes = useRef<{ cell: number; at: number }[]>([])
  const last = useRef<number | null>(null)
  const [shown, setShown] = useState(first.world)
  const [progress, setProgress] = useState<number[]>([])
  const [won, setWon] = useState<string[]>(readWon)
  const [fresh, setFresh] = useState<string | null>(null)
  const [laws, setLaws] = useState(first.laws)
  const [tool, setTool] = useState<Tool>('grazer')
  const [wide, setWide] = useState(false)
  const [speed, setSpeed] = useState<number>(1)
  const [playing, setPlaying] = useState(true)
  const [link, setLink] = useState('')
  const params = useMemo(() => lawParams(laws), [laws])

  const now = () => frames.current[frames.current.length - 1]
  const publish = () => { setShown(now()); setProgress(held.current) }

  useEffect(() => { seed.current = anySeed() }, [])
  // 看別人的缸子時不存
  const latest = useRef({ laws })
  useEffect(() => { latest.current = { laws } }, [laws])
  useEffect(() => {
    if (!keep) return
    const store = () => save('sandbox:tank', packTank(now(), latest.current.laws))
    const timer = setInterval(store, 4000)
    addEventListener('pagehide', store)
    return () => { clearInterval(timer); removeEventListener('pagehide', store); store() }
  }, [keep])

  const done = progress.length > 0 ? GOALS.filter((g, i) => progress[i] >= g.need && !won.includes(g.id)) : []
  useEffect(() => {
    if (done.length === 0) return
    const next = [...won, ...done.map((g) => g.id)]
    setWon(next)
    setFresh(done[0].id)
    save('sandbox:won', next)
  })

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, before = performance.now(), owed = 0, published = before
    const loop = (at: number) => {
      const passed = Math.max(0, Math.min(at - before, 100)) / 1000
      before = at
      if (playing) owed += passed * TICKS_PER_SECOND * speed
      const start = performance.now()
      while (owed >= 1) {
        if (performance.now() - start > BUDGET_MS) { owed = 0; break }
        const w = step(now(), tickRng(seed.current, now().tick), params)
        frames.current = [...frames.current.slice(1 - KEEP), w]
        held.current = trackGoals(held.current, w)
        owed--
      }
      const list = frames.current
      const time = playing && list.length > 1 && !reduced.matches ? list.length - 2 + owed : list.length - 1
      flashes.current = flashes.current.filter((f) => at - f.at < FLASH_MS)
      drawTank(ctx, list, time, {
        plain: true, sway: reduced.matches ? 0 : at / 1000,
        under: (c) => drawPoison(c, now()),
        over: (c) => flashes.current.forEach((f) => drawBolt(c, f.cell, Math.max(0, at - f.at) / FLASH_MS)),
      })
      if (playing && at - published > 250) { published = at; publish() }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, params])

  const replace = (world: World) => {
    frames.current = [world]
    held.current = []
    setLink('')
    publish()
  }
  const touch = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget, box = c.getBoundingClientRect()
    const col = Math.floor(((e.clientX - box.left - c.clientLeft) / c.clientWidth) * ECO_PARAMS.width)
    const row = Math.floor(((e.clientY - box.top - c.clientTop) / c.clientHeight) * ECO_PARAMS.height)
    if (col < 0 || row < 0 || col >= ECO_PARAMS.width || row >= ECO_PARAMS.height) return
    const cell = row * ECO_PARAMS.width + col
    if (cell === last.current) return
    // 拖得快時，把中間跳過的格子補起來
    const from = last.current ?? cell
    const col0 = from % ECO_PARAMS.width, row0 = Math.floor(from / ECO_PARAMS.width)
    const steps = tool === 'bolt' ? 1 : Math.max(1, Math.abs(col - col0), Math.abs(row - row0))
    last.current = cell
    for (let k = 1; k <= steps; k++) {
      drop(Math.round(row0 + ((row - row0) * k) / steps) * ECO_PARAMS.width + Math.round(col0 + ((col - col0) * k) / steps))
    }
    publish()
  }
  const drop = (cell: number) => {
    let w = now()
    if (tool === 'bolt') {
      w = strike(w, cell)
      flashes.current.push({ cell, at: performance.now() })
    } else {
      const animal = tool !== 'plant' && tool !== 'poison' && tool !== 'erase'
      const rng = mulberry32(anySeed())
      for (let i = animal && wide ? 5 : 1; i > 0; i--) w = paint(w, tool, cell, wide ? 3 : 1, rng)
    }
    frames.current = [...frames.current.slice(0, -1), w]
  }

  const count = census(shown)
  return (
    <section className="sandbox">
      <h1>{keep ? '你的沙盒缸' : '別人分享的沙盒缸'}</h1>
      {fresh && (
        <div className="winner" role="status" key={fresh}>
          <Confetti colors={['#ffffff', '#ffcf5c', '#e24d8b', '#338ced']} />
          <div><h1>{GOALS.find((g) => g.id === fresh)!.name}</h1><p>挑戰完成，一共完成 {won.length}／{GOALS.length} 個</p></div>
        </div>
      )}
      <div className="controls">
        <button className="primary" onClick={() => setPlaying(!playing)}>{playing ? '暫停' : '播放'}</button>
        <div className="speeds" role="group" aria-label="播放速度">
          {SPEEDS.map((s) => <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>)}
        </div>
        <button aria-pressed={wide} onClick={() => setWide(!wide)}>大筆刷</button>
      </div>
      <div className="couple-grid">
        <div>
          <div>
            <canvas ref={canvas} className="tank" width={W} height={H} role="img" aria-label="沙盒缸，點一下或拖曳來放東西，數量寫在旁邊"
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = null; touch(e) }}
              onPointerMove={(e) => { if (e.buttons) touch(e) }} />
            <div className="brushes" role="group" aria-label="要放什麼">
              {TOOLS.map((t) => (
                <button key={t.id} aria-pressed={tool === t.id} onClick={() => setTool(t.id)}><Icon name={t.icon} />{t.name}</button>
              ))}
            </div>
            <p>點缸子放一個，按住拖曳可以一直放。{shown.critters.length >= CRITTER_MAX && `已經有 ${CRITTER_MAX} 隻以上，先放不下了。`}</p>
          </div>
        </div>
        <div>
          <div className="card">
            <h2>生態指數 {ecoIndex(shown)}</h2>
            <div className="stats">
              <span><b>{count.plants}</b>植物</span><span><b>{count.grazers}</b>草食</span><span><b>{count.hunters}</b>肉食</span>
              {count.invaders > 0 && <span><b className="off">{count.invaders}</b>入侵種</span>}
            </div>
          </div>
          <div className="card">
            <h2>世界規則</h2>
            {(Object.keys(LAW_INFO) as (keyof Laws)[]).map((l) => {
              const [min, max] = LAW_RANGE[l]
              return (
                <label className="law" key={l}><span>{LAW_INFO[l]}</span>
                  <input type="range" min={min} max={max} step={0.25} value={laws[l]}
                    style={{ '--fill': `${((laws[l] - min) / (max - min)) * 100}%` } as React.CSSProperties}
                    onChange={(e) => setLaws({ ...laws, [l]: Number(e.target.value) })} />
                  <output>{laws[l]}×</output>
                </label>
              )
            })}
            <button onClick={() => setLaws(NORMAL)}>恢復正常</button>
          </div>
          <div className="card">
            <h2>小挑戰（{won.length}／{GOALS.length}）</h2>
            <ul className="goals">
              {GOALS.map((g, i) => {
                const at = progress[i] ?? 0
                return (
                  <li key={g.id} className={won.includes(g.id) ? 'won' : ''}><b>{g.name}</b><small>{g.text}{g.need > 1 && at > 0 && `（${at}／${g.need}）`}</small>
                    {g.need > 1 && !won.includes(g.id) && <div className="meter"><div style={{ width: `${(at / g.need) * 100}%` }} /></div>}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
      <div className="actions">
        <button onClick={() => replace(emptyWorld())}>清空整缸</button>
        <button onClick={() => replace(startWorld(anySeed()))}>換一缸平衡的</button>
        <button onClick={() => setLink(`${location.href.split('#')[0]}#sandbox=${encodePayload(packTank(now(), laws))}`)}>分享這一缸</button>
        {!keep && <a className="btn" href="#/sandbox">回我自己的缸</a>}
      </div>
      {link && <CopyBox label="缸子連結（對方打開會從這個樣子開始，之後各自發展）" value={link} />}
    </section>
  )
}

function drawPoison(ctx: CanvasRenderingContext2D, w: World) {
  ctx.fillStyle = '#8b3fc4'
  ctx.beginPath()
  w.plants.forEach((v, cell) => {
    if (v !== POISON_PLANT) return
    const [x, y] = cellCenter(cell)
    ctx.moveTo(x + 6, y - 4); ctx.arc(x, y - 4, 6, 0, Math.PI * 2)
  })
  ctx.fill()
}

function drawBolt(ctx: CanvasRenderingContext2D, cell: number, p: number) {
  const [x, y] = cellCenter(cell)
  ctx.globalAlpha = 1 - p
  ctx.fillStyle = '#fff3a8'
  ctx.beginPath(); ctx.arc(x, y, 60 + p * 60, 0, Math.PI * 2); ctx.fill()
  ctx.lineJoin = 'round'
  for (const [color, width] of [[INK, 16], ['#ffd93b', 9]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    for (let k = 0; k <= 6; k++) ctx.lineTo(x + (k === 6 ? 0 : k % 2 ? 18 : -18), (y * k) / 6)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}
