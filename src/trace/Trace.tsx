import { ArrowUUpLeft, CaretUpDown, Check, House, NavigationArrow, Path, Pause, Play } from '@phosphor-icons/react'
import { animate } from 'motion'
import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { calm, Swap } from '../money/parts'
import { Board } from './Board'
import { Calendar } from './Calendar'
import { Globe, type Hold } from './globe'
import { AXLES, BOXES, by, COLS, near, planning, rest, round, sequence, STOPS, suggest, tonnes, trouble, USUAL, weigh, without, type Load, type Route, type Spot, type Step } from './load'
import type { Board as Lights } from './lamps'
import { Pace } from './pace'
import { Picker, swapped } from './Picker'
import { Speed, type Dial } from './Speed'
import { Tape, type Taped } from './Tape'
import { Tabs } from './Tabs'
import { Trip, type Moment } from './trip'
import { date, earliest, iso, short, time, tomorrow } from './when'
import { A_DAY, CITIES, CORNERS, journey, shortest, YARD, type Towns } from './world'
import { axleAt, DOCK, FLOOR, ROAD, slot, WIDE, Yard } from './yard'

type Phase = 'load' | 'run' | 'done'
/** A sample driver and plate. */
const DRIVER = 'Ravi Shinde', PLATE = 'MH 01 TR 2047', EMPTY: Load = {}, CARRY = AXLES.front.max + AXLES.rear.max - AXLES.front.empty - AXLES.rear.empty
const many = (n: number, w: string, p = `${w}s`) => `${n} ${n === 1 ? w : p}`, km = (n: number) => Math.round(n).toLocaleString('en-GB'), TAP = matchMedia('(pointer:coarse)').matches ? 'tap' : 'click', spare = (u: number) => (u < 27 ? 30 : 0)
const still = { n: 0, stay: false, inside: 0, gone: 0, passed: 0, left: 0, day: 0, lead: true }

export function Trace() {
  const [towns, setTowns] = useState<Towns>(CORNERS), [order, setOrder] = useState<Route>(() => shortest(CORNERS, USUAL)), [load, setLoad] = useState<Load>(EMPTY), [past, setPast] = useState<Load[]>([]), [next, setNext] = useState<Load[]>([])
  const [phase, setPhase] = useState<Phase>('load'), [ready, setReady] = useState(true), [over, setOver] = useState<string | null>(null), [aim, setAim] = useState<number | null>(null), [note, setNote] = useState(''), [hand, setHand] = useState<{ id: string; spot: Spot | null } | null>(null), [u, setU] = useState(30)
  const [leaves, setLeaves] = useState(tomorrow), [trying, setTrying] = useState<Date | null>(null), [pop, setPop] = useState<{ what: 'date' | number; left: number; top: number; from: string } | null>(null)
  const [now, setNow] = useState(still), [held, setHeld] = useState(false), [hold, setHold] = useState<Hold>('follow'), [tab, setTab] = useState(0), [full, setFull] = useState(true)
  const app = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), panel = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), rig = useRef<HTMLDivElement>(null), yard = useRef<Yard>(null!), els = useRef(new Map<string, HTMLElement>()), busy = useRef(0), thought = useRef<{ key: string; steps: Step[] } | null>(null)
  const body = useRef<HTMLImageElement>(null), front = useRef<HTMLImageElement>(null), rear = useRef<HTMLImageElement>(null), lid = useRef<HTMLDivElement>(null), curtain = useRef<HTMLCanvasElement>(null), shade = useRef<HTMLElement>(null)
  const map = useRef<HTMLDivElement>(null), top = useRef<HTMLCanvasElement>(null), base = useRef<HTMLCanvasElement>(null), globe = useRef<Globe>(null!), tape = useRef<Taped>(null), strip = useRef<Taped>(null), dial = useRef<Dial>(null), dial2 = useRef<Dial>(null), hop = useRef(-1), lights = useRef<Lights>(null), fillBar = useRef<HTMLElement>(null), list = useRef<HTMLOListElement>(null), dated = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ id: string; dx: number; dy: number; x: number; y: number; on: boolean; from: Load; tail: [number, number, number][] } | null>(null)

  const trip = useMemo(() => new Trip(towns, order), [towns, order]), plan = useMemo(() => journey(towns, order), [towns, order]), pace = useMemo(() => new Pace(plan.legs, plan.km), [plan]), day0 = trying ?? leaves, at = (k: number) => pace.when(day0, k), town = (i: number) => CITIES[towns[order[i]]].name

  useLayoutEffect(() => {
    const y = (yard.current = new Yard({ body: body.current!, front: front.current!, rear: rear.current!, lid: lid.current!, curtain: curtain.current!, shade: shade.current! })), g = (globe.current = new Globe(top.current!, base.current!)); y.calm = g.calm = calm(); y.route = order; els.current.forEach((el, id) => y.add(id, el)); g.onhold = setHold
    const fit = () => { const c = card.current!, W = c.clientWidth, H = c.clientHeight, small = W < 640, n = Math.floor(Math.min(44, (W - (small ? 16 : 48)) / WIDE, (H - (small ? 44 : 56)) / (DOCK + 0.4)) * 4) / 4; setU(n); y.scale(n, spare(n)); g.measure(W, H); setFull(innerWidth < 940 || app.current!.clientHeight >= 716) }
    fit(); const o = new ResizeObserver(fit); o.observe(card.current!); void document.fonts?.load("640 40px 'Mona Sans Variable'").then(() => { y.scale(y.u); g.wake() }); return () => { o.disconnect(); y.stop(); g.stop() }
  }, []) // eslint-disable-line
  // While it is being loaded, the board shows the same boxes in the same truck.
  useEffect(() => { if (phase === 'load') lights.current?.stock(load, trip) }, [phase, load, trip])
  // Work out a good load in the background, a few tries between frames.
  useEffect(() => { const key = order.join(); if (thought.current?.key === key) return; const g = planning(260, order); let t = 0; const some = () => { const end = performance.now() + 4; while (performance.now() < end) { const n = g.next(); if (n.done) { thought.current = { key, steps: n.value }; return } } t = window.setTimeout(some, 12) }; t = window.setTimeout(some, 700); return () => clearTimeout(t) }, [order])

  // Things that open beside the panel, so the route stays in view and its dates can change along.
  const beside = (el: HTMLElement, wide: number, tall: number) => { const a = app.current!.getBoundingClientRect(), p = panel.current!.getBoundingClientRect(), r = el.getBoundingClientRect(), side = p.left - a.left > wide + 40; if (side) { const to = Math.max(0, Math.min(a.height - tall, r.top - a.top - 40)), left = p.left - a.left - wide - 10; return { left, top: to, from: `100% ${r.top + r.height / 2 - a.top - to}px` } } const left = Math.max(0, Math.min(a.width - wide, r.left - a.left - 14)), up = r.top - a.top - tall - 10; return { left, top: Math.max(-12, up), from: `${r.left - a.left - left + 40}px 100%` } }
  const shut = (back: boolean, id: string) => { setPop(null); setTrying(null); if (back) document.getElementById(id)?.focus({ preventScroll: true }) }
  /** Send an order somewhere else. The stops always fall into the shortest round. */
  const divert = (c: number, city: number) => { const to = swapped(towns, c, city), best = shortest(to, order); setNote(''); shut(true, `stop-${c}`); if (city === towns[c]) return; setTowns(to); if (best.join() !== order.join()) { setOrder(best); yard.current.shuffle(best) } }

  // A finger on the Earth
  const press = (e: React.PointerEvent) => { if (!e.isPrimary || e.button || phase === 'load') return; const r = map.current!.getBoundingClientRect(); globe.current.press(e.clientX - r.left, e.clientY - r.top, e.timeStamp); e.currentTarget.setPointerCapture(e.pointerId); map.current!.dataset.hand = '' }
  const stroke = (e: React.PointerEvent) => { if (map.current!.dataset.hand === undefined) return; const r = map.current!.getBoundingClientRect(); globe.current.drag(e.clientX - r.left, e.clientY - r.top, e.timeStamp) }
  const release = (e: React.PointerEvent) => { if (map.current!.dataset.hand === undefined) return; delete map.current!.dataset.hand; globe.current.drop(e.timeStamp) }

  const commit = useCallback((to: Load, order: string[] = [], gap?: number) => { setLoad((was) => { if (was !== to) { setPast((p) => [...p.slice(-60), was]); setNext([]) } return to }); setNote(''); yard.current.set(to, null, order, gap) }, [])
  const undo = useCallback(() => { const to = past.at(-1); if (!to || phase !== 'load') return; setNext((n) => [...n, load]); setPast(past.slice(0, -1)); setLoad(to); yard.current.set(to, null, Object.keys(load), 0.02) }, [past, load, phase])
  const redo = useCallback(() => { const to = next.at(-1); if (!to || phase !== 'load') return; setPast((p) => [...p, load]); setNext(next.slice(0, -1)); setLoad(to); yard.current.set(to) }, [next, load, phase])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && drag.current) return cancel(); if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return; e.preventDefault(); e.shiftKey ? redo() : undo() }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  })

  // One box in the hand
  const point = (e: React.PointerEvent) => { const r = stage.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const }
  const down = (e: React.PointerEvent, id: string) => { if (phase !== 'load' || !e.isPrimary || e.button || drag.current) return; const [x, y] = point(e), [mx, my] = yard.current.middle(id); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id, dx: x - mx, dy: y - my, x, y, on: false, from: load, tail: [] } }
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return; const [x, y] = point(e), g = yard.current
    if (!d.on) { if (Math.hypot(x - d.x, y - d.y) < 4) return; d.on = true; const left = without(d.from, d.id); g.grab(d.id); g.set(left, d.id); setLoad(left); setHand({ id: d.id, spot: null }); setNote('') }
    g.hold(d.id, x - d.dx, y - d.dy); d.tail.push([e.timeStamp, x, y]); if (d.tail.length > 6) d.tail.shift()
    const at = g.column(d.id), left = without(d.from, d.id), spot = at === null ? null : near(left, by(d.id), at); setHand((h) => (h && h.spot?.x === spot?.x && h.spot?.y === spot?.y ? h : { id: d.id, spot }))
  }
  const cancel = () => { const d = drag.current; drag.current = null; setHand(null); if (d?.on) { setLoad(d.from); yard.current.set(d.from) } }
  const up = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return; if (!d.on) { drag.current = null; toggle(d.id); return }
    const g = yard.current, left = without(d.from, d.id), at = g.column(d.id), spot = at === null ? null : near(left, by(d.id), at), a = d.tail[0], b = d.tail.at(-1); drag.current = null; setHand(null)
    if (a && b && b[0] > a[0] && e.timeStamp - b[0] < 60) { const s = 1000 / (b[0] - a[0]); g.fling(d.id, (b[1] - a[1]) * s, (b[2] - a[2]) * s) }
    const to = spot ? { ...left, [d.id]: spot } : left; g.set(to); setLoad(to); if (JSON.stringify(to) !== JSON.stringify(d.from)) { setPast((p) => [...p.slice(-60), d.from]); setNext([]) }
    if (!spot && at !== null) setNote(`${by(d.id).name} won’t fit there. It needs a flat place under the roof.`)
  }
  /** A click does the whole move: into the best place, or back to the dock. */
  const toggle = (id: string) => { if (phase !== 'load') return; if (load[id]) return commit(without(load, id)); const s = suggest(load, by(id), order); if (s) commit({ ...load, [id]: s }); else setNote(`No room left for ${by(id).name.toLowerCase()}. Take something out first.`) }
  const keys = (e: React.KeyboardEvent, id: string) => {
    if (phase !== 'load' || !load[id]) return; const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); return commit(without(load, id)) } if (!dir) return
    e.preventDefault(); const left = without(load, id); for (let x = load[id].x + dir; x >= 0 && x < COLS; x += dir) { const s = rest(left, by(id), x); if (s) return commit({ ...left, [id]: s }) }
  }

  // What the load means
  const shown = hand?.spot ? { ...load, [hand.id]: hand.spot } : load, w = weigh(shown), t = trouble(load), work = useMemo(() => round(load, order), [load, order]), inWay = useMemo(() => new Map(work.stops.flatMap((s, i) => s.moved.map((id) => [id, i] as const)).reverse()), [work])
  const legal = !t.left && t.over.front <= 0 && t.over.rear <= 0 && !t.light, look = hand?.id ?? over, onboard = Object.keys(shown).reduce((n, id) => n + by(id).kg, 0)
  const hint = (() => {
    if (look) { const b = by(look), i = load[look] ? inWay.get(look) : undefined; return i === undefined ? `${b.name}, ${b.kg} kg, for ${STOPS[b.stop].who} in ${CITIES[towns[b.stop]].name}` : `${b.name} is in the way in ${town(i)} and has to come out first` }
    if (note) return note; if (t.left === BOXES.length) return `Drag a box into the truck, or ${TAP} it`
    if (t.over.front > 0) return `Front axle ${Math.ceil(t.over.front / 10) * 10} kg over. Move weight towards the doors`; if (t.over.rear > 0) return `Rear axle ${Math.ceil(t.over.rear / 10) * 10} kg over. Move weight towards the cab`; if (t.light) return 'Too light at the front to steer well. Move weight towards the cab'
    if (work.shifts) return `${many(work.shifts, 'box is', 'boxes are')} in the way of an earlier drop`; if (t.left) return `${many(t.left, 'box', 'boxes')} still on the dock`; return 'Both axles are in limits, and every drop comes off in order'
  })()
  const fill = () => {
    const key = order.join(); if (thought.current?.key !== key) { const g = planning(200, order); let n = g.next(); while (!n.done) n = g.next(); thought.current = { key, steps: n.value } }
    const smart = thought.current!.steps, to: Load = Object.fromEntries(smart.map((s) => [s.id, s.spot])); if (sequence(to).every((b) => load[b.id]?.x === to[b.id].x && load[b.id].y === to[b.id].y)) return; commit(to, smart.map((s) => s.id), 0.09)
  }

  /** The parts that change on every frame are written straight to the page. */
  const paint = (s: Moment, go: Trip) => {
    tape.current?.show(s); strip.current?.show(s); lights.current?.show(s); const n = s.n, end = n < 4 ? go.legs[n + 1].km : go.km, left = Math.ceil((end - s.km) / 5) * 5, day = Math.floor((s.km - 1e-6) / A_DAY)
    setNow((v) => { const to = { n, stay: !!s.stay, inside: s.inside, gone: s.gone, passed: s.passed, left, day: Math.max(0, day), lead: s.lead }; return (Object.keys(to) as (keyof typeof to)[]).every((k) => v[k] === to[k]) ? v : to })
    for (const d of [dial, dial2]) d.current?.set(s.going ? pace.speed(s.km) : 0); fillBar.current?.style.setProperty('transform', `scaleX(${s.lead || s.stay ? 0 : s.done})`)
    list.current?.querySelectorAll<HTMLElement>('.leg').forEach((el, i) => { const f = i < n || t_end(s, go) ? 1 : i > n ? 0 : s.done; el.style.setProperty('--f', String(f)); const live = String(i === n && !s.lead && !t_end(s, go) && !s.stay); if (el.dataset.live !== live) el.dataset.live = live })
  }
  const t_end = (s: Moment, go: Trip) => s.t >= go.end
  /** Draw the curtain, drive off, and pick the truck up again on the globe. */
  const send = async () => {
    setPop(null); const g = globe.current, y = yard.current, go = trip, n = ++busy.current, b = lights.current!; b.cargo = null; b.over = b.held = false; b.show(go.at(0)); setPhase('run'); setReady(false); setOver(null); setAim(null); setHeld(false); setHold('follow'); setNow(still); setNote('')
    g.times = plan.stops.map((s) => { const d = pace.when(leaves, s.km); return `${short(d)}, ${time(d)}` }); g.ontick = (s) => paint(s, go); g.onend = () => { if (n === busy.current) { lights.current!.over = true; setPhase('done'); setHeld(false); setHold('route') } }
    if (calm()) { y.closed = 1; y.wake() } else { await animate(y.closed, 1, { duration: 0.75, ease: [0.65, 0, 0.2, 1], onUpdate: (v) => { y.closed = v; y.wake() } }); if (n !== busy.current) return; await animate(rig.current!, { x: [0, -innerWidth] }, { duration: 0.7, ease: [0.6, 0, 0.9, 0.5] }) } if (n !== busy.current) return
    g.load(go); g.seek(0); setReady(true); if (map.current) map.current.dataset.on = 'true'; setTimeout(() => { if (n === busy.current) { g.paused = false; g.wake() } }, calm() ? 200 : 450)
  }
  const resume = (p: boolean) => { setHeld(!p); lights.current!.held = !p; lights.current!.wake(); globe.current.paused = !p; globe.current.wake() }
  /** Straight to the next door. Pressing again on the way there changes nothing. */
  const jump = (i: number) => { const g = globe.current; if (phase !== 'run') return; resume(true); if (hop.current === i) return; hop.current = i; void g.wind(i < 4 ? trip.stays[i].t0 + 0.05 : trip.end - 0.8, 1.1).then(() => { if (hop.current === i) hop.current = -1 }) }
  const seek = (k: number) => { hop.current = -1; globe.current.seek(k >= trip.km ? trip.end - 0.01 : Math.max(Trip.LEAD + 0.01, trip.time(k))) }
  const again = () => { busy.current++; hop.current = -1; const g = globe.current, y = yard.current; g.ontick = () => {}; map.current!.dataset.on = 'false'; setPhase('load'); setLoad(EMPTY); setPast([]); setNext([]); setNow(still); dial.current?.set(0); dial2.current?.set(0); for (const t of [tape, strip]) t.current?.show(trip.at(0)); y.closed = 0; y.snap(EMPTY); list.current?.querySelectorAll<HTMLElement>('.leg').forEach((el) => { el.style.setProperty('--f', '0'); el.dataset.live = 'false' }); if (calm()) rig.current!.style.transform = ''; else animate(rig.current!, { x: [Math.min(innerWidth, 900), 0] }, { duration: 0.9, ease: [0.16, 1, 0.3, 1] }) }

  // The words
  const running = phase === 'run', done = phase === 'done', name = now.n < 4 ? town(now.n) : CITIES[YARD].name, passes = trip.passes, last = passes[now.passed - 1], kmNow = running ? Math.max(0, (now.n < 4 ? plan.stops[now.n].km : plan.km) - now.left) : 0, clock = pace.when(leaves, kmNow)
  const title = phase === 'load' ? 'Load the truck' : done ? 'Round finished' : now.lead ? 'Setting off' : now.stay ? (now.gone > now.n ? `Delivered in ${name}` : `Unloading in ${name}`) : now.n < 4 ? `Driving to ${name}` : 'Heading home'
  const sub = phase === 'load' ? hint : done ? `4 deliveries, ${km(plan.km)} km in ${plan.days} days` : now.lead ? `${km(plan.km)} km round, ${plan.days} days` : now.stay ? `${BOXES.filter((b) => b.stop === order[now.n]).length} boxes for ${STOPS[order[now.n]].who}` : `${last && last.leg === now.n ? `Past ${CITIES[last.city].name}` : `Out of ${now.n ? town(now.n - 1) : 'Mumbai'}`}, day ${now.day + 1} of ${plan.days}`
  const lit = aim ?? (look && !hand ? by(look).stop : typeof pop?.what === 'number' ? pop.what : null), ghost = hand?.spot ? { ...by(hand.id), ...hand.spot } : null, delivered = running && now.stay && now.gone > now.n
  const act = phase === 'load' ? (legal ? 'Send it' : t.left === BOXES.length ? 'Load it for me' : t.left ? 'Load the rest for me' : 'Fix it for me') : done ? 'Load another' : delivered ? 'Delivered' : now.stay ? 'Unloading' : now.n < 4 ? `Skip to ${name}` : 'Skip to Mumbai'
  const press_ = () => { if (phase === 'load') legal ? void send() : fill(); else if (done) again(); else if (ready && !now.stay && !now.lead) jump(now.n) }
  const axle = (k: 'front' | 'rear') => { const v = w[k], max = AXLES[k].max, hot = v > max; return (
    <div className="axle" data-hot={hot} data-live={!!hand} style={{ left: axleAt(k === 'rear') * u }}><span><b>{tonnes(v)}</b> of {tonnes(max)} t</span><i style={{ '--v': Math.min(1, v / max) } as CSSProperties}><s /></i><em>{hot ? `${Math.ceil((v - max) / 10) * 10} kg over` : <>{k === 'rear' ? 'Rear' : 'Front'}<u> axle</u></>}</em></div>) }
  const drops = plan.stops.map((s, i) => ({ day: s.day - 1, name: town(i) })), says = (k: number) => `${km(k)} km, ${date(pace.when(leaves, k))}, ${time(pace.when(leaves, k))}`

  const onHold = (on: boolean) => { globe.current.paused = on || held; globe.current.wake() }, locked = !running || now.lead || !ready
  const count = (i: number) => BOXES.filter((b) => b.stop === order[i]).length, out = [0, 1, 2, 3].reduce((n, i) => n + (now.gone > i ? count(i) : 0), 0) + now.inside, away = order.reduce((n, c, i) => { const mine = BOXES.filter((b) => b.stop === c); return n + mine.slice(0, now.gone > i ? mine.length : now.n === i ? now.inside : 0).reduce((k, b) => k + b.kg, 0) }, 0), all = BOXES.reduce((n, b) => n + b.kg, 0), from = now.n ? town(now.n - 1) : 'Mumbai', end = date(at(plan.km)), stamp = (d: Date) => `${date(d)}, ${time(d)}`
  const round_ = 'Mumbai and back, 4 stops', arrives = at(now.n < 4 ? plan.stops[now.n].km : plan.km)
  /** The facts of the trip. The same eight lines in every phase, so nothing moves when one changes. */
  const facts: [string, ReactNode, string?][] = [
    ['Driver', DRIVER], ['Truck', PLATE],
    ['Route', running && !now.lead ? `${from} to ${name}` : round_],
    phase === 'load' ? ['Leaves', <button key="b" id="leave" className="leave" ref={dated} aria-haspopup="dialog" aria-expanded={pop?.what === 'date'} onClick={() => (pop?.what === 'date' ? shut(false, 'leave') : setPop({ what: 'date', ...beside(dated.current!, 324, 404) }))}><Swap id={iso(day0)} quick>{stamp(at(0))}</Swap><CaretUpDown size={13} weight="bold" /></button>, 'leave'] : done ? ['Took', `${plan.days} days`] : ['Time', stamp(clock), 'clock'],
    phase === 'load' ? ['Home', stamp(at(plan.km)), end] : [done ? 'Got in' : 'Arrives', stamp(arrives)],
    ['Distance', phase === 'load' ? `${km(plan.km)} km, ${plan.days} days` : done ? `${km(plan.km)} km driven` : now.stay ? 'Arrived' : `${km(now.left)} km to ${name}`, phase === 'run' && !now.stay ? 'left' : undefined],
    ['Speed', <Speed key="s" ref={dial2} />, 'speed'],
    ['Payload', phase === 'load' ? `${km(onboard)} of ${km(CARRY)} kg` : done ? `${BOXES.length} of ${BOXES.length} boxes delivered` : `${km(all - away)} kg, ${BOXES.length - out} of ${BOXES.length} boxes`, 'kg'],
  ]
  const views = [
    { id: 'trip', name: 'Trip', body: <dl className="facts">{facts.map(([k, v, id], i) => <div key={i}><dt><Swap id={k} quick>{k}</Swap></dt><dd><Swap id={id ?? String(v)} quick>{v}</Swap></dd></div>)}</dl> },
    { id: 'route', name: 'Route', body: <ol className="plan" ref={list}>
      <li className="start"><i className="dot"><House size={11} weight="fill" /></i><span><b>Mumbai</b><span>Loading bay</span></span><time><b>{short(day0)}</b><span>{time(at(0))}</span></time></li>
      {order.map((c, i) => { const n = phase === 'load' ? work.stops[i].moved.length : 0, d = at(plan.stops[i].km), is = !!phase && phase !== 'load' && now.gone > i; return (
        <li key={c} className="leg" data-stop={i} data-done={is} onPointerEnter={(e) => e.pointerType === 'mouse' && phase === 'load' && setAim(c)} onPointerLeave={() => setAim(null)}><i className="rail"><s /><u /></i>
          <button id={`stop-${c}`} className="stop" disabled={done || (running && (!ready || now.lead))} aria-haspopup={phase === 'load' ? 'dialog' : undefined} aria-expanded={phase === 'load' ? pop?.what === c : undefined}
            aria-label={`Stop ${i + 1}, ${town(i)}, ${STOPS[c].name}, ${many(count(i), 'box', 'boxes')}, ${date(d)} ${time(d)}${phase === 'load' ? '. Change the city' : running ? '. Go to this stop' : ', delivered'}`} onClick={(e) => (phase === 'load' ? (pop?.what === c ? shut(false, '') : setPop({ what: c, ...beside(e.currentTarget, Math.min(332, innerWidth - 24), 440) })) : jump(i))}>
            <i className="dot"><Swap id={is ? 'y' : 'n'}>{is ? <Check size={12} weight="bold" /> : i + 1}</Swap></i><span><b><Swap id={town(i)} quick>{town(i)}</Swap>{phase === 'load' && <CaretUpDown size={12} weight="bold" />}</b><span>{STOPS[c].name}{n > 0 && <em>, {n} to shift</em>}</span></span>
            <time><b><Swap id={short(d)} quick>{short(d)}</Swap></b><span>{time(d)}, {km(plan.legs[i].km)} km</span></time></button></li>) })}
      <li className="leg home" data-done={done}><i className="rail"><s /><u /></i><div className="stop"><i className="dot"><House size={11} weight="fill" /></i><span><b>Mumbai</b><span>Home, empty</span></span><time><b><Swap id={end} quick>{short(at(plan.km))}</Swap></b><span>{time(at(plan.km))}, {km(plan.legs[4].km)} km</span></time></div></li></ol> },
    { id: 'load', name: 'Load', body: <div className="cargo"><ul>{order.map((c, i) => { const mine = BOXES.filter((b) => b.stop === c), in_ = mine.filter((b) => shown[b.id]).length, off = now.gone > i ? mine.length : now.n === i ? now.inside : 0; return (
      <li key={c} data-stop={i}><i className="dot">{i + 1}</i><span><b>{STOPS[c].name}</b><span>{town(i)}, {km(mine.reduce((n, b) => n + b.kg, 0))} kg</span></span><span className="cells" aria-hidden="true">{mine.map((b, k) => <s key={b.id} data-is={phase === 'load' ? (shown[b.id] ? 'in' : 'out') : k < off ? 'gone' : 'in'}><Check size={10} weight="bold" /></s>)}</span><span className="sr">{phase === 'load' ? `${in_} of ${mine.length} in the truck` : `${off} of ${mine.length} delivered`}</span></li>) })}</ul>
      <div className="gauge"><span>In the truck</span><b>{km(phase === 'load' ? onboard : all - away)} of {km(CARRY)} kg</b><i><s style={{ transform: `scaleX(${Math.min(1, (phase === 'load' ? onboard : all - away) / CARRY)})` }} /></i></div></div> },
    { id: 'speed', name: 'Speed', body: <div className="pacing"><div><Speed ref={dial} /><span>Limit 80, top speed {Math.round(pace.top)}</span></div><Tape ref={tape} trip={trip} pace={pace} whole={false} locked={locked} says={says} onSeek={seek} onHold={onHold} /><Tape ref={strip} trip={trip} pace={pace} whole locked={locked} says={says} onSeek={seek} onHold={onHold} /></div> },
  ]

  return (
    <div className="app" ref={app} data-phase={phase}>
      <header>
        <div><h1><Swap id={title} quick>{title}</Swap></h1><p role="status"><Swap id={sub} quick>{sub}</Swap></p></div>
        <div className="tools">
          {phase === 'load' && <button className="tool" aria-label="Undo" disabled={!past.length} onClick={undo}><ArrowUUpLeft size={18} weight="bold" /></button>}
          {running && <button className="tool" aria-label={held ? 'Carry on' : 'Pause'} disabled={!ready} onClick={() => resume(held)}><Swap id={held ? 'y' : 'n'}>{held ? <Play size={17} weight="fill" /> : <Pause size={17} weight="fill" />}</Swap></button>}
          {phase !== 'load' && <button className="tool" aria-label={hold === 'follow' ? 'Show the whole route' : done ? 'Show the whole route' : 'Follow the truck'} disabled={!ready || (done && hold === 'route')} onClick={() => globe.current.look(hold === 'follow' || done ? 'route' : 'follow')}><Swap id={hold === 'follow' || done ? 'r' : 'f'}>{hold === 'follow' || done ? <Path size={19} weight="bold" /> : <NavigationArrow size={18} weight="fill" />}</Swap></button>}
        </div>
      </header>

      <div className="card" ref={card}>
        <div className="map" ref={map} data-on="false" onPointerDown={press} onPointerMove={stroke} onPointerUp={release} onPointerCancel={release}><canvas ref={base} aria-hidden="true" /><canvas ref={top} role="img" aria-label={`The planned route from Mumbai through ${order.map((_, i) => town(i)).join(', ')} and back, on a globe`} /><p className="credit">Roads © OpenStreetMap contributors</p></div>
        <div className="bay" data-on={phase === 'load' || !ready} inert={phase !== 'load'}>
          <div className="stage" ref={stage} style={{ '--u': `${u}px`, width: WIDE * u, height: (DOCK + 0.1) * u + spare(u) } as CSSProperties} data-small={u < 21} data-snug={u < 35}>
            <div className="rig" ref={rig}>
              <i className="shade" ref={shade} style={{ top: ROAD * u }} />
              <img ref={body} className="body" src="/payload/body.webp" alt="" draggable={false} style={{ left: (axleAt(false) - 3.75) * u, top: (ROAD - 9.5) * u, width: 21.75 * u, height: 9 * u, transformOrigin: `${3.75 * u}px ${9.5 * u}px` }} />
              <img ref={front} className="tyre" src="/payload/front.webp" alt="" draggable={false} style={{ left: (axleAt(false) - 1.25) * u, top: (ROAD - 2.4625) * u }} /><img ref={rear} className="tyre" src="/payload/rear.webp" alt="" draggable={false} style={{ left: (axleAt(true) - 1.25) * u, top: (ROAD - 2.4625) * u }} />
              <div ref={lid} className="lid" style={{ left: axleAt(false) * u, top: ROAD * u }}>
                <canvas ref={curtain} style={{ left: 2.45 * u, top: -9.0 * u, width: 15.25 * u, height: 6.32 * u }} />
                <i className="ghost" data-on={!!ghost} style={ghost ? { width: ghost.w * u - 2, height: ghost.h * u - 2, transform: `translate(${(2.55 + ghost.x) * u + 1}px,${-(FLOOR * 2.5 + ghost.y + ghost.h) * u + 1}px)` } : undefined} />
              </div>
              <div className="boxes" role="group" aria-label="Boxes">{BOXES.map((b) => { const i = load[b.id] ? inWay.get(b.id) : undefined; return (
                <button key={b.id} ref={(el) => { if (el) { els.current.set(b.id, el); yard.current?.add(b.id, el) } }} className="box" data-stop={order.indexOf(b.stop)} data-id={b.id} data-flat={b.h === 1} data-dim={lit !== null && lit !== b.stop && !hand} data-way={i !== undefined} data-held={hand?.id === b.id} style={{ width: b.w * u - 2, height: b.h * u - 2 }}
                  aria-label={`${b.name}, ${b.kg} kilograms, for ${STOPS[b.stop].who} in ${CITIES[towns[b.stop]].name}, ${load[b.id] ? `in the truck${i !== undefined ? `, in the way in ${town(i)}` : ''}` : 'on the dock'}`} aria-pressed={!!load[b.id]}
                  onPointerDown={(e) => down(e, b.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onKeyDown={(e) => keys(e, b.id)} onClick={(e) => { if (e.detail === 0) toggle(b.id) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && phase === 'load' && !drag.current) { setOver(b.id); setNote('') } }} onPointerLeave={() => setOver((o) => (o === b.id ? null : o))} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setOver(b.id) }} onBlur={() => setOver(null)}><b>{b.name}</b><span>{b.kg}</span></button>) })}</div>
            </div>
            {BOXES.map((b) => <i key={b.id} className="spot" style={{ transform: `translateX(${(slot(order.indexOf(b.stop), order) + b.dock.x) * u + 1}px)`, top: (DOCK - b.dock.y - b.h) * u + spare(u) + 1, width: b.w * u - 2, height: b.h * u - 2 }} />)}
            {axle('front')}{axle('rear')}
          </div>
        </div>
      </div>

      <aside className="panel" ref={panel} data-full={full} aria-label="Trip">
        <Board ref={lights} full={full} />
        <Tabs label="About this trip" views={views} at={tab} onPick={(i) => { setPop(null); setTab(i) }} />
        <div className="foot"><button className="main" data-kind={phase === 'load' ? (legal ? 'go' : 'help') : done ? 'go' : delivered ? 'yes' : 'skip'} aria-disabled={running && (!ready || now.stay || now.lead)} onClick={press_}><i ref={fillBar} /><Swap id={act} quick>{delivered && <Check size={17} weight="bold" />}{act}</Swap></button></div>
      </aside>
      <AnimatePresence>
        {pop?.what === 'date' && phase === 'load' && <div key="date" className="pop" style={{ left: pop.left, top: pop.top, '--from': pop.from } as CSSProperties}><Calendar value={leaves} min={earliest()} days={plan.days} drops={drops} onPick={setLeaves} onTry={setTrying} onClose={(back) => shut(back, 'leave')} /></div>}
        {typeof pop?.what === 'number' && phase === 'load' && <Picker key={pop.what} stop={pop.what} towns={towns} order={order} at={pop} onPick={(city) => divert(pop.what as number, city)} onClose={(back) => shut(back, `stop-${pop.what}`)} />}
      </AnimatePresence>
    </div>)
}
