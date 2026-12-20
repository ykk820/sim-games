import { LOOKS } from './drawTank'

export function TankLegend({ invaders = false }: { invaders?: boolean }) {
  return (
    <p className="legend">
      <span><i className="square" />植物</span>
      <span><i style={{ background: LOOKS.grazer }} />草食動物</span>
      <span><i className="spike" style={{ background: LOOKS.hunter }} />肉食動物</span>
      {invaders && <span><i className="spike" style={{ background: LOOKS.invader }} />入侵種</span>}
      <span><b>×</b> 倒下</span>
    </p>
  )
}
