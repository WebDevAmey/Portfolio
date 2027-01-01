import { ArrowUUpLeft, CaretUpDown, Check, CopySimple, Pause, Play } from '@phosphor-icons/react'
import { animate } from 'motion'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { calm, Num, Swap } from '../money/parts'
import { AXLES, BOXES, by, COLS, near, planning, rest, round, sequence, STOPS, suggest, tonnes, trouble, USUAL, weigh, without, type Load, type Route, type Spot, type Step } from './load'
import { Picker, swapped } from './Picker'
import { Planet, type Phase, type Room } from './planet'
import { Board, type Row } from './Board'
import { Calendar } from './Calendar'
import type { Board as Lights, Shape } from './lamps'
import { Slip } from './Slip'
import { MID, Trip } from './trip'
import { date, earliest, iso, short, time, tomorrow, when } from './when'
import { CITIES, CORNERS, journey, shortest, through, YARD, type Towns } from './world'
import { axleAt, DOCK, FLOOR, ROAD, slot, WIDE, Yard } from './yard'

/** On small screens the axle readings need more room than the squares leave them. */
const spare = (u: number) => (u < 27 ? 30 : 0)
const EMPTY: Load = {}, many = (n: number, w: string, p = `${w}s`) => `${n} ${n === 1 ? w : p}`, km = (n: number) => Math.round(n).toLocaleString('en-GB'), list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
const TAP = matchMedia('(pointer:coarse)').matches ? 'tap' : 'click', wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

export function Payload() {
  const [towns, setTowns] = useState<Towns>(CORNERS), [order, setOrder] = useState<Route>(() => shortest(CORNERS, USUAL)), [load, setLoad] = useState<Load>(EMPTY), [past, setPast] = useState<Load[]>([]), [next, setNext] = useState<Load[]>([])
  const [phase, setPhase] = useState<Phase>('load'), [ready, setReady] = useState(true), [over, setOver] = useState<string | null>(null), [aim, setAim] = useState<number | null>(null), [pick, setPick] = useState<number | null>(null), [hand, setHand] = useState<{ id: string; spot: Spot | null } | null>(null)
  const [gone, setGone] = useState(0), [now, setNow] = useState({ km: 0, n: 0, passed: 0, inside: 0, stay: false }), [shape, setShape] = useState<Shape>({ cols: 84, map: true, text: true }), [leaves, setLeaves] = useState(tomorrow), [slip, setSlip] = useState<number | null>(null), [note, setNote] = useState(''), [copied, setCopied] = useState(false), [held, setHeld] = useState(false), [landed, setLanded] = useState(false), [u, setU] = useState(40)
  const stage = useRef<HTMLDivElement>(null), yard = useRef<Yard>(null!), els = useRef(new Map<string, HTMLElement>()), line = useRef<HTMLElement>(null), trip = useRef<Trip | null>(null), busy = useRef(0)
  const body = useRef<HTMLImageElement>(null), front = useRef<HTMLImageElement>(null), rear = useRef<HTMLImageElement>(null), lid = useRef<HTMLDivElement>(null), curtain = useRef<HTMLCanvasElement>(null), shade = useRef<HTMLElement>(null)
  const sky = useRef<HTMLDivElement>(null), globe = useRef<HTMLCanvasElement>(null), planet = useRef<Planet>(null!), pins = useRef<(HTMLElement | null)[]>([]), foot = useRef<HTMLDivElement>(null), lights = useRef<Lights>(null), dated = useRef<HTMLButtonElement>(null), [dating, setDating] = useState<{ x: number; y: number; from: number } | null>(null)
  const drag = useRef<{ id: string; dx: number; dy: number; x: number; y: number; on: boolean; from: Load; tail: [number, number, number][] } | null>(null)
  /** Labels never climb above this, so a tall building cannot push its name over the heading. */
  const said = useRef<Row[]>([]), wall = useRef<[number, number]>([0, 0]), roof = useRef(0), floor = useRef(9999), thought = useRef<{ key: string; steps: Step[] } | null>(null)

  useLayoutEffect(() => {
    const y = (yard.current = new Yard({ body: body.current!, front: front.current!, rear: rear.current!, lid: lid.current!, curtain: curtain.current!, shade: shade.current! })), g = (planet.current = new Planet(globe.current!)); y.calm = g.calm = lights.current!.calm = calm(); y.route = order
    els.current.forEach((el, id) => y.add(id, el))
    const wide = new WeakMap<HTMLElement, [number, number, string]>()
    g.onframe = (at, s, pic) => {
      // Labels sit above their buildings. Where two would touch they lean apart, always the same way for the same two cities, so nothing hops while the camera moves.
      const tag = pins.current.slice(0, 5).map((el, i) => { const p = at[i]; if (!el || !p) return null; const text = el.textContent!; let size = wide.get(el); if (size?.[2] !== text) wide.set(el, (size = [el.offsetWidth, el.offsetHeight, text])); const hid = p.x - size[0] / 2 < wall.current[0] + 6 && p.y - size[1] - 9 < wall.current[1]; return { el, on: p.on && !hid && p.y > roof.current - 36 && p.y < floor.current && p.x > -8 && p.x < innerWidth + 8, x: Math.max(size[0] / 2 + 8, Math.min(innerWidth - size[0] / 2 - 8, p.x)), y: Math.max(p.y, roof.current), w: size[0], h: size[1], c: g.trip ? CITIES[g.trip.cities[i] ?? YARD] : CITIES[YARD] } })
      for (let k = 0; k < 4; k++) for (const a of tag) for (const b of tag) {
        if (!a?.on || !b?.on || a === b) continue; const side = Math.abs(a.c.lon - b.c.lon) > Math.abs(a.c.lat - b.c.lat) * 0.7; if (side ? a.c.lon > b.c.lon : a.c.lat < b.c.lat) continue
        // Here a is the one further west, or further north.
        const ox = (a.w + b.w) / 2 + 6 - (side ? b.x - a.x : Math.abs(b.x - a.x)), oy = (a.h + b.h) / 2 + 5 - (side ? Math.abs(b.y - a.y) : b.y - a.y); if (ox <= 0 || oy <= 0) continue
        if (side) { const d = Math.min(ox, oy * 4) / 2; a.x -= d; b.x += d } else { const d = Math.min(oy, ox) / 2; a.y -= d; b.y += d }
      }
      for (const t of tag) { if (!t) continue; const on = String(t.on); if (t.el.dataset.on !== on) t.el.dataset.on = on; t.el.style.transform = `translate3d(${t.x}px,${t.y - 9}px,0) translate(-50%,-100%)` }
      // Cities driven through are quieter: a name appears only where it touches no other label.
      const put = tag.filter((t) => t?.on).map((t) => [t!.x - t!.w / 2, t!.y - 9 - t!.h, t!.x + t!.w / 2, t!.y - 9]); for (let i = 5; i < pins.current.length; i++) {
        const el = pins.current[i], p = at[i]; if (!el) continue; const text = el.textContent!; let size = wide.get(el); if (size?.[2] !== text) wide.set(el, (size = [el.offsetWidth, el.offsetHeight, text])); let on = !!p?.on && !(p.x - size[0] / 2 < wall.current[0] + 6 && p.y - size[1] < wall.current[1]) && p.y > roof.current && p.y < floor.current && p.x > size[0] / 2 + 8 && p.x < innerWidth - size[0] / 2 - 8
        if (on) { const m = el.dataset.on === 'true' ? 0 : 6, r = [p.x - size[0] / 2, p.y - size[1], p.x + size[0] / 2, p.y]; if (put.some((q) => r[0] < q[2] + m && r[2] > q[0] - m && r[1] < q[3] + m && r[3] > q[1] - m)) on = false; else put.push(r) }
        if (el.dataset.on !== String(on)) el.dataset.on = String(on); if (p) { if (el.dataset.past !== String(!!p.past)) el.dataset.past = String(!!p.past); el.style.transform = `translate3d(${p.x}px,${p.y}px,0) translate(-50%,-100%)` }
      }
      const st = stage.current!.style; st.opacity = String(s.on); st.visibility = s.on > 0.004 ? 'visible' : 'hidden'; st.transform = Math.abs(s.k - 1) < 1e-4 ? '' : `translate3d(${s.x}px,${s.y}px,0) scale(${s.k})`; const c = globe.current!.style; c.opacity = String(pic); c.visibility = pic > 0.004 ? 'visible' : 'hidden'
    }
    const fit = () => { const w = Math.max(296, innerWidth - (innerWidth < 640 ? 24 : 72)), n = Math.round(Math.min(46, w / WIDE, Math.max(innerWidth < 640 ? 0 : 30, (innerHeight - 262) / DOCK)) * 2) / 2; setU(n); y.scale(n, spare(n)) }
    fit(); addEventListener('resize', fit); void document.fonts?.load("640 40px 'Mona Sans Variable'").then(() => { y.scale(y.u); g.dress(y.print(1220, 506)) })
    return () => { removeEventListener('resize', fit); y.stop(); g.stop() }
  }, []) // eslint-disable-line
  // Tell the Earth where the truck, the dock and the free space are on the page.
  useLayoutEffect(() => {
    const measure = () => {
      const S = sky.current!, W = S.clientWidth, H = S.clientHeight, st = stage.current!, box = st.offsetParent as HTMLElement, at = box.offsetTop + st.offsetTop, left = box.offsetLeft + st.offsetLeft, up = Math.max(0, Math.min(120, box.offsetTop - 24)), down = Math.max(-220, Math.min(120, Math.min(H, innerHeight) - box.offsetTop - box.offsetHeight - 26)), end = box.offsetTop + foot.current!.offsetTop + down, high = at - up, side = W >= 1000, tall = end - high,
        // On a wide page the board stands beside the Earth, in line with the heading. On a narrow one it is a strip under it.
        bw = side ? 280 : box.offsetWidth, full = side && tall >= 372, text = side && (!full || tall >= 482), strip = side || H < 640 ? 0 : 114, bx = box.offsetLeft, top = high + strip, h = Math.max(260, end - top), from = side ? bx + bw : 0, x = (from + W) / 2, free = W - from, whole = Math.min(h * 0.9, free * 0.62)
      const room: Room = { load: { x: left + (axleAt(false) + MID) * u, y: at + ROAD * u, u }, earth: { x, y: top + h * 0.46, r: Math.min(h * 0.43, free * 0.43) }, land: { x, y: top + h * 0.47, r: Math.min(h * 1.75, free * 1.6) }, road: { x, y: top + h * 0.7, r: Math.min(3300, 1100 + W * 1.05, h * 4.05) }, stop: { x, y: top + h * 0.72, r: Math.min(13000, 4200 + W * 10, h * 17) }, done: { x, y: top + whole + 10, r: whole } }
      roof.current = top + 34; floor.current = end - 18; S.style.setProperty('--foot', `${end}px`); S.style.setProperty('--head', `${top}px`); S.style.setProperty('--bx', `${bx}px`); S.style.setProperty('--by', `${high + 6}px`); S.style.setProperty('--bw', `${bw}px`); wall.current = side ? [bx + bw, high + 6 + (full ? 346 : 106) + (text ? 115 : 0)] : [0, 0]; S.dataset.board = side ? 'side' : strip ? 'strip' : 'none'; const cols = side ? 84 : Math.floor((bw - 24) / 3); setShape((v) => (v.cols === cols && v.map === full && v.text === text ? v : { cols, map: full, text })); box.style.setProperty('--up', `${-up}px`); box.style.setProperty('--down', `${down}px`); planet.current.size(W, H, room)
    }
    measure(); const o = new ResizeObserver(measure); o.observe(sky.current!); return () => o.disconnect()
  }, [u])
  useEffect(() => { planet.current.cargo = load; planet.current.order = order }, [load, order])
  // Work out a good load in the background, a few tries between frames.
  useEffect(() => { const key = order.join(); if (thought.current?.key === key) return; const g = planning(260, order); let t = 0; const some = () => { const end = performance.now() + 4; while (performance.now() < end) { const n = g.next(); if (n.done) { thought.current = { key, steps: n.value }; return } } t = window.setTimeout(some, 12) }; t = window.setTimeout(some, 700); return () => clearTimeout(t) }, [order])

  // Where the orders go
  /** Send an order somewhere else. The stops always fall into the shortest round. */
  const divert = (c: number, city: number) => { const to = swapped(towns, c, city), best = shortest(to, order); setPick(null); setNote(''); requestAnimationFrame(() => document.getElementById(`stop-${c}`)?.focus({ preventScroll: true })); if (city === towns[c]) return; setTowns(to); if (best.join() !== order.join()) { setOrder(best); yard.current.shuffle(best) } }

  // A finger on the Earth
  const spot = (e: React.PointerEvent) => { const r = sky.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const }
  const press = (e: React.PointerEvent) => { if (!e.isPrimary || e.button || (e.target as HTMLElement).closest('button,.board')) return; const [x, y] = spot(e); if (!planet.current.press(x, y, e.timeStamp)) return; e.currentTarget.setPointerCapture(e.pointerId); sky.current!.dataset.hand = '' }
  const stroke = (e: React.PointerEvent) => { if (sky.current!.dataset.hand !== undefined) planet.current.drag(...spot(e), e.timeStamp) }
  const release = (e: React.PointerEvent) => { if (sky.current!.dataset.hand === undefined) return; delete sky.current!.dataset.hand; planet.current.drop(e.timeStamp) }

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

  // What it all means
  const w = weigh(hand?.spot ? { ...load, [hand.id]: hand.spot } : load), t = trouble(load), work = useMemo(() => round(load, order), [load, order]), plan = useMemo(() => journey(towns, order), [towns, order]), inWay = useMemo(() => new Map(work.stops.flatMap((s, i) => s.moved.map((id) => [id, i] as const)).reverse()), [work])
  const stamp = (k: number) => { const d = when(leaves, k); return `${date(d)}, ${time(d)}` }
  const legal = !t.left && t.over.front <= 0 && t.over.rear <= 0 && !t.light, look = hand?.id ?? over, town = (i: number) => CITIES[towns[order[i]]].name
  const word = (() => {
    if (phase !== 'load') return note
    if (look) { const b = by(look), i = load[look] ? inWay.get(look) : undefined; return i === undefined ? `${b.name}, ${b.kg} kg, for ${STOPS[b.stop].who} in ${CITIES[towns[b.stop]].name}.` : `${b.name} is in the way in ${town(i)}. It has to come out and go back in.` }
    if (note) return note; if (t.left === BOXES.length) return `Drag a box into the truck, or ${TAP} it and it finds a place.`
    if (t.over.front > 0) return `The front axle is ${Math.ceil(t.over.front / 10) * 10} kg over. Move weight towards the doors.`; if (t.over.rear > 0) return `The rear axle is ${Math.ceil(t.over.rear / 10) * 10} kg over. Move weight towards the cab.`; if (t.light) return 'Too little weight on the front axle to steer well. Move some towards the cab.'
    if (work.shifts) return `${many(work.shifts, 'box is', 'boxes are')} in the way of an earlier drop, and would have to come out and go back in.`; if (t.left) return `${many(t.left, 'box', 'boxes')} still on the dock.`; return 'Both axles are within their limit, and every drop comes off in order.'
  })()

  const fill = () => {
    const key = order.join(); if (thought.current?.key !== key) { const g = planning(200, order); let n = g.next(); while (!n.done) n = g.next(); thought.current = { key, steps: n.value } }
    const smart = thought.current!.steps, to: Load = Object.fromEntries(smart.map((s) => [s.id, s.spot])); if (sequence(to).every((b) => load[b.id]?.x === to[b.id].x && load[b.id].y === to[b.id].y)) return; commit(to, smart.map((s) => s.id), 0.1)
  }
  /** Draw the curtain, rise until the whole Earth is in view, then follow the truck. */
  const send = async () => {
    setPick(null); if (!legal) { setNote(t.left ? `${many(t.left, 'box is', 'boxes are')} still on the dock.` : ''); if (!calm()) yard.current.vf += 0.25; return }
    const g = planet.current, y = yard.current, go = (trip.current = new Trip(load, order, towns)), n = ++busy.current; setPhase('run'); setReady(false); setLanded(false); setOver(null); setAim(null); setHeld(false); setNow({ km: 0, n: 0, passed: 0, inside: 0, stay: false }); setGone(0); setNote('Drawing the curtain.'); const board = lights.current!; board.over = board.held = false; board.lay(go)
    g.ontick = (s) => { board.show(s);
      setNow((v) => { const k = Math.floor(s.km + 1e-6); return v.km === k && v.n === s.n && v.passed === s.passed && v.inside === s.inside && v.stay === !!s.stay ? v : { km: k, n: s.n, passed: s.passed, inside: s.inside, stay: !!s.stay } }); setGone(s.gone); const at = (i: number) => (slot(i, order) + STOPS[order[i]].wide) / WIDE, a = s.n ? at(s.n - 1) : 0, b = s.n < 4 ? at(s.n) : 1; line.current!.style.transform = `scaleX(${a + (b - a) * s.done})`; if (g.at !== 'run') return
      const c = order[s.n], name = s.n < 4 ? town(s.n) : '', last = go.passes[s.passed - 1], from = last?.leg === s.n ? `Through ${CITIES[last.city].name}, ` : ''
      setNote(s.lead ? `From Mumbai to ${list(order.map((_, i) => town(i)))}.` : s.n > 3 ? (from ? `${from}empty and heading home.` : 'Empty, and heading home to Mumbai.') : !s.stay ? (from ? `${from}on the way to ${name}.` : `On the way to ${name}.`) : s.stay.shift ? `${name}. ${many(s.stay.shift, 'box', 'boxes')} to shift before ${STOPS[c].who} gets its own.` : `At the warehouse in ${name}, ${BOXES.filter((b) => b.stop === c).length} boxes for ${STOPS[c].who}.`)
    }
    g.onend = () => finish(2.2)
    await new Promise<void>((ok) => { if (calm()) { y.closed = 1; y.wake(); ok() } else animate(y.closed, 1, { duration: 0.95, ease: [0.65, 0, 0.2, 1], onUpdate: (v) => { y.closed = v; y.wake() }, onComplete: () => ok() }) }); if (n !== busy.current) return
    g.play(go); g.paused = true; g.ontick(go.at(0)); setTimeout(() => { if (n === busy.current) g.paused = false }, calm() ? 400 : 1750); await g.travel('run', 2.3); if (n === busy.current) setReady(true)
  }
  const finish = (sec: number) => { const g = planet.current, d = trip.current!, n = ++busy.current; g.onend = () => {}; void g.travel('done', sec); setPhase('done'); setLanded(g.t >= d.end - 0.01); setReady(true); setHeld(false); lights.current!.held = false; void wait(calm() ? 0 : sec * 700).then(() => { if (n !== busy.current) return; g.ontick = () => {}; const b = lights.current!; b.over = true; b.show(d.at(d.end)); setLanded(true); line.current!.style.transform = 'scaleX(1)'; setNow({ km: Math.round(d.km), n: 4, passed: d.passes.length, inside: 0, stay: false }); setGone(4); setNote(d.moved ? `All four delivered, through ${d.passes.length} cities. ${many(d.moved, 'box', 'boxes')} had to come out and go back in on the way.` : `All four delivered, through ${d.passes.length} cities on the way. Open a stop for its slip.`) }) }
  const skip = () => { setNote(''); void planet.current.wind(trip.current!.end, 1.9); finish(2.2) }
  const jump = (n: number) => { const g = planet.current; if (phase === 'done') { setSlip((v) => (v === n ? null : n)); return g.face(towns[order[n]]) } g.paused = false; lights.current!.held = false; setHeld(false); void g.leap(trip.current!.stays[n].t0, 1.5) }
  const again = async () => { setSlip(null); const g = planet.current, y = yard.current, n = ++busy.current; g.ontick = () => {}; lights.current!.over = true; g.park(); setPhase('load'); setReady(false); setLoad(EMPTY); g.cargo = EMPTY; y.closed = 0; y.snap(EMPTY); setGone(0); setNote(''); setPast([]); setNext([]); animate(line.current!, { scaleX: 0 }, { duration: calm() ? 0 : 0.5, ease: [0.23, 1, 0.32, 1] }); await g.travel('load', 2.2); if (n === busy.current) { g.clear(); setReady(true) } }
  // The calendar hangs from the date, but never past the edge of the page.
  const spotOf = () => { const b = dated.current!.getBoundingClientRect(), h = dated.current!.closest('header')!.getBoundingClientRect(), x = Math.min(b.left - 14, Math.max((innerWidth - 324) / 2, innerWidth - 324 - 12)) - h.left; return { x, y: b.bottom - h.top + 10, from: b.left - h.left - x + 40 } }
  const copy = async () => { const text = phase === 'done' ? [`Delivery record, left Mumbai ${date(leaves)}`, ...order.map((c, i) => `${i + 1}. ${CITIES[towns[c]].name}, ${STOPS[c].name}, ${stamp(plan.stops[i].km)}: ${BOXES.filter((b) => b.stop === c).map((b) => b.name).join(', ')}`), `Back in Mumbai ${stamp(plan.km)}, ${km(plan.km)} km`].join('\n') : [`Leaves Mumbai ${date(leaves)}, ${km(plan.km)} km round`, ...sequence(load).map((b, i) => `${i + 1}. ${b.name}, ${b.kg} kg, ${STOPS[b.stop].name}, ${CITIES[towns[b.stop]].name}`)].join('\n'); try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { setNote('Your browser blocked the copy.') } }

  /** The cities on the way, as marks along the line under the truck. */
  const marks = useMemo(() => plan.legs.flatMap((w, n) => { const end = (i: number) => (slot(i, order) + STOPS[order[i]].wide) / WIDE, a = n ? end(n - 1) : 0, b = n < 4 ? end(n) : 1; return through(w).map((p) => ({ id: `${n}-${p.city}`, n, city: p.city, x: a + (b - a) * p.part })) }), [plan, order])
  const clock = when(leaves, now.km), home = when(leaves, plan.km), here = phase === 'run' ? marks.filter((m) => m.n === now.n) : []

  // The board in words. On the way out it keeps the last thing it said.
  const boxesIn = (n: number) => order.slice(0, n).reduce((k, c) => k + BOXES.filter((b) => b.stop === c).length, 0), last = marks[now.passed - 1], to = now.n + (now.stay ? 1 : 0), ends = to > 3 ? { name: CITIES[YARD].name, km: plan.km } : { name: town(to), km: plan.stops[to].km }, left = Math.ceil((ends.km - now.km) / 10) * 10
  const back_ = phase === 'done' && landed, facts: Row[] = phase === 'load' ? said.current : back_ ? [{ name: 'Truck', text: 'Home in Mumbai' }, { name: 'Next', text: 'Nothing, all done' }, { name: 'Got in', text: stamp(plan.km) }, { name: 'Delivered', text: `4 of 4 stops, ${BOXES.length} boxes` }]
    : [{ name: 'Truck', text: now.stay ? `Unloading in ${town(now.n)}` : last?.n === now.n ? `Past ${CITIES[last.city].name}` : now.km < 1 ? 'Leaving Mumbai' : `Out of ${now.n ? town(now.n - 1) : 'Mumbai'}` }, { name: 'Next', text: `${ends.name}, ${km(left)} km`, id: ends.name }, { name: 'Arrives', text: stamp(ends.km) }, { name: 'Delivered', text: `${gone} of 4 stops, ${boxesIn(gone) + (gone === now.n ? now.inside : 0)} of ${BOXES.length} boxes`, id: 'd' }]
  useEffect(() => { said.current = facts })

  const lit = aim ?? (look && !hand ? by(look).stop : pick), ghost = hand?.spot ? { ...by(hand.id), ...hand.spot } : null, dist = phase === 'load' ? Math.round(plan.km) : now.km
  const axle = (k: 'front' | 'rear') => { const v = w[k], max = AXLES[k].max, hot = v > max; return (
    <div className="axle" data-hot={hot} data-live={!!hand} style={{ left: axleAt(k === 'rear') * u }}><span><b>{tonnes(v)}</b> of {tonnes(max)} t</span><i style={{ '--v': Math.min(1, v / max) } as CSSProperties}><s /></i><em>{hot ? `${Math.ceil((v - max) / 10) * 10} kg over` : k === 'rear' ? 'Rear axle' : 'Front axle'}</em></div>) }
  return (<>
    <div className="sky" ref={sky} data-phase={phase} data-dive={phase === 'load' && !ready} onPointerDown={press} onPointerMove={stroke} onPointerUp={release} onPointerCancel={release}>
      <canvas ref={globe} role="img" aria-label={phase === 'done' ? 'The Earth, with the finished round drawn on India' : 'The truck driving across a map of India'} />
      <div className="pins" aria-hidden="true">
        {order.map((c, i) => <span key={i} className="pin" data-stop={i} data-done={gone > i} ref={(el) => { pins.current[i] = el }}><em>{gone > i ? <Check size={11} weight="bold" /> : i + 1}</em><b>{CITIES[towns[c]].name}</b>{phase === 'run' && now.n === i && now.inside > 0 && <q>{now.inside} of {BOXES.filter((b) => b.stop === c).length} in</q>}</span>)}
        <span className="pin home" ref={(el) => { pins.current[4] = el }}><b>{CITIES[YARD].name}</b></span>
        {here.map((m, i) => <span key={m.id} className="pin via" ref={(el) => { if (el) pins.current[5 + i] = el; else pins.current.length = 5 }}>{CITIES[m.city].name}</span>)}
      </div>
      <Board ref={lights} on={phase !== 'load'} shape={shape} rows={facts} stop={Math.min(now.n, 3)} />
      <p className="credit" aria-hidden={phase === 'load'}>Roads © OpenStreetMap contributors</p>
    </div>
    <section className="yard" style={{ '--u': `${u}px`, width: WIDE * u } as CSSProperties} data-phase={phase} data-small={u < 21} data-snug={u < 36}>
      <header>
        <div><div className="lead"><h1><Num value={dist} text={km(dist)} live={phase === 'run'} /><span className="sr"> kilometres</span></h1><div className="sub"><span>{phase === 'load' ? 'km there and back' : !back_ ? `of ${km(plan.km)} km` : `km in ${plan.days} days`}<u data-on={phase === 'load' && work.shifts > 0} aria-hidden={!work.shifts}>{work.shifts} to shift</u></span>
          {phase === 'load' ? <span><button type="button" className="leave" ref={dated} aria-haspopup="dialog" aria-expanded={!!dating} onClick={() => setDating(dating ? null : spotOf())}><i>Leaves </i><b><Swap id={iso(leaves)} quick>{date(leaves)}</Swap><CaretUpDown size={12} weight="bold" /></b></button><span>home {date(home)}</span></span> : !back_ ? <time>{date(clock)}, {time(clock)}</time> : <span>Home {stamp(plan.km)}</span>}</div></div><p role="status"><Swap id={word} quick>{word}</Swap></p></div>
        <div className="dates" style={dating ? { left: dating.x, top: dating.y, '--from': `${dating.from}px 0` } as CSSProperties : undefined}><AnimatePresence>{dating && phase === 'load' && <Calendar key="cal" value={leaves} min={earliest()} days={plan.days} drops={plan.stops.map((s, i) => ({ day: s.day - 1, name: town(i) }))} onPick={setLeaves} onClose={(back) => { setDating(null); if (back) dated.current?.focus() }} />}</AnimatePresence></div>
        <div className="tools">
          {phase === 'load' && <button className="plain icon" aria-label="Undo" disabled={!past.length} onClick={undo}><ArrowUUpLeft size={18} weight="bold" /></button>}
          {phase !== 'run' && <button className="plain icon" aria-label={copied ? 'Copied' : phase === 'done' ? 'Copy the delivery record' : 'Copy the loading list'} disabled={phase === 'load' && !Object.keys(load).length} onClick={copy}><Swap id={copied ? 'y' : 'n'}>{copied ? <Check size={18} weight="bold" /> : <CopySimple size={18} weight="bold" />}</Swap></button>}
          {phase === 'load' && <button className="plain" onClick={fill}>Load it for me</button>}
          {phase === 'run' && <button className="plain icon" aria-label={held ? 'Carry on' : 'Pause'} disabled={!ready} onClick={() => { const p = !held; setHeld(p); planet.current.paused = p; lights.current!.held = p; lights.current!.wake(); planet.current.wake() }}><Swap id={held ? 'y' : 'n'}>{held ? <Play size={17} weight="fill" /> : <Pause size={17} weight="fill" />}</Swap></button>}
          <button className="main" data-ready={phase === 'load' ? legal : ready} aria-disabled={phase !== 'done' && !ready} onClick={() => { if (phase === 'done') void again(); else if (ready) void (phase === 'load' ? send() : skip()) }}><Swap id={phase}>{phase === 'load' ? 'Send it' : phase === 'run' ? 'Skip ahead' : 'Load another'}</Swap></button>
        </div>
      </header>
      <div className="stage" ref={stage} inert={phase !== 'load' || !ready} style={{ height: DOCK * u + spare(u), transformOrigin: `${(axleAt(false) + MID) * u}px ${ROAD * u}px` }}>
        <i className="shade" ref={shade} style={{ top: ROAD * u }} />
        <img ref={body} className="body" src="/payload/body.webp" alt="" draggable={false} style={{ left: (axleAt(false) - 3.75) * u, top: (ROAD - 9.5) * u, width: 21.75 * u, height: 9 * u, transformOrigin: `${3.75 * u}px ${9.5 * u}px` }} />
        <img ref={front} className="tyre" src="/payload/front.webp" alt="" draggable={false} style={{ left: (axleAt(false) - 1.25) * u, top: (ROAD - 2.4625) * u }} /><img ref={rear} className="tyre" src="/payload/rear.webp" alt="" draggable={false} style={{ left: (axleAt(true) - 1.25) * u, top: (ROAD - 2.4625) * u }} />
        <div ref={lid} className="lid" style={{ left: axleAt(false) * u, top: ROAD * u }}>
          <canvas ref={curtain} style={{ left: 2.45 * u, top: -9.0 * u, width: 15.25 * u, height: 6.32 * u }} />
          <i className="ghost" data-on={!!ghost} style={ghost ? { width: ghost.w * u - 2, height: ghost.h * u - 2, transform: `translate(${(2.55 + ghost.x) * u + 1}px,${-(FLOOR * 2.5 + ghost.y + ghost.h) * u + 1}px)` } : undefined} />
        </div>
        {BOXES.map((b) => <i key={b.id} className="spot" style={{ transform: `translateX(${(slot(order.indexOf(b.stop), order) + b.dock.x) * u + 1}px)`, top: (DOCK - b.dock.y - b.h) * u + spare(u) + 1, width: b.w * u - 2, height: b.h * u - 2 }} />)}
        {axle('front')}{axle('rear')}
        <div className="boxes" role="group" aria-label="Boxes">{BOXES.map((b) => { const i = load[b.id] ? inWay.get(b.id) : undefined; return (
          <button key={b.id} ref={(el) => { if (el) { els.current.set(b.id, el); yard.current?.add(b.id, el) } }} className="box" data-stop={order.indexOf(b.stop)} data-id={b.id} data-flat={b.h === 1} data-dim={lit !== null && lit !== b.stop && !hand} data-way={i !== undefined} data-held={hand?.id === b.id} style={{ width: b.w * u - 2, height: b.h * u - 2 }} aria-disabled={phase !== 'load'}
            aria-label={`${b.name}, ${b.kg} kilograms, for ${STOPS[b.stop].who} in ${CITIES[towns[b.stop]].name}, ${load[b.id] ? `in the truck${i !== undefined ? `, in the way in ${town(i)}` : ''}` : 'on the dock'}`} aria-pressed={!!load[b.id]}
            onPointerDown={(e) => down(e, b.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onKeyDown={(e) => keys(e, b.id)} onClick={(e) => { if (e.detail === 0) toggle(b.id) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && phase === 'load' && !drag.current) { setOver(b.id); setNote('') } }} onPointerLeave={() => setOver((o) => (o === b.id ? null : o))} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setOver(b.id) }} onBlur={() => setOver(null)}><b>{b.name}</b><span>{b.kg}</span></button>) })}</div>
      </div>
      <div className="route" ref={foot}><i /><i className="done" ref={line} />
        <div className="marks" aria-hidden="true">{marks.map((m, i) => m.n < 4 && <s key={m.id} data-past={phase === 'done' || (phase === 'run' && i < now.passed)} style={{ left: `${m.x * 100}%` }} />)}</div>
        <ol>{order.map((c, i) => { const s = STOPS[c], city = CITIES[towns[c]].name, n = phase === 'load' ? work.stops[i].moved.length : 0, at = when(leaves, plan.stops[i].km); return (
          <motion.li key={c} data-stop={i} data-here={phase === 'run' && now.n === i} data-done={gone > i} initial={false} animate={{ x: slot(i, order) * u }} transition={calm() ? { duration: 0 } : { type: 'spring', visualDuration: 0.42, bounce: 0.08 }} style={{ width: (s.wide + 1.4) * u }} onPointerEnter={(e) => e.pointerType === 'mouse' && phase === 'load' && setAim(c)} onPointerLeave={() => setAim(null)}>
            <button id={`stop-${c}`} disabled={phase !== 'load' && !ready} aria-haspopup={phase === 'run' ? undefined : 'dialog'} aria-expanded={phase === 'load' ? pick === c : phase === 'done' ? slip === i : undefined} aria-label={phase === 'load' ? `${city}, stop ${i + 1}, ${s.name}, ${date(at)}${n ? `, ${n} to shift` : ''}. Change the city` : phase === 'run' ? `${city}. Go to this stop` : `${city}, delivered ${date(at)}. Show the slip`} onClick={() => (phase === 'load' ? setPick((v) => (v === c ? null : c)) : jump(i))}>
              <em>{gone > i ? <Check size={11} weight="bold" /> : i + 1}</em><b>{city}{phase === 'load' && <CaretUpDown size={13} weight="bold" />}</b><span>{s.name}<q>, {gone > i && u >= 40 ? `${short(at)} ${time(at)}` : short(at)}</q><u data-on={n > 0} aria-hidden={!n}>{n} to shift</u></span></button></motion.li>) })}</ol>
        <AnimatePresence>{slip !== null && phase === 'done' && <Slip key={slip} stop={order[slip]} city={town(slip)} at={stamp(plan.stops[slip].km)} km={km(plan.stops[slip].km)} via={list(plan.legs[slip].via.slice(1, -1).map((i) => CITIES[i].name))} x={slot(slip, order) * u + 10} clear={innerWidth >= 1000 ? 292 : 0} room={WIDE * u} onClose={(back) => { const c = order[slip]; setSlip(null); if (back) document.getElementById(`stop-${c}`)?.focus() }} />}</AnimatePresence>
        <AnimatePresence>{pick !== null && phase === 'load' && <Picker key={pick} stop={pick} towns={towns} order={order} at={(slot(order.indexOf(pick), order) + 2) * u} room={WIDE * u} onPick={(city) => divert(pick, city)} onClose={(back) => { setPick(null); if (back) document.getElementById(`stop-${pick}`)?.focus() }} />}</AnimatePresence>
      </div>
    </section>
  </>)
}
