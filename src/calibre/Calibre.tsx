import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { beat, click, strike, wake } from './sound'
import { clock, day, hourOf, left, light, midnight, moon, next, REPEATS, repeatName, snap, STEP, toDate, toFull, until, type Repeat } from './time'
import { createWatch, FINISHES, type Pose } from './watch'
import { read } from './words'
import './calibre.css'

export type Alarm = { id: string; title: string; at: number; repeat: Repeat; finish: number }
export type CalibreProps = {
  /** Remembers alarms in this browser under this key. */
  storageKey?: string
  /** Mechanical clicks while setting. The alarm itself always sounds. */
  sound?: boolean
  onRing?: (alarm: Alarm) => void
  onStop?: (alarm: Alarm) => void
}
type Phase = 'set' | 'seal' | 'live' | 'ring'

const TAU = Math.PI * 2, LIMIT = 24 * 60, CENTRE = 0.5 - 0.045 / 2.4, RADIUS = 1 / 2.4, MOST = 4
const EXAMPLES = ['Bread out in 20 min', 'Call mum Sunday at 6', 'Gym every weekday 7am']
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const wrap = (a: number) => a - TAU * Math.round(a / TAU)
const load = (key?: string): Alarm[] => {
  try { const v = JSON.parse((key && localStorage.getItem(key)) || '[]'); return Array.isArray(v) ? v.filter((a) => a && a.id && Number.isFinite(a.at) && FINISHES[a.finish] && REPEATS.includes(a.repeat)).slice(0, MOST) : [] } catch { return [] }
}

function Swap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className="cb-swap"><AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={id} initial={{ opacity: 0, transform: 'translateY(8px)', filter: 'blur(4px)' }} animate={{ opacity: 1, transform: 'translateY(0px)', filter: 'blur(0px)' }}
        exit={{ opacity: 0, transform: 'translateY(-8px)', filter: 'blur(4px)', transition: { duration: 0.1 } }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>{children}</motion.span>
    </AnimatePresence></span>
  )
}
/** Digits stay put and only the ones that change roll. Letters are set small. */
const Big = ({ text }: { text: string }) => <>{[...text].map((c, i) => <span key={`${text.length - i}${c}`} data-n={/\d/.test(c)} data-small={/[a-z]/i.test(c)}>{c === ' ' ? '\u2009' : c}</span>)}</>

export function Calibre({ storageKey, sound = false, onRing, onStop }: CalibreProps) {
  const still = useReducedMotion(), ids = useId()
  const [base] = useState(() => midnight(new Date())) // hours are counted from here
  const hoursOf = (ms: number) => { const d = new Date(ms); return Math.round((+midnight(d) - +base) / 864e5) * 24 + hourOf(d) + d.getMilliseconds() / 36e5 }
  const fresh = () => { const n = hoursOf(Date.now()); return Math.floor(n / 24) * 24 + (n % 24 < 7 ? 8 : 32) }

  const [alarms, setAlarms] = useState(() => load(storageKey))
  const [pick, setPick] = useState(() => [...alarms].sort((a, b) => a.at - b.at)[0]?.id ?? '')
  const [phase, setPhase] = useState<Phase>(alarms.length ? 'live' : 'set')
  const current = alarms.find((a) => a.id === pick)
  const [h, setH] = useState(() => (current ? hoursOf(current.at) : fresh()))
  const [title, setTitle] = useState(''), [repeat, setRepeat] = useState<Repeat>('once'), [finish, setFinish] = useState(current?.finish ?? 0)
  const [editing, setEditing] = useState('')
  const [out, setOut] = useState(false) // crown pulled: it sets the day
  const [used, setUsed] = useState(false) // the hint leaves once something has been turned
  const [snoozing, setSnoozing] = useState(false), [trial, setTrial] = useState(false)
  const [gone, setGone] = useState<Alarm | null>(null)
  const [example, setExample] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [plain, setPlain] = useState(false) // no WebGL
  const [fits, setFits] = useState(true)
  const root = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), halo = useRef<HTMLElement>(null), edge = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), field = useRef<HTMLInputElement>(null)
  const watch = useRef<ReturnType<typeof createWatch>>(null)

  const s = useRef({
    h, hand: hoursOf(Date.now()), handV: 0, free: 0, mark: h, pin: 0, arc: 0, // free: unsnapped time while something is held
    held: '' as '' | 'hour' | 'minute' | 'crown' | 'rotor' | 'ruby', id: -1, ang: 0, px: 0, py: 0, vy: 0, t: 0, moved: 0, pulled: false,
    spin: 0, acc: 0, crown: 0, pull: 0, pullV: 0, turns: 0, flip: 0, flipV: 0, slow: 0, touchedAt: 0,
    sec: 0, day: Math.floor(h / 24), dayV: 0, rotor: 0.5, rotorV: 0, beat: 0, grab: 0, lx: 0, ly: 0, tx: 0, ty: 0, aimed: 0, sweep: 0,
    etch: 1, etchAt: 0, spark: 0, struck: 0, strokes: 0, shine: 0, timers: [] as ReturnType<typeof setTimeout>[],
    dial: [...FINISHES[finish].dial], metal: [...FINISHES[finish].metal], glitter: FINISHES[finish].glitter, seen: true, clicked: 0,
  }).current
  const live = useRef({ out, finish, sound, still, phase, snoozing, alarms, pick, trial, title, onRing })
  live.current = { out, finish, sound, still, phase, snoozing, alarms, pick, trial, title, onRing }

  const tick = (f?: number, l?: number, g?: number) => {
    const t = performance.now()
    if (t - s.clicked < 22) return
    s.clicked = t
    if (live.current.sound) click(f, l, g)
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(4)
  }
  const put = (to: number) => { s.h = to; setH(to) }
  /** Move to a time. Returns false at the ends, where there is nothing further. */
  const go = (want: number, exact = false) => {
    const start = hoursOf(Date.now()), to = exact ? clamp(want, start, LIMIT) : clamp(snap(want), snap(start + STEP), LIMIT)
    const free = Math.abs(to - (exact ? want : snap(want))) < 1e-6
    if (Math.abs(to - s.h) < 1e-6) return free
    put(to); setUsed(true); tick(); s.touchedAt = performance.now()
    const L = live.current
    if (L.phase === 'ring') setSnoozing(true)
    if (L.phase === 'live') setAlarms((all) => all.map((a) => (a.id === L.pick ? { ...a, at: +toDate(base, to) } : a)))
    return free
  }
  const later = (ms: number, fn: () => void) => { s.timers.push(setTimeout(fn, ms)) }
  const clearTimers = () => { s.timers.forEach(clearTimeout); s.timers = [] }
  const ease = (ms = 1500) => { s.slow = performance.now() + ms }
  const engrave = (a: Alarm) => {
    const at = new Date(a.at)
    watch.current?.engrave([(a.title || 'Remember').toUpperCase(), `${at.toLocaleDateString('en-US', +at - Date.now() < 6 * 864e5 ? { weekday: 'long' } : { month: 'long', day: 'numeric' })} ${clock(at)}`.toUpperCase()])
  }

  /* ---------- the flow ---------- */
  const show = (a: Alarm) => { setPick(a.id); setFinish(a.finish); put(hoursOf(a.at)); engrave(a); s.etch = 1; setOut(false); setSnoozing(false); setPhase('live') }
  const compose = (a?: Alarm) => {
    if (s.turns % 2) s.turns++
    ease(); setEditing(a?.id ?? ''); setTitle(a?.title ?? ''); setRepeat(a?.repeat ?? 'once'); setFinish(a?.finish ?? Math.max(0, FINISHES.findIndex((_, i) => !alarms.some((x) => x.finish === i)))); put(a ? hoursOf(a.at) : fresh()); setPhase('set')
    if (!a && matchMedia('(hover: hover)').matches) requestAnimationFrame(() => field.current?.focus({ preventScroll: true }))
  }
  const land = () => { clearTimers(); s.etch = 1; s.spark = 0; s.etchAt = 0; if (s.turns % 2) s.turns++; ease(1900); setPhase('live') }
  const seal = () => {
    wake()
    const said = parse(title), at = +(said.at ?? toDate(base, s.h)), name = said.title
    const a: Alarm = { id: editing || Math.random().toString(36).slice(2), title: name, at: Math.max(at, Date.now() + 1000), repeat: said.repeat ?? repeat, finish }
    setAlarms((all) => [...all.filter((x) => x.id !== a.id), a]); setPick(a.id); setTitle(name); put(hoursOf(a.at)); setOut(false); setEditing(''); setGone(null); engrave(a)
    s.spin = 0; tick(1500, 0.05, 0.16)
    if (still) { setPhase('live'); return }
    // the ruby drops in, the case turns, the words are cut, and it comes back as a clock
    setPhase('seal'); s.etch = 0; clearTimers()
    later(420, () => { s.turns++; s.rotor = 2.4; s.rotorV = -4; tick(900, 0.06, 0.14) })
    later(1050, () => { s.etchAt = performance.now() })
    later(2750, land)
  }
  const ring = (a: Alarm, test = false) => {
    clearTimers(); if (s.turns % 2) s.turns++
    ease(900); setPick(a.id); setFinish(a.finish); setTrial(test); setSnoozing(false); setOut(false); put(hoursOf(Date.now())); s.strokes = 0; s.struck = 0; setPhase('ring')
    if (!test) onRing?.(a)
  }
  const stop = () => {
    const a = alarms.find((x) => x.id === pick)
    if (!a) return
    tick(1100, 0.05, 0.18); s.spin = 0
    if (trial) { ease(700); return show(a) }
    onStop?.(a)
    const rest = a.repeat === 'once' ? alarms.filter((x) => x.id !== a.id) : alarms.map((x) => (x.id === a.id ? { ...x, at: +next(new Date(x.at), x.repeat, new Date()) } : x))
    setAlarms(rest)
    const then = [...rest].sort((x, y) => x.at - y.at)[0]
    if (then) show(then); else compose()
  }
  const snooze = (to = s.h) => {
    const a = live.current.alarms.find((x) => x.id === live.current.pick)
    if (!a) return
    s.spin = 0; tick(1300, 0.05, 0.16); ease(1200)
    if (live.current.trial) return show(a)
    // a repeating alarm keeps its own time, so the snooze is a one-off beside it
    const nap: Alarm = { ...a, at: +toDate(base, to), repeat: 'once', id: a.repeat === 'once' ? a.id : `${a.id}z` }
    setAlarms((all) => [...all.filter((x) => x.id !== nap.id).map((x) => (x.id === a.id ? { ...x, at: +next(new Date(x.at), x.repeat, new Date()) } : x)), nap]); show(nap)
  }
  const remove = () => {
    if (!current) return
    const rest = alarms.filter((a) => a.id !== current.id), then = [...rest].sort((x, y) => x.at - y.at)[0]
    setAlarms(rest); setGone(current); tick(1100, 0.04, 0.12); ease()
    if (then) show(then); else compose()
  }
  const undo = () => { if (!gone) return; setAlarms((all) => [...all, gone].slice(-MOST)); show(gone); setGone(null) }
  useEffect(() => { if (!gone) return; const t = setTimeout(() => setGone(null), 6000); return () => clearTimeout(t) }, [gone])
  useEffect(() => { if (storageKey) try { localStorage.setItem(storageKey, JSON.stringify(alarms)) } catch { /* private mode */ } }, [alarms, storageKey])

  const act = useRef({ ring, snooze }); act.current = { ring, snooze }
  useEffect(() => {
    if (current) engrave(current)
    let n = 0
    const off = beat(250, () => {
      const L = live.current, t = Date.now()
      if (++n % 4 === 0 || L.phase === 'ring') setNow(t)
      if (n % 16 === 0) setExample((e) => (e + 1) % EXAMPLES.length)
      if (L.phase === 'ring') {
        const hush = s.held || L.snoozing
        if (!hush && s.strokes < 240 && t - s.struck > 1100) { s.struck = t; strike(s.strokes++); s.shine = performance.now(); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([60, 70, 60]) }
        if (L.snoozing && !s.held && Math.abs(s.spin) < 8 && performance.now() - s.touchedAt > 1100) act.current.snooze()
        return
      }
      if (L.phase === 'set' && s.h < hoursOf(t) + 0.002) put(snap(hoursOf(t) + STEP * 2))
      const due = L.phase !== 'seal' && !s.held && L.alarms.filter((a) => a.at <= t).sort((a, b) => a.at - b.at)[0]
      if (due) act.current.ring(due)
    })
    return () => { off(); clearTimers() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------- the picture ---------- */
  useEffect(() => {
    let raf = 0, last = performance.now(), nudged = 0; const born = last, first = s.h
    try { watch.current = createWatch(canvas.current!) } catch (e) { console.error(e) }
    if (!watch.current) { setPlain(true); return }
    const io = new IntersectionObserver(([e]) => { s.seen = e.isIntersecting }); io.observe(canvas.current!)
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.04, (ms - last) / 1000); last = ms
      if (!s.seen) return
      const L = live.current, k = (r: number) => 1 - Math.exp(-dt * r), present = hoursOf(Date.now())
      const setting = L.phase === 'set' || L.phase === 'seal', clockMode = !setting

      // a flicked crown keeps turning, and every click is a real step
      if (s.held !== 'crown' && Math.abs(s.spin) > 8) { turn(s.spin * dt); s.spin *= Math.exp(-dt * (L.still ? 30 : 3.4)) }

      // hands: exactly under the finger while held, sprung otherwise, and unhurried when they travel to another time
      const holding = s.held === 'hour' || s.held === 'minute', before = s.hand
      const goal = holding ? s.free : setting || L.snoozing ? s.h : present
      if (holding || L.still) { s.hand = goal; s.handV = 0 }
      else {
        // whole days do not turn the hands, so take the short way round the dial
        const gap = goal - s.hand, far = Math.abs(gap) > 12 ? gap - 24 * Math.round(gap / 24) : gap
        if (far !== gap) s.hand = goal - far
        const soft = ms < s.slow, st = soft ? 26 : 210, da = soft ? 9.6 : 24
        for (let i = 0; i < 4; i++) { const d = dt / 4; s.handV += (goal - s.hand) * st * d - s.handV * da * d; s.hand += s.handV * d }
      }
      const moved = s.hand - before
      s.sweep = Math.abs(moved) < 3 && !L.still ? moved * TAU * 1.6 : 0
      const spring = (x: 'pull' | 'flip' | 'day', v: 'pullV' | 'flipV' | 'dayV', to: number, stiff: number, damp: number) => {
        if (L.still) { s[x] = to; s[v] = 0; return }
        for (let i = 0; i < 4; i++) { const d = dt / 4; s[v] += (to - s[x]) * stiff * d - s[v] * damp * d; s[x] += s[v] * d }
      }
      spring('pull', 'pullV', L.out ? 1 : 0, 520, 30)
      spring('flip', 'flipV', s.turns, 62, 12.4)
      spring('day', 'dayV', Math.floor((clockMode && !L.snoozing ? present : s.h) / 24 + 1e-6), 190, 25)

      // the ruby and the time left
      s.mark += ((s.held === 'ruby' ? s.free : s.h) - s.mark) * (L.still || s.held === 'ruby' ? 1 : k(13))
      s.pin += ((L.phase === 'set' ? 0 : 1) - s.pin) * (L.still ? 1 : k(L.phase === 'set' ? 16 : 9))
      s.arc += ((L.phase === 'live' || L.snoozing ? 1 : 0) - s.arc) * k(L.phase === 'live' ? 3.2 : 12)

      // cutting the words
      if (s.etchAt) {
        const e = clamp((ms - s.etchAt) / 1450, 0, 1); s.etch = e
        s.spark += ((e < 1 ? 1 : 0) - s.spark) * k(e < 1 ? 24 : 5)
        if (e < 1 && Math.random() < 0.3) tick(5200 + Math.random() * 1500, 0.012, 0.03)
      } else s.spark *= Math.exp(-dt * 5)

      // one small turn of the crown, to show that it turns
      const n = s.h === first && L.phase === 'set' && !L.still ? clamp((ms - born - 1800) / 900, 0, 1) : 0, w = Math.sin(n * TAU) * (1 - n) * 0.5
      s.crown += w - nudged; nudged = w

      // the seconds hand returns to twelve and waits while the crown is out
      const real = ((Math.floor(Date.now() / 125) / 8) % 60) / 60 * TAU
      if (L.out) s.sec += wrap(0 - s.sec) * k(11); else s.sec += wrap(real - s.sec) * k(L.still ? 60 : 26)
      s.beat += L.still ? 0 : dt

      // the rotor is a weight on a pivot
      if (s.held !== 'rotor') { s.rotorV += -Math.sin(s.rotor) * 26 * dt; s.rotorV *= Math.exp(-dt * 0.75); s.rotor += L.still ? 0 : s.rotorV * dt; if (L.still) s.rotor = 0 }

      // a hammer strikes the case and it shivers, until you put a hand on it
      const since = (ms - s.shine) / 1000, hit = L.phase === 'ring' && s.shine && !s.held ? Math.exp(-since * 4.2) : 0
      const shake = L.still ? 0 : hit * Math.sin(since * 74) * 2.6
      if (halo.current) { const o = L.phase === 'ring' && s.shine ? Math.exp(-since * 2.6) : 0; halo.current.style.opacity = (o * 0.75).toFixed(3); halo.current.style.transform = `scale(${L.still ? 1.04 : 1 + (1 - Math.exp(-since * 3)) * 0.2})` }

      s.grab += ((holding ? 1 : 0) - s.grab) * k(14)
      if (ms - s.aimed > 2600 && !L.still) { s.tx = Math.sin(ms / 2600) * 0.42; s.ty = Math.cos(ms / 3700) * 0.3 }
      s.lx += (s.tx - s.lx) * k(5); s.ly += (s.ty - s.ly) * k(5)
      const F = FINISHES[L.finish]
      for (let i = 0; i < 3; i++) { s.dial[i] += (F.dial[i] - s.dial[i]) * k(7); s.metal[i] += (F.metal[i] - s.metal[i]) * k(7) }
      s.glitter += (F.glitter - s.glitter) * k(7)

      const rad = s.flip * Math.PI, back = Math.cos(rad) < 0
      body.current!.style.transform = `rotateX(${L.still ? 0 : s.ly * 5}deg) rotateY(${s.flip * 180 + (L.still ? 0 : s.lx * 6)}deg) rotateZ(${shake}deg) scale(${1 - Math.abs(Math.sin(rad)) * 0.07})`
      edge.current!.style.opacity = String(clamp((0.2 - Math.abs(Math.cos(rad))) / 0.08, 0, 1)) // the side of the case, seen only as it turns
      const D = Math.floor(s.day), num = (d: number) => toDate(base, d * 24 + 12).getDate() - 1
      const amb = light(s.hand)
      root.current!.style.setProperty('--night', (amb.night * (L.phase === 'ring' ? 0.55 : 1)).toFixed(3)); root.current!.style.setProperty('--gold', amb.gold.toFixed(3))
      const pose: Pose = {
        time: s.hand, sec: s.sec, crown: s.crown, pull: s.pull, moon: moon(toDate(base, s.day * 24 + 12)), roll: s.day - D, num: [num(D), num(D + 1)],
        back, rotor: s.rotor, beat: s.beat, grab: s.grab, lx: s.lx + Math.sin(rad) * 1.1 * (back ? -1 : 1), ly: s.ly, dial: s.dial, metal: s.metal.map((m) => m * (1 + hit * 0.7)), glitter: s.glitter,
        alarm: s.mark, pin: s.pin, arc: (clamp(s.mark - s.hand, 0, 12) / 12) * TAU, arcA: s.arc, etch: s.etch, spark: s.spark, sweep: s.sweep,
      }
      watch.current!.draw(pose)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); io.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------- crown ---------- */
  const turn = (px: number) => {
    s.crown += px / 46
    s.acc += px
    const days = live.current.out, notch = days ? 15 : 6, v = Math.abs(s.spin)
    const step = days ? 24 : v > 1500 ? 0.5 : v > 700 ? 0.25 : STEP
    while (Math.abs(s.acc) >= notch) {
      const d = Math.sign(s.acc); s.acc -= d * notch
      if ((days && s.h + d * step < hoursOf(Date.now()) + STEP) || !go(s.h + d * step)) { s.spin = 0; break }
    }
  }
  const pull = (to: boolean) => { if (to === live.current.out) return; setOut(to); s.spin = 0; s.acc = 0; tick(to ? 1500 : 1100, 0.04, 0.16) }
  const press = () => { if (phase === 'ring') stop(); else pull(!live.current.out) }
  const crownDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (s.held || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId); wake()
    Object.assign(s, { held: 'crown', id: e.pointerId, px: e.clientX, py: e.clientY, vy: 0, t: e.timeStamp, moved: 0, spin: 0, pulled: false })
  }
  const crownMove = (e: PointerEvent) => {
    if (s.held !== 'crown' || s.id !== e.pointerId) return
    const dx = e.clientX - s.px, dy = s.py - e.clientY, dt = Math.max(1, e.timeStamp - s.t) / 1000
    if (phase !== 'ring' && !s.pulled && s.moved < 8 && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.4) { s.pulled = true; pull(dx > 0) }
    if (s.pulled) return
    s.moved += Math.abs(dy)
    if (s.moved > 3) { s.vy = s.vy * 0.6 + (dy / dt) * 0.4; s.spin = s.vy; turn(dy) }
    s.py = e.clientY; s.t = e.timeStamp
  }
  const crownUp = (e: PointerEvent) => {
    if (s.held !== 'crown' || s.id !== e.pointerId) return
    s.held = ''; s.touchedAt = performance.now()
    if (s.pulled || e.type === 'pointercancel') { s.spin = 0; return }
    if (s.moved <= 3) press()
    else s.spin = e.timeStamp - s.t > 70 ? 0 : clamp(s.vy, -2600, 2600)
  }

  /* ---------- hands, ruby and rotor ---------- */
  const polar = (e: PointerEvent) => {
    const r = body.current!.parentElement!.getBoundingClientRect(), side = s.turns % 2 ? 1 - CENTRE : CENTRE
    const x = (e.clientX - r.x) / r.width - side, y = (e.clientY - r.y) / r.height - 0.5
    return { a: Math.atan2(x, -y), r: Math.hypot(x, y) / RADIUS }
  }
  const down = (e: PointerEvent<HTMLElement>) => {
    if (s.held || e.button) return
    if (phase === 'seal') return land()
    const p = polar(e)
    if (p.r > 0.98) return
    e.currentTarget.setPointerCapture(e.pointerId)
    s.id = e.pointerId; s.ang = p.a; s.t = e.timeStamp; s.vy = 0; s.spin = 0; s.moved = 0
    if (s.turns % 2) { s.held = 'rotor'; return }
    s.free = s.h
    if (phase === 'live') { s.held = 'ruby'; return }
    const m = Math.abs(wrap(p.a - (s.hand % 1) * TAU)), hr = Math.abs(wrap(p.a - ((s.hand / 12) % 1) * TAU))
    s.held = p.r < 0.6 && hr < 0.5 && (hr < m || p.r < 0.2) ? 'hour' : 'minute'
    s.hand = s.h
  }
  const move = (e: PointerEvent) => {
    if (s.id !== e.pointerId || !s.held || s.held === 'crown') return
    const p = polar(e), d = wrap(p.a - s.ang); s.ang = p.a; s.moved += Math.abs(d)
    if (s.held === 'rotor') {
      const dt = Math.max(1, e.timeStamp - s.t) / 1000; s.t = e.timeStamp
      s.rotor += d; s.rotorV = s.rotorV * 0.5 + clamp(d / dt, -40, 40) * 0.5
      return
    }
    if (s.held === 'ruby' && s.moved < 0.05) return
    const lo = snap(hoursOf(Date.now()) + STEP), raw = s.free + (d / TAU) * (s.held === 'minute' ? 1 : 12)
    s.free = raw < lo ? s.free + (raw - s.free) * 0.15 : Math.min(raw, LIMIT) // it stiffens at the present
    s.free = Math.max(s.free, lo - 0.08)
    go(s.free)
  }
  const up = (e: PointerEvent) => {
    if (s.id !== e.pointerId || !s.held || s.held === 'crown') return
    const was = s.held; s.held = ''; s.touchedAt = performance.now()
    if (was === 'rotor' && e.timeStamp - s.t > 80) s.rotorV = 0
    if ((was === 'rotor' || was === 'ruby') && s.moved < 0.05 && e.type === 'pointerup') turnOver()
    else if (was === 'ruby' && current) engrave({ ...current, at: +toDate(base, s.h) })
  }
  const turnOver = () => { if (phase !== 'live') return; s.turns++; if (s.turns % 2) { s.rotor = 1.6; s.rotorV = -3 } tick(900, 0.06, 0.14) }
  const nudge = (by: number) => { if (by === -24 && s.h - 24 < hoursOf(Date.now()) + STEP) return; go(s.h + by, Math.abs(by) < STEP) } // yesterday is not an option
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (phase === 'live') turnOver(); else if (phase === 'seal') land(); return }
    const fine = e.shiftKey ? 1 / 60 : STEP
    const by = { ArrowUp: 1, ArrowRight: fine, ArrowDown: -1, ArrowLeft: -fine, PageUp: 24, PageDown: -24 }[e.key]
    if (!by || phase === 'seal') return
    e.preventDefault(); nudge(by)
  }
  const aim = (e: PointerEvent) => {
    const r = root.current!.getBoundingClientRect()
    s.tx = clamp(((e.clientX - r.x) / r.width) * 2 - 1, -1, 1); s.ty = clamp(1 - ((e.clientY - r.y) / r.height) * 2, -1, 1); s.aimed = performance.now()
  }

  /* ---------- words ---------- */
  const parse = (text: string) => { const d = toDate(base, s.h); return read(text, new Date(), { h: d.getHours(), m: d.getMinutes() }) }
  const write = (text: string) => {
    setTitle(text)
    const r = parse(text)
    if (r.at) { ease(900); go(hoursOf(+r.at), true) }
    if (r.repeat) setRepeat(r.repeat); else if (title && parse(title).repeat) setRepeat('once')
    requestAnimationFrame(() => { const i = field.current; if (i) setFits(i.scrollWidth <= i.clientWidth + 1) })
  }
  const tidy = () => { const r = parse(title); if (r.spans.length && r.title) setTitle(r.title) }
  const cycle = () => {
    const r = REPEATS[(REPEATS.indexOf(repeat) + 1) % REPEATS.length]
    setRepeat(r); tick(2400)
    if (r === 'weekdays') while (toDate(base, s.h).getDay() % 6 === 0) put(s.h + 24)
  }
  const full = () => { const n = Math.max(1, Math.round(toFull(toDate(base, Math.floor(s.h / 24) * 24 + 36)) + 1)); go(s.h + n * 24, true) }

  const spans = title && phase === 'set' && fits ? parse(title).spans : []
  const ink: ReactNode[] = []; let from = 0
  for (const [a, b] of spans) { ink.push(title.slice(from, a), <mark key={a}>{title.slice(a, b)}</mark>); from = b }
  ink.push(title.slice(from))

  const F = FINISHES[finish], at = toDate(base, h), today = new Date(now), time = clock(at), away = until((+at - now) / 36e5)
  const mins = Math.max(0, Math.ceil((+at - now) / 6e4 - 0.02))
  const setting = phase === 'set' || phase === 'seal'
  const name = setting ? title : current?.title || 'Alarm'
  const big = setting ? time : phase === 'live' ? left(+at - now) : snoozing ? `+${mins} min` : clock(today)
  const line = setting ? day(at, today) : phase === 'live' ? `${day(at, today)}, ${time}` : snoozing ? `Snooze until ${time}` : trial ? 'This is how it rings' : 'Time is up'
  const head = phase === 'set' ? (editing ? 'Change it' : "What's it for?") : phase === 'seal' ? 'Engraving' : phase === 'live' ? 'Alarm set' : 'Ringing'

  return (
    <section ref={root} className="cb" aria-label="Alarm" data-phase={phase} data-out={out} style={{ '--card': F.card, '--metal': rim(F.metal) } as CSSProperties} onPointerMove={aim} onPointerDown={aim}>
      {phase === 'set' && alarms.length > 0 && <button type="button" className="cb-back" aria-label="Back to your alarms" onClick={() => { ease(); show(alarms.find((a) => a.id === (editing || pick)) ?? alarms[0]) }}><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4.5 6.5 10l5.5 5.5" /></svg></button>}
      <div className="cb-title">
        <label htmlFor={`${ids}t`}><Swap id={head}>{head}</Swap></label>
        {phase === 'set'
          ? <span className="cb-field" data-ink={spans.length > 0} data-long={title.length > 26}>
              <input ref={field} id={`${ids}t`} value={title} maxLength={60} autoComplete="off" enterKeyHint="done" onChange={(e) => write(e.target.value)} onBlur={tidy} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (title.trim()) seal(); else e.currentTarget.blur() } }} aria-describedby={`${ids}d`} />
              {spans.length > 0 && <span className="cb-ink" aria-hidden="true">{ink}</span>}
              {!title && <span className="cb-ghost" aria-hidden="true"><Swap id={String(example)}>{EXAMPLES[example]}</Swap></span>}
              <span id={`${ids}d`} className="cb-sr">Write what and when, for example {EXAMPLES[0]}. The time is set as you type.</span>
            </span>
          : <p className="cb-name"><Swap id={name || 'Alarm'}>{name || 'Alarm'}</Swap></p>}
      </div>

      <div className="cb-stage">
        <i className="cb-shadow" /><i className="cb-halo" ref={halo} />
        <div className="cb-body" ref={body}><canvas ref={canvas} aria-hidden="true" /><i className="cb-edge" ref={edge} /></div>
        {plain && <p className="cb-plain">Use the arrow keys or the crown to change the time.</p>}
        <div className="cb-face" role="slider" tabIndex={0} aria-label={phase === 'ring' ? 'Snooze until' : 'Alarm time'} aria-valuemin={0} aria-valuemax={LIMIT * 60} aria-valuenow={Math.round(h * 60)} aria-valuetext={`${day(at, today)}, ${time}`}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} />
        {phase === 'set' && <button type="button" className="cb-moon" aria-label="Go to the next full moon" onClick={full} />}
        {phase !== 'seal' && <button type="button" className="cb-crown" aria-pressed={phase === 'ring' ? undefined : out} aria-label={phase === 'ring' ? 'Crown. Press to stop, turn to snooze' : out ? 'Crown, sets the day. Press to push it in' : 'Crown, sets the time. Press to pull it out'}
          onPointerDown={crownDown} onPointerMove={crownMove} onPointerUp={crownUp} onPointerCancel={crownUp} onClick={(e) => { if (!e.detail) press() }}
          onKeyDown={(e) => { const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); s.crown += d * 0.2; nudge(d * (out ? 24 : STEP)) } }} />}
      </div>

      <div className="cb-read">
        <p className="cb-day"><Swap id={line}>{line}</Swap></p>
        <p className="cb-time" aria-hidden="true"><Big text={big} /></p>
        <div className="cb-row">
          {gone ? <><span role="status">Alarm removed</span><button type="button" onClick={undo}>Undo</button></>
            : phase === 'set' ? <><span role="status"><Swap id={out ? 'o' : used ? 'u' : 'h'}>{out ? 'The crown now turns the days' : used ? away : 'Type it, or turn the crown'}</Swap></span><button type="button" aria-label={`Repeats: ${repeatName(repeat, at)}. Press to change`} onClick={cycle}><Loop turn={REPEATS.indexOf(repeat)} /><Swap id={repeatName(repeat, at)}>{repeatName(repeat, at)}</Swap></button></>
            : phase === 'live' ? <><span role="status"><Swap id={out ? 'o' : current?.repeat ?? ''}>{out ? 'The crown now turns the days' : current?.repeat === 'once' ? 'Drag the ruby' : repeatName(current?.repeat ?? 'once', at)}</Swap></span><button type="button" onClick={() => { wake(); if (current) ring(current, true) }}>Hear it</button><button type="button" onClick={remove}>Remove</button></>
            : <span role={phase === 'ring' ? 'alert' : 'status'}><Swap id={phase + snoozing}>{phase === 'ring' ? (snoozing ? 'Let go to snooze' : 'Turn the crown to snooze, press it to stop') : away}</Swap></span>}
        </div>
      </div>

      <footer>
        {phase === 'live' ? (
          <motion.div key="tray" className="cb-tray" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            <AnimatePresence mode="popLayout" initial={false}>
              {[...alarms].sort((a, b) => a.at - b.at).map((a) => {
                const t = new Date(a.at), f = FINISHES[a.finish], m = t.getMinutes()
                return <motion.button layout={!still} key={a.id} type="button" className="cb-coin" aria-pressed={a.id === pick} aria-label={`${a.title || 'Alarm'}, ${day(t, today)}, ${clock(t)}`} title={`${a.title || 'Alarm'}, ${clock(t)}`} onClick={() => { if (a.id !== pick) { if (s.turns % 2) s.turns++; show(a); tick(2400) } }}
                  initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.2 }}
                  style={{ '--chip': f.chip, '--rim': rim(f.metal) } as CSSProperties}><i><b style={{ rotate: `${((t.getHours() % 12) + m / 60) * 30}deg` }} /><b style={{ rotate: `${m * 6}deg` }} /></i></motion.button>
              })}
              {alarms.length < MOST && <motion.button layout={!still} key="new" type="button" className="cb-coin cb-new" aria-label="New alarm" onClick={() => compose()}><i><svg viewBox="0 0 16 16" width="14" height="14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg></i></motion.button>}
            </AnimatePresence>
          </motion.div>
        ) : phase === 'ring' ? <button type="button" className="cb-quiet" onClick={() => snooze(snoozing ? s.h : hoursOf(Date.now()) + 10 / 60)}>{snoozing ? `Snooze ${mins} min` : 'Snooze 10 min'}</button>
          : <div className="cb-chips" role="radiogroup" aria-label="Finish" data-off={phase === 'seal'}>
              {FINISHES.map((f, i) => <label key={f.id} style={{ '--chip': f.chip, '--rim': rim(f.metal) } as CSSProperties}><input type="radio" name={`${ids}f`} aria-label={f.name} disabled={phase === 'seal'} checked={i === finish} onChange={() => { setFinish(i); tick(2400) }} /></label>)}
            </div>}
        <button type="button" className="cb-set" onClick={() => (phase === 'set' ? seal() : phase === 'seal' ? land() : phase === 'live' ? current && compose(current) : stop())}>
          <Swap id={phase}>{phase === 'set' ? 'Set alarm' : phase === 'seal' ? 'Skip' : phase === 'live' ? 'Edit' : 'Stop'}</Swap>
        </button>
      </footer>
    </section>
  )
}
const rim = (m: number[]) => `rgb(${m.map((x) => Math.round(x ** 0.65 * 235)).join(' ')})`
const Loop = ({ turn }: { turn: number }) => <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ rotate: `${turn * 180}deg` }} aria-hidden="true"><path d="M2.5 7.5a5.5 5.5 0 0 1 9.6-3.2L13.5 6M13.5 2.8V6h-3.2M13.5 8.5a5.5 5.5 0 0 1-9.6 3.2L2.5 10M2.5 13.2V10h3.2" /></svg>
