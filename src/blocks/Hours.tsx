import { CalendarCheck, X } from '@phosphor-icons/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { clock, comingWeek, days, HOURS, longDays, monday, OPEN, people, slot, waits } from './data'
import { Act, blend, buzz, calm, Card, clamp, css, Goo, Num, ramp, rgb, smooth, Spring, Swap, Tick, Toggle, useLoop, useTask } from './kit'

const heat = ['#ffc2dc', '#f5388f', '#a30a5e'].map(rgb), empty = rgb('#f0f1f3')
type Booking = { week: number; d: number; i: number }
type Flight = { ax: number; ay: number; bx: number; by: number; t: number; back: boolean }
const same = (a: Booking, b: Booking) => a.week === b.week && a.d === b.d && a.i === b.i
const FLY = 0.78, TAIL = 6

/** When a place is busy, and a table in it. Quiet hours are loose drops, busy ones run together. A booking leaves the chart as a drop and is kept in the calendar. */
export function Hours() {
  const id = useId().replace(/\W/g, ''), today = useMemo(() => new Date(), []), from = monday(today), t0 = (today.getDay() + 6) % 7
  const [view, setView] = useState<'people' | 'wait'>('people'), [over, setOver] = useState<null | [number, number]>(null), [kept, setKept] = useState<Booking[]>([]), [busy, run] = useTask(1000)
  const [pick, setPick] = useState<Booking>(() => { const d = t0, i = clamp(today.getHours() + 1 - OPEN, 0, HOURS - 1); return { d, i, week: comingWeek(today, 0, d, i) } })
  const [d, i] = over ?? [pick.d, pick.i], data = view === 'people' ? people : waits, top = Math.max(...data.flat()), v = data[d][i], week = over ? comingWeek(today, pick.week, d, i) : pick.week
  const mine = kept.some((b) => same(b, pick))
  // Drops stay round-ish at any width, so they are drawn in real pixels.
  const [box, setBox] = useState([540, 176]), W = box[0] / HOURS, H = box[1] / 7, unit = Math.min(W, H) / 25, wide = clamp(W / H, 1, 1.42) - 1
  const grid = useRef<HTMLDivElement>(null), blobs = useRef<SVGGElement>(null), ring = useRef<HTMLSpanElement>(null), air = useRef<SVGSVGElement>(null), cal = useRef<HTMLDivElement>(null), held = useRef(false)
  const s = useRef({ drops: people.map((r) => r.map(() => Object.assign(new Spring(0, 95, 14), { wait: 0 }))), x: new Spring(0, 480, 34), y: new Spring(0, 480, 34), feel: new Spring(0, 170, 24), dip: new Spring(0, 190, 12), dipAt: [0, 0], lean: [0, 0], ready: false, fly: null as Flight | null })
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setBox([e.contentRect.width, e.contentRect.height])); o.observe(grid.current!); return () => o.disconnect() }, [])

  const wake = useLoop((dt) => {
    const q = s.current; let on = false
    q.x.to = (i + 0.5) * W + q.lean[0]; q.y.to = (d + 0.5) * H + q.lean[1]; if (!q.ready) { q.x.x = q.x.to; q.y.x = q.y.to }
    for (const p of [q.x, q.y, q.feel, q.dip]) if (p.step(dt)) on = true
    const speed = calm() ? 0 : clamp(Math.hypot(q.x.v, q.y.v) / 1600) * 0.45, turn = Math.atan2(q.y.v, q.x.v)
    ring.current!.style.transform = `translate(${q.x.x}px,${q.y.x}px) rotate(${turn}rad) scale(${1 + speed},${1 - speed * 0.6}) rotate(${-turn}rad)`
    q.drops.forEach((r, a) => r.forEach((p, b) => {
      if (p.wait > 0 && !calm()) { p.wait -= dt; on = true } else { p.to = data[a][b] / top; if (p.step(dt)) on = true }
      const t = clamp(p.x, 0, 1.15), x = W * (b + 0.5), y = H * (a + 0.5), near = q.feel.x * Math.exp(-((x - q.x.x) ** 2 + (y - q.y.x) ** 2) / (900 * unit * unit)), dip = q.dipAt[0] === a && q.dipAt[1] === b ? q.dip.x : 0
      const size = Math.max(0, (4.5 + 10.6 * t ** 0.75) * unit * (1 + near * 0.2 - dip * 0.75)), el = blobs.current!.children[a * HOURS + b]
      el.setAttribute('cx', `${x}`); el.setAttribute('cy', `${y}`); el.setAttribute('rx', `${size * (1 + t * wide)}`); el.setAttribute('ry', `${size}`); el.setAttribute('fill', css(blend(ramp(heat, t), empty, 1 - smooth(0, 0.04, t))))
    }))
    // the booking in the air: a drop with a tail, along one curve
    const f = q.fly
    if (f) {
      on = true; f.t += dt / FLY; const mx = mix2(f.ax, f.bx), my = Math.min(f.ay, f.by) - 26
      for (let j = 0; j < TAIL; j++) {
        const u = clamp(f.t - j * 0.02), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, k = f.back ? 1 - e : e, el = air.current!.lastElementChild!.children[j]
        el.setAttribute('cx', `${(1 - k) ** 2 * f.ax + 2 * k * (1 - k) * mx + k * k * f.bx}`); el.setAttribute('cy', `${(1 - k) ** 2 * f.ay + 2 * k * (1 - k) * my + k * k * f.by}`)
        el.setAttribute('r', `${Math.max(0, (12 - j * 1.4) * smooth(0, 0.1, f.t) * (1 - smooth(1.12, 1.34, f.t)))}`)
      }
      if (f.t > 1.4) q.fly = null
    }
    q.ready = true; return on
  })
  useLayoutEffect(() => { s.current.ready = false; wake() }, [W, H, wake])
  useEffect(() => { s.current.drops.forEach((r, a) => r.forEach((p, b) => { p.wait = (b * 13 + a * 8) / 1000 })); wake() }, [view, wake])
  useEffect(wake, [d, i, wake])

  const say = (a: number, b: number) => `${longDays[a]} at ${clock(OPEN + b)}`, date = (b: Booking) => slot(from, b.week, b.d, b.i)
  const choose = (a: number, b: number, w = pick.week) => setPick({ d: a, i: b, week: comingWeek(today, w, a, b) })
  const point = (e: React.PointerEvent) => {
    const r = grid.current!.getBoundingClientRect(), x = clamp(e.clientX - r.left, 0, r.width - 1), y = clamp(e.clientY - r.top, 0, r.height - 1), b = Math.floor(x / W), a = Math.floor(y / H)
    s.current.lean = calm() ? [0, 0] : [(x - (b + 0.5) * W) * 0.28, (y - (a + 0.5) * H) * 0.28]; s.current.feel.to = calm() ? 0 : 1
    if (!over || over[0] !== a || over[1] !== b) { setOver([a, b]); if (held.current) buzz(4) } wake(); return [a, b] as const
  }
  const leave = () => { if (held.current) return; s.current.lean = [0, 0]; s.current.feel.to = 0; setOver(null); wake() }
  const drop = (e: React.PointerEvent) => { if (!held.current) return; const [a, b] = point(e); held.current = false; choose(a, b); grid.current!.querySelector<HTMLElement>(`[data-c="${a}-${b}"]`)!.focus({ preventScroll: true }); if (e.pointerType !== 'mouse') leave(); else s.current.lean = [0, 0] }
  const key = (e: React.KeyboardEvent) => { const m = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!m) return; e.preventDefault(); const a = clamp(pick.d + m[0], 0, 6), b = clamp(pick.i + m[1], 0, HOURS - 1); choose(a, b); setOver(null); grid.current!.querySelector<HTMLElement>(`[data-c="${a}-${b}"]`)!.focus() }

  /** Sends a drop from the chart to the calendar, or home again. */
  const send = (b: Booking, back: boolean) => {
    if (calm()) return
    const o = air.current!.getBoundingClientRect(), g = grid.current!.getBoundingClientRect(), c = cal.current!.querySelector(`[data-day="${b.week * 7 + b.d}"]`)!.getBoundingClientRect(), q = s.current
    q.fly = { ax: g.left - o.left + (b.i + 0.5) * W, ay: g.top - o.top + (b.d + 0.5) * H, bx: c.left - o.left + c.width / 2, by: c.top - o.top + c.height / 2, t: 0, back }
    q.dipAt = [b.d, b.i]; if (back) setTimeout(() => { q.dip.v = -9; wake() }, FLY * 1000); else q.dip.v = 13; wake()
  }
  const book = () => { const b = pick; if (run(() => setKept((k) => [...k, b]))) setTimeout(() => send(b, false), 240) }
  const cancel = () => { send(pick, true); setKept(kept.filter((b) => !same(b, pick))) }
  const shown = week * 7 + d
  return (
    <Card name="Busy hours" wide accent="#b80d68">
      <header><h2>Busy hours</h2><Toggle label="Show" options={[['people', 'People'], ['wait', 'Wait']]} value={view} onChange={setView} /></header>
      <div className="top">
        <div><Num text={`${v}`} unit={view === 'people' ? 'people' : 'min wait'} /><p className="sub"><Swap>{`Usually, ${say(d, i)}`}</Swap></p></div>
        <div className="cal" ref={cal} role="group" aria-label="Your bookings">
          {days.map((n) => <span key={n} aria-hidden>{n[0]}</span>)}
          <i className="here" aria-hidden style={{ '--c': shown % 7, '--r': Math.floor(shown / 7) } as React.CSSProperties} />
          {Array.from({ length: 14 }, (_, n) => {
            const w = Math.floor(n / 7), a = n % 7, b = kept.filter((k) => k.week === w && k.d === a), day = slot(from, w, a, 0), gone = slot(from, w, a, HOURS - 1) <= today
            return <button key={n} type="button" data-day={n} data-kept={b.length > 0} disabled={gone} aria-pressed={pick.week * 7 + pick.d === n} aria-label={`${day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}${b.length ? `, booked ${b.map((k) => clock(OPEN + k.i)).join(' and ')}` : ''}`} onClick={() => choose(a, b[0]?.i ?? pick.i, w)}><i /><b>{day.getDate()}</b></button>
          })}
        </div>
      </div>
      <div className="week">
        <ul aria-hidden>{days.map((n, a) => <li key={n} data-on={a === d}>{n}</li>)}</ul>
        <div className="field" ref={grid} role="grid" aria-label="Pick an hour" onKeyDown={key} onPointerMove={point} onPointerLeave={leave} onPointerDown={(e) => { if (e.button) return; held.current = true; e.currentTarget.setPointerCapture(e.pointerId); point(e) }} onPointerUp={drop} onPointerCancel={() => { held.current = false; leave() }}><Goo id={id} blur={4.5 * unit} />
          <svg viewBox={`0 0 ${box[0]} ${box[1]}`} aria-hidden>
            {people.map((r, a) => r.map((_, b) => <circle key={`${a}-${b}`} cx={W * (b + 0.5)} cy={H * (a + 0.5)} r={1.6} fill="#d9dce0" />))}
            <g ref={blobs} style={{ filter: `url(#${id})` }}>{people.map((r, a) => r.map((_, b) => <ellipse key={`${a}-${b}`} />))}</g>
          </svg>
          {kept.filter((b) => b.week === comingWeek(today, pick.week, b.d, b.i)).map((b) => <i key={`${b.week}-${b.d}-${b.i}`} className="pin" aria-hidden style={{ left: (b.i + 0.5) * W, top: (b.d + 0.5) * H }} />)}
          <span className="ring" ref={ring} aria-hidden><i data-pick={!over || (d === pick.d && i === pick.i)} data-kept={kept.some((b) => b.d === d && b.i === i && b.week === week)}><Tick /></i></span>
          {days.map((_, a) => <div key={a} role="row">{Array.from({ length: HOURS }, (_, b) => <button key={b} type="button" role="gridcell" data-c={`${a}-${b}`} tabIndex={a === pick.d && b === pick.i ? 0 : -1} aria-selected={a === pick.d && b === pick.i} aria-label={`${say(a, b)}, ${data[a][b]} ${view === 'people' ? 'people' : 'minutes wait'}`} onClick={(e) => e.detail === 0 && choose(a, b)} />)}</div>)}
        </div>
      </div>
      <ol className="clock" aria-hidden>{Array.from({ length: HOURS }, (_, b) => <li key={b} data-on={b === i}>{b % 2 === 0 ? clock(OPEN + b) : ''}</li>)}</ol>
      <footer><p><Swap>{busy ? 'Holding your table' : mine ? `${date(pick).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(OPEN + pick.i)}` : waits[pick.d][pick.i] ? `About ${waits[pick.d][pick.i]} min wait` : 'No wait at this hour'}</Swap></p><Act label={`Book ${days[pick.d]} ${clock(OPEN + pick.i)}`} icon={<CalendarCheck weight="bold" />} busy={busy} done={mine && 'Booked'} onAct={book} undo={{ label: 'Cancel this booking', icon: <X weight="bold" />, onAct: cancel }} /></footer>
      <svg className="air" ref={air} aria-hidden><filter id={`${id}air`} filterUnits="userSpaceOnUse" x="-20" y="-60" width="1000" height="700" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation="4" /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8" /></filter><g filter={`url(#${id}air)`}>{Array.from({ length: TAIL }, (_, j) => <circle key={j} r="0" />)}</g></svg>
    </Card>
  )
}
const mix2 = (a: number, b: number) => (a + b) / 2
