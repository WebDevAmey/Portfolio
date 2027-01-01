import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as Key, type PointerEvent as Pointer } from 'react'
import './calendar.css'
import { at, col, day, first, jump, month, num, row, says, spots, title, whole, type Spot } from './month'
import { date } from './when'

const CELL = 42, PAD = 14, WIDE = CELL * 7 + PAD * 2, ROWS = 6, TALL = CELL * ROWS, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// The liquid. Every blob is a round front with a smaller round tail behind it, melted together, so moving stretches it and a long way pulls it apart.
// Blob 0 is the leaving day, 1 to 4 are the deliveries, 5 is the drop that points at a day, 6 is the ring for coming home.
const FRAG = `precision highp float;uniform float D,Y;uniform vec2 B;uniform vec4 H[7];uniform vec4 T[7];uniform vec3 C[7];
float melt(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float blob(vec2 p,vec4 h,vec4 t){return melt(length(p-h.xy)-h.z,length(p-t.xy)-t.z,h.w);}
float ink(float d){return clamp(.5-d*D,0.,1.);}
void main(){vec2 p=vec2(gl_FragCoord.x,${TALL}.*D-gl_FragCoord.y)/D;vec4 o=vec4(0.);
float q=p.y+Y,r=floor(q/${CELL}.),a=max(B.x-7.*r,-1.7),b=min(B.y-7.*r,7.7);
if(b>=a){float x=p.x-${PAD + CELL / 2}.;float d=length(vec2(x-clamp(x,a*${CELL}.,b*${CELL}.),q-r*${CELL}.-${CELL / 2}.))-14.5;o=vec4(.882,.898,.910,1.)*ink(d);}
if(H[6].z>.5){float d=abs(blob(p,H[6],T[6]))-.85;o=mix(o,vec4(C[6],1.),ink(d));}
float all=1e3,sum=0.;vec3 c=vec3(0.);
for(int i=0;i<6;i++){if(H[i].z<.5)continue;float d=blob(p,H[i],T[i]);all=melt(all,d,10.);float w=exp(-clamp(d,-20.,40.)*.5);c+=C[i]*w;sum+=w;}
if(all<2.){c/=max(sum,1e-6);for(int i=0;i<6;i++){if(H[i].z<.5)continue;c=mix(c,C[i],ink(blob(p,H[i],T[i])));}o=mix(o,vec4(c,1.),ink(all));}
gl_FragColor=o;}`
const INKS = ['16181b', '571a1c', 'a8371f', 'de8049', 'f0cba6', '16181b', '16181b'].flatMap((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))

type Spring = { p: number; v: number; to: number }
type Blob = { x: Spring; y: Spring; r: Spring; tx: Spring; ty: Spring; quick: number }
const spring = (p = 0): Spring => ({ p, v: 0, to: p })
const pull = (s: Spring, quick: number, damp: number, dt: number) => { s.v += (quick * quick * (s.to - s.p) - 2 * damp * quick * s.v) * dt; s.p += s.v * dt }
const calm = (s: Spring) => Math.abs(s.to - s.p) < 0.06 && Math.abs(s.v) < 3, land = (s: Spring) => { s.p = s.to; s.v = 0 }

/** Runs the liquid and the sliding weeks. Heights are measured down one endless calendar from the week `base`. */
function liquid(view: HTMLElement, track: HTMLElement, base: number, start: number, top: number, settled: () => void) {
  const x0 = PAD + CELL * (col(start) + 0.5), y0 = CELL * (row(start) - base + 0.5), D = Math.min(3, devicePixelRatio || 1)
  const blobs: Blob[] = Array.from({ length: 7 }, (_, i) => ({ x: spring(x0), y: spring(y0), tx: spring(x0), ty: spring(y0), r: spring(i ? 3 : 16.5), quick: i === 5 ? 24 : i === 6 ? 14 : 21 - i * 1.3 })), [leave, point] = [blobs[0], blobs[5]]
  const from = spring(start), to = spring(start), scroll = spring((top - base) * CELL)
  let raf = 0, last = 0, held = false, moved = 0, cells: { el: HTMLElement; x: number; y: number; on: string }[] = []
  const canvas = document.createElement('canvas'); canvas.width = WIDE * D; canvas.height = TALL * D; view.prepend(canvas)
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false }), set: Record<string, WebGLUniformLocation | null> = {}
  if (gl) {
    const prog = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s) }
    gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.bindAttribLocation(prog, 0, 'a'); const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    gl.viewport(0, 0, canvas.width, canvas.height); for (const k of 'DYBHTC') set[k] = gl.getUniformLocation(prog, k); gl.uniform1f(set.D, D); gl.uniform3fv(set.C, INKS)
  } else view.dataset.flat = 'true'
  const heads = new Float32Array(28), tails = new Float32Array(28)
  const tailR = (b: Blob, i: number) => (i === 5 ? Math.min(9, b.r.p * 2) : b.r.p * 0.62)
  const draw = () => {
    track.style.transform = `translate3d(0,${-scroll.p}px,0)`
    blobs.forEach((b, i) => { const far = Math.min(1, Math.hypot(b.x.p - b.tx.p, b.y.p - b.ty.p) / 60), r = Math.max(0, b.r.p); heads.set([b.x.p, b.y.p - scroll.p, i === 5 ? r : r * (1 - 0.16 * far), i === 5 ? 14 : Math.max(2, r * 0.8)], i * 4); tails.set([b.tx.p, b.ty.p - scroll.p, tailR(b, i), 0], i * 4) })
    if (gl) { const r = Math.floor(scroll.p / CELL); gl.uniform1f(set.Y, scroll.p - r * CELL); gl.uniform2f(set.B, from.p - at(base + r, 0), to.p - at(base + r, 0)); gl.uniform4fv(set.H, heads); gl.uniform4fv(set.T, tails); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    // Numbers change colour when the liquid is really behind them, not when a day is picked.
    for (const c of cells) { let on = ''; for (let i = 0; i < 5; i++) { const b = blobs[i]; if (b.r.p > 10 && (Math.hypot(b.x.p - c.x, b.y.p - c.y) < b.r.p - 8 || Math.hypot(b.tx.p - c.x, b.ty.p - c.y) < 2)) on = String(i) } if (on !== c.on) { c.on = on; if (on) c.el.dataset.on = on; else delete c.el.dataset.on } }
  }
  const springs = [from, to, scroll, ...blobs.flatMap((b) => [b.x, b.y, b.r, b.tx, b.ty])]
  /** Tails chase their own front. The pointing drop instead leaves its tail on the leaving day, which bulges towards it. */
  const chase = () => {
    blobs.forEach((b, i) => { if (i !== 5) { b.tx.to = b.x.p; b.ty.to = b.y.p } })
    if (point.r.to < 1) { point.x.to = leave.x.p; point.y.to = leave.y.p }
    const dx = point.x.p - leave.x.p, dy = point.y.p - leave.y.p, d = Math.hypot(dx, dy) || 1, k = Math.min(11, d * 0.6) / d; point.tx.to = point.tx.p = leave.x.p + dx * k; point.ty.to = point.ty.p = leave.y.p + dy * k
  }
  const rest = () => { for (let k = 0; k < 2; k++) { springs.forEach(land); chase() } springs.forEach(land); draw(); settled() }
  const frame = (now: number) => {
    let left = last ? Math.min(0.034, (now - last) / 1000) : 1 / 60; last = now
    for (; left > 1e-4; left -= 1 / 240) {
      const dt = Math.min(left, 1 / 240); chase()
      blobs.forEach((b, i) => { if (i || !held) { const damp = i === 5 || i === 6 ? 0.86 : 0.72; pull(b.x, b.quick, damp, dt); pull(b.y, b.quick, damp, dt) } pull(b.r, 22, 0.8, dt); if (i !== 5) { pull(b.tx, 20, 0.92, dt); pull(b.ty, 20, 0.92, dt) } })
      pull(from, 17, 1, dt); pull(to, 14, 1, dt); pull(scroll, 23, 1, dt)
    }
    if (springs.every(calm)) { raf = 0; last = 0; rest() } else { draw(); raf = requestAnimationFrame(frame) }
  }
  const wake = () => { if (still()) { cancelAnimationFrame(raf); raf = 0; rest() } else if (!raf) { last = 0; raf = requestAnimationFrame(frame) } }
  return {
    aim(marks: Spot[], home: number, look: number | null) {
      const go = (b: Blob, n: number, dx: number, dy: number, r: number) => { b.x.to = PAD + CELL * (col(n) + 0.5) + dx; b.y.to = CELL * (row(n) - base + 0.5) + dy; b.r.to = r }
      blobs.slice(0, 5).forEach((b, i) => { const m = marks[i]; if (!m) b.r.to = 0; else if (i || !held) go(b, m.n, m.dx, m.dy, m.r) })
      go(blobs[6], home, 0, 0, marks[0].n === home ? 19 : 16); from.to = marks[0].n; to.to = home
      if (look === null) point.r.to = 0; else { if (point.r.p < 1) { land(leave.r); point.x.p = leave.x.p; point.y.p = leave.y.p; point.x.v = point.y.v = 0 } go(point, look, 0, 12.5, 3.6) }
      wake()
    },
    slide(top: number) { scroll.to = (top - base) * CELL; wake() },
    /** The weeks on screen right now, also halfway through a slide. */
    seen: () => [base + Math.floor(scroll.p / CELL), base + Math.ceil(scroll.p / CELL)],
    look() { cells = [...track.querySelectorAll<HTMLElement>('button')].map((el) => { const n = +el.dataset.n!; return { el, x: PAD + CELL * (col(n) + 0.5), y: CELL * (row(n) - base + 0.5), on: el.dataset.on ?? '' } }); draw() },
    where: () => [leave.x.p, leave.y.p - scroll.p],
    /** Puts the leaving day under the finger and says which day that is. */
    hold(x: number, y: number) {
      x = Math.max(PAD + 17, Math.min(WIDE - PAD - 17, x)); y = Math.max(17, Math.min(TALL - 17, y)) + scroll.p
      const now = performance.now(), dt = Math.max(4, now - moved) / 1000, soft = held && dt < 0.1 ? 0.5 : 1; leave.x.v += ((held ? (x - leave.x.p) / dt : 0) - leave.x.v) * soft; leave.y.v += ((held ? (y - leave.y.p) / dt : 0) - leave.y.v) * soft
      held = true; moved = now; leave.x.p = leave.x.to = x; leave.y.p = leave.y.to = y; leave.r.to = 18.5
      wake(); return at(base + Math.floor(y / CELL), Math.max(0, Math.min(6, Math.floor((x - PAD) / CELL))))
    },
    /** Lets go, keeping the speed of the finger unless it had already stopped. */
    free() { held = false; const v = [leave.x, leave.y], fast = performance.now() - moved > 60 ? 0 : 1, most = 700; v.forEach((s) => { s.v = Math.max(-most, Math.min(most, s.v * fast)) }) },
    stop() { cancelAnimationFrame(raf); gl?.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove() },
  }
}

/** Pick the day the truck leaves. The whole round is drawn on the calendar, and the leaving day can be dragged. */
export function Calendar({ value, min, days, drops, onPick, onTry, onClose }: { value: Date; min: Date; days: number; drops: { day: number; name: string }[]; onPick: (d: Date) => void; onTry: (d: Date | null) => void; onClose: (back: boolean) => void }) {
  const low = num(min), chosen = num(value), [drag, setDrag] = useState<number | null>(null), start = drag ?? chosen
  const [open, setOpen] = useState(() => whole(chosen, days, ROWS)), [cursor, setCursor] = useState(chosen), [look, setLook] = useState<number | null>(null), [way, setWay] = useState(0), top = row(first(open)), [span, setSpan] = useState([top, top + ROWS - 1])
  const box = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), base = useRef(top).current, goo = useRef<ReturnType<typeof liquid>>(null), focus = useRef(true), grab = useRef<{ id: number; x: number; y: number; dx: number; dy: number; on: boolean } | null>(null), dragged = useRef(false)
  const now = useRef({ top, onClose, stop: (): boolean => false }); now.current.top = top; now.current.onClose = onClose
  // Whoever shows the dates elsewhere hears about the day under the finger as well.
  const tried = useRef(onTry); tried.current = onTry; useEffect(() => { tried.current(drag === null ? null : day(drag)) }, [drag]); useEffect(() => () => tried.current(null), [])
  // Nothing can be focused outside the six weeks on show, so one of those always takes the Tab key.
  const tab = row(cursor) >= top && row(cursor) < top + ROWS ? cursor : Math.max(low, first(open)), key = drops.map((d) => d.day).join()

  const show = (m: number) => { if (m === open || m < month(low)) return; const t = row(first(m)), [a, b] = goo.current!.seen(); setWay(m > open ? 1 : -1); setOpen(m); setSpan([Math.min(a, t), Math.max(b, t) + ROWS - 1]); now.current.top = t; goo.current!.slide(t) }
  const pick = (n: number) => { setCursor(n); setLook(null); if (n !== chosen) onPick(day(n)); show(whole(n, days, ROWS)) }
  const letGo = (keep: boolean) => { const g = grab.current; grab.current = null; if (!g?.on) return false; goo.current!.free(); setDrag(null); dragged.current = true; setTimeout(() => { dragged.current = false }); if (keep && drag !== null) { focus.current = true; pick(drag) } return true }
  now.current.stop = () => letGo(false)

  useLayoutEffect(() => { const g = goo.current = liquid(view.current!, track.current!, base, chosen, now.current.top, () => setSpan((s) => { const t = now.current.top; return s[0] === t && s[1] === t + ROWS - 1 ? s : [t, t + ROWS - 1] })); return () => g.stop() }, []) // eslint-disable-line
  useLayoutEffect(() => { goo.current!.aim(spots(start, days, drops), start + days - 1, drag !== null || look === start ? null : look) }, [start, look, days, key, drag === null]) // eslint-disable-line
  useLayoutEffect(() => goo.current!.look(), [span])
  useLayoutEffect(() => { if (focus.current) { focus.current = false; track.current!.querySelector<HTMLElement>(`[data-n="${cursor}"]`)?.focus({ preventScroll: true }) } }, [cursor, span])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopPropagation(); if (!now.current.stop()) now.current.onClose(true) }, out = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!box.current?.contains(t) && !t.closest?.('.leave')) now.current.onClose(false) }
    addEventListener('keydown', key, true); addEventListener('pointerdown', out, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', out, true) }
  }, [])

  const keys = (e: Key) => {
    const n = +((e.target as HTMLElement).dataset.n ?? NaN); if (isNaN(n) || e.altKey || e.metaKey || e.ctrlKey) return
    const to = { ArrowLeft: n - 1, ArrowRight: n + 1, ArrowUp: n - 7, ArrowDown: n + 7, Home: at(row(n), 0), End: at(row(n), 6), PageUp: jump(n, -1), PageDown: jump(n, 1) }[e.key]; if (to === undefined) return
    e.preventDefault(); if (e.key === 'ArrowUp' && to < low) return; const next = Math.max(low, to); if (next === n) return
    focus.current = true; setCursor(next); setLook(next); if (e.key.startsWith('Page') || row(next) < top || row(next) >= top + ROWS) show(month(next))
  }
  const spot = (e: Pointer) => { const r = view.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  const move = (e: Pointer) => {
    const g = grab.current, [x, y] = spot(e)
    if (g && g.id === e.pointerId) {
      if (!g.on) { if (Math.hypot(x - g.x, y - g.y) < 4) return; const [bx, by] = goo.current!.where(); g.on = true; g.dx = bx - x; g.dy = by - y; view.current!.setPointerCapture(e.pointerId); setLook(null) }
      setDrag(Math.max(low, goo.current!.hold(x + g.dx, y + g.dy)))
    } else if (e.pointerType === 'mouse' && !e.buttons) { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.cal-day'); setLook(b && !b.disabled ? +b.dataset.n! : null) }
  }
  return (
    <motion.div ref={box} className="cal" role="dialog" aria-label="The day the truck leaves" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1, transition: { type: 'spring', visualDuration: 0.24, bounce: 0 } }} exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12, ease: [0.23, 1, 0.32, 1] } }}
      onBlur={(e) => { const t = e.relatedTarget as HTMLElement | null; if (t && !box.current!.contains(t) && !t.closest('.leave')) onClose(false) }}>
      <div className="cal-top"><h2 aria-live="polite"><span key={open} data-way={way || undefined} style={{ '--calway': `${way * 8}px` } as object}>{title(open)}</span></h2>
        <button type="button" className="cal-turn" aria-label="Previous month" aria-disabled={open <= month(low)} onClick={() => show(open - 1)}><CaretLeft size={16} weight="bold" /></button><button type="button" className="cal-turn" aria-label="Next month" onClick={() => show(open + 1)}><CaretRight size={16} weight="bold" /></button></div>
      <div className="cal-week" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
      <div ref={view} className="cal-view" role="group" aria-label={title(open)} data-held={drag !== null} onKeyDown={keys} onPointerMove={move} onPointerLeave={() => setLook(null)} onPointerUp={() => letGo(true)} onPointerCancel={() => letGo(false)}
        onPointerDown={(e) => { const [x, y] = spot(e); if (!e.button && e.isPrimary && +((e.target as HTMLElement).dataset.n ?? NaN) === chosen) grab.current = { id: e.pointerId, x, y, dx: 0, dy: 0, on: false }; else grab.current = null }}>
        <div ref={track} className="cal-track">{Array.from({ length: span[1] - span[0] + 1 }, (_, i) => span[0] + i).map((r) => (
          <div key={r} className="cal-row" style={{ top: (r - base) * CELL }} inert={r < top || r >= top + ROWS}>{Array.from({ length: 7 }, (_, c) => { const n = at(r, c); return (
            <button key={n} type="button" className="cal-day" data-n={n} data-out={month(n) !== open} disabled={n < low} tabIndex={n === tab ? 0 : -1} aria-pressed={n === start} aria-label={says(n, start, days, drops)}
              onClick={() => { if (!dragged.current) pick(n) }} onFocus={(e) => { setCursor(n); if (e.currentTarget.matches(':focus-visible')) setLook(n) }} onBlur={() => setLook(null)}>{day(n).getDate()}</button>) })}</div>))}</div>
      </div>
      <div className="cal-foot"><p aria-live="polite">{days} days, home <b>{date(day((look ?? start) + days - 1))}</b></p><button type="button" className="cal-done" onClick={() => onClose(true)}>Done</button></div>
    </motion.div>)
}
