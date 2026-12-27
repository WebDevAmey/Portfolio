import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { clamp, dayAt, DAYS, isTaken, LEAD, price, rate, reach, spot, TAKEN } from './logic'
import { Roll, settle, still, Swap, useLoop, useWidth } from './lib'
import { tick } from './sound'
import { Tag } from './Tag'

export type Room = { name: string; c: string; pale: string; extra: number; meal: string }
const rooms: Room[] = [
  { name: 'Attic', c: '#5c1f4a', pale: '#c98bb4', extra: 0, meal: 'Bread, honey and coffee' },
  { name: 'Harbour', c: '#1f3a6e', pale: '#8fa9dc', extra: 40, meal: 'Smoked fish and rye' },
  { name: 'Garden', c: '#15523f', pale: '#83bfa6', extra: 70, meal: 'Eggs and garden herbs' },
]
const PER = 4, week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], name = (d: number) => week[(d - 1 + LEAD) % 7]
const count = (n: number) => `${n} ${n === 1 ? 'night' : 'nights'}`

export function Stay() {
  const grid = useRef<HTMLDivElement>(null), W = useWidth(grid), cw = W / 7, ch = W && W < 420 ? 56 : 64
  const at = (p: number) => { const s = spot(p); return { x: s.x * cw, y: s.row * ch + 47 } }
  const reel = useMotionValue(0), wind = useRef(0)
  const [range, setRange] = useState<[number, number] | null>([5, 8]), [ends, setEnds] = useState([5, 8]), [mode, setMode] = useState<'pick' | 'sewing' | 'kept'>('pick'), [pull, setPull] = useState(0), [tag, setTag] = useState(false), [room, setRoom] = useState(0), [focus, setFocus] = useState(5), [begun, setBegun] = useState<number | null>(null)
  const tip = useMotionValue(8), drag = useRef<{ from: number; p: number } | null>(null), last = useRef(ends)
  const lay = (from: number, p: number) => {
    const q = Math.round(p * PER) / PER, e = from <= q ? [from, q] : [q, from]
    if (e[0] !== last.current[0] || e[1] !== last.current[1]) { wind.current += (e[1] - e[0] - last.current[1] + last.current[0]) * 34; animate(reel, wind.current, { type: 'spring', duration: 0.5, bounce: 0.1 }); last.current = e; setEnds(e); tick(2300 + (q % 1) * 500, 0.03, 0.01) }
  }
  const anchor = useRef(5)
  // numbers lift gently under the pointer, and show that night's price
  const [over, setOver] = useState(0), lifts = useRef<number[]>(Array(DAYS + 1).fill(0)), hand = useRef<{ x: number; y: number } | null>(null)
  const ripple = useLoop((dt) => {
    let busy = !!hand.current
    grid.current?.querySelectorAll<HTMLElement>('.st-day').forEach((el, i) => {
      const s = spot(i + 1), h = hand.current, want = h && !still() ? Math.exp(-(((h.x - s.x * cw) / 62) ** 2) - ((h.y - s.row * ch - 24) / 54) ** 2) : 0
      const v = (lifts.current[i] += (want - lifts.current[i]) * Math.min(1, dt * 13)); if (v > 0.003) busy = true
      el.style.transform = v > 0.003 ? `translateY(${-v * 5}px) scale(${1 + v * 0.16})` : ''
    })
    return busy
  })
  const late = useRef(0)
  useEffect(() => () => clearTimeout(late.current), [])
  useMotionValueEvent(tip, 'change', (p) => lay(anchor.current, p))

  // the needle trails the pointer, with slack thread behind it
  const needle = useRef<SVGGElement>(null), loose = useRef<SVGPathElement>(null), n = useRef({ x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, a: 0, on: 0, show: false })
  const wake = useLoop((dt) => {
    const s = n.current; s.on += ((s.show ? 1 : 0) - s.on) * Math.min(1, dt * 14)
    s.vx += ((s.tx - s.x) * 420 - s.vx * 34) * dt; s.vy += ((s.ty - s.y) * 420 - s.vy * 34) * dt; s.x += s.vx * dt; s.y += s.vy * dt
    if (Math.hypot(s.vx, s.vy) > 40) { const want = Math.atan2(s.vy, s.vx), by = Math.atan2(Math.sin(want - s.a), Math.cos(want - s.a)); s.a += by * Math.min(1, dt * 9) }
    const e = last.current, end = at(anchor.current === e[0] ? e[1] : e[0]), eye = { x: s.x - Math.cos(s.a) * 44, y: s.y - Math.sin(s.a) * 44 }, far = Math.hypot(eye.x - end.x, eye.y - end.y), sag = Math.max(6, 46 - far * 0.35)
    needle.current?.setAttribute('transform', `translate(${s.x} ${s.y}) rotate(${(s.a * 180) / Math.PI})`); if (needle.current) needle.current.style.opacity = String(s.on)
    if (loose.current) { loose.current.setAttribute('d', `M${end.x} ${end.y}C${end.x + (eye.x - end.x) * 0.3} ${end.y + sag} ${eye.x - Math.cos(s.a) * 24} ${eye.y - Math.sin(s.a) * 24 + sag * 0.5} ${eye.x} ${eye.y}`); loose.current.style.opacity = String(s.on) }
    return s.show || s.on > 0.01
  })

  const local = (e: PointerEvent) => { const r = grid.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x, y, p: dayAt(x / cw, clamp(Math.floor(y / ch), 0, 4)) } }
  const down = (e: PointerEvent) => {
    if (e.button || mode === 'kept') return
    const { x, y, p } = local(e), d = Math.round(p); if (isTaken(d)) { tick(300, 0.05); return }
    grid.current!.setPointerCapture(e.pointerId); tip.stop()
    // picking up either end adjusts the stay; anywhere else starts a new one
    const from = range && d === range[1] ? range[0] : range && d === range[0] ? range[1] : d
    anchor.current = from; drag.current = { from, p }; setMode('sewing'); setBegun(null); setFocus(d)
    Object.assign(n.current, { x: x - 6, y, tx: x, ty: y, vx: 0, vy: 0, a: 0, show: true }); wake(); tip.set(reach(from, from === d ? d : p)); lay(from, tip.get())
  }
  const move = (e: PointerEvent) => { const d = drag.current, { x, y, p } = local(e); if (e.pointerType === 'mouse' || d) { hand.current = { x, y }; ripple() } setOver(d ? 0 : Math.round(p)); if (!d) return; n.current.tx = x; n.current.ty = y; d.p = reach(d.from, p); tip.set(d.p) }
  const up = () => {
    const d = drag.current; if (!d) return
    drag.current = null; n.current.show = false; hand.current = null
    let to = Math.round(tip.get()); if (to === d.from) to = d.from === TAKEN[0] || d.from === DAYS ? d.from - 1 : d.from + 1
    finish(d.from, to)
  }
  const finish = (from: number, to: number) => { anchor.current = from; setRange(from < to ? [from, to] : [to, from]); setMode('pick'); animate(tip, to, still() ? { duration: 0 } : settle) }
  const keep = () => { setMode('kept'); setPull((v) => v + 1); setOver(0); hand.current = null; tick(700, 0.08, 0.03); late.current = window.setTimeout(() => setTag(true), still() ? 0 : 620) }
  const back = () => { clearTimeout(late.current); setTag(false); setMode('pick') }
  const choose = (i: number) => { if (i === room) return; setRoom(i); wind.current += 40; animate(reel, wind.current, { type: 'spring', duration: 0.8, bounce: 0.1 }); tick(1300 + i * 200, 0.06); setPull((v) => v + 1) }
  const unpick = () => { if (!range) return; setTag(false); anchor.current = range[0]; tip.set(range[1]); setMode('pick'); const from = range[0]; setRange(null); animate(tip, from, still() ? { duration: 0 } : { duration: Math.min(1.1, 0.25 + (range[1] - from) * 0.1), ease: [0.5, 0, 0.3, 1] }) }

  const key = (d: number) => (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (by) { e.preventDefault(); const t = clamp(d + by, 1, DAYS); setFocus(t); (grid.current!.querySelector(`[data-day="${t}"]`) as HTMLElement).focus(); if (begun) { const p = reach(begun, t); anchor.current = begun; animate(tip, p, settle) } }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); if (mode === 'kept' || isTaken(d)) return
      if (begun === null) { setBegun(d); setRange(null); anchor.current = d; tip.jump(d); lay(d, d) } else { const t = reach(begun, d); if (t !== begun) { finish(begun, t); setBegun(null) } }
    }
  }

  const shown = range ?? (ends[1] > ends[0] ? [Math.round(ends[0]), Math.round(ends[1])] : null), nights = shown ? shown[1] - shown[0] : 0
  const live = mode === 'sewing' ? [Math.round(ends[0]), Math.round(ends[1])] : shown, ln = live ? live[1] - live[0] : nights, has = ln > 0 && (range || mode === 'sewing')
  const stitch = (i: number) => { const trim = 4.4 / cw, a = at(i / PER + trim), b = at((i + 1) / PER - trim); return { a, b } }
  const mine: number[] = []; for (let i = Math.round(ends[0] * PER); i < Math.round(ends[1] * PER); i++) mine.push(i)
  const others: number[] = []; for (let i = TAKEN[0] * PER; i < TAKEN[1] * PER; i++) others.push(i)
  const mid = mine.length ? (mine[0] + mine[mine.length - 1]) / 2 : 0

  const pick = rooms[room], sum = live ? `$${price(live[0], live[1], pick.extra).toLocaleString('en-US')}` : ''
  const free = over > 0 && !isTaken(over) && !(ends[1] > ends[0] && over >= ends[0] && over <= ends[1]) && mode === 'pick'
  return (
    <div className="st" style={{ '--th': pick.c, '--pale': pick.pale } as React.CSSProperties}>
     <motion.div className="st-cal" inert={tag} initial={false} animate={tag ? { opacity: 0, scale: 0.94, y: 26 } : { opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', duration: 0.6, bounce: 0 }}>
      <header className="st-top"><h2 id="st-t">January <span>2027</span></h2>
        <div className="st-spools" role="radiogroup" aria-label="Room"><Swap id={pick.name}>{pick.name} room</Swap>
          {rooms.map((r, i) => <Spool key={r.name} room={r} on={i === room} reel={reel} onPick={() => choose(i)} />)}</div>
      </header>
      <div className="st-week" aria-hidden="true">{week.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="st-grid" ref={grid} role="group" aria-labelledby="st-t" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { hand.current = null; setOver(0) }} style={{ cursor: mode === 'kept' ? 'default' : undefined }}>
        {Array.from({ length: LEAD }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: DAYS }, (_, i) => i + 1).map((d) => (
          <button key={d} data-day={d} className="st-day" data-we={rate(d) > 260} tabIndex={d === focus ? 0 : -1} data-in={!!ends && d >= ends[0] && d <= ends[1] && ends[1] > ends[0]} data-off={isTaken(d)} aria-disabled={isTaken(d)} aria-pressed={!!range && d >= range[0] && d <= range[1]} aria-label={`${name(d)} ${d} January${isTaken(d) ? ', booked' : ''}`} onKeyDown={key(d)}><span>{d}</span></button>
        ))}
        {cw > 0 && <svg aria-hidden="true">
          {others.map((i) => { const { a, b } = stitch(i); return <line key={i} className="st-other" x1={a.x} y1={a.y} x2={b.x} y2={b.y} /> })}
          <text className="st-cost" x={at(over || 1).x} y={at(over || 1).y + 3} textAnchor="middle" style={{ opacity: free ? 1 : 0 }}>${rate(over || 1) + pick.extra}</text>
          <AnimatePresence initial={false}>
            {mine.map((i) => { const { a, b } = stitch(i), far = Math.abs(i - mid); return (
              <motion.g key={i} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.2 }}>
                <motion.g key={pull} animate={pull ? { y: [0, -5, 1.5, 0] } : {}} transition={{ duration: 0.5, delay: far * 0.018, ease: 'easeOut' }}>
                  <line x1={a.x} y1={a.y + 2} x2={b.x} y2={b.y + 2} stroke="rgb(20 10 25/.2)" strokeWidth={5} strokeLinecap="round" />
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--th)" strokeWidth={5} strokeLinecap="round" style={{ transition: `stroke .3s ${(i - (mine[0] ?? 0)) * 22}ms` }} />
                  {[0.15, 0.4, 0.65, 0.9].map((t) => <line key={t} x1={a.x + (b.x - a.x) * t - 1.3} y1={a.y + 1.7} x2={a.x + (b.x - a.x) * t + 1.3} y2={a.y - 1.7} stroke="var(--pale)" strokeWidth={1} strokeLinecap="round" />)}
                </motion.g>
              </motion.g>) })}
          </AnimatePresence>
          {ends[1] > ends[0] && ends.map((p, i) => { const k = at(p); return (
            <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: mode === 'sewing' && p !== anchor.current ? 0 : 1, scale: mode === 'sewing' && p !== anchor.current ? 0.4 : 1 }} transition={{ duration: 0.22 }}>
              <g transform={`translate(${k.x} ${k.y}) scale(${i ? 1 : -1} 1)`}>
                <path d="M2 1c7-1 9 4 8 9M2 0c8-4 13-2 15 2" fill="none" stroke="var(--th)" strokeWidth={2.4} strokeLinecap="round" />
                <circle r={7} cy={1.5} fill="rgb(20 10 25/.2)" /><circle r={6.5} fill="var(--th)" /><path d="M-3.5 2.5 2.5-3.5M-1 4 4-1" stroke="var(--pale)" strokeWidth={1.2} strokeLinecap="round" />
              </g>
            </motion.g>) })}
          <path ref={loose} fill="none" stroke="var(--th)" strokeWidth={2.2} strokeLinecap="round" style={{ opacity: 0 }} />
          <g ref={needle} style={{ opacity: 0 }}>
            <defs><linearGradient id="st-steel" x2="0" y2="1"><stop stopColor="#fff" /><stop offset=".45" stopColor="#aeb3b8" /><stop offset="1" stopColor="#4c5156" /></linearGradient></defs>
            <path d="M0 5-20 7.4-48 8.6a2 2 0 0 1 0-1L-20 6.6Z" fill="rgb(0 0 0/.16)" />
            <path d="M0 0C-12-1.4-30-2.6-46-2.6a2.6 2.6 0 0 0 0 5.2C-30 2.6-12 1.4 0 0Z" fill="url(#st-steel)" stroke="#5b6065" strokeWidth={0.4} /><path d="M-46 0h7" stroke="#2b2e31" strokeWidth={1.6} strokeLinecap="round" />
          </g>
        </svg>}
      </div>
      <div className="foot">
        <Swap id={has ? 'pick' : 'none'}>
          {has && live ? <p><b><Roll>{count(ln)}</Roll></b><span>{name(live[0])} {live[0]} to {name(live[1])} {live[1]} January</span></p> : <p><b>Choose your nights</b><span>Drag from arrival to departure</span></p>}
        </Swap>
        <Swap id={has ? 'go' : ''}>
          {has && live ? <><button className="quiet" onClick={unpick} disabled={mode !== 'pick'}>Unpick</button><button className="btn" onClick={keep} disabled={mode !== 'pick'} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Reserve <span className="st-for">for</span> <Roll>{sum}</Roll></button></> : null}
        </Swap>
      </div>
     </motion.div>
     <AnimatePresence>
      {tag && live && (
        <motion.div className="st-tag" key="tag" initial={{ y: -640 }} animate={{ y: 0 }} exit={{ y: -760, transition: { duration: 0.45, ease: [0.5, 0, 0.8, 0.4] } }} transition={{ type: 'spring', duration: 1.1, bounce: 0.22 }}>
          <Tag room={pick} nights={count(ln)} total={sum} dates={`${name(live[0])} ${live[0]} to ${name(live[1])} ${live[1]} January`} />
        </motion.div>
      )}
     </AnimatePresence>
     <AnimatePresence>
      {tag && <motion.div key="act" className="st-act" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.8, duration: 0.35 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}><button className="quiet" onClick={back}>Change dates</button><button className="btn" onClick={unpick}>Book another</button></motion.div>}
     </AnimatePresence>
    </div>
  )
}

function Spool({ room, on, reel, onPick }: { room: Room; on: boolean; reel: ReturnType<typeof useMotionValue<number>>; onPick: () => void }) {
  const y = useTransform(reel, (v) => (on ? ((v % 6) + 6) % 6 : 0)), id = `sp-${room.name}`
  return (
    <button role="radio" aria-checked={on} aria-label={`${room.name} room${room.extra ? `, $${room.extra} more a night` : ''}`} className="st-spool" data-on={on} onClick={onPick}>
      <svg width="34" height="42" viewBox="0 0 34 42" aria-hidden="true">
        <defs><linearGradient id={`${id}-t`}><stop stopColor="#000" stopOpacity=".45" /><stop offset=".3" stopColor="#fff" stopOpacity=".28" /><stop offset=".55" stopOpacity="0" /><stop offset="1" stopOpacity=".5" /></linearGradient><linearGradient id={`${id}-w`}><stop stopColor="#8a5a2c" /><stop offset=".3" stopColor="#e8c592" /><stop offset="1" stopColor="#7a4a20" /></linearGradient><clipPath id={`${id}-c`}><path d="M6 8q2.5 13 0 26h22q-2.500-13 0-26Z" /></clipPath></defs>
        <g clipPath={`url(#${id}-c)`}><rect x="4" y="6" width="26" height="30" fill={room.c} /><motion.g style={{ y }} stroke={room.pale} strokeOpacity=".5" strokeWidth="1">{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M3 ${i * 3 - 4}l28 3`} />)}</motion.g><rect x="4" y="6" width="26" height="30" fill={`url(#${id}-t)`} /></g>
        <rect x="3" y="2" width="28" height="6.500" rx="2" fill={`url(#${id}-w)`} /><rect x="3" y="33.500" width="28" height="6.500" rx="2" fill={`url(#${id}-w)`} /><path d="M4.500 3.200h25M4.500 34.700h25" stroke="#fff" strokeOpacity=".4" strokeWidth=".8" />
      </svg>
    </button>
  )
}
