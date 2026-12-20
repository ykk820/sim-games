import { useEffect, useState } from 'react'
import type { MapId } from '../../sim/evo/maps'
import { encodeSpecies, findCodes, prepareMatch } from '../../sim/evo/codes'
import { MAX_PLAYERS, type Species } from '../../sim/evo/types'
import { Arena } from './Arena'
import { MapPicker } from './DesignPage'
import { displayColors } from './labels'
import { loadEntries, loadMine, saveEntries } from './mySpecies'
import { Preview } from './Preview'

export function MatchPage() {
  const [entries, setEntries] = useState<Species[]>(loadEntries)
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [map, setMap] = useState<MapId>('meadow')
  const [running, setRunning] = useState(false)
  const mine = loadMine()
  // 用跟比賽一樣的順序分顏色，開打後才不會換色
  const { species: ordered } = prepareMatch(entries)
  const palette = displayColors(ordered)
  const colorOf = new Map(ordered.map((s, i) => [encodeSpecies(s), palette[i]]))

  useEffect(() => saveEntries(entries), [entries])

  const add = (incoming: Species[], invalid = 0) => {
    const seen = new Set(entries.map(encodeSpecies))
    const fresh = incoming.filter((s) => {
      const code = encodeSpecies(s)
      return !seen.has(code) && seen.add(code)
    })
    const accepted = fresh.slice(0, MAX_PLAYERS - entries.length)
    setEntries([...entries, ...accepted])
    setMessage([
      incoming.length + invalid === 0 && '沒有找到參賽碼',
      accepted.length > 0 && `加入 ${accepted.length} 位`,
      incoming.length > fresh.length && `${incoming.length - fresh.length} 個重複，略過`,
      fresh.length > accepted.length && `最多 ${MAX_PLAYERS} 位，${fresh.length - accepted.length} 位沒加入`,
      invalid > 0 && `${invalid} 個參賽碼壞掉，請對方重新複製`,
    ].filter(Boolean).join('；'))
  }

  if (running) {
    return <Arena entries={entries} map={map} actions={<button onClick={() => setRunning(false)}>回到名單</button>} />
  }
  return (
    <section>
      <h1>辦比賽</h1>
      <div className="card">
        <label>貼上參賽碼（可以整段聊天紀錄一起貼）
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="EVO1.…" />
        </label>
        <div className="actions">
          <button disabled={!text.trim()} onClick={() => {
            const found = findCodes(text)
            add(found.species, found.invalid)
            if (found.species.length && !found.invalid) setText('')
          }}>加入名單</button>
          {mine.name && <button onClick={() => add([mine])}>加入我的「{mine.name}」</button>}
        </div>
        <p role="status">{message}</p>
      </div>
      <h2>參賽名單（{entries.length}／{MAX_PLAYERS}）</h2>
      {entries.length === 0 && <p>還沒有人。至少要 2 位才能開打。</p>}
      <ul className="entries">
        {entries.map((s) => (
          <li className="card" key={encodeSpecies(s)}>
            <Preview species={{ ...s, color: colorOf.get(encodeSpecies(s))! }} width={72} height={48} scale={9} />
            <span>{s.name}</span>
            <button aria-label={`移除 ${s.name}`} onClick={() => setEntries(entries.filter((e) => e !== s))}>移除</button>
          </li>
        ))}
      </ul>
      <MapPicker value={map} onChange={setMap} />
      <div className="actions">
        <button className="primary" disabled={entries.length < 2} onClick={() => setRunning(true)}>開始比賽</button>
        <a className="btn" href="#/evo">回去設計</a>
      </div>
    </section>
  )
}
