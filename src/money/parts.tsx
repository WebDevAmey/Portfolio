import { animate, AnimatePresence, motion, useMotionValue, type ValueAnimationTransition } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** Every moving part settles on the same kind of spring. It never overshoots, and if it is redirected it keeps its speed. */
export const glide = (visualDuration = 0.4): ValueAnimationTransition<number> => (calm() ? { duration: 0 } : { type: 'spring', visualDuration, bounce: 0 })
/** For the first moment of the page, numbers count up from zero. */
let opening = true
if (typeof window !== 'undefined') setTimeout(() => { opening = false }, 900)

function Wheel({ digit, place, up, live }: { digit: number; place: number; up: boolean; live: boolean }) {
  const el = useRef<HTMLSpanElement>(null), at = useMotionValue(opening && !calm() ? 0 : digit), goal = useRef(at.get())
  useLayoutEffect(() => { const show = (p: number) => { el.current!.style.transform = `translateY(${(-(((p % 10) + 10) % 10) * 100) / 11}%)` }; show(at.get()); return at.on('change', show) }, [at])
  useLayoutEffect(() => {
    let d = digit - (((goal.current % 10) + 10) % 10); if (!d) return; if (up && d < 0) d += 10; if (!up && d > 0) d -= 10
    goal.current += d; animate(at, goal.current, glide(live ? 0.16 : opening ? 0.75 + place * 0.06 : 0.38 + place * 0.045))
  }, [digit, up, live, place, at])
  return <span className="wheel" data-digit={digit}><span ref={el}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, i) => <i key={i}>{n}</i>)}</span></span>
}
/** Digits roll the way the value went. While `live` (a finger is moving it) they simply follow. */
export function Num({ value, text, live = false }: { value: number; text: string; live?: boolean }) {
  const was = useRef(value), up = useRef(true), wide = useRef(0)
  if (value !== was.current) { up.current = value > was.current; was.current = value }
  const lead = text.match(/^[^\d]*/)![0], body = text.slice(lead.length); wide.current = Math.max(wide.current, body.length)
  return (
    <span className="num"><span className="sr">{text}</span><span aria-hidden className="roll">{lead && <b>{lead}</b>}
      {Array.from({ length: wide.current }, (_, i) => { const k = wide.current - 1 - i, ch = body[body.length - 1 - k] as string | undefined; return <span key={k} className="slot" data-off={ch === undefined}><span>{ch !== undefined && /\d/.test(ch) ? <Wheel digit={+ch} place={k} up={up.current} live={live} /> : <b>{ch ?? ''}</b>}</span></span> })}
    </span></span>
  )
}
/** One line of text replaced by another, in place. While `live` it changes at once, so fast drags never pile up. */
export function Swap({ id, live = false, quick = false, children }: { id: string; live?: boolean; quick?: boolean; children: ReactNode }) {
  return <span className="swap"><AnimatePresence initial={false}>
    <motion.span key={id} initial={live ? false : { opacity: 0, y: '40%', filter: 'blur(4px)' }} animate={{ opacity: 1, y: '0%', filter: 'blur(0px)', transition: { type: 'spring', visualDuration: 0.34, bounce: 0 } }} exit={live ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: '-40%', filter: 'blur(4px)', transition: { duration: quick ? 0.09 : 0.18, ease: [0.3, 0, 0.8, 0.6] } }}>{children}</motion.span>
  </AnimatePresence></span>
}

type SlideProps = { label: string; value: number; min: number; max: number; step: number; text: string; onChange: (v: number) => void; onLive?: (on: boolean) => void; onPaint?: (p: number) => void; floor?: number; flip?: boolean; disabled?: boolean; className?: string; children: ReactNode }
/** A graphic you can drag. It keeps `--p` (0 to 1) under the finger and only settles on a step when let go. `floor` is a part already used, `flip` counts from the right. */
export function Slide({ label, value, min, max, step, text, onChange, onLive, onPaint, floor, flip, disabled, className = '', children }: SlideProps) {
  const at = (v: number) => (v - min) / (max - min || 1), low = floor ?? min, el = useRef<HTMLDivElement>(null), o = useRef({ down: false, off: 0, jump: false }), p = useMotionValue(at(value)), over = useMotionValue(0), paint = useRef(onPaint)
  paint.current = onPaint
  useLayoutEffect(() => {
    const s = el.current!.style, show = (v: number) => { s.setProperty('--p', String(v)); paint.current?.(v) }; show(p.get())
    const a = p.on('change', show), b = over.on('change', (v) => s.setProperty('--o', `${v}px`)); return () => { a(); b() }
  }, [p, over])
  // Letting go hands the finger's speed to the spring, so nothing stops dead.
  const settle = (v: number) => { animate(p, at(v), glide(0.36)); animate(over, 0, glide(0.36)) }
  useLayoutEffect(() => { if (!o.current.down) settle(value) }, [value, min, max]) // eslint-disable-line
  const snap = (v: number) => clamp(Math.round(v / step) * step, Math.ceil(low / step) * step, max)
  const where = (e: React.PointerEvent) => { const r = el.current!.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; return { x: flip ? 1 - x : x, w: r.width } }
  const go = (e: React.PointerEvent) => { const q = o.current, raw = where(e).x - q.off, a = at(low), d = raw < a ? raw - a : raw > 1 ? raw - 1 : 0, to = clamp(raw, a, 1); q.jump ? animate(p, to, glide(0.14)) : p.set(to); over.set(onPaint ? 0 : (flip ? -1 : 1) * Math.sign(d) * 8 * (1 - Math.exp(-Math.abs(d) * 5))); const v = snap(min + to * (max - min)); if (v !== value) onChange(v) }
  const end = () => { const q = o.current; if (!q.down) return; q.down = false; delete el.current!.dataset.down; onLive?.(false); settle(value) }
  return (
    <div ref={el} className={`slide ${className}`} role="slider" tabIndex={disabled ? -1 : 0} aria-label={label} aria-valuemin={low} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text} aria-disabled={disabled} style={floor === undefined ? undefined : ({ '--f': at(floor) } as React.CSSProperties)}
      onPointerDown={(e) => { if (disabled || !e.isPrimary || e.button) return; const q = o.current, { x, w } = where(e), near = Math.abs(x - p.get()) * w < 26; e.currentTarget.setPointerCapture(e.pointerId); q.down = true; el.current!.dataset.down = ''; onLive?.(true); q.off = near ? x - p.get() : 0; if (near) { p.stop(); p.set(p.get()) } else { q.jump = true; go(e); setTimeout(() => { q.jump = false }, 160) } }}
      onPointerMove={(e) => o.current.down && go(e)} onPointerUp={end} onPointerCancel={end}
      onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key]; const v = e.key === 'Home' ? snap(low) : e.key === 'End' ? max : d ? snap(value + d * step) : null; if (v !== null && !disabled) { e.preventDefault(); onChange(v) } }}>
      {children}
    </div>
  )
}

const RING = { cx: 8, cy: 8, r: 6.25, pathLength: 1 }
/** A button that does its job in place. It draws in to a ring that fills, opens again as the answer, and can be taken back for a few seconds. */
export function Action({ label, done, disabled, run, undo, after, ms = 5000 }: { label: string; done: string; disabled?: boolean; run: () => void; undo: () => void; after?: () => void; ms?: number }) {
  const [at, setAt] = useState<'ask' | 'busy' | 'done'>('ask'), t = useRef(0), f = useRef({ run, undo, after }); f.current = { run, undo, after }
  useEffect(() => () => clearTimeout(t.current), [])
  const press = () => {
    if (at === 'ask') { setAt('busy'); t.current = window.setTimeout(() => { f.current.run(); setAt('done'); t.current = window.setTimeout(() => { setAt('ask'); f.current.after?.() }, ms) }, calm() ? 200 : 1050) }
    else if (at === 'done') { clearTimeout(t.current); f.current.undo(); setAt('ask') }
  }
  return (
    <button className="action" data-at={at} data-idle={!!disabled && at === 'ask'} disabled={disabled && at === 'ask'} aria-busy={at === 'busy'} aria-label={at === 'done' ? `Undo. ${done}` : at === 'busy' ? 'Working' : undefined} onClick={press}>
      <span className="skin">
      <Swap id={at === 'ask' ? label : at}>{at === 'ask' ? label : at === 'busy' ? <svg className="ring" viewBox="0 0 16 16" aria-hidden><circle {...RING} /><circle {...RING} /></svg> : <><Tick />{done}</>}</Swap>
      <AnimatePresence>{at === 'done' && <motion.span className="back" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0, transition: { type: 'spring', visualDuration: 0.4, bounce: 0, delay: 0.08 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>Undo<svg viewBox="0 0 16 16"><circle {...RING} /><circle {...RING} style={{ animationDuration: `${ms}ms` }} /></svg></motion.span>}</AnimatePresence>
      </span>
    </button>
  )
}
export const Tick = () => <svg className="tick" viewBox="0 0 16 16" aria-hidden><motion.path d="M3.2 8.6 6.6 12 13 4.6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.32, delay: 0.1, ease: [0.3, 0, 0.1, 1] }} /></svg>
export function Card({ name, title, meta, className = '', children }: { name: string; title: string; meta?: ReactNode; className?: string; children: ReactNode }) {
  return <section className={`card ${name} ${className}`} aria-label={title}><header><h2>{title}</h2>{meta !== undefined && <div className="soft">{meta}</div>}</header>{children}</section>
}
