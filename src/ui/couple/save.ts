import { packTank, unpackTank } from '../../sim/couple/codes'
import { type CoupleWorld, mergeTanks, type Tank, tankId, type Who } from '../../sim/couple/game'
import { load, save } from '../../share/storage'

export interface SavedTank { tank: Tank; me: Who }

const LIST = 'couple:tanks'
export const LIST_KEY = `sim-games:${LIST}`

export function loadTanks(): SavedTank[] {
  const raw = load(LIST)
  if (!Array.isArray(raw)) return []
  return raw.flatMap((r: { tank?: unknown; me?: unknown } | null): SavedTank[] => {
    const parsed = unpackTank(r?.tank)
    return parsed.ok && (r?.me === 0 || r?.me === 1) ? [{ tank: parsed.tank, me: r.me }] : []
  })
}

const writeTanks = (list: SavedTank[]) => save(LIST, list.map(({ tank, me }) => ({ tank: packTank(tank), me })))

/** 先跟已經存的合併再寫，另一個分頁剛做的操作才不會被蓋掉。 */
export function saveTank(tank: Tank, me: Who): SavedTank {
  const list = loadTanks()
  const id = tankId(tank)
  const old = list.find((s) => tankId(s.tank) === id)
  const merged = { tank: old ? mergeTanks(old.tank, tank) : tank, me }
  writeTanks(old ? list.map((s) => (s === old ? merged : s)) : [...list, merged])
  return merged
}

export function removeTank(id: string): void {
  writeTanks(loadTanks().filter((s) => tankId(s.tank) !== id))
  save(`couple:worlds:${id}`, null)
  save(`couple:album:${id}`, null)
}

/** 某個 tick 的世界，key 用來確認之前的操作都沒變 */
export interface Mark { world: CoupleWorld; key: number }

export function loadMarks(id: string): Mark[] {
  const raw = load(`couple:worlds:${id}`)
  if (!Array.isArray(raw)) return []
  try {
    return raw.map(({ world, key }) => ({ key, world: { pets: [], graves: [], ...world, plants: [...world.plants].map(Number), deaths: [] } }))
  } catch {
    return []
  }
}

export const saveMarks = (id: string, marks: Mark[]) =>
  save(`couple:worlds:${id}`, marks.map(({ world, key }) => ({ key, world: { ...world, plants: world.plants.join(''), deaths: [] } })))
