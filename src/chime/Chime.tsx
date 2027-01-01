import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as RK, type PointerEvent as RP } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { BatteryLow, Bell, BellSlash, CalendarBlank, ChatCircle, Check, Clock, Coffee, CreditCard, Door, Egg, Envelope, Package, Pause, PersonArmsSpread, PhoneX, Play, TShirt, Target, UsersThree, X, type Icon } from '@phosphor-icons/react'
import { APPS, RINGS, TIMERS, clock, find, fresh, give, left, press as pressTimer, type Ring, type Rings, type Tab, type Timer } from './apps'
import { Mini } from './Mini'
import { NOTES, Ruler, Sand, damp, tap, track } from './plate'
import { SIZE, scene, type Scene } from './scene'
import { speaker, type Kind } from './sound'
import './chime.css'

const KINDS: { id: Kind; name: string; dies: number }[] = [{ id: 'glass', name: 'Glass', dies: 1.05 }, { id: 'brass', name: 'Brass', dies: 0.8 }, { id: 'wood', name: 'Rosewood', dies: 1.9 }]
const ICONS: Record<string, Icon> = { messages: ChatCircle, mail: Envelope, calendar: CalendarBlank, phone: PhoneX, team: UsersThree, bank: CreditCard, parcel: Package, door: Door, battery: BatteryLow, tea: Coffee, focus: Target, laundry: TShirt, eggs: Egg, standup: Clock, stretch: PersonArmsSpread }
const GAP = 40, SPEED = 1.55, OUT = [0.23, 1, 0.32, 1] as const, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const kindName = (k: Kind) => KINDS.find((v) => v.id === k)!.name, say = (r: Ring) => `${kindName(r.kind)} ${NOTES[r.note].name}`
const Badge = ({ id, size = 34 }: { id: string; size?: number }) => { const I = ICONS[id]; return <span className="ch-badge" style={{ '--c': find(id).color, width: size, height: size } as CSSProperties} aria-hidden="true"><I size={size * 0.56} weight="fill" /></span> }
type Note = { key: number; id: string; done?: boolean }

/** Gives every app and timer its own alert tone. The tone is a plate you strike; the sand on it shows what it sounds like. */
export function Chime({ onChange }: { onChange?: (rings: Rings) => void }) {
  const [rings, setRings] = useState<Rings>(RINGS), [id, setId] = useState('messages'), [tab, setTab] = useState<Tab>('apps'), [off, setOff] = useState<string[]>([]), [hush, setHush] = useState(false), [timers, setTimers] = useState<Record<string, Timer>>(() => Object.fromEntries(TIMERS.map((t) => [t.id, fresh(t.secs!)]))), [now, setNow] = useState(0)
  const [note, setNote] = useState(RINGS.messages.note), [beat, setBeat] = useState({ i: -1, n: 0 }), [focus, setFocus] = useState(false), [ok, setOk] = useState(true), [said, setSaid] = useState(''), [undo, setUndo] = useState<Rings | null>(null), [giving, setGiving] = useState(false), [over, setOver] = useState<string | null>(null), [notes, setNotes] = useState<Note[]>([]), [shakes, setShakes] = useState<Record<string, number>>({}), [lifted, setLifted] = useState(false)
  const quiet = useReducedMotion(), ring = rings[id], item = find(id), items = tab === 'apps' ? APPS : TIMERS
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), pad = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null), hz = useRef<HTMLSpanElement>(null), chip = useRef<HTMLButtonElement>(null), fly = useRef<HTMLDivElement>(null), view = useRef<Scene>(null), snd = useRef<ReturnType<typeof speaker>>(null), live = useRef({ id, rings, off, hush, timers }), count = useRef(0)
  live.current = { id, rings, off, hush, timers }
  const m = useRef({
    frame: 0, then: 0, t: 0, w: 0, h: 0, sand: null as unknown as Sand, ruler: new Ruler(RINGS.messages.note), note: RINGS.messages.note, mix: NOTES.map((n) => n.mix), aim: null as null | { note: number; mix: number }, loud: 0, kind: 'glass' as Kind, want: 'glass' as Kind, grit: 'glass' as Kind, flip: -1, poured: false, after: 0, touched: false,
    big: { x: 0, y: 0, s: 1 }, tilt: { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 }, press: null as null | { id: number; x: number; y: number; moved: boolean }, finger: [0, 0, 0] as [number, number, number], phrase: { from: -1e9, hits: [0] }, queue: [] as { at: number; i: number; ring: Ring; id: string }[], pull: null as null | { id: number; x: number; from: number; far: number }, seen: -1,
    drag: null as null | { id: number; x0: number; y0: number; x: number; y: number; px: number; py: number; vx: number; vy: number; on: boolean },
  }).current

  /** Writes the plate back into the alert that is being edited. */
  const keep = useCallback((p: Partial<Ring>) => { setUndo(null); setSaid(''); setRings((r) => { const i = live.current.id; return { ...r, [i]: { ...r[i], ...p } } }) }, [])
  const strike = useCallback((level: number, x = 0.5, y = 0.5, voice?: Ring) => {
    m.loud = Math.max(m.loud, level); if (m.touched && !live.current.hush) { snd.current ??= speaker(); snd.current.strike(voice?.kind ?? m.want, NOTES[voice?.note ?? m.note].hz, voice?.mix ?? m.mix[m.note], level) }
    if (!calm()) { m.sand.kick(x, y, 0.05 * level); m.tilt.vx += (y - 0.5) * -170 * level; m.tilt.vy += (x - 0.5) * 170 * level }
  }, [m])
  const still = useCallback(() => { const n = NOTES[m.note]; m.sand.shape(n, n, 0, m.mix[m.note], 0); for (let i = 0; i < 260; i++) m.sand.step(1 / 60, 1) }, [m])

  const frame = useCallback((at: number) => {
    const v = view.current; if (!v) return
    const dt = Math.min(0.034, Math.max(0, (at - (m.then || at - 16)) / 1000)), q = calm(), r = m.ruler, s = m.sand; m.then = at; m.t += dt
    if (dt > 0) {
      while (m.queue.length && m.queue[0].at <= m.t) { const k = m.queue.shift()!; if (k.id === live.current.id) { strike(1, 0.5, 0.5, k.ring); setBeat((b) => ({ i: k.i, n: b.n + 1 })) } else if (!live.current.hush) snd.current?.strike(k.ring.kind, NOTES[k.ring.note].hz, k.ring.mix, 1); setShakes((o) => ({ ...o, [k.id]: (o[k.id] ?? 0) + 1 })) }
      r.step(dt); const i = r.note
      if (i !== m.note) { m.note = i; setNote(i); if (q) still(); if (!m.aim) { strike(0.5); keep({ note: i, mix: m.mix[i] }) } else m.loud = Math.max(m.loud, 0.8) }
      if (r.held || Math.abs(r.v) > 0.6) m.loud = Math.max(m.loud, Math.min(0.85, Math.abs(r.v) * 0.3))
      const p = m.press, was = m.mix[m.note]
      if (m.aim) { const d = m.aim.mix - m.mix[m.aim.note]; m.mix[m.aim.note] += d * (1 - Math.exp(-dt * 11)); if (Math.abs(d) > 0.02) m.loud = Math.max(m.loud, 0.8); else { m.mix[m.aim.note] = m.aim.mix; if (!r.busy) m.aim = null } }
      if (p?.moved) { const k = NOTES[m.note], to = damp(k, m.mix[m.note], p.x, p.y); m.mix[m.note] += (to - m.mix[m.note]) * (1 - Math.exp(-dt * 16)); m.loud = Math.max(m.loud, 0.8); if (!live.current.hush) snd.current?.hold(k.hz, 1) }
      m.finger[2] += ((p ? 1 : 0) - m.finger[2]) * (1 - Math.exp(-dt * (p ? 30 : 9))); if (p) { m.finger[0] = (p.x - 0.5) * SIZE; m.finger[1] = (p.y - 0.5) * SIZE }
      if (m.flip >= 0) { // the plate tips, the sand runs off, the other side comes up, new sand falls
        m.flip += dt * SPEED; if (!m.poured && m.flip > 0.1) { m.poured = true; s.pour() }
        if (m.kind !== m.want && m.flip > 0.98) m.kind = m.want
        if (m.flip >= 1.36) { m.flip = -1; m.poured = false; m.grit = m.kind; s.sprinkle(); m.after = 1.02; if (m.want !== m.kind) m.flip = 0 }
      }
      if (m.after > 0 && m.flip < 0) { m.after -= dt * SPEED; if (m.after <= 0) m.loud = 1 }
      const a = Math.min(NOTES.length - 2, Math.max(0, Math.floor(r.at))), u = Math.min(1, Math.max(0, r.at - a)), t = Math.min(1, Math.max(0, (u - 0.2) / 0.6)); s.shape(NOTES[a], NOTES[a + 1], t * t * (3 - 2 * t), m.mix[a], m.mix[a + 1])
      if (!q || s.falling) s.step(dt * (s.pouring || m.after > 0 ? SPEED : 1), m.loud, Math.min(1, Math.abs(r.v) * 0.35 + Math.min(1, Math.abs(m.mix[m.note] - was) * 60)) + (m.loud > 0.45 ? 0.12 : 0)); m.loud *= Math.exp(-dt * KINDS.find((k) => k.id === m.kind)!.dies * 1.3); if (m.loud < 0.004) m.loud = 0
      const l = m.tilt; for (let j = 0; j < 4; j++) { const h = dt / 4; l.vx += ((l.tx - l.x) * 170 - l.vx * 15) * h; l.vy += ((l.ty - l.y) * 170 - l.vy * 15) * h; l.x += l.vx * h; l.y += l.vy * h }
      const g = m.drag; if (g?.on && fly.current) { const n = 4, h = dt / n; for (let j = 0; j < n; j++) { g.vx += ((g.x - g.px) * 900 - g.vx * 52) * h; g.vy += ((g.y - g.py) * 900 - g.vy * 52) * h; g.px += g.vx * h; g.py += g.vy * h } fly.current.style.transform = `translate3d(${g.px}px,${g.py}px,0) translate(-50%,-50%) rotate(${q ? 0 : Math.max(-14, Math.min(14, g.vx * 0.012))}deg)` }
    }
    const f = m.flip, turn = f < 0 ? 0 : track([[0, 0], [0.5, 58], [0.72, 62], [1.3, 180]], f), lift = f < 0 ? 0 : Math.sin(Math.min(1, f / 1.3) * Math.PI)
    v.draw({ w: m.w, h: m.h, x: m.big.x, y: m.big.y, s: m.big.s, z: lift * 90 * m.big.s, rx: turn + m.tilt.x, ry: m.tilt.y, kind: m.kind, sand: m.grit, note: NOTES[m.note], mix: m.mix[m.note], loud: m.loud, t: m.t, finger: m.finger, fade: 1, grains: s.at })
    if (strip.current && m.seen !== r.at) { // the ticks near the middle stand up
      m.seen = r.at; strip.current.style.transform = `translate3d(${-r.at * GAP}px,0,0)`; const kids = strip.current.children; for (let i = 0; i < kids.length; i++) { const d = i / 5 - r.at; (kids[i].firstChild as HTMLElement).style.transform = `scaleY(${1 + 0.85 * Math.exp(-d * d * 3.2)})` }
      const c = Math.min(NOTES.length - 1, Math.max(0, r.at)), a = Math.min(NOTES.length - 2, Math.floor(c)); if (hz.current) hz.current.textContent = `${Math.round(NOTES[a].hz * (NOTES[a + 1].hz / NOTES[a].hz) ** (c - a))} Hz`
    }
    const l = m.tilt, busy = m.loud || s.falling || s.pouring || m.flip >= 0 || m.after > 0 || r.busy || m.aim || m.press || m.drag?.on || m.queue.length || m.finger[2] > 0.01 || Math.abs(l.x - l.tx) + Math.abs(l.y - l.ty) + Math.abs(l.vx) + Math.abs(l.vy) > 0.03
    m.frame = busy ? requestAnimationFrame(frame) : 0; if (!m.frame) m.then = 0
  }, [keep, m, still, strike])
  const wake = useCallback(() => { if (!m.frame && view.current) m.frame = requestAnimationFrame(frame) }, [frame, m])
  const play = useCallback((which: string, r: Ring) => { m.touched = true; snd.current ??= speaker(); m.phrase.from = -1e9; m.queue = r.hits.map((h, i) => ({ at: m.t + 0.03 + h / 1000, i, ring: r, id: which })); wake() }, [m, wake])
  /** Shows a tone on the plate without changing any alert. */
  const show = useCallback((r: Ring) => {
    m.aim = { note: r.note, mix: r.mix }; m.ruler.go(r.note); m.want = r.kind; m.phrase = { from: -1e9, hits: r.hits }
    if (calm()) { m.kind = m.grit = r.kind; m.ruler.at = r.note; m.note = r.note; m.mix[r.note] = r.mix; m.aim = null; setNote(r.note); still() } else if (m.kind !== r.kind && m.flip < 0) { m.flip = 0; m.after = 0 }
    wake()
  }, [m, still, wake])

  useEffect(() => {
    const n = innerWidth < 700 ? 11000 : 15000, v = view.current = scene(canvas.current!, n); setOk(!!v); if (!v) return
    m.sand = new Sand(n); snd.current = speaker(); snd.current.warm(m.kind, NOTES[m.note].hz, m.mix[m.note])
    const rest = Object.values(RINGS); let idle = 0; const next = () => { const g = rest.shift(); if (!g || !snd.current) return; snd.current.warm(g.kind, NOTES[g.note].hz, g.mix); idle = window.setTimeout(next, 90) }; idle = window.setTimeout(next, 1800) // each tone is worked out ahead, so no tap has to wait for it
    const fit = () => { // measured in the layout, so a transform that is still moving does not count
      const o = root.current!, at = (e: HTMLElement) => { let x = 0, y = 0; for (let q: HTMLElement | null = e; q && q !== o; q = q.offsetParent as HTMLElement | null) { x += q.offsetLeft; y += q.offsetTop } return { x: x + (e.offsetWidth - o.clientWidth) / 2, y: y + (e.offsetHeight - o.clientHeight) / 2, s: e.offsetWidth / SIZE } }; m.w = o.clientWidth; m.h = o.clientHeight; m.big = at(pad.current!); m.seen = -1; wake() }
    fit(); const see = new ResizeObserver(fit); see.observe(root.current!)
    if (calm()) { m.sand.sprinkle(true); still() } else { m.sand.sprinkle(); m.after = 1.02 }
    return () => { clearTimeout(idle); see.disconnect(); cancelAnimationFrame(m.frame); m.frame = 0; v.free(); view.current = null; snd.current?.close(); snd.current = null }
  }, [m, still, wake])
  // the focus ring is only for people who move with the Tab key
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Tab') setFocus(true); if (e.key === 'Escape') setGiving(false) }, away = () => setFocus(false); addEventListener('keydown', key, true); addEventListener('pointerdown', away, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', away, true) } }, [])
  useEffect(() => { if (rings !== RINGS) onChange?.(rings) }, [onChange, rings])

  // alerts
  const alert = useCallback((which: string, done = false) => { const key = ++count.current; setNotes((l) => [{ key, id: which, done }, ...l.filter((n) => n.id !== which)].slice(0, 3)); if (!live.current.off.includes(which)) play(which, live.current.rings[which]); if (!done) setTimeout(() => setNotes((l) => l.filter((n) => n.key !== key)), 5000) }, [play])
  const running = TIMERS.some((t) => timers[t.id].end !== null)
  useEffect(() => { if (!running) return; const tick = () => { const n = Date.now(), over = TIMERS.filter((t) => { const c = live.current.timers[t.id]; return c.end !== null && c.end <= n }); setNow(n); if (over.length) { setTimers((o) => ({ ...o, ...Object.fromEntries(over.map((t) => [t.id, fresh(t.secs!)])) })); over.forEach((t) => alert(t.id, true)) } }; tick(); const h = setInterval(tick, 200); return () => clearInterval(h) }, [alert, running])
  const start = (which: string) => { const n = Date.now(); m.touched = true; snd.current ??= speaker(); setNow(n); setTimers((o) => ({ ...o, [which]: pressTimer(o[which], find(which).secs!, n) })) }

  // the plate
  const hit = (x: number, y: number) => { m.touched = true; m.queue = []; m.aim = null; const p = m.phrase = tap(m.phrase, performance.now()); keep({ hits: p.hits, note: m.note, mix: m.mix[m.note] }); setBeat((b) => ({ i: p.hits.length - 1, n: b.n + 1 })); strike(1, x, y); wake() }
  const on = (e: RP) => { const r = pad.current!.getBoundingClientRect(), q = (v: number) => Math.min(0.99, Math.max(0.01, v)); return [q((e.clientX - r.x) / r.width), q((e.clientY - r.y) / r.height)] }
  const lift = (e: RP) => { if (m.press?.id !== e.pointerId) return; if (m.press.moved) { snd.current?.hold(NOTES[m.note].hz, 0); keep({ mix: m.mix[m.note] }) } m.press = null; wake() }
  const swap = (k: Kind) => { if (k === ring.kind) return; m.touched = true; snd.current ??= speaker(); keep({ kind: k }); show({ ...ring, kind: k }); play(id, { ...ring, kind: k }) }
  const turn = (to: number) => { m.touched = true; m.aim = null; m.ruler.go(to); if (calm()) m.ruler.at = m.ruler.to; wake() }
  const slide = (e: RK) => { const by: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }, to = e.key === 'Home' ? 0 : e.key === 'End' ? NOTES.length - 1 : by[e.key] ? m.ruler.to + by[e.key] : null; if (to === null) return; e.preventDefault(); turn(Math.round(to)) }
  const nudge = (e: RK) => { // from the keyboard, the arrows move the finger that rests on the plate
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); hit(0.5, 0.36); return }
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]; if (!d) return
    e.preventDefault(); m.touched = true; m.aim = null; const q = (v: number) => Math.min(0.97, Math.max(0.03, v)); m.press = { id: -1, x: q(m.finger[0] / SIZE + 0.5 + d[0] * 0.03), y: q(m.finger[1] / SIZE + 0.5 + d[1] * 0.03), moved: true }; if (calm()) { m.mix[m.note] = damp(NOTES[m.note], m.mix[m.note], m.press.x, m.press.y); still() } snd.current ??= speaker(); wake()
  }
  const drop = () => { if (m.press?.id === -1) { m.press = null; snd.current?.hold(NOTES[m.note].hz, 0); keep({ mix: m.mix[m.note] }); wake() } }

  // choosing an alert, and giving its tone away
  const hand = (to: string) => { const next = give(rings, id, to); if (next === rings) { setSaid(to === id ? '' : `${find(to).name} already sounds like this.`); return } setUndo(rings); setRings(next); setSaid(`${find(to).name} now sounds like ${item.name}.`); play(to, next[to]) }
  const choose = (to: string) => { if (giving) { if (to !== id) hand(to); return } setSaid(''); setUndo(null); if (to !== id) { setId(to); live.current.id = to; show(rings[to]) } play(to, rings[to]) }
  const change = (t: Tab) => { if (t === tab) return; setTab(t) }
  const rowAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-row]')?.dataset.row ?? null
  const lay = async (to: string | null) => { // the tile settles into the row it was dropped on, or goes back
    const f = fly.current!, g = m.drag!, end = (to ? root.current!.querySelector(`[data-row="${to}"] .ch-mini`) : chip.current)!.getBoundingClientRect(), x = end.x + end.width / 2, y = end.y + end.height / 2; m.drag = null
    await f.animate([{ transform: `translate3d(${g.px}px,${g.py}px,0) translate(-50%,-50%) rotate(0deg) scale(1)` }, { transform: `translate3d(${x}px,${y}px,0) translate(-50%,-50%) rotate(0deg) scale(${end.width / 56})` }], { duration: calm() ? 1 : 240, easing: 'cubic-bezier(.23,1,.32,1)' }).finished
    setLifted(false); setOver(null); if (to) hand(to)
  }
  const flip = (which: string) => setOff((o) => (o.includes(which) ? o.filter((v) => v !== which) : [...o, which]))
  const mid = ring.hits.at(-1)! / 2, span = Math.min(0.1, 170 / Math.max(1, ring.hits.at(-1)!)), n = ring.hits.length
  const text = said || (giving ? `Pick who else should sound like ${item.name}.` : lifted ? 'Drop it on anything in the list.' : hush ? 'All alerts are silent.' : off.includes(id) ? `${item.name} is silent.` : tab === 'timers' ? 'Press a time to start it. It rings with its own tone.' : 'Tap the plate for a rhythm. Rest a finger on it to change the figure.')
  const rows = useMemo(() => items, [items])
  return (
    <main className="ch-main">
      <section ref={root} className="ch" data-ring={focus || undefined} data-giving={giving || undefined} data-hush={hush || undefined} aria-label="Alert tones">
        <header>
          <div className="ch-now"><AnimatePresence mode="popLayout" initial={false}><motion.h1 key={id} initial={{ opacity: 0, y: quiet ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: quiet ? 0 : -12 }} transition={{ duration: 0.28, ease: OUT }}>{item.name}</motion.h1></AnimatePresence><p>{say(ring)}, {n === 1 ? 'one tap' : `${n} taps`}</p></div>
          <div className="ch-tools"><div className="ch-seg" role="radiogroup" aria-label="Show">{(['apps', 'timers'] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => change(t)} onKeyDown={(e) => { if (!e.key.startsWith('Arrow')) return; e.preventDefault(); const o = t === 'apps' ? 'timers' : 'apps'; change(o); (e.currentTarget.parentElement!.querySelector(`[data-t=${o}]`) as HTMLElement).focus() }} data-t={t}>{tab === t && <motion.i layoutId="ch-tab" transition={{ type: 'spring', duration: 0.38, bounce: 0 }} />}<span>{t === 'apps' ? 'Apps' : 'Timers'}</span></button>)}</div>
            <button type="button" className="ch-sq" aria-pressed={hush} aria-label="Silence all alerts" onClick={() => setHush(!hush)}>{hush ? <BellSlash size={18} weight="fill" /> : <Bell size={18} weight="bold" />}</button></div>
        </header>
        <div className="ch-body">
          <div ref={pad} className="ch-plate" role="button" tabIndex={0} aria-label={`${kindName(ring.kind)} plate for ${item.name}. Tap to strike it. Arrow keys move a finger over it to change the figure.`}
            onPointerDown={(e) => { if (e.button || m.press || m.flip >= 0) return; e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = on(e); m.press = { id: e.pointerId, x, y, moved: false }; hit(x, y) }}
            onPointerMove={(e) => {
              const [x, y] = on(e), p = m.press; if (e.pointerType === 'mouse' && !calm()) { m.tilt.tx = (0.5 - y) * 9; m.tilt.ty = (x - 0.5) * 11 }
              if (p && p.id === e.pointerId) { if (!p.moved && Math.hypot(x - p.x, y - p.y) * m.big.s * SIZE > 7) { p.moved = true; const h = m.phrase.hits; if (h.length > 1) { m.phrase = { from: m.phrase.from, hits: h.slice(0, -1) }; keep({ hits: m.phrase.hits }) } else m.phrase.from = -1e9 } if (p.moved) { p.x = x; p.y = y; if (calm()) { m.mix[m.note] = damp(NOTES[m.note], m.mix[m.note], x, y); still() } } }
              wake()
            }}
            onPointerUp={lift} onPointerCancel={lift} onPointerLeave={() => { m.tilt.tx = m.tilt.ty = 0; wake() }} onKeyDown={nudge} onKeyUp={drop} onBlur={drop} />
          <div className="ch-side">
            <div className="ch-top">
              <div className="ch-read" aria-hidden="true"><span key={note}>{NOTES[note].name}</span><span ref={hz}>659 Hz</span></div>
              <button ref={chip} type="button" className="ch-chip" data-out={lifted || undefined} aria-pressed={giving} aria-label={`Give the tone of ${item.name} to others`}
                onPointerDown={(e) => { if (e.button || m.drag) return; e.currentTarget.setPointerCapture(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); m.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, px: r.x + r.width / 2, py: r.y + r.height / 2, vx: 0, vy: 0, on: false } }}
                onPointerMove={(e) => { const g = m.drag; if (!g || g.id !== e.pointerId) return; g.x = e.clientX; g.y = e.clientY; if (!g.on && Math.hypot(g.x - g.x0, g.y - g.y0) > 5) { g.on = true; setGiving(false); setSaid(''); setLifted(true) } if (g.on) { const o = rowAt(g.x, g.y); if (o !== over) setOver(o === id ? null : o); wake() } }}
                onPointerUp={(e) => { const g = m.drag; if (!g || g.id !== e.pointerId) return; if (g.on) void lay(over); else { m.drag = null } }} onPointerCancel={() => { if (m.drag?.on) void lay(null); else m.drag = null }}
                onClick={(e) => { if (lifted) { e.preventDefault(); return } setSaid(''); setGiving(!giving) }}><Mini ring={ring} size={56} shake={shakes[id]} /></button>
            </div>
            <div className="ch-line"><span>Rhythm</span><div className="ch-beat" aria-hidden="true">{ring.hits.map((h, i) => <i key={i} style={{ transform: `translateX(${(h - mid) * span}px)` }}><b key={beat.i === i ? beat.n : 'x'} data-hit={beat.i === i || undefined} /></i>)}</div><button type="button" className="ch-play" onClick={() => play(id, ring)} aria-label={`Play ${item.name}`}><Play size={15} weight="fill" /></button></div>
            <div className="ch-ruler" role="slider" tabIndex={0} aria-label="Pitch" aria-valuemin={0} aria-valuemax={NOTES.length - 1} aria-valuenow={note} aria-valuetext={`${NOTES[note].name}, ${Math.round(NOTES[note].hz)} hertz`} onKeyDown={slide}
              onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); m.touched = true; m.aim = null; snd.current ??= speaker(); m.queue = []; m.pull = { id: e.pointerId, x: e.clientX, from: m.ruler.at, far: 0 }; m.ruler.held = true; m.ruler.to = m.ruler.at; wake() }}
              onPointerMove={(e) => { const p = m.pull; if (!p || p.id !== e.pointerId) return; p.far = Math.max(p.far, Math.abs(e.clientX - p.x)); m.ruler.drag(p.from - (e.clientX - p.x) / GAP); wake() }}
              onPointerUp={(e) => { const p = m.pull; if (!p || p.id !== e.pointerId) return; m.pull = null; if (p.far < 4) { const r = e.currentTarget.getBoundingClientRect(); m.ruler.held = false; turn(Math.round(m.ruler.at + (e.clientX - r.x - r.width / 2) / GAP)) } else { m.ruler.free(); if (calm()) m.ruler.at = m.ruler.to } wake() }} onPointerCancel={() => { m.pull = null; m.ruler.free(); wake() }}>
              <div ref={strip}>{Array.from({ length: (NOTES.length - 1) * 5 + 1 }, (_, i) => <i key={i} data-note={i % 5 === 0 || undefined} style={{ left: `${(i * GAP) / 5}px` }}><b /></i>)}</div><u />
            </div>
            <div className="ch-seg ch-kinds" role="radiogroup" aria-label="Material">{KINDS.map((k, i) => <button key={k.id} type="button" role="radio" aria-checked={ring.kind === k.id} tabIndex={ring.kind === k.id ? 0 : -1} onClick={() => swap(k.id)} onKeyDown={(e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const t = (i + d + 3) % 3; swap(KINDS[t].id); (e.currentTarget.parentElement!.querySelectorAll('button')[t]).focus() }}>{ring.kind === k.id && <motion.i layoutId="ch-kind" transition={{ type: 'spring', duration: 0.38, bounce: 0 }} />}<span>{k.name}</span></button>)}</div>
          </div>
        </div>
        <div className="ch-list"><AnimatePresence mode="popLayout" initial={false}><motion.ul key={tab} data-tab={tab} initial={{ opacity: 0, x: quiet ? 0 : tab === 'timers' ? 18 : -18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: quiet ? 0 : tab === 'timers' ? -18 : 18 }} transition={{ duration: 0.28, ease: OUT }}>
          {rows.map((i) => { const t = timers[i.id], mute = off.includes(i.id), runs = t?.end != null
            return <li key={i.id} data-row={i.id} data-on={id === i.id || undefined} data-over={over === i.id || undefined} data-off={mute || hush || undefined}>
              <button type="button" className="ch-name" aria-pressed={id === i.id} aria-label={giving && i.id !== id ? `Give it to ${i.name}` : `${i.name}, ${say(rings[i.id])}`} onClick={() => choose(i.id)}><Badge id={i.id} /><span className="ch-what"><span>{i.name}</span><small>{say(rings[i.id])}</small></span><Mini ring={rings[i.id]} shake={shakes[i.id]} /></button>
              {i.secs ? <button type="button" className="ch-time" data-runs={runs || undefined} onClick={() => start(i.id)} aria-label={`${runs ? 'Pause' : 'Start'} ${i.name}, ${clock(left(t, now))} left`}>{runs ? <Pause size={11} weight="fill" /> : <Play size={11} weight="fill" />}{clock(left(t, now))}</button>
                : <button type="button" className="ch-bell" aria-pressed={mute} aria-label={`Silence ${i.name}`} onClick={() => flip(i.id)}>{mute ? <BellSlash size={17} weight="fill" /> : <Bell size={17} weight="bold" />}</button>}
            </li> })}
        </motion.ul></AnimatePresence></div>
        <footer>
          <p role="status"><AnimatePresence mode="popLayout" initial={false}><motion.span key={text} initial={{ opacity: 0, y: quiet ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: quiet ? 0 : -6 }} transition={{ duration: 0.2, ease: OUT }}>{text}</motion.span></AnimatePresence></p>
          {undo && <button type="button" className="ch-quiet" onClick={() => { setRings(undo); setUndo(null); setSaid('Put back.') }}>Undo</button>}
          {giving ? <button type="button" className="ch-go" onClick={() => { setGiving(false); setSaid('') }}><Check size={16} weight="bold" />Done</button> : <button type="button" className="ch-go" onClick={() => alert(id)}>Send a test</button>}
        </footer>
        <canvas ref={canvas} className="ch-gl" aria-hidden="true" />
        {!ok && <p className="ch-no">The plate needs WebGL 2, which this browser has turned off.</p>}
      </section>
      <div ref={fly} className="ch-fly" data-on={lifted || undefined} aria-hidden="true">{lifted && <Mini ring={ring} size={56} />}</div>
      <div className="ch-notes" aria-live="polite"><AnimatePresence>{notes.map((k) => { const i = find(k.id); return <motion.div key={k.key} layout={!quiet} className="ch-note" drag={quiet ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.08, right: 1 }} dragMomentum={false} onDragEnd={(_, d) => { if (d.offset.x > 90 || d.velocity.x > 500) setNotes((l) => l.filter((v) => v.key !== k.key)) }}
        initial={{ opacity: 0, x: 0, y: quiet ? 0 : -28, scale: quiet ? 1 : 0.97 }} animate={{ opacity: 1, x: 0, y: 0, scale: 1 }} exit={{ opacity: 0, x: quiet ? 0 : 60, transition: { duration: 0.18 } }} transition={{ type: 'spring', duration: 0.45, bounce: 0 }}>
        <Badge id={k.id} size={40} /><div><strong>{i.title}</strong><p>{i.text}</p></div><Mini ring={rings[k.id]} shake={shakes[k.id]} size={36} /><button type="button" onClick={() => setNotes((l) => l.filter((v) => v.key !== k.key))} aria-label="Dismiss"><X size={13} weight="bold" /></button></motion.div> })}</AnimatePresence></div>
    </main>
  )
}
