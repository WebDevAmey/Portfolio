import { BOXES, by, round, sequence, settle, STOPS, type Load, type Route, type Spot } from './load'
import { A_DAY, add, along, angle, ashore, CITIES, cross, dot, ease, gapOf, journey, lerp, north, PICK, ROADS, S, swing, through, times, turn, unit, walk, YARD, type Towns, type V, type Way } from './world'

/** The middle of the truck, in squares back from its front axle. */
export const MID = 7
/** How far the floor sits below the true ground so both axles touch a round world. */
const SINK = 0.05
/** Where something is and how it stands. o is the spot on the ground it grows from when seen from far away. */
export type Frame = { c: V; x: V; y: V; z: V }
/** x runs back from the cab, y up, z out of the side we look at. */
export const frame = (p: V, h: V): Frame => ({ c: p, x: times(h, -1), y: p, z: cross(p, h) })
export const inTruck = (f: Frame, x: number, y: number, z: number): V => add(add(times(f.c, 1 + S * (y - SINK)), f.x, S * (x - MID)), f.z, S * z)
/** Parked, the truck stands side on to us with its back doors turned a little our way. */
export const parked = (p: V, west: boolean): V => { const n = north(p), e = cross(n, p); return unit(add(times(e, west ? -1 : 1), n, 0.2)) }

/** How many squares of the load lie between two places. */
export const apart = (a: V, b: V) => gapOf(a, b) / S
/** How far a city's building stands from the middle of its square, in squares of the load. */
export const OFF = 16.5
/** Which way it stands: to the north, so the truck is always in front of it, but on dry land and clear of these roads. */
export function siteOf(i: number, roads: V[][], lean = 0): V {
  const c = CITIES[i].p, n = north(c), near = roads.flat().filter((q) => apart(q, c) < 40); let best = n, low = Infinity
  for (let a = -70; a <= 70; a += 5) {
    const v = turn(n, c, (a * Math.PI) / 180), at = walk(c, v, S * OFF), gap = near.reduce((g, q) => Math.min(g, apart(q, at)), 20), wet = [0, 90, 180, 270].filter((r) => !ashore(walk(at, turn(north(at), at, (r * Math.PI) / 180), S * 5))).length
    const cost = Math.abs(a - lean) / 70 + Math.max(0, 13 - gap) * 0.4 + wet * 0.7 + (ashore(at) ? 0 : 3); if (cost < low) { low = cost; best = v }
  }
  return best
}
/** The usual spots, clear of every road there is. */
export const SITES: V[] = CITIES.slice(0, PICK + 1).map((_, i) => siteOf(i, ROADS.map((r) => r.line)))

type Place = { k: 'truck'; s: Spot } | { k: 'pile'; n: number; x: number; y: number; far: number } | { k: 'door'; n: number }
type Move = { t0: number; t1: number; from: Place; to: Place }
type Leg = { t0: number; t1: number; way: Way; from: V; to: V; km: number; sum: number; out: number; in: number }
/** A city the truck drives through: which one, on which leg, and how far into the round. */
export type Pass = { city: number; leg: number; part: number; at: number; km: number }
type Stay = { t0: number; t1: number; shut: number; n: number; shift: number }
/** k is its size, on how much of it still rides on the truck's springs. */
export type Item = Frame & { id: string; k: number; on: number; o: V }
/** How the camera stands: the whole Earth, the country, following the truck, or close by at a stop. deep is how far it pulls back on the road. */
export type Shot = 'earth' | 'land' | 'road' | 'stop'
type Key = { t: number; shot: Shot; deep: number; n: number }

/** The whole round as a function of time. Ask for any moment, in any order, and you get the same picture. */
export class Trip {
  /** Where the building of each city on this round stands, from the middle of its square. The yard is last. */
  sites: V[] = []
  /** The first seconds: the Earth, then the country, while the route draws itself. */
  static LEAD = 5
  /** When each box comes off the truck (o0 to o1) and when it goes into the warehouse (t0 to t1), in the order of the drops. */
  flights: { id: string; n: number; o0: number; o1: number; t0: number; t1: number }[] = []; passes: Pass[] = []; legs: Leg[] = []; stays: Stay[] = []; end = 0; km; len = 0; cities: number[]; moved; private moves = new Map<string, Move[]>(); private halts: Frame[] = []; private knocks: { t: number; n: number }[] = []; private keys: Key[] = []
  constructor(public load: Load, public route: Route, public towns: Towns) {
    const plan = journey(towns, route), work = round(load, route); this.km = plan.km; this.moved = work.shifts; this.cities = route.map((c) => towns[c]); let t = Trip.LEAD, left = load, was = parked(CITIES[YARD].p, true), km = 0
    const go = (id: string, t0: number, sec: number, from: Place, to: Place) => { if (!this.moves.has(id)) this.moves.set(id, []); this.moves.get(id)!.push({ t0, t1: t0 + sec, from, to }) }
    const key = (t: number, shot: Shot, deep = 0) => this.keys.push({ t, shot, deep, n: this.legs.length - 1 }); key(0, 'earth'); key(1.7, 'earth'); key(3.7, 'land'); key(Trip.LEAD - 0.1, 'land')
    const leg = (w: Way, home: boolean) => {
      const p = CITIES[w.b].p, a = along(w, w.len).dir, next = home ? null : along(plan.legs[this.legs.length + 1], 0).dir, e = cross(north(p), p), sec = 2.1 + w.len * 10, roads = [w.line, plan.legs[(this.legs.length + 1) % 5].line], like = home || dot(a, e) + (next ? dot(next, e) : 0) < 0, roomy = (west: boolean) => dot(siteOf(w.b, roads, west ? -40 : 40), e) * (west ? 1 : -1) > 0.2,
        // By the sea there may be no room behind the truck. Then it parks the other way round.
        to = parked(p, home || (roomy(like) || !roomy(!like) ? like : !like)), deep = Math.min(1, 0.35 + w.len / 0.16)
      const first = !this.legs.length; key(t + sec * (first ? 0.3 : 0.4), 'road', deep); key(t + sec * (home ? 0.4 : 0.52), 'road', deep); this.legs.push({ t0: t, t1: t + sec, way: w, from: was, to, km, sum: this.len, out: angle(was, along(w, 0).dir, CITIES[w.a].p), in: angle(a, to, p) }); this.len += w.len; km += w.km; was = to; t += sec; key(home ? t + 0.3 : t + 0.05, home ? 'land' : 'stop')
    }
    route.forEach((c, n) => {
      leg(plan.legs[n], false); this.halts.push(frame(CITIES[towns[c]].p, was)); const t0 = t, moved = work.stops[n].moved, mine = BOXES.filter((b) => b.stop === c && left[b.id]), out = sequence(left).map((b) => b.id).reverse(); t += 0.3
      // What is in the way comes off first and waits further back.
      const shift = moved.length, wait = new Map<string, Place>(); let x = 0, y = 0, wide = 0
      out.filter((id) => moved.includes(id)).forEach((id, i) => { const b = by(id); if (y + b.h > 4) { x += wide; y = wide = 0 } const to: Place = { k: 'pile', n, x: x + b.w / 2 - 2.5, y: y + b.h / 2, far: 24 }; y += b.h; wide = Math.max(wide, b.w); wait.set(id, to); go(id, t + i * 0.08, 0.8, { k: 'truck', s: left[id] }, to) }); if (shift) t += 0.5 + shift * 0.08
      const bare = settle(Object.fromEntries(Object.entries(left).filter(([id]) => by(id).stop !== c && !moved.includes(id)))), next = settle(Object.fromEntries(Object.entries(left).filter(([id]) => by(id).stop !== c)))
      out.filter((id) => by(id).stop === c).forEach((id, i) => { const b = by(id); go(id, t + i * 0.13 - i * i * 0.006, 0.86, { k: 'truck', s: left[id] }, { k: 'pile', n, x: b.dock.x + b.w / 2 - STOPS[c].wide / 2, y: b.dock.y + b.h / 2, far: 14.8 }) }); t += 0.72 + mine.length * 0.11
      for (const id of Object.keys(next)) if (!moved.includes(id)) { let now = left[id]; for (const to of [bare[id], next[id]]) if (now.y !== to.y) { go(id, t, 0.22, { k: 'truck', s: now }, { k: 'truck', s: to }); now = to } }
      if (shift) { sequence(next).map((b) => b.id).filter((id) => moved.includes(id)).forEach((id, i) => go(id, t + i * 0.08, 0.8, wait.get(id)!, { k: 'truck', s: next[id] })); t += 0.72 + shift * 0.08 }
      // The curtain closes while the boxes go indoors one by one, and the building gives a little as it takes each in.
      const shut = t + 0.12; [...mine].sort((p, q) => q.dock.y - p.dock.y || q.dock.x - p.dock.x).forEach((b, i) => { const at = t + 0.2 + i * 0.13, m = this.moves.get(b.id)!.at(-1)!; go(b.id, at, 0.66, m.to, { k: 'door', n }); this.knocks.push({ t: at + 0.6, n }) })
      t += 0.95 + mine.length * 0.13; this.stays.push({ t0, t1: t, shut, n, shift }); key(t - 0.1, 'stop'); left = next
    })
    leg(plan.legs.at(-1)!, true); this.end = t
    this.flights = route.flatMap((c, n) => BOXES.filter((b) => b.stop === c && this.moves.has(b.id)).map((b) => { const all = this.moves.get(b.id)!, m = all.at(-1)!, o = all.at(-2)!; return { id: b.id, n, o0: o.t0, o1: o.t1, t0: m.t0, t1: m.t1 } }).sort((a, b) => a.t0 - b.t0))
    // Each building stands towards the back of the parked truck, so its doors and the boxes going in stay in view.
    this.sites = [...this.cities, YARD].map((c, i) => siteOf(c, [plan.legs[i % 5], plan.legs[(i + 1) % 5]].map((w) => w.line), i > 3 ? 0 : this.west(i) ? -40 : 40))
    this.passes = this.legs.flatMap((g, leg) => through(g.way).map(({ city, part }): Pass => ({ city, leg, part, at: g.sum + g.way.len * part, km: g.km + g.way.km * part })))
  }

  door(n: number): V { return walk(CITIES[this.cities[n] ?? YARD].p, this.sites[n], S * OFF) }
  /** Just inside the middle door of the warehouse. */
  private inside(n: number): V { const d = this.door(n); return walk(d, times(north(d), -1), S * 1) }
  halt(n: number) { return this.halts[n] }
  /** Is the truck facing west at this stop? */
  west(n: number) { const h = this.halts[n], p = h.c; return dot(h.x, cross(north(p), p)) > 0 }
  private place(p: Place, truck: Frame, id: string): Item {
    const b = by(id); if (p.k === 'truck') return { id, k: 1, on: 1, o: truck.c, c: inTruck(truck, 2.55 + p.s.x + b.w / 2, 2.9 + p.s.y + b.h / 2, 0), x: truck.x, y: truck.y, z: truck.z }
    const h = this.halts[p.n]; if (p.k === 'door') return { id, k: 0.55, on: 0, o: h.c, c: times(this.inside(p.n), 1 + S * 2.4), x: h.x, y: h.y, z: h.z }
    const c = walk(h.c, h.x, S * p.far), x = unit(add(h.x, c, -dot(h.x, c))); return { id, k: 1, on: 0, o: h.c, c: add(times(c, 1 + S * p.y), x, S * p.x), x, y: c, z: cross(x, c) }
  }
  private box(id: string, t: number, truck: Frame): Item | null {
    const all = this.moves.get(id); if (!all) return null; let m = all[0]; for (const v of all) if (v.t0 <= t) m = v
    if (t <= m.t0) return this.place(m.from, truck, id); if (t >= m.t1) return m.to.k === 'door' ? null : this.place(m.to, truck, id)
    const s = (t - m.t0) / (m.t1 - m.t0), mix = (a: Item, b: Item, q: number, up: number, k = lerp(a.k, b.k, q)): Item => { const c = add(add(times(a.c, 1 - q), b.c, q), b.y, up), y = unit(add(times(a.y, 1 - q), b.y, q)), x0 = add(times(a.x, 1 - q), b.x, q), x = unit(add(x0, y, -dot(x0, y))); return { id, c, x, y, z: cross(x, y), k, on: lerp(a.on, b.on, q), o: b.o } }
    if (m.from.k === 'truck' && m.to.k === 'truck') return mix(this.place(m.from, truck, id), this.place(m.to, truck, id), s * s, 0)
    if (m.to.k === 'door') return mix(this.place(m.from, truck, id), this.place(m.to, truck, id), ease(0, 1, s), Math.sin(Math.PI * s) * S * 6, 1 - 0.45 * ease(0.25, 0.9, s))
    // Out of the back: along the floor to the doors, then down in an arc. The same path in reverse to go back in.
    const back = m.to.k === 'truck', q = back ? 1 - s : s, hold = (back ? m.to : m.from) as Extract<Place, { k: 'truck' }>, pile = this.place(back ? m.from : m.to, truck, id), b = by(id), CUT = 0.42
    const slide = Math.min(1, q / CUT), from = 2.55 + hold.s.x + b.w / 2, lx = lerp(from, Math.max(from, 18.6 + b.w / 2), slide * slide), ride: Item = { id, k: 1, on: 1, o: truck.c, c: inTruck(truck, lx, 2.9 + hold.s.y + b.h / 2, 0), x: truck.x, y: truck.y, z: truck.z }; if (q < CUT) return ride
    const f = (q - CUT) / (1 - CUT); return mix(ride, pile, 1 - (1 - f) ** 1.7, Math.sin(Math.PI * f) * S * 1.6)
  }

  at(t: number) {
    t = Math.max(0, Math.min(this.end, t)); let n = 0; while (n < this.legs.length - 1 && t >= this.legs[n + 1].t0) n++
    const g = this.legs[n], done = ease(g.t0, g.t1, t), d = g.way.len * done, { p, dir } = along(g.way, d), turned = Math.min(0.024, g.way.len * 0.4), rest = g.way.len - d
    const h = rest < turned ? swing(dir, g.to, p, ease(turned, 0, rest), g.in) : swing(g.from, dir, p, ease(0, turned, d), g.out), truck = frame(p, h), stay = t >= g.t1 ? this.stays[n] : undefined
    const open = stay ? ease(stay.t0 + 0.02, stay.t0 + 0.5, t) * (1 - ease(stay.shut, stay.shut + 0.5, t)) : 0, km = g.km + g.way.km * done
    const pop = [0, 0, 0, 0]; for (const k of this.knocks) if (t > k.t && t < k.t + 0.9) pop[k.n] += 0.09 * Math.exp(-(t - k.t) * 7) * Math.cos((t - k.t) * 24)
    // How many are fully delivered: the last box is through the door.
    let gone = 0; for (const k of this.knocks) if (t >= k.t) gone = Math.max(gone, this.knocks.some((q) => q.n === k.n && q.t > t) ? k.n : k.n + 1)
    const gate = stay ? ease(stay.t0 + 0.1, stay.t0 + 0.75, t) * (1 - ease(stay.t1 - 0.4, stay.t1 - 0.02, t)) : 0, inside = this.knocks.filter((q) => q.n === n && t >= q.t).length, passed = this.passes.filter((p) => p.at <= g.sum + d + 1e-6).length
    /** Seconds since the last box of a stop went in. */
    const landed = gone ? t - this.knocks.reduce((m, k) => (k.n === gone - 1 ? Math.max(m, k.t) : m), 0) : -1
    return { t, n, landed, gate, inside, passed, going: !stay && t > g.t0, lead: t < Trip.LEAD, done, stay, truck, open, km, day: Math.min(Math.floor(this.km / A_DAY) + 1, Math.floor(km / A_DAY) + 1), pop, gone, drawn: ease(1, Trip.LEAD - 0.3, t), far: g.sum + d, items: BOXES.map((b) => this.box(b.id, t, truck)).filter((b): b is Item => !!b) }
  }
  /** Which two views the camera is between, and how far along. */
  shot(t: number) { let i = 0; while (i < this.keys.length - 2 && t >= this.keys[i + 1].t) i++; const a = this.keys[i], b = this.keys[i + 1], s = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))); return { a, b, s: s * s * s * (s * (6 * s - 15) + 10) } }
  /** Boxes still on board, for the springs. */
  aboard(t: number): Load { const out: Load = {}; for (const [id, all] of this.moves) { let at = all[0].from; for (const m of all) if (t >= m.t0 + 0.3) at = m.to; if (at.k === 'truck') out[id] = at.s } return out }
}
