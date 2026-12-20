import { type Rng, tickRng } from '../rng'
import { ECO_PARAMS, type EcoParams } from './params'
import {
  type Census, type Critter, type Death, type DeathCause, type Genes, type Kind, type Look, NO_PLANT, PLANT,
  POISON_PLANT, REGION_COLS, REGION_ROWS, REGIONS, type World,
} from './types'

// 只能用 + - * / 和 Math.floor/min/max/abs，各瀏覽器結果才會一致。

export const regionOf = (cell: number, p: EcoParams = ECO_PARAMS): number => {
  const x = cell % p.width
  const y = Math.floor(cell / p.width)
  return Math.floor((y * REGION_ROWS) / p.height) * REGION_COLS + Math.floor((x * REGION_COLS) / p.width)
}

export function regionCells(region: number, p: EcoParams = ECO_PARAMS): number[] {
  const cells: number[] = []
  for (let c = 0; c < p.width * p.height; c++) if (regionOf(c, p) === region) cells.push(c)
  return cells
}

/** 外表：入侵種在發作前看起來是草食動物。 */
export const looksLike = (c: Critter, tick: number): Look =>
  c.invaderFrom === null ? c.kind : tick < c.invaderFrom ? 'grazer' : 'invader'

export function createWorld(seed: number, p: EcoParams = ECO_PARAMS): World {
  const rng = tickRng(seed, -2)
  const size = p.width * p.height
  const plants = new Array<number>(size).fill(NO_PLANT)
  shuffle(range(size), rng).slice(0, p.startPlants).forEach((c) => { plants[c] = PLANT })
  const spots = shuffle(range(size), rng)
  const critters = spots.slice(0, p.startGrazers + p.startHunters).map((cell, i): Critter => {
    const kind = i < p.startGrazers ? 'grazer' : 'hunter'
    return {
      ...newCritter(i + 1, kind, cell, p),
      // 年齡和能量錯開，不然會同時生、同時死
      age: rng.int(Math.floor((kind === 'grazer' ? p.grazerLife : p.hunterLife) / 2)),
      energy: (kind === 'grazer' ? p.grazerRepro : p.hunterRepro) * rng.range(0.4, 0.9),
    }
  })
  return {
    tick: 0, nextId: critters.length + 1, plants, nutrients: new Array<number>(size).fill(0),
    critters, climate: REGIONS.map(() => []), deaths: [],
  }
}

export function newCritter(id: number, kind: Kind, cell: number, p: EcoParams = ECO_PARAMS): Critter {
  return {
    id, kind, cell, age: 0, energy: (kind === 'grazer' ? p.grazerRepro : p.hunterRepro) * 0.6,
    genes: { speed: 1, vision: 1, repro: 1 }, restUntil: 0, diesAt: null, invaderFrom: null,
  }
}

/** 先讓缸子自己跑一陣子，開局才不會大起大落。 */
export function startWorld(seed: number, p: EcoParams = ECO_PARAMS): World {
  let w = createWorld(seed, p)
  for (let i = 0; i < WARMUP; i++) w = step(w, tickRng(seed, w.tick), p)
  return w
}
export const WARMUP = 300

/** 純函式：不改 world。玩家的操作由各遊戲先套用到 world 上，再跑 step。 */
export function step(world: World, rng: Rng, p: EcoParams = ECO_PARAMS): World {
  const tick = world.tick + 1
  const climate = world.climate.map((list) => list.filter((c) => c.until >= tick))
  const growth = climate.map((list) => list.reduce((m, c) => m * c.growth, 1))
  const upkeep = climate.map((list) => list.reduce((m, c) => m * c.upkeep, 1))
  const plants = world.plants.slice()
  const nutrients = world.nutrients.slice()
  const deaths: Death[] = []

  // 1. 植物
  for (let cell = 0; cell < plants.length; cell++) {
    if (world.plants[cell] === NO_PLANT || rng.next() >= p.plantSpread * p.nutrientBoost) continue
    const around = neighbours(cell, p)
    const to = around[rng.int(around.length)]
    if (plants[to] !== NO_PLANT) continue
    const rate = growth[regionOf(to, p)] * (nutrients[to] >= tick ? 1 : 1 / p.nutrientBoost)
    if (rng.next() >= rate) continue
    let crowd = 0
    for (const n of neighbours(to, p)) if (plants[n] !== NO_PLANT) crowd++
    if (crowd <= p.plantCrowd) plants[to] = PLANT
  }
  if (rng.next() < p.strayseed) {
    const cell = rng.int(plants.length)
    if (plants[cell] === NO_PLANT && rng.next() < growth[regionOf(cell, p)]) plants[cell] = PLANT
  }

  // 2. 動物：每 tick 洗牌決定先後
  const here: (Critter | null)[] = new Array(plants.length).fill(null)
  const now = world.critters.map((c) => ({ ...c }))
  for (const c of now) here[c.cell] = c
  const born: Critter[] = []
  const gone = new Set<number>()
  let nextId = world.nextId
  let prey = now.filter((c) => looksLike(c, tick) === 'grazer').length

  const die = (c: Critter, cause: DeathCause) => {
    gone.add(c.id)
    here[c.cell] = null
    if (looksLike(c, tick) === 'grazer') prey--
    if (cause !== 'eaten') nutrients[c.cell] = tick + p.nutrientTicks
    deaths.push({ id: c.id, cell: c.cell, look: looksLike(c, tick), cause })
  }
  const moveTo = (c: Critter, cell: number) => {
    here[c.cell] = null
    c.cell = cell
    here[cell] = c
  }

  for (const c of shuffle(now, rng)) {
    if (gone.has(c.id)) continue
    const look = looksLike(c, tick)
    c.age++
    c.energy -= (look === 'grazer' ? p.grazerUpkeep : look === 'hunter' ? p.hunterUpkeep : p.invaderUpkeep) * c.genes.speed * upkeep[regionOf(c.cell, p)]
    if (c.diesAt !== null && tick >= c.diesAt) { die(c, 'poisoned'); continue }
    if (c.energy <= 0) { die(c, 'starved'); continue }
    const life = look === 'grazer' ? p.grazerLife : look === 'hunter' ? p.hunterLife : p.invaderLife
    if (c.age > (c.pet ? life * p.petLife : life)) { die(c, 'old'); continue }

    for (let moves = Math.floor(c.genes.speed + rng.next()); moves > 0; moves--) {
      if (look === 'grazer') {
        const to = grazerMove(c, plants, here, tick, rng, p)
        if (to !== c.cell) moveTo(c, to)
        if (edible(c.cell, plants, p) && c.energy < p.grazerMax - p.grazerBite) {
          if (plants[c.cell] === POISON_PLANT && c.diesAt === null) c.diesAt = tick + 30 + rng.int(61)
          plants[c.cell] = NO_PLANT
          c.energy += p.grazerBite
        }
      } else {
        const to = hunterMove(c, here, tick, rng, look === 'invader', prey > p.preyRefuge, p)
        const meal = here[to]
        if (meal && meal !== c) {
          c.energy = Math.min(p.hunterMax, c.energy + p.hunterBody + meal.energy * p.hunterGain)
          // 毒會沿著食物鏈往上傳
          if (meal.diesAt !== null && c.diesAt === null) c.diesAt = tick + 30 + rng.int(61)
          die(meal, 'eaten')
        }
        if (to !== c.cell) moveTo(c, to)
      }
    }

    const threshold = (look === 'grazer' ? p.grazerRepro : look === 'hunter' ? p.hunterRepro : p.invaderRepro) * c.genes.repro
    if (tick < c.restUntil || c.energy < threshold || crowded(c, look, here, tick, p)) continue
    const free = neighbours(c.cell, p).filter((n) => !here[n])
    if (free.length === 0) continue
    c.energy /= 2
    c.restUntil = tick + (look === 'grazer' ? p.grazerRest : look === 'hunter' ? p.hunterRest : p.invaderRest)
    const child: Critter = {
      ...c, id: nextId++, cell: free[rng.int(free.length)], age: 0, genes: mutate(c.genes, rng, p), diesAt: null,
    }
    delete child.pet
    here[child.cell] = child
    born.push(child)
    if (look === 'grazer') prey++
  }

  // 照 id 排，順序才跟洗牌無關
  const critters = [...now, ...born].filter((c) => !gone.has(c.id)).sort((a, b) => a.id - b.id)
  return { tick, nextId, plants, nutrients, critters, climate, deaths }
}

export function census(w: World, region?: number, p: EcoParams = ECO_PARAMS): Census {
  const inside = (cell: number) => region === undefined || regionOf(cell, p) === region
  const count = { plants: 0, grazers: 0, hunters: 0, invaders: 0 }
  w.plants.forEach((v, cell) => { if (v !== NO_PLANT && inside(cell)) count.plants++ })
  for (const c of w.critters) {
    if (inside(c.cell)) count[`${looksLike(c, w.tick)}s`]++
  }
  return count
}

/** Shannon 多樣性，換算成 0–100 的整數。三種份量一樣是 100，只剩一種是 0。入侵種不是原生的，不算。 */
export function ecoIndex(w: World, p: EcoParams = ECO_PARAMS): number {
  const c = census(w)
  const amounts = [c.plants * p.plantWeight, c.grazers, c.hunters * p.hunterWeight]
  const total = amounts[0] + amounts[1] + amounts[2]
  if (total === 0) return 0
  const h = amounts.reduce((sum, a) => (a > 0 ? sum - (a / total) * ln(a / total) : sum), 0)
  return Math.round((h / ln(3)) * 100)
}

/** Math.log 在不同瀏覽器的最後一位可能不同，所以自己用級數算。 */
export function ln(x: number): number {
  let k = 0
  while (x > 1.5) { x /= 2; k++ }
  while (x < 0.75) { x *= 2; k-- }
  const y = (x - 1) / (x + 1)
  let term = y
  let sum = 0
  for (let n = 1; n < 40; n += 2) { sum += term / n; term *= y * y }
  return 2 * sum + k * 0.6931471805599453
}

function edible(cell: number, plants: readonly number[], p: EcoParams): boolean {
  if (plants[cell] === NO_PLANT) return false
  let around = 0
  for (const n of neighbours(cell, p)) if (plants[n] !== NO_PLANT) around++
  return around >= p.grazeMin
}

type Grid = readonly (Critter | null)[]

function grazerMove(c: Critter, plants: number[], here: Grid, tick: number, rng: Rng, p: EcoParams): number {
  const threat = nearest(c.cell, p.fearRange, p, (cell) => {
    const other = here[cell]
    return !!other && looksLike(other, tick) !== 'grazer'
  })
  if (threat !== null) return stepAway(c.cell, threat, here, rng, p)
  if (c.energy >= p.grazerMax - p.grazerBite) return wander(c.cell, here, rng, p)
  if (edible(c.cell, plants, p)) return c.cell
  const food = nearest(c.cell, Math.round(p.grazerVision * c.genes.vision), p, (cell) => !here[cell] && edible(cell, plants, p))
  return food === null ? wander(c.cell, here, rng, p) : stepToward(c.cell, food, here, rng, p)
}

function hunterMove(c: Critter, here: Grid, tick: number, rng: Rng, invader: boolean, findable: boolean, p: EcoParams): number {
  if (c.energy >= (invader ? p.hunterMax * 0.8 : p.hunterHungry)) return rng.next() < 0.3 ? wander(c.cell, here, rng, p) : c.cell
  const prey = nearest(c.cell, Math.round(p.hunterVision * c.genes.vision), p, (cell) => {
    const other = here[cell]
    if (!other || other.pet) return false
    const look = looksLike(other, tick)
    return (look === 'grazer' && findable) || (invader && look === 'hunter')
  })
  if (prey === null) return wander(c.cell, here, rng, p)
  return distance(c.cell, prey, p) === 1 ? prey : stepToward(c.cell, prey, here, rng, p)
}

function crowded(c: Critter, look: Look, here: Grid, tick: number, p: EcoParams): boolean {
  const reach = look === 'grazer' ? p.grazerCrowdRange : p.hunterCrowdRange
  let same = 0
  eachWithin(c.cell, reach, p, (cell) => {
    const other = here[cell]
    if (other && other !== c && looksLike(other, tick) === look) same++
  })
  return same >= (look === 'grazer' ? p.grazerCrowd : look === 'hunter' ? p.hunterCrowd : p.invaderCrowd)
}

function mutate(g: Genes, rng: Rng, p: EcoParams): Genes {
  const tweak = (v: number) => Math.max(0.6, Math.min(1.6, v + rng.range(-p.mutation, p.mutation)))
  return { speed: tweak(g.speed), vision: tweak(g.vision), repro: tweak(g.repro) }
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

function distance(a: number, b: number, p: EcoParams): number {
  const dx = Math.abs((a % p.width) - (b % p.width))
  const dy = Math.abs(Math.floor(a / p.width) - Math.floor(b / p.width))
  return Math.max(dx, dy)
}

function eachWithin(cell: number, reach: number, p: EcoParams, visit: (cell: number) => void): void {
  const x = cell % p.width
  const y = Math.floor(cell / p.width)
  for (let ny = Math.max(0, y - reach); ny <= Math.min(p.height - 1, y + reach); ny++) {
    for (let nx = Math.max(0, x - reach); nx <= Math.min(p.width - 1, x + reach); nx++) visit(ny * p.width + nx)
  }
}

/** 由近到遠一圈一圈找；同一圈取真正距離最短的。 */
function nearest(cell: number, reach: number, p: EcoParams, match: (cell: number) => boolean): number | null {
  const x = cell % p.width
  const y = Math.floor(cell / p.width)
  for (let r = 1; r <= reach; r++) {
    let best: number | null = null
    let bestD = Infinity
    for (let dy = -r; dy <= r; dy++) {
      const edge = dy === -r || dy === r
      for (let dx = -r; dx <= r; dx += edge ? 1 : 2 * r) {
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= p.width || ny >= p.height) continue
        const d = dx * dx + dy * dy
        const target = ny * p.width + nx
        if (d < bestD && match(target)) { best = target; bestD = d }
      }
    }
    if (best !== null) return best
  }
  return null
}

const neighbourCache = new Map<string, number[][]>()

function neighbours(cell: number, p: EcoParams): number[] {
  const key = `${p.width}x${p.height}`
  let table = neighbourCache.get(key)
  if (!table) {
    table = range(p.width * p.height).map((c) => {
      const list: number[] = []
      eachWithin(c, 1, p, (n) => { if (n !== c) list.push(n) })
      return list
    })
    neighbourCache.set(key, table)
  }
  return table[cell]
}

function pickStep(cell: number, here: Grid, rng: Rng, p: EcoParams, cost: (n: number) => number): number {
  let best = cell
  let bestCost = cost(cell)
  for (const n of neighbours(cell, p)) {
    if (here[n]) continue
    // 一點點亂數打破平手，才不會全部往左上擠
    const v = cost(n) + rng.next() * 0.01
    if (v < bestCost) { best = n; bestCost = v }
  }
  return best
}

const squared = (a: number, b: number, p: EcoParams) => {
  const dx = (a % p.width) - (b % p.width)
  const dy = Math.floor(a / p.width) - Math.floor(b / p.width)
  return dx * dx + dy * dy
}
const stepToward = (from: number, to: number, here: Grid, rng: Rng, p: EcoParams) =>
  pickStep(from, here, rng, p, (n) => squared(n, to, p))
const stepAway = (from: number, to: number, here: Grid, rng: Rng, p: EcoParams) =>
  pickStep(from, here, rng, p, (n) => -squared(n, to, p))

function wander(cell: number, here: Grid, rng: Rng, p: EcoParams): number {
  const around = neighbours(cell, p)
  const to = around[rng.int(around.length)]
  return here[to] ? cell : to
}

export function shuffle<T>(a: T[], rng: Rng): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1)
    const t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}
