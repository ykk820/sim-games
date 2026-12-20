import { decodeSpecies, encodeSpecies } from '../../sim/evo/codes'
import type { Species } from '../../sim/evo/types'
import { load, save } from '../../share/storage'
import { PALETTE } from '../palette'

const DEFAULT: Species = {
  name: '', color: PALETTE[0], diet: 'both', flee: true, rules: [],
  dna: { speed: 4, size: 4, vision: 4, efficiency: 4, repro: 4 },
}

export function loadMine(): Species {
  const code = load('evo:mine')
  return (typeof code === 'string' && decodeSpecies(code)) || DEFAULT
}

/** 還沒取名或名字不合法時不存。 */
export function saveMine(s: Species): void {
  if (s.name) save('evo:mine', encodeSpecies(s))
}

export function loadEntries(): Species[] {
  const codes = load('evo:entries')
  if (!Array.isArray(codes)) return []
  return codes.map((c) => (typeof c === 'string' ? decodeSpecies(c) : null)).filter((s) => s !== null)
}

export const saveEntries = (entries: Species[]) => save('evo:entries', entries.map(encodeSpecies))
