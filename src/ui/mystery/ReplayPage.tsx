import { useMemo, useState } from 'react'
import { derive } from './derive'
import { ROLE_INFO } from './labels'
import { decodeReplay } from './save'
import { TankView } from './TankView'
import { Roles, RoundTruth } from './Truth'

export function SharedMystery({ code }: { code: string }) {
  const found = useMemo(() => {
    const game = decodeReplay(code)
    if (!game) return null
    const d = derive(game)
    // 每一回合都要真的跑得完，而且有分出勝負
    return d.verdict && d.results.length === game.rounds.length ? { game, d } : null
  }, [code])
  const [round, setRound] = useState(0)
  if (!found) {
    return <section><h1>打不開這個回放</h1><p>連結沒有複製完整，或是這一局用的是不同版本的規則。</p><a className="btn" href="#/mystery">自己開一局</a></section>
  }
  const { game, d } = found
  return (
    <section className="narrow-tank">
      <h1>{ROLE_INFO[d.verdict!.winner].name}獲勝</h1>
      <p>{d.verdict!.reason}。</p>
      <div className="speeds rounds" role="group" aria-label="選一回合">
        {game.rounds.map((_, r) => <button key={r} aria-pressed={round === r} onClick={() => setRound(r)}>第 {r + 1} 回合</button>)}
      </div>
      <TankView key={round} frames={d.results[round].frames} onEnd={() => {}} />
      <div className="card"><RoundTruth game={game} d={d} round={round} /></div>
      <Roles game={game} d={d} />
      <div className="actions"><a className="btn" href="#/mystery">我也要玩</a></div>
    </section>
  )
}
