import { REGIONS } from '../../sim/eco/types'
import { DANGER, type RoundResult, TIMELINE_STEP } from '../../sim/mystery/game'
import { CARD_INFO } from './labels'

/** 只放大家都該知道的：不寫死因，也不寫是誰做的。 */
export function Evidence({ result, round }: { result: RoundResult; round: number }) {
  const top = Math.max(3, ...result.regions.flatMap((r) => r.timeline))
  const change = result.indexAfter - result.indexBefore
  return (
    <>
      <div className="card index">
        <h2>生態指數</h2>
        <p><strong>{result.indexAfter}</strong>（{change === 0 ? '沒變' : change > 0 ? `上升 ${change}` : `下降 ${-change}`}），掉到 {DANGER} 缸子就垮了</p>
        <div className="meter"><div style={{ width: `${result.indexAfter}%` }} /><i style={{ left: `${DANGER}%` }} /></div>
      </div>
      <div className="card">
        <h2>第 {round + 1} 回合的行動（順序打亂過）</h2>
        <ul className="record">
          {result.record.map((a, i) => <li key={i}>有人在<b>{REGIONS[a.region]}</b>{CARD_INFO[a.card].name}</li>)}
        </ul>
      </div>
      <div className="regions">
        {result.regions.map((r, i) => (
          <div className="card" key={i}>
            <h2>{REGIONS[i]}</h2>
            <p>倒下 <b>{r.collapsed}</b>，被吃 <b>{r.eaten}</b></p>
            <div className="bars" role="img"
              aria-label={`倒下的時間：${r.timeline.map((n, k) => `${k * TIMELINE_STEP} tick 起 ${n} 隻`).join('，')}`}>
              {r.timeline.map((n, k) => (
                <span key={k} title={`${k * TIMELINE_STEP}–${(k + 1) * TIMELINE_STEP} tick：倒下 ${n} 隻`}>
                  <i style={{ height: `${(n / top) * 100}%` }} />
                </span>
              ))}
            </div>
            <div className="bars-axis"><span>0</span><span>倒下的時間</span><span>300</span></div>
            <table><tbody>
              {([['植物', 'plants'], ['草食', 'grazers'], ['肉食', 'hunters'], ['入侵種', 'invaders']] as const)
                .filter(([, k]) => k !== 'invaders' || r.before[k] + r.after[k] > 0)
                .map(([name, k]) => <tr key={k}><th>{name}</th><td>{r.before[k]} → {r.after[k]}</td></tr>)}
            </tbody></table>
          </div>
        ))}
      </div>
      <p><small>餓死、老死、中毒看起來都是「倒下」。缸子裡本來每回合就會自然死幾隻。</small></p>
    </>
  )
}
