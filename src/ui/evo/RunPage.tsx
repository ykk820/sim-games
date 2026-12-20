import { useMemo, useState } from 'react'
import { totalPoints } from '../../sim/evo/codes'
import { finishStage, isBoss, newRun, offeredCards, packRun, type Run, type RunCard, runMana, runPoints, runRules, stageOf, takeCard, unpackRun } from '../../sim/evo/run'
import { GENE_MAX, GENE_MIN, GENES, type Species } from '../../sim/evo/types'
import { load, save } from '../../share/storage'
import { Icon } from '../art/Icon'
import { PointSlider } from '../PointSlider'
import { Arena } from './Arena'
import { RuleBlocks } from './DesignPage'
import { CARD_INFO, DIET_INFO, GENE_INFO, MAP_INFO } from './labels'
import { loadMine } from './mySpecies'
import { Preview } from './Preview'

const loadBest = () => { const n = load('evo:best'); return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0 }

export function RunPage() {
  const [run, setRunState] = useState<Run | null>(() => unpackRun(load('evo:run')))
  const [best, setBest] = useState(loadBest)
  const [fighting, setFighting] = useState(false)
  const [result, setResult] = useState<Run | null>(null)
  const stage = useMemo(() => (run ? stageOf(run) : null), [run])

  const setRun = (r: Run | null) => { setRunState(r); save('evo:run', r && packRun(r)) }
  const start = () => {
    const me = loadMine()
    setRun(newRun(crypto.getRandomValues(new Uint32Array(1))[0], { ...me, name: me.name || '我的物種' }))
  }
  const finish = (won: boolean) => {
    const next = finishStage(run!, won)
    // 先存檔；畫面留在戰場上，讓人看完結果
    save('evo:run', packRun(next))
    setResult(next)
    if (won && run!.stage > best) { setBest(run!.stage); save('evo:best', run!.stage) }
  }
  const leave = () => { setRunState(result ?? run); setResult(null); setFighting(false); scrollTo(0, 0) }

  if (!run || !stage) {
    const me = loadMine()
    return (
      <section className="narrow">
        <h1>帶{me.name || '你的物種'}去闖關</h1>
        <div className="card">
          <Preview species={me} width={300} height={170} scale={32} />
          <p>每一關數量最多的就過關。過關挑一張強化卡，每 4 關有一隻大魔王。輸 3 次就結束。</p>
          <p>開打後可以用神之手幫忙，每關之間可以重新配點。</p>
          {best > 0 && <p>最好紀錄：過了第 {best} 關</p>}
        </div>
        <div className="actions"><button className="primary" onClick={start}>出發</button><a className="btn" href="#/evo">先改一下物種</a></div>
      </section>
    )
  }

  if (fighting) {
    return (
      <>
        <RunBar run={result ?? run} />
        <Arena key={`${run.seed}/${run.stage}/${run.tries}`} entries={stage.species} stage={stage} mine={run.me.name} hands boost={runMana(run)} onFinish={finish}
          actions={result
            ? <button className="primary" onClick={leave}>{result.choosing ? '過關！去挑強化卡' : result.lives > 0 ? `還有 ${result.lives} 條命，再試一次` : '看這趟的成績'}</button>
            : <button onClick={leave}>先撤退（這場不算）</button>} />
      </>
    )
  }

  if (run.lives <= 0) {
    return (
      <section className="narrow">
        <h1>這趟到第 {run.stage} 關</h1>
        <div className="card">
          <Preview species={run.me} width={300} height={170} scale={32} />
          <p>過了 {run.stage - 1} 關，拿了 {run.cards.length} 張卡。{best > 0 && `最好紀錄是過了第 ${best} 關。`}</p>
          <CardList cards={run.cards} />
        </div>
        <div className="actions"><button className="primary" onClick={start}>再闖一次</button><a className="btn" href="#/evo">去改物種</a></div>
      </section>
    )
  }

  if (run.choosing) {
    return (
      <section className="run">
        <h1>過關！挑一張</h1>
        <RunBar run={run} />
        <div className="trio">
          {offeredCards(run).map((c) => (
            <button key={c} onClick={() => { setRun(takeCard(run, c)); scrollTo(0, 0) }}>
              <Icon name={CARD_INFO[c].icon} /><b>{CARD_INFO[c].name}</b><small>{CARD_INFO[c].text}</small>
            </button>
          ))}
        </div>
      </section>
    )
  }

  const left = runPoints(run) - totalPoints(run.me.dna)
  const update = (patch: Partial<Species>) => setRun({ ...run, me: { ...run.me, ...patch } })
  return (
    <section className="run">
      <h1>第 {run.stage} 關：{MAP_INFO[stage.map].name}{stage.boss && '，大魔王'}</h1>
      <RunBar run={run} />
      <div className="card">
        <h2>對手</h2>
        <p>{MAP_INFO[stage.map].text}。{stage.boss && `「${stage.species[1].name}」超大隻，但開場只有幾隻。`}</p>
        <ul className="foes">
          {stage.species.slice(1).map((s, i) => (
            <li key={i}>
              <Preview species={s} width={130} height={80} scale={13} />
              <b>{s.name}</b><small>{DIET_INFO[s.diet].name}</small>
              <small>速度 {s.dna.speed}、體型 {s.dna.size}、視野 {s.dna.vision}</small>
            </li>
          ))}
        </ul>
      </div>
      <div className="card">
        <h2>{run.me.name}</h2>
        <p className="points" role="status">還剩 <strong>{left}</strong> 點</p>
        {GENES.map((g) => (
          <PointSlider key={g} id={g} label={GENE_INFO[g].name} value={run.me.dna[g]} min={GENE_MIN} max={GENE_MAX} left={left}
            hint={`${GENE_INFO[g].good}；${GENE_INFO[g].cost}`} onChange={(v) => update({ dna: { ...run.me.dna, [g]: v } })} />
        ))}
        <RuleBlocks rules={run.me.rules} max={runRules(run)} onChange={(rules) => update({ rules })} />
      </div>
      <div className="actions">
        <button className="primary" onClick={() => { setFighting(true); scrollTo(0, 0) }}>開打</button>
        <GiveUp onGiveUp={() => setRun(null)} />
      </div>
    </section>
  )
}

function GiveUp({ onGiveUp }: { onGiveUp: () => void }) {
  const [asking, setAsking] = useState(false)
  return asking
    ? <><button onClick={onGiveUp}>確定放棄這趟</button><button onClick={() => setAsking(false)}>繼續闖</button></>
    : <button onClick={() => setAsking(true)}>放棄重來</button>
}

const count = (cards: readonly RunCard[]) => [...new Set(cards)].map((c) => [c, cards.filter((x) => x === c).length] as const)
const CardList = ({ cards }: { cards: readonly RunCard[] }) =>
  <span>{count(cards).map(([c, n]) => `${CARD_INFO[c].name}${n > 1 ? ` ×${n}` : ''}`).join('、')}</span>

function RunBar({ run }: { run: Run }) {
  const boss = run.stage + ((4 - (run.stage % 4)) % 4)
  return (
    <div className="ladder">
      <span>第 {run.stage} 關</span>
      <span className="lives" role="img" aria-label={`還有 ${run.lives} 條命`}>{Array.from({ length: run.lives }, (_, i) => <Icon key={i} name="heart" />)}</span>
      {!isBoss(run.stage) && <span>第 {boss} 關有大魔王</span>}
      {run.cards.length > 0 && <CardList cards={run.cards} />}
    </div>
  )
}
