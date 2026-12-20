import { type PointerEvent, useState } from 'react'

export interface Sample { at: number; values: number[] }

const W = 640, H = 240, L = 40, R = 12, T = 12, B = 26

function niceStep(max: number): number {
  const base = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)))
  return [1, 2, 5, 10].map((m) => m * base).find((s) => max / s <= 5) ?? base * 10
}

/** 顏色的名稱對照就是旁邊的排名；focus 會把其他條線調淡。 */
export function LineChart({ samples, names, colors, end, unit, label, focus }: {
  samples: Sample[]; names: string[]; colors: string[]; end: number; unit: string; label: string; focus: number | null
}) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(20, ...samples.flatMap((s) => s.values))
  const gap = niceStep(max)
  const top = Math.ceil(max / gap) * gap
  const x = (tick: number) => L + (tick / end) * (W - L - R)
  const y = (n: number) => T + (1 - n / top) * (H - T - B)
  const point = hover === null ? null : samples[Math.min(hover, samples.length - 1)]

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const tick = (((e.clientX - box.left) / box.width) * W - L) / (W - L - R) * end
    let best = 0
    samples.forEach((s, i) => { if (Math.abs(s.at - tick) < Math.abs(samples[best].at - tick)) best = i })
    setHover(best)
  }

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}，詳細數字在下方表格`}
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        {Array.from({ length: Math.round(top / gap) + 1 }, (_, i) => i * gap).map((n) => (
          <g key={n}>
            <line x1={L} x2={W - R} y1={y(n)} y2={y(n)} className="grid" />
            <text x={L - 6} y={y(n) + 4} textAnchor="end">{n}</text>
          </g>
        ))}
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => (
          <text key={f} x={x(f * end)} y={H - 6} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}>
            {Math.round(f * end).toLocaleString()}
          </text>
        ))}
        {names.map((_, team) => (
          <polyline key={team} points={samples.map((s) => `${x(s.at)},${y(s.values[team])}`).join(' ')}
            fill="none" stroke={colors[team]} strokeWidth={2} strokeLinejoin="round"
            opacity={focus === null || focus === team ? 1 : 0.2} />
        ))}
        {point && <line x1={x(point.at)} x2={x(point.at)} y1={T} y2={H - B} className="cross" />}
      </svg>
      {point && (
        <div className="tooltip" style={x(point.at) > W / 2 ? { left: '8%' } : { right: '3%' }}>
          <div>第 {point.at.toLocaleString()} {unit}</div>
          {names.map((name, i) => ({ name, i })).sort((a, b) => point.values[b.i] - point.values[a.i]).map(({ name, i }) => (
            <div key={i}><i style={{ background: colors[i] }} /><strong>{point.values[i]}</strong> {name}</div>
          ))}
        </div>
      )}
    </div>
  )
}

export function SampleTable({ samples, names, unit }: { samples: Sample[]; names: string[]; unit: string }) {
  return (
    <div className="scroll"><table>
      <thead><tr><th>{unit}</th>{names.map((n, i) => <th key={i}>{n}</th>)}</tr></thead>
      <tbody>{samples.map((s) => (
        <tr key={s.at}><td>{s.at}</td>{s.values.map((n, i) => <td key={i}>{n}</td>)}</tr>
      ))}</tbody>
    </table></div>
  )
}
