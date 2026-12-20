import { type CSSProperties, type ReactNode, useMemo, useState } from 'react'
import { botAction, encodeGame, type RumorGame } from '../../sim/rumor/codes'
import { awards, believers, runAll, score } from '../../sim/rumor/sim'
import { rumorText } from '../../sim/rumor/text'
import { tickRng } from '../../sim/rng'
import { BELIEVES, IMMUNE, type RumorAction, type RumorEvent, type RumorState, TAGS, TRAITS, UNHEARD } from '../../sim/rumor/types'
import { Confetti } from '../art/Confetti'
import { PassPhone } from '../PassPhone'
import { CopyBox } from '../CopyBox'
import { LineChart, SampleTable } from '../LineChart'
import { PALETTE } from '../palette'
import { TRAIT_INFO } from './DesignForm'
import { layoutCommunity } from './layout'
import { NetworkView } from './NetworkView'
import { TurnForm } from './TurnForm'

const KIND = {
  smallWorld: '像班級的社群：大家朋友數差不多，謠言一圈一圈傳',
  scaleFree: '像社群媒體的社群：少數網紅朋友特別多',
}

export interface LiveTurns {
  /** 前面幾則是真人的，後面是電腦 */
  humans: number
  /** 每幾回合行動一次，0 是不行動 */
  every: number
  onTurn: (round: number, actions: RumorAction[]) => void
}

/** live：第一次看，播完之前不公布起點和配點。 */
export function Theatre({ game, live, actions }: { game: RumorGame; live: LiveTurns | null; actions?: ReactNode }) {
  const { community, rumors, turns } = game
  const states = useMemo(() => runAll(community, rumors, turns), [community, rumors, turns])
  const spots = useMemo(() => layoutCommunity(community), [community])
  const last = states.length - 1
  // 重新整理後，從最近一次選完行動的地方接著播
  const [round, setRound] = useState(() => (live ? Math.max(0, ...Object.keys(turns).map(Number)) : 0))
  const [chosen, setChosen] = useState<(RumorAction | null)[] | null>(null)
  const [ready, setReady] = useState(false)
  const [moving, setMoving] = useState(false)
  const [auto, setAuto] = useState(false)
  const [revealed, setRevealed] = useState(!live)
  const [focus, setFocus] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [link, setLink] = useState('')
  const state = states[round]
  const over = round === last
  const names = rumors.map((r) => r.player)
  // 開局只有起點有顏色，播完前先當成大家都沒聽過
  const masked = useMemo(() => maskStart(states[0]), [states])
  const shown = round === 0 && !revealed ? masked : state

  const waiting = (r: number) => live !== null && live.every > 0 && r > 0 && r < last && r % live.every === 0 && !turns[r]
  const choose = (action: RumorAction | null) => {
    const all = [...chosen!, action]
    setReady(false)
    scrollTo(0, 0)
    if (all.length < live!.humans) { setChosen(all); return }
    const bots = rumors.slice(live!.humans).map((_, i) => botAction(state, live!.humans + i, tickRng(community.seed, 5000 + round * 10 + i)))
    setChosen(null)
    live!.onTurn(round, [...all, ...bots].filter((a) => a !== null))
    setMoving(true)
  }

  const onDone = () => {
    const next = round + 1
    setRound(next)
    if (next === last) { setRevealed(true); setAuto(false); setMoving(false) } else if (!auto || waiting(next)) setMoving(false)
  }
  const replay = () => { setRound(0); setAuto(true); setMoving(true) }

  if (chosen) {
    const name = names[chosen.length]
    return ready ? <TurnForm key={chosen.length} state={state} player={chosen.length} spots={spots} onDone={choose} />
      : <PassPhone key={chosen.length} name={name} onReady={() => { setReady(true); scrollTo(0, 0) }}>
        <p>第 {round} 回合結束，秘密選一個行動。</p>
      </PassPhone>
  }
  const honours = over && revealed ? awards(states) : []
  const ranks = score(state)
  const first = ranks.filter((r) => r.rank === 1)
  const samples = states.slice(round === 0 && !revealed ? 1 : 0, round + 1).map((s) => ({ at: s.round, values: believers(s) }))
  return (
    <section className="arena">
      {over && revealed && (
        <div className="winner" role="status">
          <Confetti colors={first.map((r) => PALETTE[r.rumor]).concat('#ffffff', '#ffcf5c')} />
          <div>
            <h1>{first.map((r) => names[r.rumor]).join('、')}獲勝！</h1>
            <p>{first.length === 1 && `「${rumorText(state.rumors[first[0].rumor].text)}」`}騙到 {first[0].believers} 人</p>
          </div>
        </div>
      )}
      <div className="controls">
        {over
          ? <button className="primary" onClick={replay}>重播</button>
          : waiting(round) && !moving ? <button className="primary" onClick={() => setChosen([])}>輪流選行動</button>
          : <button className="primary" disabled={moving} onClick={() => setMoving(true)}>下一回合</button>}
        {!over && <button aria-pressed={auto} onClick={() => { setAuto(!auto); if (!auto && !waiting(round)) setMoving(true) }}>
          {auto ? '停止自動播放' : '自動播放'}</button>}
        <span className="tick" role="status">第 {round}／{last} 回合</span>
      </div>
      <p>{KIND[community.kind]}。</p>
      <div className="arena-grid">
        <div>
          <NetworkView from={shown} to={moving ? states[round + 1] : null} spots={spots} colors={PALETTE}
            focus={focus} selected={selected} showStarts={revealed} hideMessages={round === 0 && !revealed}
            onDone={onDone} onSelect={setSelected} />
          <small>睡著的沒聽過，白臉的聽過但不信，張嘴的信了，兩色是同時信兩則，戴口罩的對某則免疫{revealed && '，圓圈是起點'}。</small>
        </div>
        <div className="side">
          <div className="card">
            <h2>{over ? '最終排名' : '目前排名'}</h2>
            {round === 0 && !revealed ? <p>謠言已經放出去了。起點在哪，播完才公布。</p> : (
              <ol className="ranking">
                {ranks.map((r) => {
                  const rumor = state.rumors[r.rumor]
                  return (
                    <li key={r.rumor}>
                      <button aria-pressed={focus === r.rumor} style={{ '--team': PALETTE[r.rumor], '--share': `${(r.believers / community.people.length) * 100}%` } as CSSProperties}
                        onClick={() => setFocus(focus === r.rumor ? null : r.rumor)}>
                        <b>{r.rank}</b><i style={{ background: PALETTE[r.rumor] }} />
                        <span>{rumor.player}
                          <small className="line">{rumorText(rumor.text)}</small>
                          {honours.filter((a) => a.rumor === r.rumor).map((a) => <em key={a.title}>{a.title}：{a.reason}</em>)}
                          {over && revealed && <small className="line">
                            {TAGS[rumor.tag]}，{TRAITS.map((t) => `${TRAIT_INFO[t].name} ${rumor.traits[t]}`).join('、')}，{rumor.starts.length} 個起點
                          </small>}
                        </span>
                        <strong>{r.believers} 人</strong>
                      </button>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
          {round > 0 && Object.keys(turns).length > 0 && <Events round={round} events={state.events} names={names} revealed={revealed} people={community.people} />}
          <PersonCard id={selected} state={shown} revealed={revealed} />
        </div>
      </div>
      {samples.length > 0 && (
        <div className="card">
          <h2>相信人數</h2>
          <LineChart samples={samples} names={names} colors={PALETTE} end={last} unit="回合"
            label="每則謠言的相信人數隨回合的變化" focus={focus} />
          <details><summary>看數字</summary><SampleTable samples={samples} names={names} unit="回合" /></details>
        </div>
      )}
      <div className="actions">
        {(over || !live) && actions}
        {revealed && <button onClick={() => setLink(`${location.href.split('#')[0]}#rumor=${encodeGame(game)}`)}>分享回放</button>}
      </div>
      {link && <CopyBox label="回放連結（誰打開都是同一個結果）" value={link} />}
    </section>
  )
}

function maskStart(s: RumorState): RumorState {
  return { ...s, beliefs: s.beliefs.map(() => []), status: s.status.map((row) => row.map(() => UNHEARD)) }
}

/** 播完之前只說發生什麼事，不說是誰做的。 */
function Events({ round, events, names, revealed, people }: {
  round: number; events: readonly RumorEvent[]; names: string[]; revealed: boolean; people: readonly { name: string }[]
}) {
  const who = (e: RumorEvent) => (revealed ? names[e.by] : '有人')
  return (
    <div className="card">
      <h2>第 {round} 回合的行動</h2>
      <ul className="heard">
        {events.length === 0 && <li>這回合沒有行動。</li>}
        {events.map((e, i) => (
          <li key={i}><i style={{ background: PALETTE[e.rumor] }} />
            {e.type === 'debunk' ? `${who(e)}幫${names[e.rumor]}的謠言闢謠，${e.immune} 人免疫`
              : e.type === 'boost' ? `${names[e.rumor]}的謠言加碼${revealed ? `，找了${people[e.person!].name}` : ''}`
                : `${names[e.rumor]}的謠言換了主題，流失 ${e.lost} 人`}
          </li>
        ))}
      </ul>
    </div>
  )
}

function PersonCard({ id, state, revealed }: { id: number | null; state: RumorState; revealed: boolean }) {
  if (id === null) return <div className="card"><h2>社群裡的人</h2><p>點圖上的任一個人看看。</p></div>
  const p = state.community.people[id]
  const percent = (v: number) => `${Math.round(v * 100)}%`
  return (
    <div className="card">
      <h2>{p.name}</h2>
      <p>{p.friends.length} 個朋友，喜歡{p.interests.map((t) => TAGS[t]).join('、')}。</p>
      {revealed && <p>輕信度 {percent(p.gullible)}，轉傳率 {percent(p.share)}。</p>}
      <ul className="heard">
        {state.rumors.map((r, k) => state.status[id][k] !== UNHEARD && (
          <li key={k}><i style={{ background: PALETTE[k] }} />{r.player}的謠言：{state.status[id][k] === BELIEVES ? '相信' : state.status[id][k] === IMMUNE ? '看過闢謠，免疫了' : '聽過，但不信'}</li>
        ))}
      </ul>
    </div>
  )
}
