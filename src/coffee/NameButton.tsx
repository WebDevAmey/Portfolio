import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { material, type Ink } from '../brand/gl'
import { Spring, clamp } from '../swipe/moves'
import { known, misheard, plain, write, type Dot } from './letters'
import { H, NAME, W } from './shaders'

/** The cup at full size, from the picture in shaders.ts. */
const CUP = { hw: 73.5, y: 15.5, bow: 7, tick: [8.5, 110] as const }
const FONT = (n: number) => `600 ${n}px 'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive`
type Line = { text: string; dots: Dot[]; font: boolean; /** Picture size, sleeve size, button size. */ big: number; wrap: number; flat: number; x: number; forX: number }
const FOR = write('Coffee for')
const line = (text: string): Line => {
  const p = plain(text), font = !!text && !known(p); let dots: Dot[] = [], width = 1
  if (font) { const c = document.createElement('canvas').getContext('2d')!; c.font = FONT(30); width = c.measureText(text).width + 6; dots = Array.from({ length: 80 }, (_, i) => ({ x: ((i / 79) - 0.5) * width, y: -10 + Math.sin(i * 0.9) * 8, at: i / 79, pen: true, w: 3 })) } else if (text) ({ dots, width } = write(p))
  const big = Math.min(2.1, 500 / width), all = FOR.width + 9 + width, flat = Math.min(1.3, 232 / all), left = 34 - (all * flat) / 2
  return { text, dots, font, big, wrap: Math.min(1.75, 116 / width), flat, x: left + (FOR.width + 9 + width / 2) * flat, forX: left + (FOR.width * flat) / 2 }
}
const MIDDLE = 13 // half a capital, so words sit centred
const trace = (c: CanvasRenderingContext2D, dots: Dot[], s: number, y: number, extra = 0, tint?: (d: Dot) => string) => {
  c.lineCap = c.lineJoin = 'round'
  if (!tint) { for (let i = 1; i < dots.length; i++) { const a = dots[i - 1], b = dots[i]; if (!b.pen) continue; c.lineWidth = b.w * s; c.beginPath(); c.moveTo(a.x * s, (a.y + MIDDLE) * s + y); c.lineTo(b.x * s, (b.y + MIDDLE) * s + y); c.stroke() } return }
  for (let i = dots.length - 1; i > 0; i--) { const a = dots[i - 1], b = dots[i]; if (!b.pen) continue; c.strokeStyle = tint(b); c.lineWidth = (b.w + extra) * s; c.beginPath(); c.moveTo(a.x * s, (a.y + MIDDLE) * s + y); c.lineTo(b.x * s, (b.y + MIDDLE) * s + y); c.stroke() }
}
type Show = { t: number; turn: [number, number] | null; write: [number, number]; tick: [number, number]; close: number; end: number }

/** Asks who it is for. The button wraps itself round a cup as the sleeve, the barista writes the name, and it unrolls again. Every tap after that is another try at the name. */
export function NameButton({ onName }: { onName?: (name: string) => void }) {
  const [phase, setPhase] = useState<'ask' | 'type' | 'cup'>('ask'), [name, setName] = useState(''), [says, setSays] = useState(''), [gl, setGl] = useState(true), [no, setNo] = useState(0), [quiet, setQuiet] = useState(false)
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), input = useRef<HTMLInputElement>(null), main = useRef<HTMLButtonElement>(null), mat = useRef<ReturnType<typeof material>>(null), lines = useRef({ old: line(''), now: line('') })
  const s = useRef({ frame: 0, then: 0, show: null as Show | null, queue: null as null | (() => void), done: null as null | (() => void), pr: 0, turn: 0, tick: 0, first: true, tries: 0, mx: 0, my: 0, over: false, hover: new Spring(0), press: new Spring(0), open: new Spring(0), lean: new Spring(0), x: new Spring(210), y: new Spring(-150), up: new Spring(0), pen: new Spring(0), phase: 'ask' })
  s.current.phase = phase

  const loop = useCallback((now: number) => {
    const q = s.current, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let left = Math.min(0.04, (now - (q.then || now - 8)) / 1000), v = 0; q.then = now
    const part = (t: number, [a, b]: readonly [number, number]) => clamp((t - a) / (b - a)), glide = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)
    while (left > 0) {
      const dt = Math.min(left, 1 / 240), w = q.show; left -= dt; q.hover.to = q.over && !calm ? 1 : 0; q.hover.step(dt, 210, 27); q.press.step(dt, 700, 38)
      if (w) {
        w.t = calm ? w.end : w.t + dt * (q.queue ? 3.4 : 1); if (w.turn) { const u = part(w.t, w.turn); q.turn = glide(u); v = u > 0 && u < 1 ? (u < 0.5 ? 4 * u * u : (2 - 2 * u) ** 2) : 0 } q.pr = part(w.t, w.write); q.tick = part(w.t, w.tick)
        if (w.t >= w.close && q.done) { const f = q.done; q.done = null; f() }
        if (w.t >= w.end) { q.show = null; const n = q.queue; q.queue = null; n?.() }
      }
      const live = q.show, big = !!live && live.t < live.close && !calm; q.open.to = big ? 1 : 0; q.open.step(dt, big ? 125 : 140, big ? 18.5 : 21); if (calm) q.open.rest()
      q.lean.to = big ? (q.pr > 0 && q.pr < 1 ? 0.018 : 0) : q.hover.to * clamp(q.mx / 900, -0.16, 0.16); q.lean.step(dt, 130, 13); if (calm) q.lean.rest()
      const l = lines.current.now, writing = big && live.t > live.write[0] - 0.22 && live.t < live.tick[1] + 0.08, peek = !calm && !live && q.phase !== 'cup' && (q.hover.x > 0.3 || q.phase === 'type'); let k = 150
      const wrap = (ux: number, uy: number) => { const a = clamp((ux * l.wrap) / CUP.hw, -1.45, 1.45); return [CUP.hw * Math.sin(a), (uy + MIDDLE) * l.wrap + CUP.y - 4 + CUP.bow * Math.cos(a) ** 2] }
      if (writing) {
        if (live.t > live.write[1] + 0.03) { const u = part(live.t, live.tick); q.x.to = CUP.tick[0] + (u < 0.33 ? -4 + u * 10.6 : -0.5 + (u - 0.33) * 12.7); q.y.to = CUP.tick[1] + (u < 0.33 ? -1 + u * 15 : 4 - (u - 0.33) * 19.4); k = 1600; q.up.to = 0 }
        else { let i = l.dots.findIndex((d) => d.at >= q.pr); if (i < 0) i = l.dots.length - 1; const d = l.dots[i], [px, py] = wrap(d.x, d.y); q.x.to = px; q.y.to = py - (q.pr ? 0 : 7); q.up.to = d.pen ? 0 : 1; k = q.pr ? 6000 : 330 }
      } else if (peek) { q.x.to = (q.phase === 'type' ? 124 : 132) + q.mx * 0.05; q.y.to = (q.phase === 'type' ? -46 : -12) + q.my * 0.12; q.up.to = 0 } else { q.x.to = 215; q.y.to = -140; q.up.to = 0; k = 80 }
      q.x.step(dt, k, 2 * Math.sqrt(k)); q.y.step(dt, k, 2 * Math.sqrt(k)); q.up.step(dt, 1500, 77); q.pen.to = writing || peek ? 1 : 0; q.pen.step(dt, 180, 27); if (calm) { q.pen.rest(); q.x.rest(); q.y.rest() }
    }
    const { old, now: l } = lines.current, has = (q.first ? (q.show ? q.show.t > 0.4 : !!l.text) : !!l.text) ? 1 : 0
    mat.current?.draw(canvas.current!, { t: 0, h: 0, m: [0, 0], time: (now / 1000) % 1000, q: [0, q.hover.x, q.mx, q.my, q.pr, q.turn, q.x.x, q.y.x - q.up.x * 5, clamp(q.pen.x), v, 0, 0, q.open.x, l.wrap / l.big, l.flat / l.big, l.x, l.forX, old.wrap / old.big, old.flat / old.big, old.x, old.forX, q.lean.x, q.tick, has] })
    canvas.current!.style.transform = `translate(-50%,-50%) scale(${(1 - q.press.x * 0.018).toFixed(4)})`; root.current!.dataset.open = String(q.open.x > 0.04 || q.open.to > 0.5)
    if (q.show || ![q.hover, q.press, q.pen, q.open, q.lean].every((z) => z.still()) || !q.x.still(0.05) || !q.y.still(0.05)) q.frame = requestAnimationFrame(loop); else { q.frame = 0; q.then = 0 }
  }, [])
  const run = useCallback(() => { if (!s.current.frame) s.current.frame = requestAnimationFrame(loop) }, [loop])
  useEffect(() => {
    const ink: Ink = (c, l) => {
      const { old, now } = lines.current, letter = (n: Line) => { if (n.font) { c.font = FONT(30 * n.big); c.fillText(n.text, 0, 9) } else trace(c, n.dots, n.big, 0) }
      if (l === 'before') { letter(old); c.font = "750 12px 'Mona Sans Variable', system-ui, sans-serif"; [...'DSMC'].forEach((k, i) => c.fillText(k, (i - 1.5) * 17, -204.5)) }
      else if (l === 'after') { letter(now); trace(c, FOR.dots, (now.text ? now : old).big, -150) }
      else if (now.font) { const w = 250, g = c.createLinearGradient(-w, 0, w, 0); const r = (now.dots[79].x * now.big) / w; g.addColorStop(clamp(0.5 - r / 2), '#000002'); g.addColorStop(clamp(0.5 + r / 2), '#0000fc'); c.fillStyle = g; c.fillRect(-278, 88, 556, 124) }
      else { c.globalCompositeOperation = 'source-over'; trace(c, now.dots, now.big, 150, 2.2, (d) => `rgb(0,0,${Math.round(d.at * 250) + 2})`); c.globalCompositeOperation = 'lighter' }
    }
    mat.current = material(NAME, ink, W, H, 4); setGl(!!mat.current); run(); document.fonts.load("750 12px 'Mona Sans Variable'").then(() => { mat.current?.write(); run() })
    return () => { cancelAnimationFrame(s.current.frame); s.current.frame = 0 }
  }, [run])

  const perform = (text: string, done?: () => void) => {
    const q = s.current, had = !!lines.current.now.text; lines.current = { old: lines.current.now, now: line(text) }; mat.current?.write()
    const a = had ? 1.02 : 0.62, b = a + clamp(0.42 + text.length * 0.115, 0.7, 1.7); q.show = { t: 0, turn: had ? [0.3, 1] : null, write: [a, b], tick: [b + 0.2, b + 0.42], close: b + 0.62, end: b + 0.95 }
    q.first = !had; q.pr = q.turn = q.tick = q.then = 0; q.done = done ?? null; run()
  }
  const submit = (e: FormEvent) => {
    e.preventDefault(); const n = name.trim().replace(/\s+/g, ' '); if (!n) { setNo((k) => k + 1); input.current?.focus(); return }
    const nice = n[0].toLocaleUpperCase() + n.slice(1); setName(nice); s.current.tries = 0; flushSync(() => { setPhase('cup'); setQuiet(true); setSays(`Coffee for ${nice}`) }); main.current?.focus({ preventScroll: true }); perform(nice, () => onName?.(nice))
  }
  const again = () => {
    const q = s.current, doIt = () => { const list = misheard(name), i = q.tries++ % (list.length + 1), t = i < list.length ? list[i] : name; setSays(`Coffee for ${t}`); perform(t) }
    if (q.show) { q.queue = doIt; run() } else doIt()
  }
  // Focused inside the tap itself, or phones keep the keyboard shut.
  const type = () => { flushSync(() => setPhase('type')); input.current?.focus({ preventScroll: true }); run() }
  const change = () => { const q = s.current; Object.assign(q, { queue: null, show: null, done: null, pr: 0, turn: 0, tick: 0, first: true }); lines.current = { old: line(''), now: line('') }; onName?.(''); setSays(''); setName(''); type() }
  const press = (v: number) => { s.current.press.to = v; run() }
  return (
    <div ref={root} className="gb name" data-kind="name" data-gl={gl} data-phase={phase} data-quiet={quiet} onKeyDown={() => setQuiet(false)}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') { s.current.over = true; run() } }} onPointerLeave={() => { s.current.over = false; press(0) }}
      onPointerMove={(e) => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); s.current.mx = e.clientX - r.x - r.width / 2; s.current.my = e.clientY - r.y - r.height / 2; run() }}>
      <canvas ref={canvas} style={{ width: W, height: H }} aria-hidden="true" />
      {phase !== 'type' && <button ref={main} type="button" className="face" onClick={phase === 'ask' ? type : again} onPointerDown={() => press(1)} onPointerUp={() => press(0)} aria-description={phase === 'cup' ? 'Tap for another cup' : undefined}><span className={phase === 'ask' ? 'print' : 'hush'} aria-live="polite">{phase === 'ask' ? 'What’s your name?' : says}</span></button>}
      {phase === 'type' && <form onSubmit={submit} data-no={no} key={no}>
        <input ref={input} autoFocus={no > 0} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setName(''); setPhase('ask'); run() } }} placeholder="Kate" maxLength={14} aria-label="Your name" autoComplete="given-name" autoCapitalize="words" spellCheck={false} enterKeyHint="done" />
        <button type="submit" aria-label="Write it on the cup"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
      </form>}
      {phase === 'cup' && <button type="button" className="other" onClick={change}>New name</button>}
    </div>
  )
}
