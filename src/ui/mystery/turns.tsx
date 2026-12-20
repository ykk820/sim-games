import { type ReactNode, useEffect, useState } from 'react'
import { REGIONS } from '../../sim/eco/types'
import { type Action, type Card, CARDS, type Clue, type Role, type RoundResult } from '../../sim/mystery/game'
import { Icon } from '../art/Icon'
import { PassPhone } from '../PassPhone'
import { CARD_INFO, ROLE_INFO } from './labels'

/** 先擋住，輪到的人按了才顯示內容。外面用 key 換人時會重新擋住。 */
export function Turn({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  if (!open) return <PassPhone name={name} onReady={() => { setOpen(true); scrollTo(0, 0) }}><p>{note}</p></PassPhone>
  return children
}

/** 按住才看得到身分，放開就蓋住。 */
export function Identity({ role, partners, onDone }: { role: Role; partners: string[]; onDone: () => void }) {
  const [held, setHeld] = useState(false)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    // 手指滑出按鈕、切到別的 App 都要蓋住
    const hide = () => setHeld(false)
    const events = ['pointerup', 'pointercancel', 'blur', 'keyup'] as const
    events.forEach((e) => addEventListener(e, hide))
    document.addEventListener('visibilitychange', hide)
    return () => {
      events.forEach((e) => removeEventListener(e, hide))
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  const show = () => { setHeld(true); setSeen(true) }
  return (
    <section className="pass">
      <div className="identity" aria-live="polite">
        {held ? <>
          <h1>{ROLE_INFO[role].name}</h1>
          <p>{ROLE_INFO[role].goal}</p>
          {role === 'saboteur' && <p>{partners.length ? `你的同伴：${partners.join('、')}` : '只有你一個人。'}</p>}
        </> : <h1>？？？</h1>}
      </div>
      <button className="hold" onPointerDown={show} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); show() } }}>按住看身分</button>
      <button className="primary" disabled={!seen || held} onClick={onDone}>記住了，蓋起來</button>
    </section>
  )
}

export function ActionForm({ player, role, onDone }: { player: number; role: Role; onDone: (a: Action) => void }) {
  const [card, setCard] = useState<Card | null>(null)
  const [region, setRegion] = useState<number | null>(null)
  const [dark, setDark] = useState(false)
  return (
    <section className="narrow">
      <h1>選一張卡</h1>
      <div className="cards" role="group" aria-label="行動卡">
        {CARDS.map((c) => (
          <button key={c} aria-pressed={card === c} onClick={() => setCard(c)}>
            <Icon name={c} /><b>{CARD_INFO[c].name}</b>
            <small>{dark ? `${CARD_INFO[c].dark}：${CARD_INFO[c].darkText}` : CARD_INFO[c].good}</small>
          </button>
        ))}
      </div>
      {role === 'saboteur' && (
        <label className="inline dark"><input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />用暗黑版</label>
      )}
      <h2>選一區</h2>
      <div className="map" role="group" aria-label="區域">
        {REGIONS.map((name, i) => <button key={name} aria-pressed={region === i} onClick={() => setRegion(i)}>{name}</button>)}
      </div>
      <div className="actions">
        <button className="primary" disabled={card === null || region === null}
          onClick={() => onDone({ player, card: card!, region: region!, dark: role === 'saboteur' && dark })}>選好了，蓋起來</button>
      </div>
    </section>
  )
}

/** 每個人都拿一次手機，所以看不出誰是研究員。 */
export function ClueForm({ player, role, result, names, witnessed, onDone }: {
  player: number; role: Role; result: RoundResult; names: string[]
  /** 已經用過目擊了 */
  witnessed: boolean; onDone: (c: Clue) => void
}) {
  const [test, setTest] = useState<number | null>(null)
  const [region, setRegion] = useState<number | null>(null)
  const [witness, setWitness] = useState<number | null>(null)
  const seen = witness === null ? [] : result.secret.filter((a) => a.region === witness)
  return (
    <section className="narrow">
      <h1>私下查證</h1>
      {role === 'researcher' && (
        <div className="card">
          <h2>化驗一筆行動</h2>
          <div className="votes" role="group" aria-label="化驗哪一筆">
            {result.record.map((r, i) => (
              <button key={i} disabled={test !== null && test !== i} aria-pressed={test === i} onClick={() => setTest(i)}>
                {REGIONS[r.region]}，{CARD_INFO[r.card].name}
              </button>
            ))}
          </div>
          <p role="status">{test === null ? '每回合只能化驗一筆，按了就不能換。'
            : <>結果：<b className={result.secret[test].dark ? 'evil' : ''}>{result.secret[test].dark ? '有害' : '無害'}</b></>}</p>
        </div>
      )}
      <div className="card">
        <h2>目擊</h2>
        {witnessed ? <p>你這局已經用過目擊了。</p> : <>
          <p>看某一區這回合是誰出手，看不到有沒有動手腳。整局只能用一次，可以先留著。</p>
          <div className="map" role="group" aria-label="目擊哪一區">
            {REGIONS.map((name, i) => (
              <button key={name} disabled={witness !== null && witness !== i} aria-pressed={(witness ?? region) === i} onClick={() => setRegion(i)}>{name}</button>
            ))}
          </div>
          {witness === null
            ? <div className="actions"><button disabled={region === null} onClick={() => setWitness(region)}>{region === null ? '先選一區' : `用掉目擊，看${REGIONS[region]}`}</button></div>
            : <ul className="record" role="status">
              {seen.length === 0 && <li>這回合沒有人在{REGIONS[witness]}出手。</li>}
              {seen.map((a) => <li key={a.player}><b>{names[a.player]}</b>在{REGIONS[witness]}{CARD_INFO[a.card].name}</li>)}
            </ul>}
        </>}
      </div>
      <div className="actions">
        <button className="primary" onClick={() => onDone({ player, test, witness })}>看完了，蓋起來</button>
      </div>
    </section>
  )
}

export function VoteForm({ options, onDone }: {
  options: { id: number; name: string }[]; onDone: (vote: number | null) => void
}) {
  const [vote, setVote] = useState<number | null | undefined>(undefined)
  return (
    <section className="narrow">
      <h1>你要趕走誰？</h1>
      <div className="votes" role="group" aria-label="投票">
        {options.map((o) => <button key={o.id} aria-pressed={vote === o.id} onClick={() => setVote(o.id)}>{o.name}</button>)}
        <button aria-pressed={vote === null} onClick={() => setVote(null)}>棄票</button>
      </div>
      <div className="actions">
        <button className="primary" disabled={vote === undefined} onClick={() => onDone(vote!)}>投下去，蓋起來</button>
      </div>
    </section>
  )
}

const DISCUSS_SECONDS = 180

export function Countdown() {
  const [endsAt, setEndsAt] = useState(() => Date.now() + DISCUSS_SECONDS * 1000)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000))
  return (
    <div className="countdown">
      <strong role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</strong>
      {left === 0 ? <p role="status">時間到，開始投票吧。</p> : <p>大家討論，誰最可疑？</p>}
      <button onClick={() => setEndsAt(Math.max(endsAt, Date.now()) + 60_000)}>多 1 分鐘</button>
    </div>
  )
}
