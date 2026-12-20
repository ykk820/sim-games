import { load, save } from '../../share/storage'
import { ECO_PARAMS } from '../../sim/eco/params'
import { type Critter, NO_PLANT, PLANT, REGIONS, type World } from '../../sim/eco/types'

/** 第幾天 → 那天半夜的缸子。存位置不存圖片，一天不到 1 KB。 */
export type Album = Record<number, string>

const CELLS = ECO_PARAMS.width * ECO_PARAMS.height

export function takePhoto(w: World): string {
  let plants = ''
  for (let i = 0; i < CELLS; i += 4) {
    plants += [0, 1, 2, 3].reduce((n, k) => n * 2 + (w.plants[i + k] === NO_PLANT ? 0 : 1), 0).toString(16)
  }
  const animals = (kind: string) => w.critters.filter((c) => c.kind === kind).map((c) => c.cell.toString(36).padStart(2, '0')).join('')
  return `${plants}.${animals('grazer')}.${animals('hunter')}`
}

/** 還原成可以拿去畫的世界；壞掉的照片回傳 null。 */
export function openPhoto(photo: string): World | null {
  const m = /^([0-9a-f]+)\.((?:[0-9a-z]{2})*)\.((?:[0-9a-z]{2})*)$/.exec(photo)
  if (!m || m[1].length * 4 !== CELLS) return null
  const plants = [...m[1]].flatMap((h) => [8, 4, 2, 1].map((bit) => (parseInt(h, 16) & bit ? PLANT : NO_PLANT)))
  const animals = (cells: string, kind: Critter['kind']) => (cells.match(/../g) ?? []).map((c): Critter => ({
    id: 0, kind, cell: parseInt(c, 36), energy: 1, age: 0, genes: { speed: 1, vision: 1, repro: 1 },
    restUntil: 0, diesAt: null, invaderFrom: null,
  }))
  const critters = [...animals(m[2], 'grazer'), ...animals(m[3], 'hunter')].map((c, i) => ({ ...c, id: i + 1 }))
  if (critters.some((c) => c.cell >= CELLS)) return null
  return { tick: 0, nextId: critters.length + 1, plants, nutrients: [], critters, climate: REGIONS.map(() => []), deaths: [] }
}

export function loadAlbum(id: string): Album {
  const raw = load(`couple:album:${id}`)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).filter(([d, p]) => /^\d+$/.test(d) && typeof p === 'string'))
}

/** 收到舊紀錄重跑時，重跑到的日子會換成新的照片。 */
export function addPhotos(id: string, photos: Album): Album {
  const album = { ...loadAlbum(id), ...photos }
  save(`couple:album:${id}`, album)
  return album
}
