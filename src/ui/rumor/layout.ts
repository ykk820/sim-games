import { forceCenter, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import type { Community } from '../../sim/rumor/types'

export interface Spot { x: number; y: number }

/** 算出每個人在圖上的位置（0–1）。只影響畫面，不影響模擬。 */
export function layoutCommunity(community: Community): Spot[] {
  const nodes = community.people.map((_, index) => ({ index, x: 0, y: 0 }))
  // 從圓圈開始排，小世界網路才不會打結
  nodes.forEach((n, i) => {
    const angle = (i / nodes.length) * Math.PI * 2
    n.x = Math.cos(angle) * 200
    n.y = Math.sin(angle) * 200
  })
  const links = community.people.flatMap((p, source) =>
    p.friends.filter((f) => f > source).map((target) => ({ source, target })))
  forceSimulation(nodes)
    .force('link', forceLink(links).distance(26))
    .force('charge', forceManyBody().strength(-38))
    .force('center', forceCenter(0, 0))
    .force('x', forceX(0).strength(0.05))
    .force('y', forceY(0).strength(0.05))
    .stop()
    .tick(250)
  const fit = (key: 'x' | 'y') => {
    const values = nodes.map((n) => n[key])
    const min = Math.min(...values), max = Math.max(...values)
    return (v: number) => 0.04 + ((v - min) / (max - min || 1)) * 0.92
  }
  const fx = fit('x'), fy = fit('y')
  return nodes.map((n) => ({ x: fx(n.x), y: fy(n.y) }))
}
