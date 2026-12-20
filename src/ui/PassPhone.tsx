import type { ReactNode } from 'react'

/** 換人時的遮擋畫面：上一個人的秘密已經收起來，輪到的人按了才看得到自己的。 */
export function PassPhone({ name, onReady, children }: { name: string; onReady: () => void; children?: ReactNode }) {
  return (
    <section className="pass">
      <div className="phone" aria-hidden="true">
        <svg viewBox="0 0 76 120">
          <rect x="4" y="4" width="68" height="112" rx="14" fill="#2a2140" stroke="#fff" strokeWidth="6" />
          <rect x="13" y="18" width="50" height="80" rx="6" fill="var(--tint)" />
          <circle cx="28" cy="50" r="5" fill="var(--text)" /><circle cx="48" cy="50" r="5" fill="var(--text)" />
          <path d="M28 64q10 12 20 0" fill="none" stroke="var(--text)" strokeWidth="5" strokeLinecap="round" />
        </svg>
      </div>
      <p>把手機交給</p>
      <h1>{name}</h1>
      {children}
      <button className="primary" onClick={onReady}>我是{name}，開始</button>
    </section>
  )
}
