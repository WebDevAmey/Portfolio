import { useState } from 'react'
import { ANIMALS } from './animals'
import { BEADS, DOING } from './beads'
import { HEADS } from './heads'
import { isBead, type Kind } from './engine'
import { Orb } from './Orb'
import { PLANETS } from './planets'
import { BLOCKS, LEDS } from './walls'

const SETS = { Planets: PLANETS, Animals: ANIMALS, Blocks: BLOCKS, LEDs: LEDS, Holograms: HEADS, Beads: BEADS } as const, NAME: Partial<Record<Kind, string>> = { blackhole: 'Black hole' }
type Set = keyof typeof SETS
const name = (k: Kind) => { const n = k.replace(/^(holo|block|led)-/, ''); return isBead(k) ? DOING[k] : NAME[k] ?? n[0].toUpperCase() + n.slice(1) }

export function Page() {
  const [set, setSet] = useState<Set>(() => (Object.keys(SETS) as Set[]).find((s) => location.hash === `#${s.toLowerCase()}`) ?? 'Planets'), [at, setAt] = useState(0), kinds = SETS[set]
  return (
    <main>
      <h1 className="sr">Orbs, fifty-four loaders</h1>
      <fieldset className="sets"><legend className="sr">Set</legend>{(Object.keys(SETS) as Set[]).map((s) => <label key={s}><input type="radio" name="set" checked={s === set} onChange={() => { setSet(s); history.replaceState(null, '', s === 'Planets' ? location.pathname + location.search : `#${s.toLowerCase()}`) }} />{s}</label>)}</fieldset>
      <fieldset className="grid"><legend className="sr">Loader</legend>{kinds.map((k, i) => <label key={i}><input type="radio" name="orb" aria-label={name(k)} checked={i === at} onChange={() => setAt(i)} /><Orb kind={k} size="var(--orb)" delay={i * 0.07} /></label>)}</fieldset>
      <div className="use"><Orb kind={kinds[at]} size={28} /><span className="say">{isBead(kinds[at]) ? name(kinds[at]) : 'Thinking'}</span>{!isBead(kinds[at]) && <span className="name" key={kinds[at]}>{name(kinds[at])}</span>}</div>
    </main>
  )
}
