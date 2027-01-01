import { ForkKnife, HouseLine, ShoppingBag, Train, User } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { CATS, totals, useAccount, usd, type Cat } from './account'
import { Card, Num, Swap } from './parts'

const ICON = { Food: ForkKnife, Home: HouseLine, Travel: Train, Shopping: ShoppingBag, People: User }
const day = (ago: number) => (ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : new Date(Date.now() - ago * 864e5).toLocaleDateString('en-US', ago < 7 ? { weekday: 'long' } : { month: 'short', day: 'numeric' }))
export function Activity() {
  const tx = useAccount((s) => s.tx), sort = useAccount((s) => s.sort), [cat, setCat] = useState<Cat | null>(null), [open, setOpen] = useState<number | null>(null)
  const t = useMemo(() => totals(tx), [tx]), all = CATS.reduce((a, c) => a + t[c], 0), most = Math.max(...CATS.map((c) => t[c])), shown = tx.filter((x) => !cat || x.cat === cat).slice(0, 5), sum = cat ? t[cat] : all
  return (
    <Card name="activity" className="wide" title="Activity" meta={new Date().toLocaleDateString('en-US', { month: 'long' })}>
      <div className="split">
        <div className="side">
          <p className="big"><Num value={sum} text={usd(sum)} /></p><p className="soft">spent<Swap id={cat ?? 'all'}>{cat ? <>&nbsp;on {cat.toLowerCase()}</> : ''}</Swap></p>
          <ul className="cats">{CATS.map((c) => <li key={c}><button aria-pressed={c === cat} data-dim={cat !== null && c !== cat} onClick={() => { setCat(c === cat ? null : c); setOpen(null) }}><AnimatePresence>{c === cat && <motion.b layoutId="cat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', visualDuration: 0.34, bounce: 0.1, opacity: { duration: 0.16 } }} />}</AnimatePresence><span>{c}</span><i><u style={{ transform: `translateX(${(t[c] / most - 1) * 100}%)` }} /></i></button></li>)}</ul>
        </div>
        <ul className="list"><AnimatePresence initial={false} mode="popLayout">{shown.map((x, at) => { const I = ICON[x.cat], on = open === x.id; return (
          <motion.li key={x.id} layout="position" initial={{ opacity: 0, y: x.ago ? 8 : -12 }} animate={{ opacity: 1, y: 0, transition: { type: 'spring', visualDuration: 0.36, bounce: 0, delay: x.ago ? 0.14 + at * 0.022 : 0.09 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ type: 'spring', visualDuration: 0.32, bounce: 0 }} data-new={!!x.when && Date.now() - x.when < 3300} data-declined={!!x.declined}
            onKeyDown={(e) => { if (e.key === 'Escape') setOpen(null) }}>
            <button className="tx" aria-expanded={on} aria-label={`${x.name}, ${usd(x.cents, 2)}, ${x.cat}. Change category`} onClick={() => setOpen(on ? null : x.id)}>
              <span className="glyph"><Swap id={x.cat}><I /></Swap></span><span className="who" data-off={on}><b>{x.name}</b><em>{x.declined ? x.declined === 'frozen' ? 'Declined, card is frozen' : 'Declined, over your limit' : day(x.ago)}</em></span><span className="sum" data-off={on}>{usd(x.cents, 2)}</span>
            </button>
            <AnimatePresence>{on && <motion.div className="pick" role="group" aria-label="Category" exit={{ opacity: 0, x: -14, filter: 'blur(3px)', transition: { duration: 0.18, ease: [0.3, 0, 0.8, 0.6] } }}>{CATS.map((c, i) => { const J = ICON[c]; return <motion.button key={c} aria-label={c} aria-pressed={c === x.cat} initial={{ opacity: 0, x: -14 - i * 9 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', visualDuration: 0.34, bounce: 0, delay: 0.03, opacity: { duration: 0.2, delay: 0.03 + i * 0.02 } }} onClick={() => { sort(x.id, c); setOpen(null) }}><J /><span>{c}</span></motion.button> })}</motion.div>}</AnimatePresence>
          </motion.li>) })}</AnimatePresence></ul>
      </div>
    </Card>
  )
}
