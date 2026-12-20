import { useState } from 'react'
import { mulberry32 } from '../../sim/rng'
import { randomText } from '../../sim/rumor/codes'
import { rumorCost, startCost } from '../../sim/rumor/sim'
import { cleanText, rumorText, TEMPLATES, TEXT_MAX } from '../../sim/rumor/text'
import {
  type Community, MAX_STARTS, type Rumor, RUMOR_POINTS, TAGS, TRAIT_MAX, TRAITS, type Trait,
} from '../../sim/rumor/types'
import { PointSlider } from '../PointSlider'

export const TRAIT_INFO: Record<Trait, { name: string; hint: string }> = {
  inflame: { name: '煽動性', hint: '相信的人更愛轉傳' },
  credible: { name: '可信度', hint: '聽到的人更容易相信；但傳得比較慢' },
  sticky: { name: '黏著度', hint: '相信後比較不會忘記；但前 3 回合傳得比較慢' },
}

const newText = () => randomText(mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]))

export function DesignForm({ community, player, onLock }: {
  community: Community; player: string; onLock: (r: Rumor) => void
}) {
  const [rumor, setRumor] = useState<Rumor>(() => ({
    player, text: newText(), traits: { inflame: 0, credible: 0, sticky: 0 }, tag: 0, starts: [],
  }))
  /** 自己打的字，null 是用現成的句子 */
  const [own, setOwn] = useState<string | null>(null)
  const write = (value: string) => { setOwn(value); update({ text: cleanText(value) }) }
  const left = RUMOR_POINTS - rumorCost(community, rumor)
  const update = (patch: Partial<Rumor>) => setRumor({ ...rumor, ...patch })
  const toggle = (id: number) => update({
    starts: rumor.starts.includes(id) ? rumor.starts.filter((s) => s !== id) : [...rumor.starts, id],
  })

  return (
    <section className="rumor-design">
      <h1>{player}的謠言</h1>
      <div className="card">
        <p className="quote">{rumorText(rumor.text) || '……'}</p>
        {own !== null && (
          <label>你的謠言（最多 {TEXT_MAX} 個字）
            <textarea rows={2} maxLength={TEXT_MAX * 2} value={own} autoFocus onChange={(e) => write(e.target.value)} />
          </label>
        )}
        <div className="actions">
          {typeof rumor.text !== 'string' && TEMPLATES.map((list, i) => (
            <select key={i} aria-label={['系所', '角色', '事情'][i]} value={rumor.text[i]}
              onChange={(e) => update({ text: (rumor.text as [number, number, number]).map((v, k) => (k === i ? Number(e.target.value) : v)) as [number, number, number] })}>
              {list.map((t, v) => <option key={v} value={v}>{t}</option>)}
            </select>
          ))}
          {own === null && <button onClick={() => write(rumorText(rumor.text))}>自己改字</button>}
          <button onClick={() => { setOwn(null); update({ text: newText() }) }}>{own === null ? '隨機換一句' : '用現成的句子'}</button>
        </div>
        <small>文字只是好笑用的，不影響傳播。{own !== null && '編虛構的就好，別寫真的同學。'}</small>
      </div>
      <p className="points sticky-points" role="status">還剩 <strong>{left}</strong> 點（起點和屬性共用）</p>
      <div className="card">
        <h2>起點（選 1–{MAX_STARTS} 人）</h2>
        <p><small>朋友越多越貴。朋友的興趣通常跟他一樣。</small></p>
        <ul className="people">
          {community.candidates.map((id) => {
            const person = community.people[id]
            const cost = startCost(community, id)
            const chosen = rumor.starts.includes(id)
            return (
              <li key={id}><label>
                <input type="checkbox" checked={chosen} onChange={() => toggle(id)}
                  disabled={!chosen && (cost > left || rumor.starts.length >= MAX_STARTS)} />
                <span>{person.name}<small>{person.friends.length} 個朋友，喜歡{person.interests.map((t) => TAGS[t]).join('、')}</small></span>
                <b>{cost} 點</b>
              </label></li>
            )
          })}
        </ul>
      </div>
      <div className="card">
        <fieldset><legend>主題（喜歡這個主題的人更容易相信，其他人比較不信）</legend>
          <div className="choices">
            {TAGS.map((t, i) => (
              <label key={t}><input type="radio" name="tag" checked={rumor.tag === i} onChange={() => update({ tag: i })} />{t}</label>
            ))}
          </div>
        </fieldset>
        {TRAITS.map((t) => (
          <PointSlider key={t} id={t} label={TRAIT_INFO[t].name} hint={TRAIT_INFO[t].hint} value={rumor.traits[t]}
            min={0} max={TRAIT_MAX} left={left} onChange={(v) => update({ traits: { ...rumor.traits, [t]: v } })} />
        ))}
      </div>
      <div className="actions">
        <button className="primary" disabled={rumor.starts.length === 0 || !rumor.text} onClick={() => onLock(rumor)}>選好了，蓋起來</button>
        <small>{!rumor.text ? '謠言還沒寫' : rumor.starts.length === 0 ? '至少選一個起點' : left > 0 ? `還有 ${left} 點沒用` : ''}</small>
      </div>
    </section>
  )
}
