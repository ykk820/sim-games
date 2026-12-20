import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { encodeMatch, prepareMatch } from '../../sim/evo/codes'
import { tickRng } from '../../sim/rng'
import { DEFAULT_PARAMS, type EvoParams } from '../../sim/evo/params'
import { initState, score, step } from '../../sim/evo/sim'
import { type Animal, type Birth, type EvoState, GENES, type Rule, type Species } from '../../sim/evo/types'
import { Confetti } from '../art/Confetti'
import { drawWeed, INK } from '../art/fish'
import { CopyBox } from '../CopyBox'
import { LineChart, type Sample, SampleTable } from '../LineChart'
import { bodyRadius, drawCreature } from './creature'
import { Preview } from './Preview'
import { displayColors, GENE_INFO, ruleText } from './labels'

const SPEEDS = [1, 4, 16] as const
const TICKS_PER_SECOND = 60
const SAMPLE_EVERY = 25
/** 一格畫面最多花多少毫秒跑模擬，慢的手機會變慢但不會卡死 */
const BUDGET_MS = 14
const VIEW = 720
/** 超過這麼多隻就不畫斑點和魚鰭，手機才跑得動 */
const DETAIL_LIMIT = 120

const sample = (s: EvoState): Sample => ({ at: s.tick, values: s.teams.map((t) => t.alive) })

export function Arena({ entries, params = DEFAULT_PARAMS, mine, actions }: {
  entries: Species[]; params?: EvoParams; mine?: string; actions?: ReactNode
}) {
  const { species, seed } = useMemo(() => prepareMatch(entries), [entries])
  const colors = useMemo(() => displayColors(species), [species])
  const [shown, setShown] = useState(() => initState(species, seed, params))
  const [samples, setSamples] = useState<Sample[]>(() => [sample(shown)])
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<number>(1)
  const [focus, setFocus] = useState<number | null>(null)
  const [selected, setSelected] = useState<Animal | null>(null)
  const [link, setLink] = useState('')
  const live = useRef(shown)
  const history = useRef(samples)
  const canvas = useRef<HTMLCanvasElement>(null)
  const selectedId = selected?.birth.id ?? null
  const done = shown.tick >= params.ticks

  const publish = () => {
    setShown(live.current)
    setSamples(history.current)
    setSelected((old) => old && (live.current.animals.find((a) => a.birth.id === old.birth.id) ?? old))
  }
  const restart = () => {
    live.current = initState(species, seed, params)
    history.current = [sample(live.current)]
    setSelected(null)
    setPlaying(true)
    if (speed === Infinity) setSpeed(1)
    publish()
  }

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = () => drawWorld(ctx, live.current, species, colors, params.world, focus, selectedId, playing && !still)
    draw()
    if (!playing || done) return
    let frame = 0, last = performance.now(), owed = 0, lastPublish = last
    const loop = (now: number) => {
      // 切到別的分頁再回來時，不要一次補太多
      // 第一格的 now 可能比 last 早，要夾在 0 以上；Infinity 也不能拿來乘（0 × Infinity = NaN）
      const elapsed = Math.max(0, Math.min(now - last, 100)) / 1000
      owed = speed === Infinity ? params.ticks : owed + elapsed * TICKS_PER_SECOND * speed
      last = now
      const start = performance.now()
      while (owed >= 1 && live.current.tick < params.ticks) {
        if (performance.now() - start > BUDGET_MS) { owed = 0; break }
        live.current = step(live.current, [], tickRng(seed, live.current.tick), params)
        if (live.current.tick % SAMPLE_EVERY === 0) history.current = [...history.current, sample(live.current)]
        owed--
      }
      draw()
      const finished = live.current.tick >= params.ticks
      if (finished || now - lastPublish > 200) { lastPublish = now; publish() }
      if (!finished) frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [playing, done, speed, focus, selectedId, species, colors, params, seed])

  const pick = (e: MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const unit = box.width / params.world
    const px = e.clientX - box.left, py = e.clientY - box.top
    let best: Animal | null = null, bestD = 24 * 24
    for (const a of live.current.animals) {
      const d = (a.x * unit - px) ** 2 + (a.y * unit - py) ** 2
      if (d < bestD) { bestD = d; best = a }
    }
    setSelected(best)
  }

  const { ranking, awards } = score(shown)
  const names = species.map((s) => s.name)
  const winners = ranking.filter((r) => r.rank === 1)
  const most = Math.max(1, ...ranking.map((r) => r.alive))
  return (
    <section className="arena">
      {done && (
        <div className="winner" role="status">
          <Confetti colors={winners.map((r) => colors[r.team]).concat('#ffffff', '#ffcf5c')} />
          <Preview species={{ ...species[winners[0].team], color: colors[winners[0].team] }} width={190} height={120} scale={21} />
          <div>
            <h1>{winners.map((r) => names[r.team]).join('、')}獲勝！</h1>
            <p>{winners[0].alive > 0 ? `還有 ${winners[0].alive} 隻活著` : '大家都滅絕了，牠撐最久'}</p>
          </div>
        </div>
      )}
      <div className="controls">
        {done
          ? <button className="primary" onClick={restart}>重播</button>
          : <button className="primary" onClick={() => setPlaying(!playing)}>{playing ? '暫停' : '播放'}</button>}
        <div className="speeds" role="group" aria-label="播放速度">
          {SPEEDS.map((s) => <button key={s} aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}×</button>)}
          <button aria-pressed={speed === Infinity} disabled={done}
            onClick={() => { setSpeed(Infinity); setPlaying(true) }}>直接看結果</button>
        </div>
        <span className="tick">{shown.tick.toLocaleString()}／{params.ticks.toLocaleString()} tick</span>
      </div>
      <div className="arena-grid">
        <div>
          <canvas ref={canvas} className="world" onClick={pick} role="img"
            aria-label="對戰地圖，點一隻生物可以看牠的基因和家譜" />
        </div>
        <div className="side">
          <div className="card">
            <h2>{done ? '最終排名' : '目前排名'}</h2>
            <ol className="ranking">
              {ranking.map((r) => (
                <li key={r.team}>
                  <button aria-pressed={focus === r.team} style={{ '--team': colors[r.team], '--share': `${(r.alive / most) * 100}%` } as CSSProperties}
                    onClick={() => setFocus(focus === r.team ? null : r.team)}>
                    <b>{r.rank}</b><i style={{ background: colors[r.team] }} />
                    <span>{names[r.team]}{names[r.team] === mine && <small>（你）</small>}
                      {done && awards.filter((a) => a.team === r.team).map((a) => (
                        <em key={a.title}>{a.title}：{a.reason}</em>
                      ))}
                    </span>
                    <strong>{r.alive > 0 ? `${r.alive} 隻` : `第 ${r.extinctAt} tick 滅絕`}</strong>
                  </button>
                </li>
              ))}
            </ol>
            <small>點隊伍可以只看牠們</small>
          </div>
          <Inspector animal={selected} rules={selected ? shown.species[selected.birth.team].rules : []} alive={!!selected && shown.animals.includes(selected)}
            name={selected ? names[selected.birth.team] : ''} />
        </div>
      </div>
      <div className="card">
        <h2>族群數量</h2>
        <LineChart samples={samples} names={names} colors={colors} end={params.ticks} unit="tick"
          label="各物種數量隨時間的變化" focus={focus} />
        <details><summary>看數字</summary><SampleTable names={names} unit="tick"
          samples={samples.filter((s) => s.at % Math.max(SAMPLE_EVERY, Math.round(params.ticks / 10)) === 0)} /></details>
      </div>
      <div className="actions">
        {actions}
        {params === DEFAULT_PARAMS && (
          <button onClick={() => setLink(`${location.href.split('#')[0]}#evo=${encodeMatch(entries)}`)}>分享比賽</button>
        )}
      </div>
      {link && <CopyBox label="比賽連結（誰打開都是同一個結果）" value={link} />}
    </section>
  )
}

function Inspector({ animal, alive, name, rules }: { animal: Animal | null; alive: boolean; name: string; rules: readonly Rule[] }) {
  if (!animal) return <div className="card"><h2>基因和家譜</h2><p>點地圖上的任一隻看看。暫停比較好點。</p></div>
  const line: Birth[] = []
  for (let b: Birth | null = animal.birth; b; b = b.parent) line.push(b)
  return (
    <div className="card">
      <h2>{name} #{animal.birth.id}</h2>
      <p>第 {animal.birth.generation} 代，{alive ? `能量 ${animal.energy.toFixed(0)}` : '已經死了'}，吃掉 {animal.kills} 隻</p>
      {rules.length > 0 && <ul className="record">{rules.map((r, i) => <li key={i}>如果{ruleText(r)}</li>)}</ul>}
      <div className="scroll family"><table>
        <thead><tr><th>世代</th><th>出生</th>{GENES.map((g) => <th key={g}>{GENE_INFO[g].name.slice(0, 2)}</th>)}</tr></thead>
        <tbody>{line.map((b) => (
          <tr key={b.id}><td>{b.generation}</td><td>{b.tick}</td>
            {GENES.map((g) => <td key={g}>{b.dna[g].toFixed(1)}</td>)}</tr>
        ))}</tbody>
      </table></div>
    </div>
  )
}

function layer(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d')!)
  return canvas
}
let ground: HTMLCanvasElement | null = null
/** 草地只畫一次，之後每格直接貼上。 */
function meadow(px: number) {
  if (ground?.width === px) return ground
  return ground = layer(px, (ctx) => {
    ctx.fillStyle = '#dff3bd'
    ctx.fillRect(0, 0, px, px)
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(190,226,142,.55)' : 'rgba(240,250,214,.7)'
      ctx.beginPath()
      ctx.ellipse(((i * 337) % 100) / 100 * px, ((i * 589) % 100) / 100 * px, px * (0.05 + (i % 5) * 0.018), px * (0.03 + (i % 4) * 0.014), i, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}
let tuftLayer: HTMLCanvasElement | null = null
function sprout(size: number) {
  if (tuftLayer?.width === size) return tuftLayer
  return tuftLayer = layer(size, (ctx) => drawWeed(ctx, size / 2, size / 2, size * 0.62, 0, 0, 1))
}

function drawWorld(
  ctx: CanvasRenderingContext2D, state: EvoState, species: readonly Species[], colors: string[],
  world: number, focus: number | null, selectedId: number | null, lively: boolean,
) {
  const px = VIEW * Math.min(2, devicePixelRatio || 1)
  if (ctx.canvas.width !== px) ctx.canvas.width = ctx.canvas.height = px
  const unit = px / world
  ctx.drawImage(meadow(px), 0, 0)
  const tuft = sprout(Math.ceil(unit * 2.4))
  for (const p of state.plants) ctx.drawImage(tuft, p.x * unit - tuft.width / 2, p.y * unit - tuft.width / 2)
  const beat = lively ? performance.now() / 90 : 0
  for (const a of state.animals) {
    const { team, dna, id } = a.birth
    ctx.globalAlpha = focus === null || focus === team ? 1 : 0.15
    drawCreature(ctx, { dna, diet: species[team].diet, color: colors[team] }, a.x * unit, a.y * unit, a.dx, a.dy, unit, lively ? Math.sin(beat + id) : 0, false, state.animals.length < DETAIL_LIMIT)
    if (id === selectedId) {
      ctx.globalAlpha = 1
      ctx.strokeStyle = INK
      ctx.lineWidth = unit * 0.4
      ctx.beginPath()
      ctx.arc(a.x * unit, a.y * unit, (bodyRadius(dna) + 1.6) * unit, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}
