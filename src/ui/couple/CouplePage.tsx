import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { census, ecoIndex } from '../../sim/eco/world'
import type { Critter, World } from '../../sim/eco/types'
import { coldness, MILESTONES, streaks } from '../../sim/couple/bond'
import { decodeTank, encodeTank } from '../../sim/couple/codes'
import {
  addCare, addPet, CARES, type CoupleWorld, dayOf, type Entry, entryOwner, partnerOf, spellOn, type Tank, tankId, tankTick, tend, tickAt, todaysEntry, type Who,
} from '../../sim/couple/game'
import { COUPLE_ECO, DAY } from '../../sim/couple/params'
import { cleanName, NAME_MAX } from '../../sim/names'
import { Scene } from '../art/Scene'
import { CopyBox } from '../CopyBox'
import { TankLegend } from '../eco/TankLegend'
import { type Album, addPhotos, loadAlbum } from './album'
import { AlbumCard } from './AlbumCard'
import { CareForm } from './CareForm'
import { catchUp } from './catchUp'
import { careText, ROLES, SPELL_TEXT } from './labels'
import { graveText, near, petName, Pets } from './Pets'
import { LIST_KEY, loadMarks, loadTanks, type Mark, removeTank, saveMarks, saveTank } from './save'
import { type Look, TankCanvas } from './TankCanvas'

const minutesNow = () => Math.floor(Date.now() / 60_000)
const nameOf = (t: Tank, who: Who) => t.names[who] ?? ROLES[who].name
const title = (t: Tank) => `${nameOf(t, 0)}和${nameOf(t, 1)}的缸`
const dateOf = (t: Tank, tick: number) => new Date((t.created + tick) * 60_000).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })

export function CoupleHome() {
  const [tanks, setTanks] = useState(loadTanks)
  const [name, setName] = useState('')
  const [role, setRole] = useState<Who>(0)
  const clean = cleanName(name)
  const create = () => {
    const now = new Date()
    const tank: Tank = {
      seed: crypto.getRandomValues(new Uint32Array(1))[0], created: minutesNow(),
      offset: now.getHours() * 60 + now.getMinutes(), names: role === 0 ? [clean, null] : [null, clean], log: [], pets: [], notes: {},
    }
    saveTank(tank, role)
    location.hash = `#/couple/${tankId(tank)}`
  }
  return (
    <section className="narrow">
      <Scene kind="couple" className="banner" />
      <h1>情侶生態缸</h1>
      <p>兩個人一起養一個缸，一個管天氣，一個管生物。缸子跟著真實時間走，每人每天照顧一次，再把連結傳給對方。</p>
      {tanks.length > 0 && (
        <div className="tanks">
          {tanks.map(({ tank }) => (
            <div className="card" key={tankId(tank)}>
              <a href={`#/couple/${tankId(tank)}`}>{title(tank)}</a>
              <small>第 {dayOf(tank, tickAt(tank, minutesNow())) + 1} 天</small>
              <button onClick={() => {
                if (!confirm(`要移除「${title(tank)}」嗎？這台裝置上的紀錄和便條會刪掉，不能復原。`)) return
                removeTank(tankId(tank))
                setTanks(loadTanks())
              }}>移除</button>
            </div>
          ))}
        </div>
      )}
      <div className="card">
        <h2>開一個新的缸</h2>
        <label>你的暱稱<input value={name} maxLength={NAME_MAX * 2} onChange={(e) => setName(e.target.value)} /></label>
        <div className="cards" role="group" aria-label="你要當">
          {([0, 1] as const).map((w) => (
            <button key={w} aria-pressed={role === w} onClick={() => setRole(w)}>{ROLES[w].name}<small>{ROLES[w].text}</small></button>
          ))}
        </div>
        <button className="primary" disabled={!clean} onClick={create}>開始養</button>
      </div>
    </section>
  )
}

export function JoinPage({ code }: { code: string }) {
  const parsed = useMemo(() => decodeTank(code), [code])
  const known = useMemo(() => (parsed.ok ? loadTanks().find((s) => tankId(s.tank) === tankId(parsed.tank)) : undefined), [parsed])
  const [name, setName] = useState('')
  const enter = useCallback((tank: Tank, me: Who) => {
    saveTank(tank, me)
    location.replace(`#/couple/${tankId(tank)}`)
  }, [])
  useEffect(() => { if (parsed.ok && known) enter(parsed.tank, known.me) }, [parsed, known, enter])

  if (!parsed.ok) {
    return <section><h1>打不開這個缸</h1><p>{parsed.error}</p><a className="btn" href="#/couple">回到情侶生態缸</a></section>
  }
  if (known) return null
  const { tank } = parsed
  const clean = cleanName(name)
  return (
    <section className="narrow">
      <h1>你是誰？</h1>
      <p>這是{tank.names.filter(Boolean).join('和')}的生態缸，這台裝置還沒打開過。</p>
      <div className="tanks">
        {([0, 1] as const).map((who) => (tank.names[who]
          ? <div className="card join" key={who}><button onClick={() => enter(tank, who)}>我是{tank.names[who]}（{ROLES[who].name}）</button></div>
          : (
            <div className="card" key={who}>
              <div className="join" style={{ flex: 1 }}>
                <h2>加入當{ROLES[who].name}</h2>
                <p>{ROLES[who].text}</p>
                <label>你的暱稱<input value={name} maxLength={NAME_MAX * 2} onChange={(e) => setName(e.target.value)} /></label>
                <button className="primary" disabled={!clean || tank.names.includes(clean)}
                  onClick={() => enter({ ...tank, names: who === 0 ? [clean, tank.names[1]] : [tank.names[0], clean] }, who)}>一起養</button>
                {tank.names.includes(clean) && <small role="status">暱稱不能跟對方一樣</small>}
              </div>
            </div>
          )))}
      </div>
    </section>
  )
}

export function TankPage({ id }: { id: string }) {
  const find = useCallback(() => loadTanks().find((s) => tankId(s.tank) === id), [id])
  const [saved, setSaved] = useState(find)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => { if (e.key === LIST_KEY) setSaved((old) => find() ?? old) }
    addEventListener('storage', onStorage)
    return () => removeEventListener('storage', onStorage)
  }, [find])
  if (!saved) {
    return <section><h1>這台裝置沒有這個缸</h1><p>請對方再傳一次連結給你。</p><a className="btn" href="#/couple">回到情侶生態缸</a></section>
  }
  return <Keeper tank={saved.tank} me={saved.me} onCare={(tank) => setSaved(saveTank(tank, saved.me))} />
}

function useMinute(): number {
  const [now, setNow] = useState(minutesNow)
  useEffect(() => {
    const timer = setInterval(() => setNow(minutesNow()), 2000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** 最近的世界，最後一個是現在（今天剛做的操作已經生效）。還在快轉時是 null。 */
function useFrames(tank: Tank, tick: number): { frames: CoupleWorld[] | null; progress: number; album: Album } {
  const kept = useRef<{ recent: Mark[]; marks: Mark[] } | null>(null)
  const [frames, setFrames] = useState<CoupleWorld[] | null>(null)
  const [progress, setProgress] = useState(0)
  const [album, setAlbum] = useState(() => loadAlbum(tankId(tank)))
  useEffect(() => {
    let stopped = false
    const id = tankId(tank)
    kept.current ??= { recent: [], marks: loadMarks(id) }
    void catchUp(tank, tick, kept.current.recent, kept.current.marks, setProgress, () => stopped).then((r) => {
      if (!r || stopped) return
      kept.current = r
      if (r.ran > 1) saveMarks(id, r.marks)
      if (Object.keys(r.photos).length > 0) setAlbum(addPhotos(id, r.photos))
      const worlds = r.recent.map((m) => m.world)
      setFrames([...worlds.slice(0, -1), tend(worlds[worlds.length - 1], tank)])
    })
    return () => { stopped = true }
  }, [tank, tick])
  return { frames, progress, album }
}

function Keeper({ tank, me, onCare }: { tank: Tank; me: Who; onCare: (t: Tank) => void }) {
  const tick = tickAt(tank, useMinute())
  const { frames, progress, album } = useFrames(tank, tick)
  const [replay, setReplay] = useState(0)
  const [choosing, setChoosing] = useState(false)
  const [chosenId, setChosenId] = useState<number | null>(null)
  const [found, setFound] = useState('')
  const world = frames && frames[frames.length - 1]
  const chosen = (choosing && world?.critters.find((c) => c.id === chosenId && !c.pet)) || null
  const streak = streaks(tank, tick)
  const cold = coldness(tank, tick)
  const look = useMemo((): Look => ({
    longest: streak.longest, fog: cold.level,
    tags: new Map([...(world?.pets ?? []).map((p) => [p.critter, petName(tank, p.id)] as const), ...(chosen ? [[chosen.id, '這隻'] as const] : [])]),
  }), [streak.longest, cold.level, world, tank, chosen])
  const onPick = (cell: number) => {
    if (!world) return
    const closest = <T extends { cell: number }>(list: readonly T[]) =>
      list.filter((x) => near(x.cell, cell) <= 2).sort((a, b) => near(a.cell, cell) - near(b.cell, cell))[0] as T | undefined
    if (choosing) {
      const c = closest(world.critters.filter((x) => !x.pet))
      if (c) setChosenId(c.id)
      return
    }
    const grave = closest(world.graves)
    setFound(grave ? graveText(tank, grave) : '')
  }
  const onName = (c: Critter, name: string) => {
    setChoosing(false)
    onCare(addPet(tank, tankTick(world!), c.id, c.cell, name))
  }
  const other = partnerOf(me)
  const day = dayOf(tank, tick)
  const mine = todaysEntry(tank, me, tick)
  const theirs = todaysEntry(tank, other, tick)
  const joined = tank.names[other] !== null
  const letter = tank.log.findLast((e) => entryOwner(e) === other && tank.notes[e.id])
  return (
    <section>
      <p className="tick">第 {day + 1} 天，{SPELL_TEXT[spellOn(tank.seed, day)]}</p>
      <h1>{title(tank)}</h1>
      {cold.level > 0 && <p className="cold" role="status">{cold.who === me
        ? `你${cold.days >= 3 ? ` ${cold.days} 天沒照顧` : '回來照顧'}了，${cold.days >= 3 ? '玻璃起霧了' : '霧正在散'}。`
        : cold.days >= 3 ? `${cold.days} 天沒收到${nameOf(tank, other)}的紀錄，玻璃起霧了。` : `${nameOf(tank, other)}回來了，霧正在散。`}</p>}
      <div className="couple-grid">
        <div>
          {letter && (
            <blockquote className="paper">
              <p>{tank.notes[letter.id]}</p>
              <footer>{nameOf(tank, other)}，{dateOf(tank, letter.tick)}，{careText(CARES[letter.care])}</footer>
            </blockquote>
          )}
          <div>
            {frames ? <TankCanvas frames={frames} replay={replay} look={look} hold={choosing} onPick={onPick} />
              : <div className="paused" role="status">正在補上你不在的時間 {Math.floor(progress * 100)}%</div>}
            <TankLegend />
            <p role="status">{found}</p>
            {frames && <button onClick={() => setReplay(replay + 1)}>重看最近一個半小時</button>}
          </div>
          {world && <Health world={world} />}
          {world && <Pets tank={tank} world={world} gardener={me === 1} choosing={choosing} chosen={chosen} onName={onName}
            onChoosing={(on, pick) => { setChoosing(on); setChosenId(pick?.id ?? null); setFound('') }} />}
          <AlbumCard album={album} dateOf={(d) => dateOf(tank, d * DAY - tank.offset - 1)} />
        </div>
        <div>
          {mine ? (
            <div className="card">
              <h2>你今天照顧過了</h2>
              <p>{careText(CARES[mine.care])}</p>
              {tank.notes[mine.id] && <p><q>{tank.notes[mine.id]}</q></p>}
              <small>{untilTomorrow(tank, tick)}後可以再照顧一次</small>
            </div>
          ) : (
            <CareForm who={me} partner={nameOf(tank, other)} onDone={(care, note) => onCare(addCare(tank, tickAt(tank, minutesNow()), care, note))} />
          )}
          <Send tank={tank} joined={joined} partner={nameOf(tank, other)} ready={!!mine} />
          <p>{!joined ? `${ROLES[other].name}還沒加入。對方加入後，要把連結傳回來給你。`
            : theirs ? `${nameOf(tank, other)}今天照顧過了。` : `還沒收到${nameOf(tank, other)}今天的紀錄。`}</p>
          <Milestones {...streak} />
          {tank.log.length > 0 && <Diary tank={tank} />}
        </div>
      </div>
    </section>
  )
}

function untilTomorrow(t: Tank, tick: number): string {
  const left = (dayOf(t, tick) + 1) * DAY - t.offset - tick
  return left >= 60 ? `${Math.floor(left / 60)} 小時 ${left % 60} 分` : `${left} 分鐘`
}

function Health({ world }: { world: World }) {
  const c = census(world, undefined, COUPLE_ECO)
  const index = ecoIndex(world, COUPLE_ECO)
  const weights = [c.plants * COUPLE_ECO.plantWeight, c.grazers, c.hunters * COUPLE_ECO.hunterWeight]
  const total = weights[0] + weights[1] + weights[2] || 1
  const word = (n: number, share: number) => (n === 0 ? '沒有了' : share < 0.19 ? '太少' : share > 0.56 ? '太多' : '剛好')
  const rows = [['植物', c.plants], ['草食動物', c.grazers], ['肉食動物', c.hunters]] as const
  return (
    <div className="card">
      <h2>生態指數</h2>
      <p className="index"><strong>{index}</strong> <small>滿分 100，三種越平均越高</small></p>
      <div className="meter"><div style={{ width: `${index}%` }} /></div>
      <div className="stats">
        {rows.map(([name, n], i) => {
          const w = word(n, weights[i] / total)
          return <div key={name}>{name}<b>{n}</b><span className={w === '剛好' ? '' : 'off'}>{w}</span></div>
        })}
      </div>
    </div>
  )
}

function Send({ tank, joined, partner, ready }: { tank: Tank; joined: boolean; partner: string; ready: boolean }) {
  const url = useMemo(() => `${location.origin}${location.pathname}#couple=${encodeTank(tank)}`, [tank])
  const share = () => { navigator.share({ title: title(tank), url }).catch(() => { /* 對方按了取消 */ }) }
  return (
    <div className="card">
      <h2>{joined ? `傳給${partner}` : `邀請${partner}`}</h2>
      <p>{joined ? (ready ? '把今天的照顧和便條傳過去。' : '照顧完再傳，對方才看得到。') : '對方打開連結就能一起養。'}</p>
      {'share' in navigator && <button className={ready || !joined ? 'primary' : ''} onClick={share}>傳送連結</button>}
      <CopyBox label="連結" value={url} />
    </div>
  )
}

function Milestones({ current, longest }: { current: number; longest: number }) {
  return (
    <div className="card">
      <h2>連續照顧 {current} 天</h2>
      <p><small>兩個人都有照顧才算一天，最長 {longest} 天。</small></p>
      <ul className="record">
        {MILESTONES.map((m) => (
          <li key={m.days}>{longest >= m.days ? <><b>{m.name}</b>，已經解鎖</> : `連續 ${m.days} 天解鎖${m.name}，還差 ${m.days - current} 天`}</li>
        ))}
      </ul>
    </div>
  )
}

function Diary({ tank }: { tank: Tank }) {
  const line = (e: Entry) => (
    <li key={e.id}>
      <small>第 {dayOf(tank, e.tick) + 1} 天，{dateOf(tank, e.tick)}</small><br />
      {nameOf(tank, entryOwner(e))}{careText(CARES[e.care])}
      {tank.notes[e.id] && <q>{tank.notes[e.id]}</q>}
    </li>
  )
  return (
    <details className="card">
      <summary>交換日記（{tank.log.length} 篇）</summary>
      <ul className="diary">{[...tank.log].reverse().map(line)}</ul>
    </details>
  )
}
