import { useMemo, useState } from 'react'
import { suggestTargets } from '../../sim/rumor/codes'
import { canBoost } from '../../sim/rumor/sim'
import { BELIEVES, type RumorAction, type RumorState, TAGS } from '../../sim/rumor/types'
import { Icon } from '../art/Icon'
import { PALETTE } from '../palette'
import type { Spot } from './layout'
import { NetworkView } from './NetworkView'

type Kind = RumorAction['type'] | 'none'

const KINDS: [Kind, string, string][] = [
  ['boost', '加碼', '選一個聽過你謠言的人，讓他相信，而且這回合更愛講'],
  ['debunk', '闢謠', '選別人的謠言和一個人，他和朋友有一半機率免疫'],
  ['tag', '換主題', '之後吸引另一群人，但會流失一些已經相信的人'],
  ['none', '不行動', '這回合先看看'],
]

/** 輪到的人私下選一個行動。 */
export function TurnForm({ state, player, spots, onDone }: {
  state: RumorState; player: number; spots: Spot[]; onDone: (a: RumorAction | null) => void
}) {
  const [kind, setKind] = useState<Kind | null>(null)
  const [target, setTarget] = useState<number | null>(null)
  const [person, setPerson] = useState<number | null>(null)
  const [tag, setTag] = useState<number | null>(null)
  const { people } = state.community
  const mine = state.rumors[player]
  const about = kind === 'debunk' ? target : player
  const suggested = useMemo(() => (kind === 'boost' ? suggestTargets(state, player, null, 5)
    : kind === 'debunk' && target !== null ? suggestTargets(state, player, target, 5) : []), [state, player, kind, target])
  const choose = (k: Kind) => { setKind(k); setPerson(null); setTarget(null); setTag(null) }

  const wrong = kind === 'boost' && person !== null && !canBoost(state, player, person)
  const action: RumorAction | null | undefined =
    kind === 'none' ? null
      : kind === 'boost' && person !== null && !wrong ? { by: player, type: 'boost', person }
        : kind === 'debunk' && person !== null && target !== null ? { by: player, type: 'debunk', rumor: target, person }
          : kind === 'tag' && tag !== null ? { by: player, type: 'tag', tag }
            : undefined
  const describe = (id: number) => {
    const p = people[id]
    const believing = about === null ? 0 : p.friends.filter((f) => state.status[f][about] === BELIEVES).length
    return `${p.friends.length} 個朋友，其中 ${believing} 個相信${about === player ? '你' : '這則'}`
  }

  return (
    <section className="rumor-design">
      <h1>選一個行動</h1>
      <div className="cards" role="group" aria-label="行動">
        {KINDS.map(([k, name, text]) => (
          <button key={k} aria-pressed={kind === k} onClick={() => choose(k)}><Icon name={k} /><b>{name}</b><small>{text}</small></button>
        ))}
      </div>
      {kind === 'debunk' && (
        <div className="card">
          <h2>闢誰的謠？</h2>
          <div className="votes" role="group" aria-label="闢誰的謠">
            {state.rumors.map((r, k) => k !== player && (
              <button key={k} aria-pressed={target === k} onClick={() => { setTarget(k); setPerson(null) }}>
                <i className="dot" style={{ background: PALETTE[k] }} />{r.player}
              </button>
            ))}
          </div>
        </div>
      )}
      {kind === 'tag' && (
        <div className="card">
          <h2>換成哪個主題？</h2>
          <div className="votes" role="group" aria-label="主題">
            {TAGS.map((t, i) => <button key={t} disabled={i === mine.tag} aria-pressed={tag === i} onClick={() => setTag(i)}>{t}{i === mine.tag && '（現在）'}</button>)}
          </div>
        </div>
      )}
      {(kind === 'boost' || (kind === 'debunk' && target !== null)) && (
        <div className="card">
          <h2>選一個人</h2>
          <div className="people" role="group" aria-label="建議的人">
            {suggested.map((id) => (
              <button key={id} aria-pressed={person === id} onClick={() => setPerson(id)}>{people[id].name}<small>{describe(id)}</small></button>
            ))}
          </div>
          <p role="status">{person === null ? '選上面建議的人，或直接點圖上的人。'
            : wrong ? `${people[person].name}沒聽過你的謠言，或已經免疫，換一個。` : `選了${people[person].name}，${describe(person)}。`}</p>
          <NetworkView from={state} to={null} spots={spots} colors={PALETTE} focus={about} selected={person}
            showStarts={false} hideMessages onDone={() => {}} onSelect={setPerson} />
        </div>
      )}
      <div className="actions">
        <button className="primary" disabled={action === undefined} onClick={() => onDone(action!)}>選好了，蓋起來</button>
      </div>
    </section>
  )
}
