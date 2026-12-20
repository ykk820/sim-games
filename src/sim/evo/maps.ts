import { DEFAULT_PARAMS, type EvoParams } from './params'

/** 順序不能改，比賽連結存的是編號。 */
export const MAPS = ['meadow', 'desert', 'jungle', 'ice', 'island', 'swamp'] as const
export type MapId = (typeof MAPS)[number]

const CHANGES: Record<MapId, Partial<EvoParams>> = {
  meadow: {},
  desert: { plantRate: 1, plantPerPlayer: 0.6, plantStart: 220, plantEnergy: 16 },
  jungle: { plantRate: 5, plantPerPlayer: 1.2, plantMax: 500, plantStart: 500 },
  ice: { costBase: 0.16, plantEnergy: 12 },
  island: { world: 72, plantRate: 2, plantPerPlayer: 0.6, plantStart: 200, plantMax: 250 },
  swamp: { mutation: 2.5 },
}
export const mapParams = (map: MapId): EvoParams => (map === 'meadow' ? DEFAULT_PARAMS : { ...DEFAULT_PARAMS, ...CHANGES[map] })
