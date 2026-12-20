import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { ecoIndex } from '../../sim/eco/world'
import { MAX_PLAYERS, MIN_PLAYERS, ROUNDS, saboteurCount, tallyVotes } from '../../sim/mystery/game'
import { cleanName, NAME_MAX } from '../../sim/names'
import { derive, type Derived } from './derive'
import { Evidence } from './Evidence'
import { ROLE_INFO } from './labels'
import { Confetti } from '../art/Confetti'
import { Scene } from '../art/Scene'
import { CopyBox } from '../CopyBox'
import { encodeReplay, type Game, loadGame, type RoundLog, saveGame, type Stage } from './save'
import { TankView } from './TankView'
import { Roles, RoundTruth } from './Truth'
import { ActionForm, ClueForm, Countdown, Identity, Turn, VoteForm } from './turns'

const emptyRound = (): RoundLog => ({ actions: [], clues: [], votes: [] })

export function MysteryPage() {
  const [game, setGame] = useState(loadGame)
  useEffect(() => saveGame(game), [game])
  if (!game) {
    return <Setup onStart={(players, reveal) => setGame({
      seed: crypto.getRandomValues(new Uint32Array(1))[0], players, reveal, stage: 'identity', seen: 0, rounds: [emptyRound()],
    })} />
  }
  return <Play game={game} setGame={setGame} />
}

function Play({ game, setGame }: { game: Game; setGame: (g: Game | null) => void }) {
  const d = useMemo(() => derive(game), [game])
  const round = game.rounds.length - 1
  const log = game.rounds[round]
  const result = d.results[round]
  const go = (stage: Stage, patch: Partial<Game> = {}) => { setGame({ ...game, ...patch, stage }); scrollTo(0, 0) }
  const withLog = (patch: Partial<RoundLog>) => ({ rounds: [...game.rounds.slice(0, -1), { ...log, ...patch }] })
  const names = game.players
  const title = <p className="tick">第 {round + 1}／{ROUNDS} 回合</p>

  switch (game.stage) {
    case 'identity': {
      const i = game.seen
      const partners = names.filter((_, k) => k !== i && d.roles[k] === 'saboteur')
      return (
        <Turn key={i} name={names[i]} note="來看你的身分，其他人先不要看。">
          <Identity role={d.roles[i]} partners={partners}
            onDone={() => go(i + 1 < names.length ? 'identity' : 'act', { seen: i + 1 })} />
        </Turn>
      )
    }
    case 'act': {
      const player = d.alive[log.actions.length]
      const before = d.results[round - 1]?.indexAfter ?? ecoIndex(d.start)
      return (
        <Turn key={`${round}-${player}`} name={names[player]} note={`第 ${round + 1} 回合，秘密選一個行動。生態指數 ${before}。`}>
          <ActionForm player={player} role={d.roles[player]} onDone={(a) => {
            const actions = [...log.actions, a]
            go(actions.length < d.alive.length ? 'act' : 'watch', withLog({ actions }))
          }} />
        </Turn>
      )
    }
    case 'watch':
      return <Watch key={round} title={title} d={d} round={round} onNext={() => go('evidence')} />
    case 'evidence':
      return (
        <section>
          {title}
          <h1>證據</h1>
          <Evidence result={result} round={round} />
          <div className="actions">
            {d.verdict
              ? <button className="primary" onClick={() => go('over')}>看結果</button>
              : <button className="primary" onClick={() => go('clue')}>輪流私下查證</button>}
          </div>
        </section>
      )
    case 'clue': {
      const player = d.alive[log.clues.length]
      return (
        <Turn key={`${round}-${player}`} name={names[player]} note="私下查證，每個人都要拿一次。">
          <ClueForm player={player} role={d.roles[player]} result={result} names={names}
            witnessed={game.rounds.some((r) => r.clues.some((c) => c.player === player && c.witness !== null))}
            onDone={(c) => {
              const clues = [...log.clues, c]
              go(clues.length < d.alive.length ? 'clue' : 'discuss', withLog({ clues }))
            }} />
        </Turn>
      )
    }
    case 'discuss':
      return (
        <section>
          {title}
          <h1>討論</h1>
          <Countdown />
          <div className="actions"><button className="primary" onClick={() => go('vote')}>開始投票</button></div>
          <Evidence result={result} round={round} />
        </section>
      )
    case 'vote': {
      const player = d.alive[log.votes.length]
      return (
        <Turn key={`${round}-${player}`} name={names[player]} note="秘密投票。">
          <VoteForm options={d.alive.filter((i) => i !== player).map((id) => ({ id, name: names[id] }))} onDone={(v) => {
            const votes = [...log.votes, v]
            go(votes.length < d.alive.length ? 'vote' : 'result', withLog({ votes }))
          }} />
        </Turn>
      )
    }
    case 'result': {
      const { counts, out } = tallyVotes(log.votes, names.length)
      return (
        <section className="narrow">
          {title}
          <h1>{out === null ? '沒有人出局' : `${names[out]} 出局`}</h1>
          {out !== null && (game.reveal || d.verdict) && <p>身分是<b>{ROLE_INFO[d.roles[out]].name}</b>。</p>}
          {out !== null && !game.reveal && !d.verdict && <p>身分先保密，遊戲繼續。</p>}
          <ul className="record">
            {d.alive.filter((i) => counts[i] > 0).sort((a, b) => counts[b] - counts[a]).map((i) => <li key={i}>{names[i]}：{counts[i]} 票</li>)}
            {counts.every((c) => c === 0) && <li>大家都棄票</li>}
          </ul>
          <div className="actions">
            {d.verdict
              ? <button className="primary" onClick={() => go('over')}>看結果</button>
              : <button className="primary" onClick={() => go('act', { rounds: [...game.rounds, emptyRound()] })}>下一回合</button>}
          </div>
        </section>
      )
    }
    case 'over':
      return <Over game={game} d={d} onAgain={() => setGame({
        ...game, seed: crypto.getRandomValues(new Uint32Array(1))[0], stage: 'identity', seen: 0, rounds: [emptyRound()],
      })} onReset={() => setGame(null)} />
  }
}

function Watch({ title, d, round, onNext }: { title: ReactNode; d: Derived; round: number; onNext: () => void }) {
  const [ended, setEnded] = useState(false)
  return (
    <section className="narrow-tank">
      {title}
      <h1>大家一起看</h1>
      <TankView frames={d.results[round].frames} onEnd={() => setEnded(true)} />
      <div className="actions"><button className="primary" disabled={!ended} onClick={onNext}>看證據</button></div>
    </section>
  )
}

function Over({ game, d, onAgain, onReset }: { game: Game; d: Derived; onAgain: () => void; onReset: () => void }) {
  const { winner, reason } = d.verdict!
  const [link, setLink] = useState('')
  return (
    <section className="narrow">
      <div className="winner" role="status">
        <Confetti colors={winner === 'saboteur' ? ['#e24d8b', '#9887ef', '#ffffff'] : ['#ffd25e', '#6ec3ff', '#ffffff']} />
        <div><h1>{ROLE_INFO[winner].name}獲勝！</h1><p>{reason}。</p></div>
      </div>
      <Roles game={game} d={d} />
      <div className="card">
        <h2>真相</h2>
        {d.results.map((_, i) => <RoundTruth key={i} game={game} d={d} round={i} />)}
      </div>
      <div className="actions">
        <button className="primary" onClick={onAgain}>同一批人再玩一局</button>
        <button onClick={onReset}>換玩家</button>
        <button onClick={() => setLink(`${location.href.split('#')[0]}#mystery=${encodeReplay(game)}`)}>分享回放</button>
      </div>
      {link && <CopyBox label="回放連結（打開會看到所有真相）" value={link} />}
    </section>
  )
}

function Setup({ onStart }: { onStart: (players: string[], reveal: boolean) => void }) {
  const [names, setNames] = useState<string[]>(Array(MIN_PLAYERS).fill(''))
  const [reveal, setReveal] = useState(true)
  const players = names.map(cleanName).filter(Boolean)
  const problem = players.length < MIN_PLAYERS ? `至少要 ${MIN_PLAYERS} 個人`
    : new Set(players).size < players.length ? '名字不能重複' : ''
  return (
    <section className="narrow">
      <Scene kind="mystery" className="banner" />
      <h1>生態缸推理</h1>
      <p>大家一起養一個缸，但有人想偷偷把它搞死。每回合秘密選一個行動，看缸子變怎樣，再投票趕走最可疑的人。</p>
      <div className="card">
        {names.map((n, i) => (
          <label key={i}>玩家 {i + 1}
            <input value={n} maxLength={NAME_MAX * 2} onChange={(e) => setNames(names.map((v, k) => (k === i ? e.target.value : v)))} />
          </label>
        ))}
        <button disabled={names.length >= MAX_PLAYERS} onClick={() => setNames([...names, ''])}>再加一位</button>
        <label className="inline dark"><input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} />出局時公開身分</label>
      </div>
      <div className="actions">
        <button className="primary" disabled={!!problem} onClick={() => onStart(players, reveal)}>開始</button>
        <small role="status">{problem || `${players.length} 人，其中 ${saboteurCount(players.length)} 個破壞者${players.length >= 6 ? '、1 個研究員' : ''}`}</small>
      </div>
    </section>
  )
}
