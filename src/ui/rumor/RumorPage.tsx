import { useEffect, useMemo, useState } from 'react'
import { load, save } from '../../share/storage'
import { cleanName, NAME_MAX } from '../../sim/names'
import { tickRng } from '../../sim/rng'
import { decodeGame, packRumor, packTurns, randomRumor, unpackRumor, unpackTurns } from '../../sim/rumor/codes'
import { createCommunity } from '../../sim/rumor/community'
import { MAX_PLAYERS, MIN_PLAYERS, type Rumor, type Turns } from '../../sim/rumor/types'
import { Scene } from '../art/Scene'
import { PassPhone } from '../PassPhone'
import { DesignForm } from './DesignForm'
import { Theatre } from './Theatre'

interface Saved { seed: number; humans: string[]; bots: number; rumors: Rumor[]; every: number; turns: Turns }

/** 每幾回合行動一次 */
const PACES = [[1, '每回合'], [3, '每 3 回合'], [0, '不行動，直接看']] as const

const SAVE_KEY = 'rumor:game'

function loadGame(): Saved | null {
  const raw = load(SAVE_KEY) as Partial<Record<keyof Saved, unknown>> | null
  if (!raw || !Number.isInteger(raw.seed) || !Array.isArray(raw.humans) || !Array.isArray(raw.rumors)) return null
  const humans = raw.humans.filter((h): h is string => typeof h === 'string' && cleanName(h) === h && h !== '')
  const bots = Number.isInteger(raw.bots) ? raw.bots as number : 0
  const total = humans.length + bots
  if (humans.length < 1 || bots < 0 || total < MIN_PLAYERS || total > MAX_PLAYERS) return null
  const community = createCommunity(raw.seed as number)
  const rumors = raw.rumors.map((r) => unpackRumor(r, community))
  if (rumors.length > humans.length || rumors.some((r, i) => r?.player !== humans[i])) return null
  const turns = unpackTurns(raw.turns, community, total)
  if (!turns || !PACES.some(([n]) => n === raw.every)) return null
  return { seed: raw.seed as number, humans, bots, rumors: rumors as Rumor[], every: raw.every as number, turns }
}

export function RumorPage() {
  const [game, setGame] = useState(loadGame)
  const [open, setOpen] = useState(false)
  const community = useMemo(() => (game ? createCommunity(game.seed) : null), [game?.seed])
  // 電腦的謠言也由種子決定，不用另外存
  const full = useMemo(() => {
    if (!game || !community || game.rumors.length < game.humans.length) return null
    const bots = Array.from({ length: game.bots }, (_, i) =>
      randomRumor(tickRng(game.seed, 1000 + i), community, `電腦 ${i + 1}`))
    return { community, rumors: [...game.rumors, ...bots], turns: game.turns }
  }, [game, community])

  useEffect(() => save(SAVE_KEY, game && { ...game, rumors: game.rumors.map(packRumor), turns: packTurns(game.turns) }), [game])

  const start = (humans: string[], bots: number, every: number) => {
    setOpen(false)
    setGame({ seed: crypto.getRandomValues(new Uint32Array(1))[0], humans, bots, every, rumors: [], turns: {} })
  }
  if (!game || !community) return <Setup onStart={start} />
  if (full) {
    return <Theatre key={game.seed} game={full} live={{
      humans: game.humans.length, every: game.every,
      onTurn: (round, actions) => setGame({ ...game, turns: { ...game.turns, [round]: actions } }),
    }} actions={<>
      <button className="primary" onClick={() => start(game.humans, game.bots, game.every)}>同一批人再玩一局</button>
      <button onClick={() => setGame(null)}>換玩家</button>
    </>} />
  }

  const turn = game.rumors.length
  const player = game.humans[turn]
  if (!open) {
    return (
      <PassPhone key={turn} name={player} onReady={() => { setOpen(true); scrollTo(0, 0) }}>
        <p>第 {turn + 1}／{game.humans.length} 位。其他人先不要看。</p>
        {turn === 0 && <button onClick={() => setGame(null)}>改玩家名單</button>}
      </PassPhone>
    )
  }
  return <DesignForm key={turn} community={community} player={player} onLock={(rumor) => {
    setOpen(false)
    setGame({ ...game, rumors: [...game.rumors, rumor] })
    scrollTo(0, 0)
  }} />
}

function Setup({ onStart }: { onStart: (humans: string[], bots: number, every: number) => void }) {
  const [names, setNames] = useState(['', ''])
  const [bots, setBots] = useState(0)
  const [every, setEvery] = useState<number>(1)
  const humans = names.map(cleanName).filter(Boolean)
  const total = humans.length + bots
  const problem = humans.length === 0 ? '至少要有一個人'
    : new Set(humans).size < humans.length ? '名字不能重複'
      : humans.some((h) => /^電腦 \d$/.test(h)) ? '「電腦」是電腦玩家的名字，換一個吧'
        : total < MIN_PLAYERS ? `至少 ${MIN_PLAYERS} 位，可以加電腦`
          : total > MAX_PLAYERS ? `最多 ${MAX_PLAYERS} 位` : ''
  return (
    <section className="narrow">
      <Scene kind="rumor" className="banner" />
      <h1>謠言遊戲</h1>
      <p>每人用 10 點設計一則謠言，放進同一個 300 人的社群。10 回合後，最多人相信的贏。</p>
      <div className="card">
        {names.map((n, i) => (
          <label key={i}>玩家 {i + 1}
            <input value={n} maxLength={NAME_MAX * 2} onChange={(e) => setNames(names.map((v, k) => (k === i ? e.target.value : v)))} />
          </label>
        ))}
        <div className="actions">
          <button disabled={names.length >= MAX_PLAYERS} onClick={() => setNames([...names, ''])}>再加一位</button>
          <label className="inline">電腦玩家
            <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>
              {Array.from({ length: MAX_PLAYERS }, (_, i) => <option key={i}>{i}</option>)}
            </select>
          </label>
          <label className="inline">中途行動
            <select value={every} onChange={(e) => setEvery(Number(e.target.value))}>
              {PACES.map(([n, text]) => <option key={n} value={n}>{text}</option>)}
            </select>
          </label>
        </div>
        <small>中途行動：手機再輪流傳一次，每人秘密選擇加碼、闢謠或換主題。人多時選「每 3 回合」比較快。</small>
      </div>
      <div className="actions">
        <button className="primary" disabled={!!problem} onClick={() => onStart(humans, bots, every)}>開始</button>
        <small role="status">{problem}</small>
      </div>
    </section>
  )
}

export function SharedRumor({ code }: { code: string }) {
  const game = useMemo(() => decodeGame(code), [code])
  if (!game.ok) {
    return <section><h1>打不開這個回放</h1><p>{game.error}</p><a className="btn" href="#/rumor">自己開一局</a></section>
  }
  return <Theatre game={game} live={null} actions={<a className="btn" href="#/rumor">我也要玩</a>} />
}
