import { type Rng, tickRng } from '../rng'
import { RUMOR_PARAMS, type RumorParams } from './params'
import { type Community, type Person, TAGS } from './types'

const STYLES = ['愛睡的', '暴走的', '神秘的', '話多的', '迷路的', '早八的', '餓肚子的', '熬夜的', '佛系的', '社恐的', '愛演的', '遲到的']
const NAMES = ['阿明', '小美', '阿德', '小芳', '大雄', '阿珠', '小馬', '阿宏', '小葵', '阿福', '小靜', '阿凱', '小魚', '阿星', '小辣椒']

/** 起點名單取連結數排名的這些位置（0 = 最多），網紅到邊緣人都有 */
const CANDIDATE_RANKS = [0, 0.01, 0.03, 0.06, 0.1, 0.16, 0.25, 0.35, 0.5, 0.65, 0.8, 0.95]

export function createCommunity(seed: number, p: RumorParams = RUMOR_PARAMS): Community {
  const rng = tickRng(seed, -1)
  const kind = rng.next() < 0.5 ? 'smallWorld' : 'scaleFree'
  const links = kind === 'smallWorld' ? smallWorld(rng, p) : scaleFree(rng, p)
  const friends = links.map((s) => [...s].sort((a, b) => a - b))
  const interests = spreadInterests(friends, rng, p)
  const people = friends.map((f, i): Person => ({
    name: STYLES[rng.int(STYLES.length)] + NAMES[rng.int(NAMES.length)],
    gullible: rng.range(0.15, 0.95),
    share: rng.range(0.15, 0.95),
    interests: interests[i],
    friends: f,
  }))
  const ranked = people.map((person, id) => ({ id, n: person.friends.length, tie: rng.next() }))
    .sort((a, b) => b.n - a.n || a.tie - b.tie)
  const candidates = CANDIDATE_RANKS.map((r) => ranked[Math.floor(r * ranked.length)].id)
  return { seed, kind, people, candidates }
}

type Links = Set<number>[]
const emptyLinks = (n: number): Links => Array.from({ length: n }, () => new Set())

function connect(links: Links, a: number, b: number): void {
  links[a].add(b)
  links[b].add(a)
}

/** Watts–Strogatz：圍成一圈連左右鄰居，再把少數線改接到隨機的人。 */
function smallWorld(rng: Rng, p: RumorParams): Links {
  const n = p.people
  const links = emptyLinks(n)
  for (let i = 0; i < n; i++) for (let k = 1; k <= p.wsSide; k++) connect(links, i, (i + k) % n)
  for (let k = 1; k <= p.wsSide; k++) {
    for (let i = 0; i < n; i++) {
      if (rng.next() >= p.wsRewire) continue
      const old = (i + k) % n
      const to = rng.int(n)
      if (to === i || links[i].has(to) || !links[i].has(old)) continue
      links[i].delete(old)
      links[old].delete(i)
      connect(links, i, to)
    }
  }
  return links
}

/** Barabási–Albert：新人加入時，比較容易連到本來就很多人連的人。 */
function scaleFree(rng: Rng, p: RumorParams): Links {
  const links = emptyLinks(p.people)
  // 每條線的兩端各放一次，從裡面隨機抽就等於按連結數加權
  const ends: number[] = []
  const join = (a: number, b: number) => { connect(links, a, b); ends.push(a, b) }
  for (let a = 0; a <= p.baLinks; a++) for (let b = 0; b < a; b++) join(a, b)
  for (let i = p.baLinks + 1; i < p.people; i++) {
    const chosen = new Set<number>()
    while (chosen.size < p.baLinks) chosen.add(ends[rng.int(ends.length)])
    for (const c of chosen) join(i, c)
  }
  return links
}

function spreadInterests(friends: number[][], rng: Rng, p: RumorParams): number[][] {
  const main: number[] = []
  friends.forEach((f, i) => {
    const known = f.filter((j) => j < i)
    main.push(known.length > 0 && rng.next() < p.homophily ? main[known[rng.int(known.length)]] : rng.int(TAGS.length))
  })
  return main.map((tag) => {
    const other = rng.int(TAGS.length)
    return rng.next() < 0.4 && other !== tag ? [tag, other] : [tag]
  })
}
