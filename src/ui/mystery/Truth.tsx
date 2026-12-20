import { REGIONS } from '../../sim/eco/types'
import type { Derived } from './derive'
import { CARD_INFO, ROLE_INFO } from './labels'
import type { Game } from './save'

export function Roles({ game, d }: { game: Game; d: Derived }) {
  return (
    <div className="card">
      <h2>大家的身分</h2>
      <ul className="record">
        {game.players.map((n, i) => <li key={i}>{n}：<b>{ROLE_INFO[d.roles[i]].name}</b>{d.out.includes(i) && '（出局）'}</li>)}
      </ul>
    </div>
  )
}

/** 一回合裡誰做了什麼，遊戲結束後才能看。 */
export function RoundTruth({ game, d, round }: { game: Game; d: Derived; round: number }) {
  const { actions, clues } = game.rounds[round]
  const { record, secret, indexBefore, indexAfter } = d.results[round]
  return (
    <div>
      <h3>第 {round + 1} 回合，指數 {indexBefore} → {indexAfter}</h3>
      <ul className="record">
        {actions.map((a) => (
          <li key={a.player} className={a.dark ? 'evil' : ''}>
            {game.players[a.player]}在{REGIONS[a.region]}{CARD_INFO[a.card].name}{a.dark && `，其實是${CARD_INFO[a.card].dark}！`}
          </li>
        ))}
        {clues.map((c) => c.test !== null && record[c.test] && (
          <li key={`t${c.player}`}>{game.players[c.player]}化驗了{REGIONS[record[c.test].region]}的{CARD_INFO[record[c.test].card].name}：{secret[c.test].dark ? '有害' : '無害'}</li>
        ))}
        {clues.map((c) => c.witness !== null && <li key={`w${c.player}`}>{game.players[c.player]}目擊了{REGIONS[c.witness]}</li>)}
      </ul>
    </div>
  )
}
