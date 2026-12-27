import { ArrowsInLineVertical, ArrowsOutLineVertical, Briefcase, ChatsCircle, House, Newspaper, Tag } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp } from './logic'
import { still, Swap, useLoop, useWidth } from './lib'
import { tick } from './sound'

const ROW = 64, HEAD = 52, SLATS = 22, BASE = HEAD - 14, LONG = BASE + ROW * 5, PITCH = LONG / SLATS, THIN = (BASE - 2) / SLATS, OUTER = 16
const rows = [
  { name: 'Offers', Icon: Tag, says: ['Winter sale ends tonight', 'You left something behind', 'Two for one on candles'] },
  { name: 'News', Icon: Newspaper, says: ['Snow expected by Friday', 'Rates held for a third month', 'The long read: quiet cities'] },
  { name: 'Group chats', Icon: ChatsCircle, says: ['Dev: who is bringing dessert', 'Ines sent four photos', 'Theo: running late, start without me'] },
  { name: 'Work', Icon: Briefcase, says: ['Contract is back from legal', 'Standup moved to 10:15', 'Priya left two comments'] },
  { name: 'Family', Icon: House, says: ['Mum: call me when you can', 'Leo: made the team!', 'Dad: found your old camera'] },
]
const status = ['Everything gets through', 'Offers can wait', 'Offers and news can wait', 'Only work and family', 'Only family', 'Complete quiet']

const spans = ['1 hour', 'Tonight', 'Until I lift it']
const NODES = 13, SPAN = 172 // the pull cord: points along it, and its length at rest
const until = (i: number, now = new Date()) => { const d = new Date(now); if (i === 0) d.setHours(d.getHours() + 1); else { if (d.getHours() >= 7) d.setDate(d.getDate() + 1); d.setHours(7, 0, 0, 0) } return d }

export function Blind() {
  const win = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), rail = useRef<HTMLDivElement>(null), W = useWidth(win), rope = useRef<SVGSVGElement>(null), acorn = useRef<HTMLButtonElement>(null)
  const [tilt, setTilt] = useState(false), [span, setSpan] = useState(2), [came, setCame] = useState(0)
  const [cover, setCover] = useState(2), [msg, setMsg] = useState([0, 0, 0, 0, 0]), [n, setN] = useState([2, 1, 0, 0, 0])
  const q = useRef({ y: BASE + ROW * 2, v: 0, to: 2, drag: null as null | { at: number }, px: -1, py: 0, gx: 0, gy: 0, open: 0, vo: 0, over: false, knocks: [] as { y: number; x: number; t: number }[], W: 0, tilt: 0, slats: Array(SLATS).fill(0) as number[],
    cord: { x: Array(NODES).fill(0) as number[], y: Array.from({ length: NODES }, (_, i) => (i * SPAN) / (NODES - 1)), ox: Array(NODES).fill(0) as number[], oy: Array.from({ length: NODES }, (_, i) => (i * SPAN) / (NODES - 1)), long: SPAN, hold: null as null | { x: number; y: number; from: number; sx: number; sy: number; moved: boolean }, still: 0 } })
  q.current.W = W

  const fresh = useRef(0), keep = useRef(3)
  // a hanging cord: points that remember where they were, held to equal lengths
  const cordStep = (dt: number) => {
    const s = q.current, c = s.cord; if (!rope.current?.clientWidth) return false
    const want = c.hold ? SPAN + clamp(c.hold.y - SPAN, 0, 130) : SPAN; c.long += (want - c.long) * (1 - Math.exp(-dt * (c.hold ? 40 : 9)))
    const part = c.long / (NODES - 1), steps = 2, h = dt / steps; let stir = 0
    for (let k = 0; k < steps; k++) {
      for (let i = 1; i < NODES; i++) { const vx = (c.x[i] - c.ox[i]) * 0.992, vy = (c.y[i] - c.oy[i]) * 0.992; stir = Math.max(stir, Math.abs(vx)); c.ox[i] = c.x[i]; c.oy[i] = c.y[i]; c.x[i] += vx + s.v * 0.00009 * (i / NODES); c.y[i] += vy + 1900 * h * h }
      for (let r = 0; r < 14; r++) {
        if (c.hold) { const n = NODES - 1, d = Math.hypot(c.hold.x, c.hold.y) || 1, l = Math.min(1, c.long / d); c.x[n] = c.hold.x * l; c.y[n] = c.hold.y * l }
        c.x[0] = 0; c.y[0] = 0
        for (let i = 1; i < NODES; i++) { const dx = c.x[i] - c.x[i - 1], dy = c.y[i] - c.y[i - 1], d = Math.hypot(dx, dy) || 1, f = ((d - part) / d) * (i === 1 ? 1 : 0.5); c.x[i] -= dx * f; c.y[i] -= dy * f; if (i > 1) { c.x[i - 1] += dx * f; c.y[i - 1] += dy * f } }
      }
    }
    let d = 'M40 0'; for (let i = 1; i < NODES - 1; i++) d += `Q${40 + c.x[i]} ${c.y[i]} ${40 + (c.x[i] + c.x[i + 1]) / 2} ${(c.y[i] + c.y[i + 1]) / 2}`
    const n = NODES - 1; d += `L${40 + c.x[n]} ${c.y[n]}`; rope.current.querySelectorAll('path').forEach((p) => p.setAttribute('d', d))
    acorn.current!.style.transform = `translate(${c.x[n]}px,${c.y[n]}px) rotate(${-Math.atan2(c.x[n] - c.x[n - 1], c.y[n] - c.y[n - 1])}rad)`
    c.still = stir < 0.006 && Math.abs(c.long - SPAN) < 0.2 && !c.hold ? c.still + 1 : 0
    return c.still < 12
  }

  const wake = useLoop((dt, now) => {
    const s = q.current, c = canvas.current; if (!c || !s.W) return false
    if (!s.drag) { const to = BASE + ROW * s.to; if (still()) { s.y = to; s.v = 0 } else { s.v += ((to - s.y) * 210 - s.v * 25) * dt; s.y += s.v * dt } }
    const want = s.over && !s.drag && s.py < s.y - 6 ? 1 : 0; s.vo += ((want - s.open) * 260 - s.vo * 26) * dt; s.open += s.vo * dt
    // the tilt travels down the ladder, each slat following the one above
    let turning = false
    for (let i = 0; i < SLATS; i++) { const to = i ? s.slats[i - 1] : s.tilt; s.slats[i] += (to - s.slats[i]) * (1 - Math.exp(-dt * (i ? 62 : 15))); if (Math.abs(s.tilt - s.slats[i]) > 0.004) turning = true }
    const swaying = cordStep(dt)
    s.knocks = s.knocks.filter((k) => now - k.t < 1100)
    // the gap settles on a message, never between two
    if (s.over) { const row = clamp(Math.floor((s.py - HEAD) / ROW), 0, Math.max(0, s.to - 1)), to = HEAD + ROW * row + ROW / 2; s.gy += (to - s.gy) * (s.open < 0.05 ? 1 : 1 - Math.exp(-dt * 13)); s.gx += (s.px - s.gx) * (s.open < 0.05 ? 1 : 1 - Math.exp(-dt * 20)) }
    rail.current!.style.transform = `translateY(${s.y}px)`

    const dpr = Math.min(2, devicePixelRatio), w = s.W + OUTER * 2, h = LONG + 60
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = `${w}px`; c.style.height = `${h}px` }
    const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h)
    const L = OUTER - 4, R = w - OUTER + 4, px = s.gx + OUTER, py = s.gy
    // a slat's edge bows away from the finger, and shivers when something knocks behind it
    const bow = (x: number, y: number) => {
      const dy = y - py; let o = s.open * 40 * (dy < 0 ? -1 : 1) * Math.exp(-(((x - px) / 135) ** 2)) * Math.exp(-Math.abs(dy) / 27)
      for (const k of s.knocks) { const t = (now - k.t) / 1000; o += Math.sin(t * 34 - Math.abs(x - k.x) * 0.05) * 3.4 * Math.exp(-t * 4.6) * Math.exp(-(((y - k.y) / 26) ** 2)) * Math.exp(-(((x - k.x) / 120) ** 2)) }
      return Math.min(o, Math.max(0, s.y + 6 - y)) // the lowest slats tuck behind the rail, never past it
    }
    for (let i = 0; i < SLATS; i++) {
      const rest = Math.min(i * PITCH, s.y - (SLATS - i) * THIN), next = Math.min((i + 1) * PITCH, s.y - (SLATS - i - 1) * THIN), hang = next - rest, free = clamp((hang - THIN) / (PITCH - THIN), 0, 1), t = s.slats[i] * free, tall = (hang + 0.4 + 2.1 * free) * (1 - 0.8 * t), top = rest + hang * 0.4 * t, mid = top + hang / 2
      const near = s.open * Math.exp(-Math.abs(mid - py) / 40)
      const grad = g.createLinearGradient(0, top, 0, top + tall)
      grad.addColorStop(0, '#bb7a4a'); grad.addColorStop(0.1, '#8f4e28'); grad.addColorStop(0.55, '#733a19'); grad.addColorStop(1, '#451f0d')
      g.beginPath()
      const step = near > 0.02 || s.knocks.length ? 7 : R - L
      for (let x = L; x < R + step; x += step) { const X = Math.min(x, R); g.lineTo(X, top + bow(X, mid)) }
      for (let x = R; x > L - step; x -= step) { const X = Math.max(x, L); g.lineTo(X, top + tall + bow(X, mid) * 0.98) }
      g.closePath(); g.fillStyle = grad
      if (hang > THIN + 1) { g.shadowColor = 'rgba(30,12,2,.4)'; g.shadowBlur = 4 * dpr; g.shadowOffsetY = 1.5 * dpr }
      g.fill(); g.shadowColor = 'transparent'
      // where it bends, lay the shading down in strips so the light bends too
      if (step < 20) for (let x = L; x < R; x += 2) { const o = bow(x + 1, mid); if (Math.abs(o) > 0.2) { g.setTransform(dpr, 0, 0, dpr, 0, o * dpr); g.fillRect(x, top, Math.min(2.4, R - x), tall) } }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    // the ladder cords
    for (const x of [L + (R - L) * 0.17, L + (R - L) * 0.83]) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x, s.y); g.strokeStyle = 'rgba(40,16,4,.45)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#e6c18d'; g.lineWidth = 1.4; g.stroke() }
    return turning || swaying || !!s.drag || s.over || s.open > 0.004 || s.knocks.length > 0 || Math.abs(s.v) > 0.05 || Math.abs(BASE + ROW * s.to - s.y) > 0.05
  })
  useEffect(() => { if (W) wake() }, [W, wake])

  // messages keep arriving; the ones behind the blind only knock
  const state = useRef({ cover, turn: 0 }); state.current.cover = cover
  useEffect(() => {
    const id = setInterval(() => {
      if (document.hidden) return
      const order = [2, 0, 3, 1, 4, 0, 2, 1], r = order[state.current.turn++ % order.length]
      setMsg((m) => m.map((x, i) => (i === r ? x + 1 : x))); setN((m) => m.map((x, i) => (i === r ? Math.min(99, x + 1) : x)))
      if (r < state.current.cover) { fresh.current++; q.current.knocks.push({ y: HEAD + ROW * r + ROW / 2, x: 80 + Math.random() * 220, t: performance.now() }); wake() }
    }, 2600)
    return () => clearInterval(id)
  }, [wake])

  const set = (v: number) => { const c = clamp(v, 0, 5); if (c !== q.current.to) { if (!c) { setCame(fresh.current); fresh.current = 0; setTilt(false); q.current.tilt = 0 } else if (!q.current.to) { fresh.current = 0; setCame(0) } if (c && !q.current.cord.hold) keep.current = c; q.current.to = c; setCover(c); tick(c ? 640 - c * 50 : 900, 0.07, 0.025) } wake() }
  const local = (e: PointerEvent) => { const r = win.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const down = (e: PointerEvent) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); q.current.drag = { at: local(e).y - q.current.y }; wake() }
  const move = (e: PointerEvent) => {
    const s = q.current; if (!s.drag) return
    const raw = local(e).y - s.drag.at, lo = BASE, hi = LONG, y = clamp(raw, lo, hi), was = s.y
    s.y = y + (raw > hi ? 10 * (1 - Math.exp(-(raw - hi) / 40)) : 0); s.v = (s.y - was) * 12; set(Math.round((y - lo) / ROW))
  }
  const up = () => { q.current.drag = null; wake() }
  // pull the cord down and the blind climbs; a tap sends it all the way
  const cordDown = (e: PointerEvent) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const c = q.current.cord, n = NODES - 1; c.hold = { x: c.x[n], y: c.y[n], from: q.current.y, sx: e.clientX - c.x[n], sy: e.clientY - c.y[n], moved: false }; tick(1500, 0.04); wake() }
  const cordMove = (e: PointerEvent) => {
    const s = q.current, h = s.cord.hold; if (!h) return
    h.x = e.clientX - h.sx; h.y = e.clientY - h.sy; if (Math.hypot(h.x, h.y - SPAN) > 8) h.moved = true
    const pulled = clamp(h.y - SPAN, 0, 130); if (pulled > 4 || s.drag) { s.drag = { at: 0 }; const y = clamp(h.from - pulled * 2.7, BASE, LONG); s.v = (y - s.y) * 12; s.y = y; set(Math.round((y - BASE) / ROW)) }
  }
  const cordUp = () => { const s = q.current, h = s.cord.hold; if (!h) return; s.cord.hold = null; s.drag = null; if (!h.moved) set(s.to ? 0 : keep.current); wake() }
  const turn = () => { const v = !tilt; setTilt(v); q.current.tilt = v ? 1 : 0; tick(v ? 1900 : 1100, 0.05, 0.04); wake() }

  // when the time is up the blind lifts by itself
  const [ends, setEnds] = useState<Date | null>(null)
  const last = useRef(set); last.current = set
  useEffect(() => { if (!cover || span === 2) { setEnds(null); return } const d = until(span); setEnds(d); const id = setTimeout(() => last.current(0), d.getTime() - Date.now()); return () => clearTimeout(id) }, [span, cover > 0])
  const clock = ends?.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  const key = (e: KeyboardEvent) => { const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); set(q.current.to + by) } }
  const peek = (e: PointerEvent) => { const p = local(e); Object.assign(q.current, { px: p.x, py: p.y, over: true }); wake() }
  const leave = () => { q.current.over = false; wake() }

  const held = n.slice(0, cover).reduce((a, b) => a + b, 0)
  return (
    <div className="qu">
      <div className="qu-win" ref={win}>
        {rows.map(({ name, Icon, says }, i) => (
          <button className="qu-row" key={name} aria-hidden={i < cover} tabIndex={i < cover ? -1 : 0} onClick={() => { if (n[i]) { setN((m) => m.map((x, j) => (j === i ? 0 : x))); tick(1700, 0.05) } }}>
            <motion.span key={i < cover ? 'x' : msg[i]} className="qu-ic" initial={{ rotate: 0 }} animate={i < cover || !msg[i] ? {} : { rotate: [0, -14, 11, -6, 0] }} transition={{ duration: 0.5 }}><Icon size={22} weight={n[i] && i >= cover ? 'fill' : 'regular'} /></motion.span>
            <span className="qu-t"><b>{name}</b><Swap id={String(msg[i])}>{says[msg[i] % says.length]}</Swap></span>
            <AnimatePresence>{n[i] > 0 && i >= cover && <motion.span className="qu-n" initial={{ scale: 0 }} animate={{ scale: 1, transition: { delay: 0.12, type: 'spring', duration: 0.5, bounce: 0.4 } }} exit={{ scale: 0 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.25 }}><motion.span key={n[i]} initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2 }}>{n[i]}</motion.span></motion.span>}</AnimatePresence>
          </button>
        ))}
        <canvas ref={canvas} aria-hidden="true" />
        <div className="qu-peek" style={{ height: BASE + ROW * cover }} onPointerEnter={peek} onPointerDown={peek} onPointerMove={peek} onPointerLeave={leave} onPointerCancel={leave} />
        <div className="qu-head" />
        <svg className="qu-rope" ref={rope} aria-hidden="true"><path stroke="rgb(40 16 4/.3)" strokeWidth="4" transform="translate(1 1.5)" /><path stroke="#c79a62" strokeWidth="3" /><path stroke="#f0d6a8" strokeWidth="3" strokeDasharray="2 3" /></svg>
        <button className="qu-acorn" ref={acorn} aria-label={cover ? 'Raise the blind' : 'Lower the blind'} onPointerDown={cordDown} onPointerMove={cordMove} onPointerUp={cordUp} onPointerCancel={cordUp} onClick={(e) => { if (e.detail === 0) { set(q.current.to ? 0 : keep.current); wake() } }}><i /></button>
        <div className="qu-rail" ref={rail} role="slider" tabIndex={0} aria-label="Blind" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={5} aria-valuenow={cover} aria-valuetext={status[cover]} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} />
      </div>
      <div className="foot">
        <Swap id={`${cover}${came > 0}`}>{!cover && came ? `${came} came in while it was down` : status[cover]}</Swap>
        <Swap id={cover && held ? 'h' : n.some(Boolean) && !cover ? 'r' : ''}>{cover && held ? <span className="qu-held">{held} waiting</span> : n.some(Boolean) && !cover ? <button className="quiet" onClick={() => { setN([0, 0, 0, 0, 0]); setCame(0); tick(1500, 0.06) }}>Mark all read</button> : null}</Swap>
      </div>
      <motion.div className="qu-more" initial={false} animate={cover ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }} transition={{ duration: 0.28 }} inert={!cover}>
        <div className="qu-spans" role="radiogroup" aria-label="How long">
          {spans.map((s, i) => <button key={s} role="radio" aria-checked={i === span} onClick={() => { setSpan(i); tick(1600, 0.04) }}>{i === span && <motion.i layoutId="span" transition={{ type: 'spring', duration: 0.45, bounce: 0.15 }} />}<span>{s}</span></button>)}
        </div>
        <button className="quiet qu-tilt" aria-pressed={tilt} onClick={turn}>{tilt ? <ArrowsInLineVertical size={18} /> : <ArrowsOutLineVertical size={18} />}<Swap id={String(tilt)}>{tilt ? 'Close slats' : 'Open slats'}</Swap></button>
      </motion.div>
      <p className="qu-until" role="status"><Swap id={cover && clock ? clock : ''}>{cover && clock ? `Lifts by itself at ${clock}` : ''}</Swap></p>
    </div>
  )
}
