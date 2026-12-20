import type { CSSProperties } from 'react'

/** 一條配點滑桿。left 是還剩幾點，拉過頭會停在付得起的地方。 */
export function PointSlider({ id, label, hint, value, min, max, left, onChange }: {
  id: string; label: string; hint: string; value: number; min: number; max: number; left: number
  onChange: (value: number) => void
}) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, value + left, v)))
  return (
    <div className="gene">
      <label htmlFor={id}>{label}</label>
      <button aria-label={`${label}減 1`} disabled={value <= min} onClick={() => set(value - 1)}>−</button>
      <input id={id} type="range" min={min} max={max} value={value} style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => set(Number(e.target.value))} />
      <button aria-label={`${label}加 1`} disabled={left <= 0 || value >= max} onClick={() => set(value + 1)}>＋</button>
      <output>{value}</output>
      <small>{hint}</small>
    </div>
  )
}
