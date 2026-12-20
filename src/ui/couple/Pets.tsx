import { useState } from 'react'
import { ECO_PARAMS } from '../../sim/eco/params'
import type { Critter } from '../../sim/eco/types'
import { type CoupleWorld, type Grave, petId, type Tank, tankTick } from '../../sim/couple/game'
import { DAY, MAX_PETS } from '../../sim/couple/params'
import { cleanName, NAME_MAX } from '../../sim/names'

const KIND = { grazer: '草食動物', hunter: '肉食動物' }
export const petName = (t: Tank, id: string) => t.notes[id] ?? '（忘了名字）'

const lived = (ticks: number) => {
  const days = Math.floor(ticks / DAY), hours = Math.floor((ticks % DAY) / 60)
  return days > 0 ? `${days} 天 ${hours} 小時` : hours > 0 ? `${hours} 小時` : `${ticks} 分鐘`
}

export function near(a: number, b: number): number {
  const w = ECO_PARAMS.width
  return Math.max(Math.abs((a % w) - (b % w)), Math.abs(Math.floor(a / w) - Math.floor(b / w)))
}

export function graveText(t: Tank, g: Grave): string {
  return `${petName(t, g.id)}，${KIND[g.kind]}，活了 ${lived(g.died - g.born)}，${g.cause === 'old' ? '老死了' : '餓死了'}。${t.names[1] ?? '園丁'}取的名字。`
}

export function Pets({ tank, world, gardener, choosing, chosen, onChoosing, onName }: {
  tank: Tank; world: CoupleWorld; gardener: boolean
  /** 正在挑要取名的動物；chosen 是挑到的 */
  choosing: boolean; chosen: Critter | null
  onChoosing: (on: boolean, pick?: Critter) => void; onName: (c: Critter, name: string) => void
}) {
  const [name, setName] = useState('')
  const clean = cleanName(name)
  const used = tank.pets.some((n) => n.id === petId(tank, tankTick(world)))
  const wild = world.critters.filter((c) => !c.pet)
  const reason = used ? '今天取過名字了，明天再來。' : world.pets.length >= MAX_PETS ? `同時最多 ${MAX_PETS} 隻有名字。` : wild.length === 0 ? '缸子裡沒有動物可以取名。' : ''
  if (!gardener && world.pets.length === 0 && world.graves.length === 0) return null
  return (
    <div className="card">
      <h2>有名字的動物</h2>
      {world.pets.length === 0 && <p>還沒有。有名字的不會被吃，也活得比較久，但還是會餓死。</p>}
      <ul className="record">
        {world.pets.map((p) => <li key={p.id}><b>{petName(tank, p.id)}</b>，{KIND[p.kind]}，{lived(world.tick - p.born)}大</li>)}
      </ul>
      {gardener && !choosing && (
        <div className="actions">
          <button disabled={!!reason} onClick={() => onChoosing(true)}>幫一隻動物取名</button>
          <small>{reason || '不算今天的照顧次數'}</small>
        </div>
      )}
      {gardener && choosing && (
        <form className="naming" onSubmit={(e) => { e.preventDefault(); if (chosen && clean) { onName(chosen, clean); setName('') } }}>
          <p role="status">{chosen ? `挑了一隻${KIND[chosen.kind]}，在缸子裡標成「這隻」。` : '在缸子裡點一隻動物。'}</p>
          <button type="button" onClick={() => onChoosing(true, wild[Math.floor(Math.random() * wild.length)])}>幫我挑一隻</button>
          {chosen && <label>名字<input value={name} maxLength={NAME_MAX * 2} onChange={(e) => setName(e.target.value)} /></label>}
          <div className="actions">
            <button className="primary" disabled={!chosen || !clean}>取這個名字</button>
            <button type="button" onClick={() => onChoosing(false)}>算了</button>
          </div>
        </form>
      )}
      {world.graves.length > 0 && (
        <details>
          <summary>墓碑（{world.graves.length}）</summary>
          <ul className="record">{[...world.graves].reverse().map((g) => <li key={g.id}>{graveText(tank, g)}</li>)}</ul>
        </details>
      )}
    </div>
  )
}
