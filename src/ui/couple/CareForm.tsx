import { useState } from 'react'
import { REGIONS } from '../../sim/eco/types'
import { type Care, careIndex, type Who } from '../../sim/couple/game'
import { cleanNote, NOTE_MAX } from '../../sim/couple/codes'
import { Icon, type IconName } from '../art/Icon'
import { careText } from './labels'

type Draft = Care | { type: 'feed' } | { type: 'release'; kind: 'grazer' | 'hunter' } | { type: 'move'; from?: number }

const WEATHER: [string, [string, string, Care][]][] = [
  ['光照（維持一天）', [['調亮', '植物長得快', { type: 'light', up: true }], ['調暗', '植物長得慢', { type: 'light', up: false }]]],
  ['天空', [['下雨', '馬上冒出一批植物', { type: 'sky', rain: true }], ['放晴', '曬乾四分之一的植物', { type: 'sky', rain: false }]]],
  ['水溫（維持一天）', [['調高', '動物餓得快', { type: 'heat', up: true }], ['調低', '動物餓得慢', { type: 'heat', up: false }]]],
]
const GARDEN: [string, string, Draft][] = [
  ['撒食物', '選一區長出植物', { type: 'feed' }],
  ['放生草食動物', '選一區放 14 隻', { type: 'release', kind: 'grazer' }],
  ['放生肉食動物', '選一區放 4 隻', { type: 'release', kind: 'hunter' }],
  ['搬家', '把 10 隻動物搬到別區', { type: 'move' }],
]

function iconOf(d: Draft): IconName {
  if (d.type === 'light') return d.up ? 'sun' : 'dim'
  if (d.type === 'sky') return d.rain ? 'rain' : 'sun'
  if (d.type === 'release') return d.kind === 'hunter' ? 'hunter' : 'release'
  return d.type
}

function complete(d: Draft | null): Care | null {
  if (!d) return null
  if (d.type === 'feed' || d.type === 'release') return 'region' in d ? d : null
  if (d.type === 'move') return 'to' in d ? d : null
  return d
}

export function CareForm({ who, partner, onDone }: { who: Who; partner: string; onDone: (care: number, note: string) => void }) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [note, setNote] = useState('')
  const care = complete(draft)
  const left = NOTE_MAX - [...note].length

  const pickRegion = (r: number) => {
    if (draft?.type === 'feed') setDraft({ type: 'feed', region: r })
    if (draft?.type === 'release') setDraft({ type: 'release', kind: draft.kind, region: r })
    if (draft?.type !== 'move') return
    if ('to' in draft || draft.from === undefined) setDraft({ type: 'move', from: r })
    else if (draft.from !== r) setDraft({ type: 'move', from: draft.from, to: r })
  }
  const picked = (r: number) => !!draft && (('region' in draft && draft.region === r)
    || (draft.type === 'move' && (draft.from === r || ('to' in draft && draft.to === r))))
  const isKind = (d: Draft) => draft?.type === d.type && (d.type !== 'release' || (draft as { kind?: string }).kind === d.kind)

  return (
    <div className="card care">
      <h2>今天要做什麼？</h2>
      {who === 0 && WEATHER.map(([title, options]) => (
        <div key={title}>
          <h3>{title}</h3>
          <div className="cards">
            {options.map(([name, text, c]) => (
              <button key={name} aria-pressed={!!care && careIndex(care) === careIndex(c)} onClick={() => setDraft(c)}><Icon name={iconOf(c)} /><b>{name}</b><small>{text}</small></button>
            ))}
          </div>
        </div>
      ))}
      {who === 1 && (
        <div className="cards">
          {GARDEN.map(([name, text, d]) => (
            <button key={name} aria-pressed={isKind(d)} onClick={() => { if (!isKind(d)) setDraft(d) }}><Icon name={iconOf(d)} /><b>{name}</b><small>{text}</small></button>
          ))}
        </div>
      )}
      {who === 1 && draft && (
        <>
          <h3>{draft.type !== 'move' ? '哪一區？' : draft.from === undefined || 'to' in draft ? '從哪一區搬？' : `從${REGIONS[draft.from]}搬到哪一區？`}</h3>
          <div className="map">
            {REGIONS.map((name, r) => <button key={name} aria-pressed={picked(r)} onClick={() => pickRegion(r)}>{name}</button>)}
          </div>
        </>
      )}
      <label>給{partner}的便條（可以不寫）
        <textarea rows={2} value={note} onChange={(e) => setNote([...e.target.value].slice(0, NOTE_MAX).join(''))} />
        <small>還可以寫 {left} 個字</small>
      </label>
      <button className="primary" disabled={!care} onClick={() => care && onDone(careIndex(care), cleanNote(note))}>
        {care ? `就這樣：${careText(care)}` : '先選一件事'}
      </button>
      <p><small>一天只能照顧一次，按下去就不能改。</small></p>
    </div>
  )
}
