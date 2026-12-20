import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { ecoIndex } from '../../sim/eco/world'
import { COUPLE_ECO } from '../../sim/couple/params'
import { drawTank } from '../eco/drawTank'
import { type Album, openPhoto } from './album'

const FRAME_MS = 250

export function AlbumCard({ album, dateOf }: { album: Album; dateOf: (day: number) => string }) {
  const [open, setOpen] = useState(false)
  const days = useMemo(() => Object.keys(album).map(Number).sort((a, b) => a - b), [album])
  if (days.length === 0) return <div className="card"><h2>相簿</h2><p>每天半夜會自動拍一張，明天再來看。</p></div>
  return (
    <details className="card" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>相簿（{days.length} 張）</summary>
      {open && <Viewer album={album} days={days} dateOf={dateOf} />}
    </details>
  )
}

function Viewer({ album, days, dateOf }: { album: Album; days: number[]; dateOf: (day: number) => string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [at, setAt] = useState(days.length - 1)
  const [playing, setPlaying] = useState(false)
  const i = Math.min(at, days.length - 1)
  const day = days[i]
  const world = useMemo(() => openPhoto(album[day]), [album, day])

  useEffect(() => { if (world) drawTank(ref.current!.getContext('2d')!, [world], 0) }, [world])
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => (i < days.length - 1 ? setAt(i + 1) : setPlaying(false)), FRAME_MS)
    return () => clearTimeout(timer)
  }, [playing, i, days.length])

  return (
    <>
      <canvas ref={ref} className="tank" role="img" aria-label={`第 ${day} 天結束時的缸子`} />
      <p>第 {day} 天結束，{dateOf(day)}{world && `，生態指數 ${ecoIndex(world, COUPLE_ECO)}`}</p>
      {days.length > 1 && (
        <div className="actions">
          <button onClick={() => { if (!playing && i === days.length - 1) setAt(0); setPlaying(!playing) }}>{playing ? '停' : '播放縮時'}</button>
          <input type="range" aria-label="第幾張" min={0} max={days.length - 1} value={i} style={{ '--fill': `${(i / (days.length - 1)) * 100}%` } as CSSProperties}
            onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)) }} />
        </div>
      )}
    </>
  )
}
