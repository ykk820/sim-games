import { useMemo, useState } from 'react'
import { mulberry32 } from '../../sim/rng'
import { prepareMatch, randomSpecies } from '../../sim/evo/codes'
import { DEFAULT_PARAMS, type EvoParams } from '../../sim/evo/params'
import type { Species } from '../../sim/evo/types'
import { Arena } from './Arena'
import { PALETTE } from '../palette'

const KEYS = Object.keys(DEFAULT_PARAMS) as (keyof EvoParams)[]
const isCount = (k: keyof EvoParams) => ['ticks', 'world', 'startCount', 'plantMax', 'plantStart'].includes(k)

/** 隱藏的除錯頁：網址後面打 #/debug。改數值會用同一批物種重跑。 */
export function DebugPage() {
  const [params, setParams] = useState<EvoParams>({ ...DEFAULT_PARAMS })
  const [group, setGroup] = useState(1)
  const entries = useMemo(() => {
    const rng = mulberry32(group)
    const list: Species[] = []
    for (let i = 0; i < 6; i++) list.push(randomSpecies(rng, PALETTE[i], list.map((s) => s.name)))
    return prepareMatch(list).species
  }, [group])
  const changed = KEYS.filter((k) => params[k] !== DEFAULT_PARAMS[k])

  return (
    <>
      <details className="card debug" open>
        <summary>平衡參數（改了 {changed.length} 個）</summary>
        <div className="params">
          {KEYS.map((k) => {
            const base = DEFAULT_PARAMS[k]
            const whole = isCount(k)
            return (
              <label key={k}>{k} <output>{params[k]}</output>
                <input type="range" min={whole ? Math.max(1, Math.round(base / 5)) : 0} max={base > 0 ? base * 3 : 5}
                  step={whole ? 1 : base > 0 ? base / 20 : 0.1} value={params[k]}
                  onChange={(e) => setParams({ ...params, [k]: Number(e.target.value) })} />
              </label>
            )
          })}
        </div>
        <div className="actions">
          <button onClick={() => setParams({ ...DEFAULT_PARAMS })}>全部還原</button>
          <button onClick={() => setGroup(group + 1)}>換一批物種</button>
        </div>
        {changed.length > 0 && <code>{changed.map((k) => `${k}=${params[k]}`).join(' ')}</code>}
      </details>
      <Arena key={`${group}:${JSON.stringify(params)}`} entries={entries} params={params} />
    </>
  )
}
