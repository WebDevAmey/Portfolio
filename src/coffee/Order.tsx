import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useState } from 'react'
import { GestureButton } from '../swipe/GestureButton'
import { fall, latte } from './buttons'
import { NameButton } from './NameButton'
import './coffee.css'

const STAR = 'M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z'
/** One coffee, three buttons. Each one earns a star, and the third star calls your name. */
export function Order() {
  const [milk, setMilk] = useState(false), [name, setName] = useState(''), [spice, setSpice] = useState(false), calm = useReducedMotion(), got = [milk, !!name, spice], n = got.filter(Boolean).length
  const onMilk = useCallback((l: string) => setMilk(l === 'So, a small'), []), onSpice = useCallback((l: string) => setSpice(l !== 'Is it fall yet?'), [])
  const says = n === 3 ? `Order up, ${name}` : n === 0 ? 'Earn three stars' : n === 1 ? 'Two to go' : 'One to go'
  return (
    <main>
      <header>
        <div className="stars" role="img" aria-label={`${n} of 3 stars`}>{got.map((on, i) => (
          <svg key={i} viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d={STAR} className="hole" />
            <motion.path d={STAR} className="gold" initial={false} style={{ transformOrigin: '12px 12px' }} animate={{ scale: on ? (n === 3 && !calm ? [1, 1.35, 1] : 1) : 0.3, opacity: on ? 1 : 0, rotate: on || calm ? 0 : -50 }} transition={calm ? { duration: 0 } : n === 3 && on ? { duration: 0.5, delay: i * 0.08 } : { type: 'spring', duration: 0.5, bounce: 0.35 }} /></svg>))}</div>
        <p aria-live="polite"><AnimatePresence mode="popLayout" initial={false}><motion.span key={says} initial={{ opacity: 0, y: calm ? 0 : 12, filter: 'blur(3px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: calm ? 0 : -10, filter: 'blur(3px)' }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>{says}</motion.span></AnimatePresence></p>
      </header>
      <GestureButton kind={latte} onChange={onMilk} />
      <NameButton onName={setName} />
      <GestureButton kind={fall} onChange={onSpice} />
    </main>
  )
}
