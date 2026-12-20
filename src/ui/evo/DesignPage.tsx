import { useEffect, useState } from 'react'
import { cleanName, NAME_MAX } from '../../sim/names'
import { mulberry32 } from '../../sim/rng'
import { type MapId, MAPS } from '../../sim/evo/maps'
import { encodeSpecies, randomSpecies, totalPoints, withRandomRules } from '../../sim/evo/codes'
import { DIETS, DNA_POINTS, type Gene, GENE_MAX, GENE_MIN, GENES, MAX_RULES, type Rule, type Species, THENS, WHENS } from '../../sim/evo/types'
import { CopyBox } from '../CopyBox'
import { Arena } from './Arena'
import { COLOR_NAMES, PALETTE } from '../palette'
import { PointSlider } from '../PointSlider'
import { DIET_INFO, GENE_INFO, MAP_INFO, THEN_INFO, WHEN_INFO } from './labels'
import { loadMine, saveMine } from './mySpecies'
import { Preview } from './Preview'

const BOTS = 5

/** 抽電腦對手不是模擬的一部分，用真的亂數就好。 */
function withBots(me: Species): Species[] {
  const rng = mulberry32(crypto.getRandomValues(new Uint32Array(1))[0])
  const entries = [me]
  const colors = PALETTE.filter((c) => c !== me.color)
  for (let i = 0; i < BOTS; i++) entries.push(withRandomRules(rng, randomSpecies(rng, colors[i], entries.map((e) => e.name))))
  return entries
}

export function DesignPage() {
  const [draft, setDraft] = useState(loadMine)
  const [code, setCode] = useState('')
  const [map, setMap] = useState<MapId>('meadow')
  const [match, setMatch] = useState<{ id: number; entries: Species[] } | null>(null)
  const species: Species = { ...draft, name: cleanName(draft.name) }
  const left = DNA_POINTS - totalPoints(draft.dna)

  useEffect(() => saveMine({ ...draft, name: cleanName(draft.name) }), [draft])

  const update = (patch: Partial<Species>) => { setDraft({ ...draft, ...patch }); setCode('') }
  const setGene = (g: Gene, value: number) => {
    update({ dna: { ...draft.dna, [g]: value } })
  }
  const fight = () => setMatch({ id: (match?.id ?? 0) + 1, entries: withBots({ ...species, name: species.name || '我的物種' }) })

  if (match) {
    return <Arena key={match.id} entries={match.entries} map={map} hands mine={species.name || '我的物種'} actions={<>
      <button className="primary" onClick={fight}>換一批對手</button>
      <button onClick={() => setMatch(null)}>回去改配點或場地</button>
    </>} />
  }

  return (
    <section className="design">
      <h1>捏一隻你的怪獸</h1>
      <div className="design-grid">
        <div className="preview card">
          <Preview species={species} width={312} height={230} scale={40} />
          <label>名稱
            <input value={draft.name} maxLength={NAME_MAX * 2} placeholder={`最多 ${NAME_MAX} 個字`}
              onChange={(e) => update({ name: e.target.value })} />
          </label>
          <fieldset><legend>顏色</legend>
            <div className="swatches">
              {PALETTE.map((c, i) => (
                <label key={c} style={{ background: c }}>
                  <input type="radio" name="color" aria-label={COLOR_NAMES[i]} checked={draft.color === c}
                    onChange={() => update({ color: c })} />
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="genes card">
          <p className="points" role="status">還剩 <strong>{left}</strong> 點{left > 0 && '，用完比較不吃虧'}</p>
          {GENES.map((g) => (
            <PointSlider key={g} id={g} label={GENE_INFO[g].name} value={draft.dna[g]} min={GENE_MIN} max={GENE_MAX}
              left={left} hint={`${GENE_INFO[g].good}；${GENE_INFO[g].cost}`} onChange={(v) => setGene(g, v)} />
          ))}
          <fieldset><legend>個性</legend>
            <div className="choices">
              {DIETS.map((d) => (
                <label key={d}><input type="radio" name="diet" checked={draft.diet === d}
                  onChange={() => update({ diet: d })} />{DIET_INFO[d].name}</label>
              ))}
            </div>
            <small>{DIET_INFO[draft.diet].text}</small>
          </fieldset>
          <fieldset><legend>遇到大隻</legend>
            <div className="choices">
              <label><input type="radio" name="flee" checked={draft.flee} onChange={() => update({ flee: true })} />逃跑</label>
              <label><input type="radio" name="flee" checked={!draft.flee} onChange={() => update({ flee: false })} />不理</label>
            </div>
          </fieldset>
          <RuleBlocks rules={draft.rules} onChange={(rules) => update({ rules })} />
        </div>
      </div>
      <MapPicker value={map} onChange={setMap} />
      <div className="actions">
        <button className="primary" onClick={fight}>跟 {BOTS} 個電腦打一場</button>
        <a className="btn" href="#/evo/run">帶牠去闖關</a>
        <button disabled={!species.name} onClick={() => setCode(encodeSpecies(species))}>產生參賽碼</button>
        <a className="btn" href="#/evo/match">辦比賽</a>
        {!species.name && <small>先取名字才能產生參賽碼</small>}
      </div>
      {code && <CopyBox label="參賽碼（貼到群組給主辦人）" value={code} />}
    </section>
  )
}

export function MapPicker({ value, onChange }: { value: MapId; onChange: (map: MapId) => void }) {
  return (
    <fieldset className="card places"><legend className="sr">場地</legend><h2>在哪裡打</h2>
      <div>
        {MAPS.map((m) => (
          <button key={m} type="button" aria-pressed={value === m} onClick={() => onChange(m)}>
            <i style={{ background: `linear-gradient(135deg, ${MAP_INFO[m].ground[0]} 55%, ${MAP_INFO[m].ground[1]} 55%)` }} />
            <span>{MAP_INFO[m].name}<small>{MAP_INFO[m].text}</small></span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function RuleBlocks({ rules, max = MAX_RULES, onChange }: { rules: readonly Rule[]; max?: number; onChange: (rules: Rule[]) => void }) {
  const set = (i: number, patch: Partial<Rule>) => onChange(rules.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  return (
    <fieldset><legend>行為規則（不花點數，最多 {max} 條）</legend>
      {rules.map((r, i) => (
        <div className="rule" key={i}>
          <span>如果</span>
          <select aria-label={`第 ${i + 1} 條的條件`} value={r.when} onChange={(e) => set(i, { when: e.target.value as Rule['when'] })}>
            {WHENS.map((w) => <option key={w} value={w}>{WHEN_INFO[w]}</option>)}
          </select>
          <span>就</span>
          <select aria-label={`第 ${i + 1} 條的動作`} value={r.then} onChange={(e) => set(i, { then: e.target.value as Rule['then'] })}>
            {THENS.map((t) => <option key={t} value={t}>{THEN_INFO[t]}</option>)}
          </select>
          <button type="button" onClick={() => onChange(rules.filter((_, k) => k !== i))}>移除</button>
        </div>
      ))}
      {rules.length < max && <button type="button" onClick={() => onChange([...rules, { when: 'hungry', then: 'food' }])}>加一條規則</button>}
      <p><small>由上往下看，第一條做得到的生效；都不成立就照個性走。</small></p>
    </fieldset>
  )
}
