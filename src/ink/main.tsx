import '@fontsource-variable/mona-sans/wdth.css'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { Blind } from './Blind'
import { Letter } from './Letter'
import { Stay } from './Stay'
import './ink.css'

const set: { id: string; name: string; View: ComponentType }[] = [
  { id: 'letter', name: 'Letter', View: Letter },
  { id: 'stay', name: 'Stay', View: Stay },
  { id: 'quiet', name: 'Quiet', View: Blind },
]
const here = () => Math.max(0, set.findIndex((s) => s.id === location.hash.slice(1)))

function Stage() {
  const [[at, dir], go] = useState(() => [here(), 1]), nav = useRef<HTMLElement>(null)
  const to = (i: number) => { if (i !== at && set[i]) { history.replaceState(null, '', `#${set[i].id}`); go([i, i > at ? 1 : -1]) } }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || (e.target as Element).closest?.('.stage')) return
      if (e.key === 'ArrowRight') to(at + 1); else if (e.key === 'ArrowLeft') to(at - 1)
    }
    const hash = () => to(here())
    addEventListener('keydown', key); addEventListener('hashchange', hash)
    return () => { removeEventListener('keydown', key); removeEventListener('hashchange', hash) }
  })
  useEffect(() => { const n = nav.current!, b = n.children[at] as HTMLElement; n.scrollTo({ left: b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }) }, [at])
  const { id, name, View } = set[at]
  return (
    <MotionConfig reducedMotion="user">
      <main className="stage">
        <AnimatePresence initial={false} custom={dir}>
          <motion.section key={id} aria-label={name} custom={dir}
            variants={{ in: (d: number) => ({ x: `${d * 100}%`, opacity: 0 }), on: { x: 0, opacity: 1 }, out: (d: number) => ({ x: `${d * -100}%`, opacity: 0 }) }}
            initial="in" animate="on" exit="out" transition={{ x: { type: 'spring', duration: 0.75, bounce: 0 }, opacity: { duration: 0.35 } }}>
            <View />
          </motion.section>
        </AnimatePresence>
      </main>
      <nav ref={nav} aria-label="Components">
        {set.map((s, i) => (
          <button key={s.id} aria-current={i === at ? 'page' : undefined} onClick={() => to(i)}>
            {s.name}{i === at && <motion.i layoutId="here" transition={{ type: 'spring', duration: 0.55, bounce: 0.12 }} />}
          </button>
        ))}
      </nav>
    </MotionConfig>
  )
}
createRoot(document.getElementById('root')!).render(<Stage />)
