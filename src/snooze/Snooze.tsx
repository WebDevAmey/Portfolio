import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { pluck } from './sound'
import { clock, day, hourOf, morning, sky, snap, toDate, when } from './time'
import './snooze.css'

export type Message = { id: string; from: string; subject: string; at: string; hue: number }
export type SnoozeProps = {
  messages: Message[]
  /** The current time. Anything due by then wakes up. */
  now: Date
  sound?: boolean
  onSnooze?: (id: string, until: Date) => void
  onWake?: (id: string) => void
}
type Asleep = { id: string; until: Date }

const HUES = [['#ffab7a', '#fb3d1c'], ['#94bcff', '#2756f5'], ['#ffe48f', '#ff9a0d'], ['#ffb8d3', '#ee2f78'], ['#8df0bd', '#09a164'], ['#93e9f2', '#0a8fb5']]
const SPAN = 30 // hours across the row
const ROW = 64, OPEN = 180, PAD = 36
const SOFT = { type: 'spring', duration: 0.42, bounce: 0 } as const
const name = (m: Message) => m.from.split(' ')[0]
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

function Swap({ id, children, className = '' }: { id: string; children: ReactNode; className?: string }) {
  return (
    <span className={`sz-swap ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={id} initial={{ opacity: 0, transform: 'translateY(6px)', filter: 'blur(4px)' }} animate={{ opacity: 1, transform: 'translateY(0px)', filter: 'blur(0px)' }}
          exit={{ opacity: 0, transform: 'translateY(-6px)', filter: 'blur(4px)', transition: { duration: 0.1 } }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>{children}</motion.span>
      </AnimatePresence>
    </span>
  )
}

function Face({ m, asleep = false }: { m: Message; asleep?: boolean }) {
  const g = useId(), [light, body] = HUES[m.hue % HUES.length]
  return (
    <svg className="sz-face" viewBox="0 0 36 36" data-asleep={asleep} aria-hidden="true">
      <defs><radialGradient id={g} cx=".32" cy=".2" r=".95"><stop offset="0" stopColor={light} /><stop offset=".62" stopColor={body} /><stop offset="1" stopColor={body} /></radialGradient></defs>
      <circle cx="18" cy="18" r="18" fill={`url(#${g})`} />
      <g className="sz-gaze"><g className="sz-blink" style={{ animationDelay: `${1.5 + ((m.id.length * 7 + m.hue * 13) % 40) / 10}s` }}>
        <rect className="sz-eye" x="11.4" y="13" width="3.6" height="8" rx="1.8" /><rect className="sz-eye" x="21" y="13" width="3.6" height="8" rx="1.8" />
      </g></g>
    </svg>
  )
}

/** Hop a face from one place to another. The target is read every frame because the panel is still resizing. */
function hop(node: SVGElement, from: DOMRect, target: () => Element | null, o: { asleep: boolean; delay: number; lift: number; done: () => void }) {
  const c = node.cloneNode(true) as SVGElement
  c.style.cssText = `position:fixed;left:0;top:0;width:${from.width}px;height:${from.height}px;z-index:50;pointer-events:none;transform-origin:50% 50%;transform:translate(${from.x}px,${from.y}px)`
  document.body.append(c)
  const t0 = performance.now() + o.delay, T = 620
  let turned = false
  const step = (now: number) => {
    const to = target()?.getBoundingClientRect()
    if (!to) { c.remove(); o.done(); return }
    const k = clamp((now - t0) / T, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    if (!turned && k > 0.45) { c.dataset.asleep = String(o.asleep); turned = true }
    const s = 1 + (to.width / from.width - 1) * e, off = (from.width * (s - 1)) / 2
    const x = from.x + (to.x - from.x) * e + off, y = from.y + (to.y - from.y) * e + off - Math.sin(k * Math.PI) * o.lift
    // stretch along the jump, one lazy turn on the way
    const st = Math.sin(k * Math.PI * 2) * 0.07
    c.style.transform = `translate(${x}px,${y}px) rotate(${(to.x > from.x ? 1 : -1) * 360 * e}deg) scale(${s * (1 - Math.abs(st))},${s * (1 + Math.abs(st))})`
    if (k < 1) { requestAnimationFrame(step); return }
    c.remove(); o.done()
  }
  requestAnimationFrame(step)
}

/* ---------- a message that opens into the sky ---------- */

type Mode = 'shut' | 'drag' | 'pin'
function Row({ m, now, mode, hidden, fresh, nudge, tick, onMode, onLabel, onCommit }: {
  m: Message; now: Date; mode: Mode; hidden: boolean; fresh: boolean; nudge: boolean
  tick: (h: number) => void
  onMode: (mode: Mode) => void
  onLabel: (text: string) => void
  onCommit: (h: number, face: SVGElement) => void
}) {
  const still = useReducedMotion()
  const from = hourOf(now)
  const [h, setH] = useState(from) // the chosen time, in half hours
  const li = useRef<HTMLLIElement>(null), scene = useRef<HTMLDivElement>(null), ball = useRef<HTMLButtonElement>(null)
  const press = useRef<null | { id: number; x: number; grab: number; moved: boolean }>(null)
  // everything the frame loop owns
  const s = useRef({ raf: 0, last: 0, mode: 'shut' as Mode, p: 0, pv: 0, x: PAD, xv: 0, want: PAD, base: 0, h: from, vis: from, run: 0, spin: 0, tilt: 0, squash: 0 }).current
  const live = useRef({ from, still, tick, onLabel }); live.current = { from, still, tick, onLabel }

  const pick = (next: number) => {
    if (next === s.h) return
    s.h = next; setH(next); live.current.tick(next)
  }

  const frame = (ms: number) => {
    const L = live.current, el = li.current, sc = scene.current, b = ball.current
    if (!el || !sc || !b) return
    const dt = Math.min(0.04, (ms - s.last) / 1000 || 0.016); s.last = ms
    const w = el.clientWidth, min = PAD, max = w - PAD, wide = max - min
    const open = s.mode !== 'shut'

    // where in time the pointer is
    if (s.mode === 'drag') {
      const over = s.want > max + 6 ? s.want - max : s.want < min - 6 && s.base > 0 ? s.want - min : 0
      if (over) {
        s.run = over > 0 ? 12 + Math.min(60, over) * 1.1 : -(40 + s.base * 3) // rewinding is quick, since it usually means never mind
        s.base = clamp(s.base + s.run * dt, 0, 24 * 13)
        if (s.base === 0 || s.base === 24 * 13) s.run = 0
      }
      const raw = L.from + s.base + ((clamp(s.want, min, max) - min) / wide) * SPAN
      if (over) pick(morning(raw, L.from))
      else {
        if (s.run) { s.base = Math.max(0, s.base + s.h - raw); s.run = 0 } // the days settle on the morning shown
        pick(Math.max(L.from, snap(L.from + s.base + ((clamp(s.want, min, max) - min) / wide) * SPAN)))
      }
      s.vis = s.run ? raw : s.vis
    }
    if (!s.run) s.vis = L.still ? s.h : s.vis + (s.h - s.vis) * (1 - Math.exp(-dt * 13))

    // springs, in small steps so a slow frame cannot shake them loose
    const goal = open ? clamp(s.want, min, max) : min
    for (let i = 0; i < 4; i++) {
      const d = dt / 4
      s.pv += ((open ? 1 : 0) - s.p) * 230 * d - s.pv * 27 * d; s.p += s.pv * d
      const stiff = s.mode === 'drag' ? 900 : 150, damp = s.mode === 'drag' ? 52 : 19
      s.xv += (goal - s.x) * stiff * d - s.xv * damp * d; s.x += s.xv * d
      s.squash += (0 - s.squash) * 9 * d
    }
    if (L.still) { s.p = open ? 1 : 0; s.x = goal; s.xv = 0 }
    if (s.run && !L.still) s.spin += s.run * 9 * dt
    else s.spin += (Math.round(s.spin / 360) * 360 - s.spin) * (1 - Math.exp(-dt * 9))
    s.tilt += (clamp(s.xv * 0.045, -26, 26) - s.tilt) * (1 - Math.exp(-dt * 16))

    // paint
    const p = clamp(s.p, 0, 1.2), look = sky(s.vis), a = ((s.vis - 6) / 12) * Math.PI
    const hill = 144 + 46 * (1 - Math.sqrt(Math.max(0, 1 - ((s.x - w / 2) / (w * 0.68)) ** 2)))
    const y = 32 + (hill - 20 - 32) * p, r = 1 + 0.12 * p
    b.style.transform = `translate(${s.x - PAD}px,${y - 32}px) rotate(${(L.still ? 0 : s.tilt) + s.spin}deg) scale(${r})`
    const drowsy = s.run ? 0 : look.night * p
    b.style.setProperty('--lid', String(1 - drowsy * 0.62))
    b.style.setProperty('--gx', `${clamp(s.xv * 0.012, -3.5, 3.5) + (open && !s.run ? 0.8 : 0)}px`)
    b.style.setProperty('--gy', `${open ? -1.6 + drowsy * 2.6 : 0}px`)
    sc.style.visibility = p < 0.004 ? 'hidden' : 'visible'
    sc.style.clipPath = `circle(${Math.max(0, p) * Math.hypot(w, OPEN)}px at ${s.x}px ${y}px)`
    sc.style.background = `linear-gradient(${look.top}, ${look.mid} 52%, ${look.low} 86%)`
    sc.style.setProperty('--ground', look.ground)
    sc.style.setProperty('--stars', String(look.night))
    const orbit = (q: number) => `translate(${w / 2 - Math.cos(q) * w * 0.4}px,${158 - Math.sin(q) * 66}px)`
    const [sun, moon, shade] = [...sc.querySelectorAll<HTMLElement>('[data-part]')]
    sun.style.transform = orbit(a); moon.style.transform = orbit(a + Math.PI)
    const lit = look.height > 0 ? a : a + Math.PI, up = Math.abs(look.height)
    const long = Math.min(2.4, 0.55 / Math.max(0.2, up))
    shade.style.transform = `translate(${s.x + Math.cos(lit) * long * 13 - 18}px,${hill - 4}px) rotate(${((s.x - w / 2) / w) * 26}deg) scaleX(${0.8 + long * 0.45})`
    shade.style.opacity = String((0.12 + up * 0.14) * clamp(p, 0, 1))
    el.style.setProperty('--shown', String(clamp(1 - p * 2.2, 0, 1)))

    const settled = !open && Math.abs(s.p) < 0.003 && Math.abs(s.x - min) < 0.2 && Math.abs(s.xv) < 1 && Math.abs(s.spin % 360) < 0.5
    if (settled) {
      Object.assign(s, { raf: 0, p: 0, pv: 0, x: PAD, xv: 0, base: 0, h: L.from, vis: L.from, spin: 0, tilt: 0 })
      b.style.transform = ''; b.style.removeProperty('--lid'); b.style.removeProperty('--gx'); b.style.removeProperty('--gy')
      sc.style.visibility = 'hidden'; el.style.removeProperty('--shown'); setH(L.from)
      return
    }
    s.raf = requestAnimationFrame(frame)
  }
  const go = () => { if (!s.raf) { s.last = performance.now(); s.raf = requestAnimationFrame(frame) } }
  useEffect(() => () => { cancelAnimationFrame(s.raf); s.raf = 0 }, [s])

  // the parent can shut a row, for example when another one opens
  useLayoutEffect(() => {
    if (mode === s.mode) return
    s.mode = mode; if (mode === 'shut') s.run = 0
    go()
  })
  useEffect(() => { if (mode !== 'shut') live.current.onLabel(h - from < 0.5 ? 'Let go to keep it' : ago(h - from)) }, [h, mode, from])

  const put = (mode: Mode) => { s.mode = mode; onMode(mode); go() }
  const place = (h: number) => {
    const w = li.current!.clientWidth - PAD * 2, t = clamp(h - from, 0, 24 * 13 + SPAN)
    s.base = Math.max(0, t - SPAN); s.want = PAD + ((t - s.base) / SPAN) * w
    pick(from + t)
  }
  const pin = () => { put('pin'); place(morning(from + 24, from) - (from < 7.5 ? 24 : 0)) }
  const settle = () => {
    s.run = 0
    if (s.h - from < 0.5) put('shut')
    else onCommit(s.h, ball.current!.querySelector('svg')!)
  }

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (press.current || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const x = e.clientX - li.current!.getBoundingClientRect().x
    press.current = { id: e.pointerId, x, grab: x - s.x, moved: false }
  }
  const move = (e: PointerEvent) => {
    const d = press.current
    if (!d || d.id !== e.pointerId) return
    const x = e.clientX - li.current!.getBoundingClientRect().x
    if (!d.moved) { if (Math.abs(x - d.x) < 4) return; d.moved = true; s.want = s.x; put('drag') }
    s.want = x - d.grab
  }
  const up = (e: PointerEvent) => {
    const d = press.current
    if (!d || d.id !== e.pointerId) return
    press.current = null
    if (e.type === 'pointercancel') { if (d.moved) put('shut') }
    else if (d.moved) { if (s.mode === 'drag') settle() } // Escape may have shut it mid-drag
    else if (mode === 'shut') pin()
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 24, PageDown: -24 }[e.key]
    if (by) {
      if (mode === 'shut') { if (by < 0) return; put('pin') }
      const next = s.h + by
      place(Math.abs(by) === 1 ? (by > 0 ? Math.floor(next) : Math.ceil(next)) : next)
    } else if (mode === 'shut') return
    else if (e.key === 'Enter' || e.key === ' ') settle()
    else if (e.key === 'Escape') put('shut')
    else return
    e.preventDefault()
  }

  const open = mode !== 'shut', date = toDate(now, h), kept = h - from < 0.5
  const time = kept ? 'Now' : clock(date)
  return (
    <motion.li ref={li} className="sz-row" data-row={m.id} data-mode={mode} data-hidden={hidden}
      initial={{ height: 0 }} animate={{ height: open ? OPEN : ROW }} exit={{ height: 0, opacity: 0, transition: { height: SOFT, opacity: { duration: 0.22 } } }} transition={still ? { duration: 0 } : SOFT}>
      <div className="sz-text">
        <b>{m.from}</b><span>{m.subject}</span><time>{fresh ? 'Just now' : m.at}</time>
      </div>
      <div ref={scene} className="sz-sky" style={{ visibility: 'hidden' }} aria-hidden={!open}>
        <i className="sz-stars" /><i data-part="sun" className="sz-sun" /><i data-part="moon" className="sz-moon" />
        <i className="sz-ground" /><i data-part="shade" className="sz-shade" />
        <p className="sz-when">
          <Swap id={kept ? 'Today' : day(date, now)}>{kept ? 'Today' : day(date, now)}</Swap>
          <strong aria-hidden="true">{[...time].map((c, i) => <span key={`${time.length - i}${c}`} data-n={/\d/.test(c)}>{c === ' ' ? '\u00a0' : c}</span>)}</strong>
        </p>
        {mode === 'pin' && (
          <motion.div className="sz-acts" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: 0.12 }}>
            <button type="button" onClick={settle}>Snooze</button>
            <button type="button" aria-label="Keep in inbox" onClick={() => { put('shut'); ball.current?.focus({ preventScroll: true }) }}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 4.5 7 7m0-7-7 7" /></svg></button>
          </motion.div>
        )}
      </div>
      <button ref={ball} type="button" className="sz-ball" data-nudge={nudge} role="slider" aria-label={`Snooze ${m.subject}, from ${m.from}`} aria-valuemin={0} aria-valuemax={24 * 13 + SPAN} aria-valuenow={Math.round((h - from) * 2) / 2} aria-valuetext={open && !kept ? when(date, now) : 'In your inbox'}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} onClick={(e) => { if (e.detail === 0 && mode === 'shut') pin() }}>
        <Face m={m} />
      </button>
    </motion.li>
  )
}
const ago = (h: number) => {
  if (h < 1) return 'In 30 minutes'
  if (h < 36) { const n = Math.round(h); return `In ${n} hour${n > 1 ? 's' : ''}` }
  return `In ${Math.round(h / 24)} days`
}

/* ---------- the card ---------- */

export function Snooze({ messages, now, sound = false, onSnooze, onWake }: SnoozeProps) {
  const still = useReducedMotion()
  const [order, setOrder] = useState(() => messages.map((m) => m.id))
  const [asleep, setAsleep] = useState<Asleep[]>([])
  const [active, setActive] = useState<null | { id: string; mode: Mode }>(null)
  const [air, setAir] = useState<string[]>([])
  const [back, setBack] = useState<string[]>([])
  const [note, setNote] = useState({ text: 'Drag a face to snooze', tone: '' })
  const [peek, setPeek] = useState<string | null>(null)
  const [used, setUsed] = useState(false)
  const root = useRef<HTMLElement>(null), last = useRef(0)
  const by = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages])
  const inbox = order.filter((id) => !asleep.some((a) => a.id === id))
  const beds = [...asleep].sort((a, b) => +a.until - +b.until)
  const quiet = !inbox.length

  const tick = (h: number) => {
    if (!sound || performance.now() - last.current < 45) return
    last.current = performance.now()
    pluck(Math.round((sky(h).height + 1) * 4), 0.028)
  }
  const find = (sel: string) => root.current?.querySelector<SVGElement>(`${sel} svg`) ?? null
  const land = (id: string) => setAir((a) => a.filter((x) => x !== id))

  const sleep = (id: string, h: number, face: SVGElement) => {
    const until = toDate(now, h), m = by.get(id)!, rect = face.getBoundingClientRect()
    const next = inbox[inbox.indexOf(id) + 1] ?? inbox[inbox.indexOf(id) - 1], keyboard = document.activeElement?.closest('[data-row]') && document.activeElement.matches(':focus-visible')
    setAsleep((a) => [...a, { id, until }]); setActive(null); setUsed(true); setBack((b) => b.filter((x) => x !== id))
    setNote({ text: `${name(m)} is asleep`, tone: 'night' })
    if (sound) [5, 3, 0].forEach((n, i) => pluck(n, 0.04, 0.38 + i * 0.09))
    if (!still) {
      setAir((a) => [...a, id])
      hop(face, rect, () => find(`[data-bed="${CSS.escape(id)}"]`), {
        asleep: true, delay: 0, lift: 54, done: () => {
          land(id)
          const bed = root.current?.querySelector<HTMLElement>(`[data-bed="${CSS.escape(id)}"] .sz-breath`)
          bed?.animate([{ transform: 'scale(1.24,.72)' }, { transform: 'scale(.92,1.1)', offset: 0.35 }, { transform: 'scale(1.04,.97)', offset: 0.65 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' })
        },
      })
    }
    if (keyboard && next) requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(next)}"] .sz-ball`)?.focus({ preventScroll: true }))
    onSnooze?.(id, until)
  }

  const wake = (ids: string[], text: string) => {
    if (!ids.length) return
    const from = ids.map((id) => ({ id, el: find(`[data-bed="${CSS.escape(id)}"]`) })).map((f) => ({ ...f, rect: f.el?.getBoundingClientRect() }))
    setAsleep((a) => a.filter((x) => !ids.includes(x.id)))
    setOrder((o) => [...ids, ...o.filter((x) => !ids.includes(x))]); setBack((b) => [...new Set([...b, ...ids])])
    setPeek(null); setNote({ text, tone: 'day' })
    if (sound) [0, 3, 5, 7].forEach((n, i) => pluck(n, 0.04, i * 0.07))
    if (!still) {
      setAir((a) => [...a, ...ids])
      from.forEach(({ id, el, rect }, i) => {
        if (!el || !rect) { land(id); return }
        hop(el, rect, () => find(`[data-row="${CSS.escape(id)}"]`), { asleep: false, delay: i * 70, lift: 70, done: () => land(id) })
      })
    }
    ids.forEach((id) => onWake?.(id))
  }

  // whatever is due gets up on its own
  const seen = useRef(+now)
  useEffect(() => {
    if (seen.current === +now) return
    seen.current = +now
    const due = beds.filter((b) => +b.until <= +now).map((b) => b.id)
    wake(due, due.length === 1 ? `${name(by.get(due[0])!)} is back` : `${due.length} are back`)
  })

  const over = peek ? beds.find((b) => b.id === peek) : undefined
  const caption = over ? `${name(by.get(over.id)!)} wakes ${lower(when(over.until, now))}` : beds.length ? `${beds.length} asleep, next up ${lower(when(beds[0].until, now))}` : ''

  return (
    <section ref={root} className="sz" aria-label="Inbox">
      <header>
        <h2>Inbox</h2><span className="sz-count"><Swap id={String(inbox.length)}>{inbox.length || ''}</Swap></span>
        <p role="status" data-tone={active ? 'hold' : note.tone}><Swap id={note.text} className="sz-right">{note.text}</Swap></p>
      </header>
      <ul>
        <AnimatePresence initial={false}>
          {inbox.map((id, i) => (
            <Row key={id} m={by.get(id)!} now={now} mode={active?.id === id ? active.mode : 'shut'} hidden={air.includes(id)} fresh={back.includes(id)} nudge={i === 0 && !used && !active} tick={tick}
              onMode={(mode) => { setUsed(true); setActive(mode === 'shut' ? null : { id, mode }); if (mode === 'shut') setNote({ text: 'Drag a face to snooze', tone: '' }) }}
              onLabel={(text) => setNote({ text, tone: 'hold' })} onCommit={(h, face) => sleep(id, h, face)} />
          ))}
        </AnimatePresence>
      </ul>
      <motion.div className="sz-night" data-quiet={quiet} initial={false} animate={{ height: quiet ? 300 : beds.length ? 110 : 0 }} transition={still ? { duration: 0 } : { type: 'spring', duration: 0.55, bounce: 0.12 }}>
        <div className="sz-bed">
          <i className="sz-stars" /><i className="sz-moon" />{quiet && !still && <i className="sz-shoot" />}
          <div className="sz-hill" />
          <AnimatePresence>
            {quiet && (
              <motion.div className="sz-quiet" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.4, delay: 0.3, ease: [0.23, 1, 0.32, 1] }}>
                <h3>All quiet</h3>
                <button type="button" onClick={() => wake(beds.map((b) => b.id), 'Everyone is up')}>Wake everyone</button>
              </motion.div>
            )}
          </AnimatePresence>
          <p className="sz-caption"><Swap id={over ? over.id : 'all'}>{caption}</Swap></p>
          <AnimatePresence>
            {beds.map((b, i) => {
              const m = by.get(b.id)!, u = (i - (beds.length - 1) / 2) * Math.min(54, 250 / Math.max(1, beds.length - 1))
              return (
                <motion.button key={b.id} type="button" className="sz-sleeper" data-bed={b.id} data-hidden={air.includes(b.id)} aria-label={`Wake ${m.from}, asleep until ${when(b.until, now)}`}
                  initial={{ x: u, y: (u / 150) ** 2 * 11 }} animate={{ x: u, y: (u / 150) ** 2 * 11 }} exit={{ opacity: 0, transition: { duration: 0 } }} transition={still ? { duration: 0 } : { type: 'spring', duration: 0.5, bounce: 0.25 }}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setPeek(b.id)} onPointerLeave={() => setPeek(null)} onFocus={() => setPeek(b.id)} onBlur={() => setPeek(null)} onClick={() => wake([b.id], `${name(m)} is up early`)}>
                  <span className="sz-breath" style={{ '--d': `${-i * 0.9}s` } as CSSProperties}><Face m={m} asleep /></span>
                  <em aria-hidden="true" style={{ '--d': `${0.8 + i * 1.3}s` } as CSSProperties}>z</em>
                </motion.button>
              )
            })}
          </AnimatePresence>
        </div>
      </motion.div>
    </section>
  )
}
const lower = (s: string) => s.replace(/^To/, 'to')
