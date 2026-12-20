import { decodePayload, encodePayload } from '../../share/codec'
import { cleanName } from '../names'
import { hashString, type Rng } from '../rng'
import {
  type Dna, DIETS, DNA_POINTS, GENE_MAX, GENE_MIN, GENES, MAX_PLAYERS, MAX_RULES, type Rule, type Species, THENS, WHENS,
} from './types'
import { type MapId, mapParams, MAPS } from './maps'
import { type LoggedPower, manaAt, POWERS } from './powers'

/** 改到會影響模擬結果的東西（規則、數值）就要加 1，舊連結才不會默默跑出不同結果。 */
export const SIM_VERSION = 1

const PREFIX = 'EVO1.'

export const totalPoints = (dna: Dna) => GENES.reduce((sum, g) => sum + dna[g], 0)

export function pack(s: Species): unknown[] {
  return [s.name, s.color.slice(1), GENES.map((g) => s.dna[g]), DIETS.indexOf(s.diet), s.flee ? 1 : 0,
    // 沒有規則就不寫，舊的參賽碼和種子才不會變
    ...(s.rules.length ? [s.rules.map((r) => WHENS.indexOf(r.when) * THENS.length + THENS.indexOf(r.then))] : [])]
}

/** 外面來的資料一律檢查，超過點數或格式不對就回傳 null。闖關時上限會變高。 */
export function unpack(raw: unknown, points = DNA_POINTS, maxRules = MAX_RULES): Species | null {
  if (!Array.isArray(raw) || (raw.length !== 5 && raw.length !== 6)) return null
  const [name, color, genes, diet, flee, rules = []] = raw
  if (typeof name !== 'string' || !name || cleanName(name) !== name) return null
  if (typeof color !== 'string' || !/^[0-9a-f]{6}$/.test(color)) return null
  if (!Array.isArray(genes) || genes.length !== GENES.length) return null
  if (!genes.every((g) => Number.isInteger(g) && g >= GENE_MIN && g <= GENE_MAX)) return null
  const dna = Object.fromEntries(GENES.map((g, i) => [g, genes[i]])) as Dna
  if (totalPoints(dna) > points) return null
  if (!Number.isInteger(diet) || !DIETS[diet]) return null
  if (flee !== 0 && flee !== 1) return null
  if (!Array.isArray(rules) || rules.length > maxRules || (raw.length === 6 && rules.length === 0)) return null
  if (!rules.every((r) => Number.isInteger(r) && r >= 0 && r < WHENS.length * THENS.length)) return null
  return { name, color: `#${color}`, dna, diet: DIETS[diet], flee: flee === 1,
    rules: rules.map((r): Rule => ({ when: WHENS[Math.floor(r / THENS.length)], then: THENS[r % THENS.length] })),
  }
}

export const encodeSpecies = (s: Species) => PREFIX + encodePayload(pack(s))

export function decodeSpecies(code: string): Species | null {
  return code.startsWith(PREFIX) ? unpack(decodePayload(code.slice(PREFIX.length))) : null
}

/** 從一整段聊天紀錄裡撈出所有參賽碼。 */
export function findCodes(text: string): { species: Species[]; invalid: number } {
  const found = text.match(/EVO1\.[A-Za-z0-9+\-$]+/g) ?? []
  const species = found.map(decodeSpecies)
  return {
    species: species.filter((s) => s !== null),
    invalid: species.filter((s) => s === null).length,
  }
}

/** 排序後才算種子和隊伍順序，所以貼上的先後不影響結果。 */
export function prepareMatch(entries: readonly Species[]): { species: Species[]; seed: number } {
  const codes = entries.map(encodeSpecies).sort()
  return { species: codes.map((c) => decodeSpecies(c)!), seed: hashString(codes.join('|')) }
}

/** 地圖和神之手的紀錄。log 裡的 team 都一樣，是 prepareMatch 排序後的編號。 */
export interface MatchExtras { map: MapId; log: readonly LoggedPower[] }

export const encodeMatch = (entries: readonly Species[], { map, log }: MatchExtras = { map: 'meadow', log: [] }) =>
  encodePayload([SIM_VERSION, {
    ...(map === 'meadow' ? {} : { m: MAPS.indexOf(map) }),
    ...(log.length ? { t: log[0].team, g: log.map((u) => [u.tick, POWERS.indexOf(u.type), u.x, u.y]) } : {}),
  }, prepareMatch(entries).species.map(pack)])

function unpackExtras(raw: unknown, teams: number): MatchExtras | null {
  if (!raw || typeof raw !== 'object') return null
  const { m = 0, t = 0, g = [] } = raw as Record<string, unknown>
  const index = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n
  if (!index(m, MAPS.length) || !index(t, teams) || !Array.isArray(g)) return null
  const p = mapParams(MAPS[m])
  const log: LoggedPower[] = []
  for (const use of g) {
    if (!Array.isArray(use) || !index(use[0], p.ticks) || !index(use[1], POWERS.length) || !index(use[2], p.world) || !index(use[3], p.world)) return null
    if (log.length && use[0] < log[log.length - 1].tick) return null
    log.push({ tick: use[0], team: t, type: POWERS[use[1]], x: use[2], y: use[3] })
  }
  return manaAt(log, p.ticks) < 0 ? null : { map: MAPS[m], log }
}

export type MatchResult = ({ ok: true; species: Species[] } & MatchExtras) | { ok: false; error: string }

export function decodeMatch(code: string): MatchResult {
  const raw = decodePayload(code)
  if (!Array.isArray(raw) || !Array.isArray(raw[2])) {
    return { ok: false, error: '比賽連結壞掉了，可能沒有複製完整。' }
  }
  if (raw[0] !== SIM_VERSION) {
    return { ok: false, error: '這場比賽是用不同版本的規則跑的，現在重播會得到不同結果。' }
  }
  const species = raw[2].map((s) => unpack(s))
  if (species.length < 2 || species.length > MAX_PLAYERS || species.some((s) => s === null)) {
    return { ok: false, error: '比賽連結裡的參賽資料不合法。' }
  }
  const extras = unpackExtras(raw[1], species.length)
  if (!extras) return { ok: false, error: '比賽連結裡的地圖或操作紀錄不合法。' }
  return { ok: true, species: species as Species[], ...extras }
}

const BOT_NAMES = ['小圓', '阿肥', '閃電', '呆呆', '大嘴', '芝麻', '麻糬', '旋風', '瞇瞇', '湯圓', '滾滾', '嚕嚕']

/** 隨機配點的電腦。 */
export function randomSpecies(rng: Rng, color: string, taken: readonly string[] = [], points = DNA_POINTS): Species {
  const dna = Object.fromEntries(GENES.map((g) => [g, GENE_MIN])) as Dna
  for (let left = points - GENES.length * GENE_MIN; left > 0;) {
    const gene = GENES[rng.int(GENES.length)]
    if (dna[gene] < GENE_MAX) { dna[gene]++; left-- }
  }
  const names = BOT_NAMES.filter((n) => !taken.includes(n))
  return {
    name: names[rng.int(names.length)], color, dna,
    diet: DIETS[rng.int(DIETS.length)], flee: rng.next() < 0.5, rules: [],
  }
}

/** 幫電腦加上 0–2 條隨機規則。 */
export function withRandomRules(rng: Rng, s: Species): Species {
  const rules = Array.from({ length: rng.int(MAX_RULES + 1) }, (): Rule =>
    ({ when: WHENS[rng.int(WHENS.length)], then: THENS[rng.int(THENS.length)] }))
  return { ...s, rules }
}
