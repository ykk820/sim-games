import type { ReactNode } from 'react'

/** 換人時的遮擋畫面：上一個人的秘密已經收起來，輪到的人按了才看得到自己的。 */
export function PassPhone({ name, onReady, children }: { name: string; onReady: () => void; children?: ReactNode }) {
  return (
    <section className="pass">
      <p>把手機交給</p>
      <h1>{name}</h1>
      {children}
      <button className="primary" onClick={onReady}>我是{name}，開始</button>
    </section>
  )
}
