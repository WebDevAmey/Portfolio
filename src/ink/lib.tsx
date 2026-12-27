import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const settle = { type: 'spring', duration: 0.5, bounce: 0 } as const
export const OUT = [0.23, 1, 0.32, 1] as const

export function useWidth(ref: RefObject<HTMLElement | null>) {
  const [w, set] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current!, read = () => set(el.clientWidth), ro = new ResizeObserver(read)
    read(); ro.observe(el); return () => ro.disconnect()
  }, [ref])
  return w
}

/** Runs `step` every frame until it returns false. Call the result to start it again. */
export function useLoop(step: (dt: number, now: number) => boolean) {
  const fn = useRef(step), id = useRef(0), last = useRef(0)
  fn.current = step
  const wake = useCallback(() => {
    if (id.current) return
    last.current = 0
    const go = (now: number) => {
      const dt = last.current ? Math.min(0.04, (now - last.current) / 1000) : 1 / 60
      last.current = now
      id.current = fn.current(dt, now) ? requestAnimationFrame(go) : 0
    }
    id.current = requestAnimationFrame(go)
  }, [])
  useEffect(() => () => { cancelAnimationFrame(id.current); id.current = 0 }, [])
  return wake
}

/** Text whose characters roll over one by one as they change. */
export function Roll({ children: text }: { children: string }) {
  const was = useRef(text), up = useRef(1)
  if (was.current !== text) { up.current = parseFloat(text.replace(/[^\d.]/g, '')) >= parseFloat(was.current.replace(/[^\d.]/g, '')) ? 1 : -1; was.current = text }
  const cs = [...text], d = up.current
  return (
    <span className="roll"><span className="sr">{text}</span>
      {cs.map((c, i) => (
        <span key={cs.length - i} className="roll-c" aria-hidden="true">
          <AnimatePresence initial={false} custom={d}>
            <motion.span key={c} custom={d} variants={{ in: (d: number) => ({ y: `${d * 0.55}em`, opacity: 0, filter: 'blur(2px)' }), on: { y: 0, opacity: 1, filter: 'blur(0px)' }, out: (d: number) => ({ y: `${d * -0.55}em`, opacity: 0, filter: 'blur(2px)' }) }}
              initial="in" animate="on" exit="out" transition={{ type: 'spring', duration: 0.32, bounce: 0 }}>{c}</motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  )
}

/** Swaps one piece of content for another in the same place. */
export function Swap({ id, children, className = '' }: { id: string; children: ReactNode; className?: string }) {
  return (
    <span className={`swap ${className}`}>
      <AnimatePresence initial={false}>
        <motion.span key={id} initial={{ opacity: 0, y: 8, filter: 'blur(3px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -8, filter: 'blur(3px)', transition: { duration: 0.16 } }} transition={{ duration: 0.28, ease: OUT }}>{children}</motion.span>
      </AnimatePresence>
    </span>
  )
}
