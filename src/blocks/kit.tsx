import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'

let less: MediaQueryList | undefined
export const calm = () => (less ??= matchMedia('(prefers-reduced-motion: reduce)')).matches
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export type RGB = [number, number, number]
export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
export const blend = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
/** A colour along a row of evenly spaced stops. */
export const ramp = (stops: RGB[], t: number) => { const p = clamp(t) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p)); return blend(stops[i], stops[i + 1], p - i) }
/** Ordered dither: the 8 by 8 Bayer matrix, 0 to 1. */
const B2 = [0, 2, 3, 1]
export const bayer = (x: number, y: number) => { let v = 0; for (let i = 0; i < 3; i++) v += B2[((y >> i) & 1) * 2 + ((x >> i) & 1)] << (2 * (2 - i)); return (v + 0.5) / 64 }

/** A value that is pulled to `to` and keeps its speed when it is sent somewhere else. */
export class Spring {
  v = 0; to: number
  constructor(public x: number, public k = 150, public c = 21) { this.to = x }
  step(dt: number) {
    if (calm()) { this.x = this.to; this.v = 0; return false }
    for (let i = 0, h = dt / 4; i < 4; i++) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h }
    if (Math.abs(this.to - this.x) < 1e-3 && Math.abs(this.v) < 1e-2) { this.x = this.to; this.v = 0; return false }
    return true
  }
}
type Draw = (g: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) => boolean
/** A canvas that draws only while something moves and only while it can be seen. `draw` returns true to be called again. */
export function useCanvas(draw: Draw) {
  const ref = useRef<HTMLCanvasElement>(null), latest = useRef(draw), run = useRef(() => {})
  latest.current = draw
  useLayoutEffect(() => {
    const el = ref.current!, g = el.getContext('2d')!; let raf = 0, was = 0, w = 0, h = 0, seen = true
    const tick = (now: number) => {
      raf = 0; const dt = was ? clamp((now - was) / 1000, 0, 0.034) : 0.016; was = now
      g.clearRect(0, 0, w, h); if (w && latest.current(g, w, h, dt, now / 1000) && seen) raf = requestAnimationFrame(tick); else was = 0
    }
    const wake = () => { if (!raf && seen) raf = requestAnimationFrame(tick) }; run.current = wake
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); w = el.clientWidth; h = el.clientHeight; el.width = Math.round(w * d); el.height = Math.round(h * d); g.setTransform(d, 0, 0, d, 0, 0); wake() }
    const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() })
    size(); ro.observe(el); io.observe(el); return () => { cancelAnimationFrame(raf); raf = 0; seen = false; ro.disconnect(); io.disconnect() }
  }, [])
  return [ref, useCallback(() => run.current(), [])] as const
}

/** The same loop for parts that are not a canvas: runs while `step` returns true. */
export function useLoop(step: (dt: number, t: number) => boolean) {
  const latest = useRef(step), s = useRef({ raf: 0, was: 0, off: false }); latest.current = step
  const wake = useCallback(() => {
    const q = s.current; if (q.raf || q.off) return
    const tick = (now: number) => { const dt = q.was ? clamp((now - q.was) / 1000, 0, 0.034) : 0.016; q.was = now; q.raf = 0; if (latest.current(dt, now / 1000)) q.raf = requestAnimationFrame(tick); else q.was = 0 }
    q.raf = requestAnimationFrame(tick)
  }, [])
  useEffect(() => { const q = s.current; q.off = false; return () => { cancelAnimationFrame(q.raf); q.raf = 0; q.off = true } }, [])
  return wake
}
/** A light tap in the hand, on phones that have one. */
export const buzz = (ms: number | number[]) => { if (!calm()) navigator.vibrate?.(ms) }
/** Work that takes a moment. In a real site, call `land` when the server answers. */
export function useTask(ms = 1000) {
  const [busy, setBusy] = useState(false), timer = useRef(0)
  useEffect(() => () => { clearTimeout(timer.current); timer.current = 0 }, [])
  return [busy, (land: () => void) => { if (timer.current) return false; setBusy(true); buzz(8); timer.current = window.setTimeout(() => { timer.current = 0; setBusy(false); land(); buzz([10, 40, 16]) }, calm() ? 400 : ms); return true }] as const
}

/** The liquid filter: soften, then cut the edge back to sharp, so near shapes join. */
export function Goo({ id, blur = 6 }: { id: string; blur?: number }) {
  return <svg className="defs" aria-hidden><filter id={id} x="-20%" y="-40%" width="140%" height="180%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={blur} /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9" /></filter></svg>
}

/** Digits on wheels. While they turn they melt into each other, and set sharp again when they stop. */
export function Num({ text, unit }: { text: string; unit?: string }) {
  const id = useId().replace(/\W/g, ''), box = useRef<HTMLSpanElement>(null), blur = useRef<SVGFEGaussianBlurElement>(null), s = useRef<{ raf: number; was: number; at: Spring[] }>({ raf: 0, was: 0, at: [] }), wide = useRef(text.length)
  wide.current = Math.max(wide.current, text.length)
  const paint = () => {
    let fast = 0
    if (!box.current) return false
    box.current.querySelectorAll<HTMLElement>('[data-w]').forEach((el) => { const p = s.current.at[+el.dataset.w!]; if (!p) return; fast = Math.max(fast, Math.abs(p.v)); el.style.transform = `translateY(${(-((((p.x % 10) + 10) % 10) * 100) / 11).toFixed(3)}%)` })
    const m = clamp(fast / 14); blur.current!.setAttribute('stdDeviation', `${(m * 0.8).toFixed(2)} ${(m * 2.2).toFixed(2)}`); box.current!.style.filter = m > 0.02 ? `url(#${id})` : ''
  }
  useLayoutEffect(() => {
    const at = s.current.at
    for (let k = 0; k < text.length; k++) {
      const ch = text[text.length - 1 - k]; if (!/\d/.test(ch)) continue
      const p = (at[k] ??= new Spring(calm() ? +ch : +ch - 4, 130 - k * 9, 20)); let d = +ch - (((Math.round(p.to) % 10) + 10) % 10); if (d > 5) d -= 10; if (d < -5) d += 10; p.to = Math.round(p.to) + d
    }
    const tick = (now: number) => { const q = s.current, dt = q.was ? clamp((now - q.was) / 1000, 0, 0.034) : 0.016; q.was = now; let on = false; for (const p of q.at) if (p?.step(dt)) on = true; paint(); q.raf = on ? requestAnimationFrame(tick) : 0; if (!on) q.was = 0 }
    paint(); if (!s.current.raf) s.current.raf = requestAnimationFrame(tick)
  }, [text])
  useEffect(() => { const q = s.current; return () => { cancelAnimationFrame(q.raf); q.raf = 0 } }, [])
  return (
    <span className="num"><span className="sr">{text}{unit}</span>
      <svg className="defs" aria-hidden><filter id={id} x="-5%" y="-10%" width="110%" height="120%" colorInterpolationFilters="sRGB"><feGaussianBlur ref={blur} stdDeviation="0" /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 5 -1.4" /></filter></svg>
      <span aria-hidden className="roll" ref={box}>{Array.from({ length: wide.current }, (_, i) => {
        const k = wide.current - 1 - i, ch = text[text.length - 1 - k] as string | undefined, kind = ch === undefined ? 'off' : /\d/.test(ch) ? 'digit' : ch === '.' || ch === ',' ? 'dot' : ch === '$' ? 'cash' : 'sign'
        return <span key={k} className="slot" data-kind={kind} data-one={ch === '1'}><span className="wheel" data-w={k}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, j) => <i key={j}>{n}</i>)}</span><b>{kind === 'digit' ? '' : ch}</b></span>
      })}</span>{unit && <span aria-hidden className="unit">{unit}</span>}
    </span>
  )
}
/** One line of text melting into the next, in place. */
export function Swap({ children }: { children: string }) {
  return <span className="swap"><AnimatePresence initial={false} mode="popLayout">
    <motion.span key={children} initial={{ opacity: 0, filter: 'blur(5px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(5px)' }} transition={{ duration: 0.2, ease: 'easeOut' }}>{children}</motion.span>
  </AnimatePresence></span>
}

export function Card({ name, wide, accent, children, ...rest }: { name: string; wide?: boolean; accent: string; children: ReactNode } & React.HTMLAttributes<HTMLElement>) {
  return <section className="block" data-wide={wide} aria-label={name} style={{ '--accent': accent } as CSSProperties} {...rest}>{children}</section>
}
/** Two choices with a drop of liquid between them: the front half leaves first and pulls the rest across. The dark words are a second copy, cut to the drop, so each letter changes as it is reached. */
export function Toggle<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  const id = useId().replace(/\W/g, ''), at = options.findIndex(([v]) => v === value), slid = useRef(false)
  const pick = (to: number) => { if (to !== at) { onChange(options[to][0]); buzz(6) } }
  const go = (e: React.KeyboardEvent) => { if (!e.key.startsWith('Arrow')) return; e.preventDefault(); pick(1 - at); e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')[1 - at].focus() }
  return (
    <div className="toggle" role="radiogroup" aria-label={label} style={{ '--at': at } as CSSProperties} onKeyDown={go}
      onPointerDown={() => { slid.current = false }} onPointerMove={(e) => { if (!e.buttons) return; const b = e.currentTarget.getBoundingClientRect(), to = e.clientX > b.left + b.width / 2 ? 1 : 0; if (to !== at) { slid.current = true; pick(to) } }}><Goo id={id} blur={4} />
      {options.map(([v, text], i) => <button key={v} type="button" role="radio" aria-checked={i === at} tabIndex={i === at ? 0 : -1} onClick={() => { if (!slid.current) pick(i); slid.current = false }}>{text}</button>)}
      <span className="drops" aria-hidden style={{ filter: `url(#${id}) drop-shadow(0 1px 1.5px rgb(20 24 30 / .16))` }}><i /><i /></span>
      <span className="inked" aria-hidden>{options.map(([v, text]) => <span key={v}>{text}</span>)}</span>
    </div>
  )
}

const D = 36, BEAD = 14, STEP = 19
export type Look = { mode: 'rest' | 'busy' | 'done'; /** width of the body */ w: number; /** where the body ends, left of the right edge */ end: number; /** push on the small drop */ nudge?: number }
/** The liquid every button is made of. Four overlapping lengths make the body and a fifth drop sits beside it.
 *  Working, they pull apart into beads. Finished, they pour back together into the next button. */
export function useSkin(look: Look) {
  const id = useId().replace(/\W/g, ''), g = useRef<SVGGElement>(null), word = useRef<HTMLSpanElement>(null), tip = useRef<HTMLSpanElement>(null), fresh = useRef(true), stir = useRef(new Spring(0, 90, 19))
  const blobs = useMemo(() => Array.from({ length: 5 }, (_, i) => ({ x: new Spring(0, 250 - i * 16, 23), w: new Spring(D, 250 - i * 16, 23), h: new Spring(D, 230, 21) })), [])
  const { mode, w, end, nudge = 0 } = look, seg = (w - D) / 4
  blobs.forEach((b, i) => {
    const busy = mode === 'busy'
    b.x.to = busy ? -(4 - i) * STEP - BEAD : i < 4 ? -end - w + i * seg : -D + nudge
    b.w.to = busy ? BEAD : i < 4 ? seg + D : D; b.h.to = busy ? BEAD : D
    if (fresh.current) for (const s of [b.x, b.w, b.h]) s.x = s.to
  }); stir.current.to = mode === 'busy' ? 1 : 0
  const paint = (dt: number, t: number) => {
    let on = mode === 'busy' && !calm(); if (stir.current.step(dt)) on = true
    blobs.forEach((b, i) => {
      for (const s of [b.x, b.w, b.h]) if (s.step(dt)) on = true
      const beat = calm() ? 0 : stir.current.x * Math.sin(t * 8.5 - i * 0.95), h = Math.max(1, b.h.x + beat * 3), wide = Math.max(1, b.w.x + beat * 3), el = g.current!.children[i]
      el.setAttribute('x', `${b.x.x - beat * 1.5}`); el.setAttribute('y', `${20 - h / 2 - Math.max(0, beat) * 4}`); el.setAttribute('width', `${wide}`); el.setAttribute('height', `${h}`); el.setAttribute('rx', `${Math.min(h, wide) / 2}`)
    })
    if (word.current) word.current.style.transform = `translateX(${((blobs[0].x.x + blobs[3].x.x + blobs[3].w.x) / 2 - (-end - w / 2)).toFixed(2)}px)`
    if (tip.current) tip.current.style.transform = `translateX(${(blobs[4].x.x + D).toFixed(2)}px)`
    return on
  }
  const wake = useLoop(paint)
  // painted in the same frame as the layout, so the words never slip off the liquid
  useLayoutEffect(() => { paint(0, performance.now() / 1000); wake() }, [mode, w, end, nudge, wake])
  /** Widths settle once the font is in. Until then changes are jumps, not moves. */
  useEffect(() => { let live = true; document.fonts.ready.then(() => setTimeout(() => { if (live) fresh.current = false }, 60)); return () => { live = false } }, [])
  const skin = <svg className="skin" aria-hidden><filter id={id} filterUnits="userSpaceOnUse" x={-w - 90} y={-24} width={w + 130} height={88} colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={4.5} /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9" /></filter><g ref={g} filter={`url(#${id})`}>{blobs.map((_, i) => <rect key={i} />)}</g></svg>
  return { skin, word, tip }
}
/** Pill and drop sit apart. A press pulls them together, and they stay joined long enough to be seen before the work starts. */
export function useJoin() {
  const [held, setHeld] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(t.current), [])
  const join = () => { clearTimeout(t.current); setHeld(true) }, part = (ms = 120) => { clearTimeout(t.current); t.current = setTimeout(() => setHeld(false), ms) }
  return { held, join, part, meet: () => { join(); part(calm() ? 0 : 190) } }
}
/** How far the pill's end sits from the right edge, and how far the drop moves, when apart and when joined. */
export const APART = D + 8, JOINED = { end: D - 1, nudge: -8 }
/** A tick that is drawn, not shown. */
export const Tick = () => <svg className="tick" viewBox="0 0 16 16" aria-hidden><path d="m3 8.6 3.3 3.2L13 4.6" /></svg>

/** Text melting from one word to the next inside a button. */
export function Word({ id, wait = 0, children }: { id: string; wait?: number; children: ReactNode }) {
  return <AnimatePresence initial={false} mode="popLayout"><motion.span key={id} className="face" initial={{ opacity: 0, filter: 'blur(5px)' }} animate={{ opacity: 1, filter: 'blur(0px)', transition: { duration: 0.24, delay: wait, ease: 'easeOut' } }} exit={{ opacity: 0, filter: 'blur(5px)', transition: { duration: 0.14, ease: 'easeOut' } }}>{children}</motion.span></AnimatePresence>
}
type Undo = { label: string; icon: ReactNode; onAct: () => void }
/** The action, in three states. Ready: a pill, and its icon in a drop beside it. Pressed: the two join. Working: a row of beads. Done: a new pill with a tick, and a small drop that takes it back. */
export function Act({ label, icon, busy: working, done, undo, onAct }: { label: string; icon: ReactNode; busy: boolean; done: string | false; undo?: Undo; onAct: () => void }) {
  const { held, join, part, meet } = useJoin(), busy = working && !held, mode = busy ? 'busy' : done ? 'done' : 'rest', text = done && !busy ? done : label, size = useRef<HTMLSpanElement>(null), main = useRef<HTMLButtonElement>(null)
  const [w, setW] = useState(110), [near, setNear] = useState(false), [apart, setApart] = useState(false), back = undo && mode === 'done'
  useLayoutEffect(() => { const fit = () => setW(Math.ceil(size.current!.offsetWidth) + 32 + (mode === 'done' ? 20 : 0)); fit(); document.fonts.ready.then(fit) }, [text, mode])
  // the pill closes first, then the small drop leaves it
  useEffect(() => { if (!back) return setApart(false); const t = setTimeout(() => setApart(true), 260); return () => clearTimeout(t) }, [back])
  const joined = mode === 'rest' && held, end = joined ? JOINED.end : mode === 'rest' || apart ? APART : 0, { skin, word, tip } = useSkin({ mode, w, end, nudge: joined ? JOINED.nudge : mode === 'rest' && near ? 3 : 0 })
  return (
    <span className="act" data-mode={mode} style={{ width: mode === 'busy' ? 90 : w + (mode === 'rest' || undo ? APART : 0) }} onPointerEnter={(e) => e.pointerType === 'mouse' && setNear(true)} onPointerLeave={() => { setNear(false); if (held && !working) part() }}>
      {skin}<span ref={size} className="sizer" aria-hidden>{text}</span>
      <button ref={main} type="button" className="main" aria-label={working ? `${label}, working` : text} aria-disabled={working || mode !== 'rest'} onPointerDown={(e) => e.button === 0 && !working && mode === 'rest' && join()} onClick={() => { if (!working && mode === 'rest') { meet(); onAct() } }} style={mode === 'done' ? { width: w, right: end, left: 'auto' } : undefined}>
        <span className="word" ref={word} style={{ width: w, right: mode === 'done' ? 0 : end }}><Word id={mode === 'rest' ? label : mode} wait={mode === 'done' ? 0.22 : 0}>{mode === 'busy' ? null : mode === 'done' ? <><Tick />{done}</> : label}</Word></span>
      </button>
      <span className="tip" ref={tip} aria-hidden><Word id={mode === 'done' ? (apart ? 'undo' : 'none') : mode}>{mode === 'rest' ? icon : apart ? undo?.icon : null}</Word></span>
      {back && apart && <button type="button" className="undo" aria-label={undo.label} title={undo.label} onClick={() => { undo.onAct(); main.current!.focus({ preventScroll: true }) }} />}
      {mode === 'done' && <i className="burst" aria-hidden style={{ width: w }} />}
      <span className="sr" role="status">{working ? 'Working' : done || ''}</span>
    </span>
  )
}
