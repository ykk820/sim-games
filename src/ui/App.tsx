import { useEffect, useMemo, useState } from 'react'
import { decodeMatch } from '../sim/evo/codes'
import { CoupleHome, JoinPage, TankPage } from './couple/CouplePage'
import { Arena } from './evo/Arena'
import { DebugPage } from './evo/DebugPage'
import { DesignPage } from './evo/DesignPage'
import { MatchPage } from './evo/MatchPage'
import { MysteryPage } from './mystery/MysteryPage'
import { SharedMystery } from './mystery/ReplayPage'
import { RumorPage, SharedRumor } from './rumor/RumorPage'

function useHash(): string {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const update = () => { setHash(location.hash); scrollTo(0, 0) }
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  return hash
}

export function App() {
  const hash = useHash()
  return (
    <>
      <header className="top"><a href="#/">隨機模擬遊戲</a></header>
      <main>{route(hash)}</main>
    </>
  )
}

function route(hash: string) {
  if (hash.startsWith('#evo=')) return <SharedMatch key={hash} code={hash.slice(5)} />
  if (hash.startsWith('#rumor=')) return <SharedRumor key={hash} code={hash.slice(7)} />
  if (hash.startsWith('#couple=')) return <JoinPage key={hash} code={hash.slice(8)} />
  if (hash === '#/couple') return <CoupleHome />
  if (hash.startsWith('#/couple/')) return <TankPage key={hash} id={hash.slice(9)} />
  if (hash.startsWith('#mystery=')) return <SharedMystery key={hash} code={hash.slice(9)} />
  if (hash === '#/mystery') return <MysteryPage />
  if (hash === '#/rumor') return <RumorPage />
  if (hash === '#/evo') return <DesignPage />
  if (hash === '#/evo/match') return <MatchPage />
  if (hash === '#/debug') return <DebugPage />
  return <Home />
}

function SharedMatch({ code }: { code: string }) {
  const match = useMemo(() => decodeMatch(code), [code])
  if (!match.ok) {
    return <section><h1>打不開這場比賽</h1><p>{match.error}</p><a className="btn" href="#/evo">自己設計一隻</a></section>
  }
  return <Arena entries={match.species} actions={<a className="btn" href="#/evo">我也要設計</a>} />
}

function Home() {
  return (
    <section>
      <h1>選一款遊戲</h1>
      <div className="games">
        <a className="card game" href="#/evo">
          <h2>演化對戰</h2>
          <p>用 20 點設計一個物種，丟進同一個世界，最後活最多的人贏。</p>
        </a>
        <a className="card game" href="#/rumor">
          <h2>謠言遊戲</h2>
          <p>一支手機輪流傳，每人設計一則謠言，看誰的在 300 人的社群裡傳最開。</p>
        </a>
        <a className="card game" href="#/mystery">
          <h2>生態缸推理</h2>
          <p>4–8 人，一支手機輪流傳，抓出偷偷把缸搞死的人。</p>
        </a>
        <a className="card game" href="#/couple">
          <h2>情侶生態缸</h2>
          <p>兩個人一起養一個缸，每天輪流照顧，用連結傳給對方。</p>
        </a>
      </div>
    </section>
  )
}
