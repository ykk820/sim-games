import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { decodeMatch } from '../sim/evo/codes'
import { type GameKind, Scene } from './art/Scene'
import { CoupleHome, JoinPage, TankPage } from './couple/CouplePage'
import { Arena } from './evo/Arena'
import { DebugPage } from './evo/DebugPage'
import { DesignPage } from './evo/DesignPage'
import { MatchPage } from './evo/MatchPage'
import { RunPage } from './evo/RunPage'
import { SandboxPage, SharedTank } from './sandbox/SandboxPage'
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
  const theme = hash === '#/debug' ? 'evo' : /^#\/?(evo|rumor|mystery|couple|sandbox)\b/.exec(hash)?.[1] ?? 'home'
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    const color = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', color)
  }, [theme])
  return (
    <>
      <header className="top"><a href="#/">{theme !== 'home' && <span aria-hidden="true">←</span>}隨機模擬遊戲</a></header>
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
  if (hash === '#/evo/run') return <RunPage />
  if (hash === '#/sandbox') return <SandboxPage />
  if (hash.startsWith('#sandbox=')) return <SharedTank key={hash} code={hash.slice(9)} />
  if (hash === '#/debug') return <DebugPage />
  return <Home />
}

function SharedMatch({ code }: { code: string }) {
  const match = useMemo(() => decodeMatch(code), [code])
  if (!match.ok) {
    return <section><h1>打不開這場比賽</h1><p>{match.error}</p><a className="btn" href="#/evo">自己設計一隻</a></section>
  }
  return <Arena entries={match.species} map={match.map} log={match.log} actions={<a className="btn" href="#/evo">我也要設計</a>} />
}

const JARS: { kind: GameKind; name: string; hook: string; who: string; lid: string }[] = [
  { kind: 'evo', name: '演化對戰', hook: '捏一隻怪獸，\n丟進去搶地盤', who: '1–8 人', lid: '#2a7539' },
  { kind: 'rumor', name: '謠言遊戲', hook: '編一則鬼話，\n看它傳多遠', who: '1–6 人，一支手機', lid: '#d23a5c' },
  { kind: 'mystery', name: '生態缸推理', hook: '有人偷偷搞破壞，\n把他抓出來', who: '4–8 人，一支手機', lid: '#176579' },
  { kind: 'couple', name: '情侶生態缸', hook: '兩個人，\n每天一起養一缸', who: '2 人，用連結輪流', lid: '#7250d2' },
  { kind: 'sandbox', name: '沙盒缸', hook: '沒有規則，\n想放什麼就放什麼', who: '1 人', lid: '#1c78ab' },
]

function Home() {
  return (
    <section className="home">
      <h1>挑一罐，打開來玩</h1>
      <div className="shelf">
        {JARS.map((j) => (
          <a key={j.kind} className="jar" href={`#/${j.kind}`} style={{ '--lid': j.lid } as CSSProperties}>
            <span className="glass"><Scene kind={j.kind} className="" /></span>
            <span className="sticker"><b>{j.name}</b><span>{j.hook}</span><small>{j.who}</small></span>
          </a>
        ))}
      </div>
    </section>
  )
}
