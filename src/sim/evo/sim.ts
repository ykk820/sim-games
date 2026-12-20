import { type Rng, tickRng } from '../rng'
import { DEFAULT_PARAMS, type EvoParams } from './params'
import { applyPowers, type LoggedPower, type PowerUse } from './powers'
import {
  type Animal, type Birth, type Diet, type Dna, type EvoState, GENE_MAX, GENE_MIN, GENES, type Plant,
  type Species, type TeamStats, type Then,
} from './types'

// 注意：這個檔案只能用 + - * / 和 Math.sqrt/floor/min/max。
// Math.sin、Math.pow、Math.exp 等在不同瀏覽器的最後一位可能不同，會讓結果對不起來。

const CELL = 6

export function initState(
  species: readonly Species[], seed: number, p: EvoParams = DEFAULT_PARAMS,
  /** 每隊比標準多幾隻（可以是負的），闖關用 */
  herds: readonly number[] = [],
): EvoState {
  const rng = tickRng(seed, -1)
  const animals: Animal[] = []
  let nextId = 1
  // 分層抽樣：地圖切成格子，每隊的每一隻落在不同格，才會「平均分散」
  const side = Math.ceil(Math.sqrt(p.startCount))
  const cell = p.world / side
  species.forEach((s, team) => {
    const slots = shuffle(Array.from({ length: side * side }, (_, i) => i), rng)
    for (let i = 0; i < p.startCount + (herds[team] ?? 0); i++) {
      const slot = slots[i % slots.length]
      const [dx, dy] = randomDirection(rng)
      animals.push({
        birth: { id: nextId++, team, dna: { ...s.dna }, tick: 0, generation: 1, parent: null },
        x: ((slot % side) + rng.next()) * cell,
        y: (Math.floor(slot / side) + rng.next()) * cell,
        dx, dy, energy: p.startEnergy, kills: 0,
      })
    }
  })
  const plants = Array.from({ length: p.plantStart }, () => randomPlant(rng, p))
  const teams = species.map((_, team) => {
    const n = p.startCount + (herds[team] ?? 0)
    return { alive: n, kills: 0, extinctAt: null, peak: n }
  })
  return { seed, tick: 0, nextId, species, animals, plants, teams }
}

/** 純函式：不改 state。uses 是玩家這個 tick 用的神之手，沒有就是空的。 */
export function step(
  before0: EvoState, uses: readonly PowerUse[], rng: Rng, p: EvoParams = DEFAULT_PARAMS,
): EvoState {
  // 神之手用自己的亂數流，沒出手的 tick 結果才跟以前一樣
  const state = uses.length ? applyPowers(before0, uses, tickRng(before0.seed, 1_000_000 + before0.tick), p) : before0
  const tick = state.tick + 1
  const { species } = state

  const plants = state.plants.slice()
  // 小數部分當成機率，例如 8.2 = 每 tick 8 株，再加 20% 機率多 1 株
  const growth = Math.floor(p.plantRate + p.plantPerPlayer * species.length + rng.next())
  for (let i = 0; i < growth && plants.length < p.plantMax; i++) {
    plants.push(randomPlant(rng, p))
  }

  // 1. 感知 + 2. 決定方向：全部看同一個時間點的世界
  const before = state.animals
  const plantGrid = new Grid(plants, p.world)
  const animalGrid = new Grid(before, p.world)
  const now = before.map((a): Animal => {
    const [dx, dy, resting = false] = decide(a, before, plants, animalGrid, plantGrid, species, rng, p)
    return { ...a, dx, dy, resting }
  })

  // 3. 移動（地圖左右、上下相連，沒有牆角可以卡）
  for (const a of now) {
    if (a.resting) continue
    const dist = a.birth.dna.speed * p.moveScale
    a.x = wrap(a.x + a.dx * dist, p.world)
    a.y = wrap(a.y + a.dy * dist, p.world)
  }

  // 4. 吃：每 tick 洗牌決定先後，排在前面的玩家才不會佔便宜
  const movedGrid = new Grid(now, p.world)
  const eaten = new Uint8Array(plants.length)
  const dead = new Uint8Array(now.length)
  const kills = species.map(() => 0)
  for (const i of shuffle(now.map((_, k) => k), rng)) {
    if (dead[i]) continue
    const a = now[i]
    const { dna, team } = a.birth
    const { diet } = species[team]
    const reach = 0.6 + dna.size * 0.1
    const gain = (p.effBase + p.effScale * dna.efficiency) * dietGain(diet, p)

    if (diet !== 'pacifist') {
      let prey = -1
      let best = reach * reach
      movedGrid.near(a.x, a.y, reach, (j) => {
        if (dead[j] || !canEat(a, now[j], p)) return
        const d = dist2(a, now[j], p.world)
        if (d <= best) { best = d; prey = j }
      })
      if (prey >= 0) {
        const victim = now[prey]
        dead[prey] = 1
        a.energy += (victim.birth.dna.size * p.meatPerSize + victim.energy * p.meatStored) * gain
        a.kills++
        kills[team]++
      }
    }
    if (diet !== 'predator') {
      plantGrid.near(a.x, a.y, reach, (j) => {
        if (eaten[j] || dist2(a, plants[j], p.world) > reach * reach) return
        eaten[j] = 1
        a.energy += p.plantEnergy * gain
      })
    }
  }

  // 5. 扣能量 + 6. 繁殖或死亡
  let nextId = state.nextId
  const animals: Animal[] = []
  for (let i = 0; i < now.length; i++) {
    if (dead[i]) continue
    const a = now[i]
    a.energy -= upkeep(a.resting ? { ...a.birth.dna, speed: 0 } : a.birth.dna, species[a.birth.team].diet, p)
    if (a.energy <= 0) continue
    animals.push(a)
    if (a.energy >= reproThreshold(a.birth.dna, p)) {
      a.energy = (a.energy - p.birthCost) / 2
      const [dx, dy] = randomDirection(rng)
      const birth: Birth = {
        id: nextId++, team: a.birth.team, dna: mutate(a.birth.dna, rng, p), tick,
        generation: a.birth.generation + 1, parent: a.birth,
      }
      animals.push({ birth, x: a.x, y: a.y, dx, dy, energy: a.energy, kills: 0 })
    }
  }

  const alive = species.map(() => 0)
  for (const a of animals) alive[a.birth.team]++
  const teams = state.teams.map((t, i): TeamStats => ({
    alive: alive[i],
    kills: t.kills + kills[i],
    extinctAt: t.extinctAt ?? (alive[i] === 0 ? tick : null),
    peak: Math.max(t.peak, alive[i]),
  }))
  return {
    seed: state.seed, tick, nextId, species, animals,
    plants: plants.filter((_, i) => !eaten[i]), teams,
  }
}

/** 從任一個 state 跑到指定 tick。 */
export function runTo(state: EvoState, tick: number, p: EvoParams = DEFAULT_PARAMS, log: readonly LoggedPower[] = []): EvoState {
  while (state.tick < tick) state = step(state, log.filter((u) => u.tick === state.tick), tickRng(state.seed, state.tick), p)
  return state
}

export interface Ranking {
  team: number
  rank: number
  alive: number
  extinctAt: number | null
}

export interface Award {
  team: number
  title: '頂級掠食者' | '蟑螂獎' | '達爾文獎'
  reason: string
}

/** 先比存活數，再比誰撐得久；兩項都一樣就並列。 */
export function score(state: EvoState): { ranking: Ranking[]; awards: Award[] } {
  const ranking = state.teams
    .map((t, team): Ranking => ({ team, rank: 0, alive: t.alive, extinctAt: t.extinctAt }))
    .sort((a, b) =>
      b.alive - a.alive || (b.extinctAt ?? Infinity) - (a.extinctAt ?? Infinity) || a.team - b.team)
  ranking.forEach((r, i) => {
    const prev = ranking[i - 1]
    r.rank = prev && prev.alive === r.alive && prev.extinctAt === r.extinctAt ? prev.rank : i + 1
  })

  const awards: Award[] = []
  const mostKills = Math.max(...state.teams.map((t) => t.kills))
  const lastExtinct = Math.max(...state.teams.map((t) => t.extinctAt ?? 0))
  state.teams.forEach((t, team) => {
    if (mostKills > 0 && t.kills === mostKills) {
      awards.push({ team, title: '頂級掠食者', reason: `吃掉 ${t.kills} 隻` })
    }
    if (t.extinctAt !== null && t.extinctAt === lastExtinct && lastExtinct > 100) {
      awards.push({ team, title: '蟑螂獎', reason: `撐到第 ${t.extinctAt} tick 才滅絕` })
    }
    if (t.extinctAt !== null && t.extinctAt <= 100) {
      awards.push({ team, title: '達爾文獎', reason: `第 ${t.extinctAt} tick 就滅絕` })
    }
  })
  return { ranking, awards }
}

const dietGain = (diet: Diet, p: EvoParams) =>
  diet === 'both' ? p.omnivorePenalty : diet === 'predator' ? p.predatorMeat : 1

export function upkeep(dna: Dna, diet: Diet, p: EvoParams): number {
  const cost = p.costBase + p.costSpeed * dna.speed * dna.speed + p.costSize * dna.size +
    p.costVision * dna.vision
  return diet === 'predator' ? cost * p.predatorUpkeep : cost
}

export function reproThreshold(dna: Dna, p: EvoParams): number {
  return (p.reproBase + p.reproScale * dna.repro) * (0.5 + p.reproSizeScale * dna.size)
}

function canEat(hunter: Animal, prey: Animal, p: EvoParams): boolean {
  return hunter.birth.team !== prey.birth.team &&
    hunter.birth.dna.size >= prey.birth.dna.size * p.eatRatio
}

function decide(
  a: Animal, animals: readonly Animal[], plants: readonly Plant[],
  animalGrid: Grid, plantGrid: Grid, species: readonly Species[], rng: Rng, p: EvoParams,
): [number, number, boolean?] {
  const me = species[a.birth.team]
  const sight = p.visionBase + p.visionScale * a.birth.dna.vision
  let target: { x: number; y: number } | null = null
  let best = sight * sight
  let threat: Animal | null = null
  let nearestThreat = sight * sight

  let order: Then | null = null
  if (me.rules.length > 0) {
    const ruled = followRules(a, animals, animalGrid, me, sight, p)
    if (Array.isArray(ruled)) return ruled
    order = ruled
  }
  const flee = me.flee && order !== 'food'

  if (me.diet !== 'pacifist' || flee) {
    animalGrid.near(a.x, a.y, sight, (j) => {
      const b = animals[j]
      if (b.birth.team === a.birth.team) return
      const d = dist2(a, b, p.world)
      // 光看外表分不出對方吃不吃肉，所以夠大隻就怕
      if (flee && d < nearestThreat && canEat(b, a, p)) { nearestThreat = d; threat = b }
      if (me.diet !== 'pacifist' && d < best && canEat(a, b, p)) { best = d; target = b }
    })
  }
  if (threat) {
    const away = direction(threat, a, p.world)
    if (away) return away
  }
  if (me.diet !== 'predator') {
    plantGrid.near(a.x, a.y, sight, (j) => {
      const d = dist2(a, plants[j], p.world)
      if (d < best) { best = d; target = plants[j] }
    })
  }
  if (target) return direction(a, target, p.world) ?? [a.dx, a.dy]
  return rng.next() < 0.05 ? randomDirection(rng) : [a.dx, a.dy]
}

/** 回傳方向代表已經決定；'food' 代表不管危險去找吃的；null 代表照個性走。 */
function followRules(
  a: Animal, animals: readonly Animal[], grid: Grid, me: Species, sight: number, p: EvoParams,
): [number, number, boolean?] | 'food' | null {
  let threat: Animal | null = null, prey: Animal | null = null, mate: Animal | null = null
  let threatD = sight * sight, preyD = sight * sight, mateD = p.ruleCrowdRange * p.ruleCrowdRange
  let mates = 0
  grid.near(a.x, a.y, Math.max(sight, p.ruleCrowdRange), (j) => {
    const b = animals[j]
    if (b === a) return
    const d = dist2(a, b, p.world)
    if (b.birth.team === a.birth.team) {
      if (d > p.ruleCrowdRange * p.ruleCrowdRange) return
      mates++
      if (d <= mateD) { mateD = d; mate = b }
    } else if (d < threatD && canEat(b, a, p)) { threatD = d; threat = b }
    else if (d < preyD && canEat(a, b, p)) { preyD = d; prey = b }
  })
  const full = a.energy / reproThreshold(a.birth.dna, p)
  for (const { when, then } of me.rules) {
    const holds = when === 'hungry' ? full < p.ruleHungry : when === 'full' ? full > p.ruleFull
      : when === 'danger' ? threat !== null : mates >= p.ruleCrowd
    if (!holds) continue
    if (then === 'food') return 'food'
    if (then === 'rest') return [a.dx, a.dy, true]
    const way = then === 'hunt' ? me.diet !== 'pacifist' && prey && direction(a, prey, p.world)
      : then === 'flee' ? threat && direction(threat, a, p.world)
        : mate && direction(mate, a, p.world)
    if (way) return way
  }
  return null
}

/**
 * 突變：從一個基因搬最多 0.5 點到另一個。總點數不變，
 * 不然「代謝效率」這種沒代價的基因會全部衝到 10，開局的配點就沒意義了。
 */
export function mutate(dna: Dna, rng: Rng, p: EvoParams): Dna {
  const from = rng.int(GENES.length)
  const to = (from + 1 + rng.int(GENES.length - 1)) % GENES.length
  const amount = Math.min(
    rng.next() * p.mutation, dna[GENES[from]] - GENE_MIN, GENE_MAX - dna[GENES[to]])
  const child = { ...dna }
  child[GENES[from]] -= amount
  child[GENES[to]] += amount
  return child
}

function randomPlant(rng: Rng, p: EvoParams): Plant {
  return { x: rng.next() * p.world, y: rng.next() * p.world }
}

function randomDirection(rng: Rng): [number, number] {
  for (;;) {
    const x = rng.range(-1, 1)
    const y = rng.range(-1, 1)
    const d = x * x + y * y
    if (d > 0.01 && d <= 1) {
      const len = Math.sqrt(d)
      return [x / len, y / len]
    }
  }
}

function shuffle(a: number[], rng: Rng): number[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1)
    const t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}

interface Point { x: number; y: number }

function wrap(v: number, size: number): number {
  const r = v < 0 ? v + size : v >= size ? v - size : v
  return r >= size ? 0 : r
}

function delta(from: number, to: number, size: number): number {
  const d = to - from
  return d > size / 2 ? d - size : d < -size / 2 ? d + size : d
}

function dist2(a: Point, b: Point, size: number): number {
  const dx = delta(a.x, b.x, size)
  const dy = delta(a.y, b.y, size)
  return dx * dx + dy * dy
}

function direction(from: Point, to: Point, size: number): [number, number] | null {
  const dx = delta(from.x, to.x, size)
  const dy = delta(from.y, to.y, size)
  const len = Math.sqrt(dx * dx + dy * dy)
  return len > 1e-9 ? [dx / len, dy / len] : null
}

/** 均勻網格，只查附近幾格，不用每隻都跟全部比。 */
class Grid {
  private readonly n: number
  private readonly size: number
  private readonly cells: number[][]

  constructor(points: readonly Point[], world: number) {
    this.n = Math.max(1, Math.floor(world / CELL))
    this.size = world / this.n
    this.cells = Array.from({ length: this.n * this.n }, () => [])
    for (let i = 0; i < points.length; i++) {
      this.cells[this.index(points[i].y) * this.n + this.index(points[i].x)].push(i)
    }
  }

  private index(v: number): number {
    return Math.min(this.n - 1, Math.floor(v / this.size))
  }

  near(x: number, y: number, radius: number, visit: (i: number) => void): void {
    const { n } = this
    const x0 = Math.floor((x - radius) / this.size)
    const y0 = Math.floor((y - radius) / this.size)
    const x1 = Math.min(Math.floor((x + radius) / this.size), x0 + n - 1)
    const y1 = Math.min(Math.floor((y + radius) / this.size), y0 + n - 1)
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const i of this.cells[(((cy % n) + n) % n) * n + (((cx % n) + n) % n)]) visit(i)
      }
    }
  }
}
