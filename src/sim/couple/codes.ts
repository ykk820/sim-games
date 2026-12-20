import { decodePayload, encodePayload } from '../../share/codec'
import { cleanName } from '../names'
import { CARES, COUPLE_VERSION, makeEntry, mergeTanks, type Naming, petId, type Tank } from './game'
import { COUPLE_ECO, DAY } from './params'

export const NOTE_MAX = 60
/** 連結只帶最近的便條，舊的留在各自的瀏覽器裡，連結才不會越來越長。 */
const LINK_NOTES = 16
/** 2026-01-01 (UTC)，比這更早的建立時間一定是壞掉的連結 */
const EARLIEST = 29_453_760
const LATEST_TICK = 10 * 366 * DAY

export const cleanNote = (s: string) =>
  [...s.replace(/\p{C}/gu, ' ').trim()].slice(0, NOTE_MAX).join('').trim()

type Payload = [version: number, seed: number, created: number, offset: number, weather: string, gardener: string, log: string, notes: [string, string][], pets: string]

/** 存檔和連結用同一種格式。 */
export function packTank(t: Tank, noteLimit = Infinity): Payload {
  let before = 0
  const log = t.log.map((e) => {
    const gap = e.tick - before
    before = e.tick
    return `${gap.toString(36)}.${e.care.toString(36)}`
  }).join()
  const written = (list: readonly { id: string }[]) =>
    list.flatMap((e): [string, string][] => (t.notes[e.id] ? [[e.id, t.notes[e.id]]] : [])).slice(-noteLimit)
  before = 0
  const pets = t.pets.map((n) => {
    const gap = n.tick - before
    before = n.tick
    return [gap, n.critter, n.cell].map((v) => v.toString(36)).join('.')
  }).join()
  return [COUPLE_VERSION, t.seed, t.created, t.offset, t.names[0] ?? '', t.names[1] ?? '', log, [...written(t.log), ...written(t.pets)], pets]
}

export type Parsed = { ok: true; tank: Tank } | { ok: false; error: string }
const bad = (error: string): Parsed => ({ ok: false, error })
const whole = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max

/** 連結可能是任何內容，每一欄都要檢查。 */
export function unpackTank(data: unknown): Parsed {
  if (!Array.isArray(data)) return bad('連結不完整，請對方重新傳一次。')
  const [version, seed, created, offset, weather, gardener, log, notes, pets = ''] = data as unknown[]
  if (version !== COUPLE_VERSION) return bad('這個缸是用不同版本的遊戲養的，兩個人都重新整理網頁再試一次。')
  if (!whole(seed, 0, 0xffffffff) || !whole(created, EARLIEST, EARLIEST * 2) || !whole(offset, 0, DAY - 1)
    || typeof weather !== 'string' || typeof gardener !== 'string' || typeof log !== 'string' || typeof pets !== 'string' || !Array.isArray(notes)) {
    return bad('連結的內容壞掉了，請對方重新傳一次。')
  }
  const base: Tank = {
    seed, created, offset, names: [cleanName(weather) || null, cleanName(gardener) || null], log: [], pets: [], notes: {},
  }
  if (!base.names[0] && !base.names[1]) return bad('連結的內容壞掉了，請對方重新傳一次。')
  const entries = []
  let tick = 0
  for (const part of log ? log.split(',') : []) {
    const m = /^([0-9a-z]{1,6})\.([0-9a-z]{1,2})$/.exec(part)
    const care = m ? parseInt(m[2], 36) : -1
    tick += m ? parseInt(m[1], 36) : 0
    if (!m || care >= CARES.length || tick > LATEST_TICK) return bad('連結的內容壞掉了，請對方重新傳一次。')
    entries.push(makeEntry(base, tick, care))
  }
  const named: Naming[] = []
  tick = 0
  for (const part of pets ? pets.split(',') : []) {
    const m = /^([0-9a-z]{1,6})\.([0-9a-z]{1,6})\.([0-9a-z]{1,2})$/.exec(part)
    const cell = m ? parseInt(m[3], 36) : Infinity
    tick += m ? parseInt(m[1], 36) : 0
    if (!m || cell >= COUPLE_ECO.width * COUPLE_ECO.height || tick > LATEST_TICK) return bad('連結的內容壞掉了，請對方重新傳一次。')
    named.push({ id: petId(base, tick), tick, critter: parseInt(m[2], 36), cell })
  }
  const ids = new Set([...entries, ...named].map((e) => e.id))
  const kept: Record<string, string> = {}
  for (const n of notes as unknown[]) {
    if (!Array.isArray(n) || typeof n[0] !== 'string' || typeof n[1] !== 'string' || !ids.has(n[0])) continue
    const text = n[0].startsWith('p-') ? cleanName(n[1]) : cleanNote(n[1])
    if (text) kept[n[0]] = text
  }
  // 走一次合併，順便排序、去掉同一天重複的
  return { ok: true, tank: mergeTanks(base, { ...base, log: entries, pets: named, notes: kept }) }
}

export const encodeTank = (t: Tank): string => encodePayload(packTank(t, LINK_NOTES))
export const decodeTank = (code: string): Parsed => unpackTank(decodePayload(code))
