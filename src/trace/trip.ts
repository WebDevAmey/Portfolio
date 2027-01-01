import { BOXES, type Route } from './load'
import { along, CITIES, ease, journey, swing, through, unit, add, dot, type Towns, type V, type Way } from './world'

type Leg = { way: Way; t0: number; t1: number; km: number; sum: number }
type Stay = { t0: number; t1: number; n: number; boxes: { id: string; t0: number; t1: number }[] }
export type Pass = { city: number; leg: number; part: number; km: number }
/** The whole round as a function of time. Ask for any moment, in any order, and you get the same picture. */
export class Trip {
  /** The first seconds: the Earth turns to India and the route draws itself. */
  static LEAD = 4.6
  legs: Leg[] = []; stays: Stay[] = []; passes: Pass[] = []; end; km; len = 0; cities: number[]
  constructor(towns: Towns, public route: Route) {
    const plan = journey(towns, route); let t = Trip.LEAD, km = 0; this.km = plan.km; this.cities = route.map((c) => towns[c])
    plan.legs.forEach((way, n) => {
      const sec = 2.2 + way.len * 13; this.legs.push({ way, t0: t, t1: (t += sec), km, sum: this.len }); this.passes.push(...through(way).map((p) => ({ ...p, leg: n, km: km + way.km * p.part }))); km += way.km; this.len += way.len
      if (n < 4) { const mine = BOXES.filter((b) => b.stop === route[n]), t0 = t; this.stays.push({ n, t0, t1: (t += 2.2 + mine.length * 0.42), boxes: mine.map((b, i) => ({ id: b.id, t0: t0 + 0.7 + i * 0.42, t1: t0 + 1.4 + i * 0.42 })) }) }
    }); this.end = t
  }
  at(t: number) {
    t = Math.max(0, Math.min(this.end, t)); let n = 0; while (n < 4 && t >= this.legs[n + 1].t0) n++
    const g = this.legs[n], done = ease(g.t0, g.t1, t), stay = t >= g.t1 && n < 4 ? this.stays[n] : undefined, { p, dir } = along(g.way, g.way.len * done), km = g.km + g.way.km * done
    /** It turns on the spot to face the next road before it leaves. */
    const face = stay ? swing(dir, along(this.legs[n + 1].way, 0).dir, p, ease(stay.t1 - 0.6, stay.t1, t)) : dir
    const inside = stay ? stay.boxes.filter((b) => t >= b.t1).length : 0, full = stay && inside === stay.boxes.length, gone = n + (full ? 1 : 0), last = gone ? this.stays[gone - 1].boxes.at(-1)!.t1 : 0
    return { t, n, p, dir: unit(add(face, p, -dot(face, p))) as V, done, stay, km, gone, inside: full ? 0 : inside, since: gone ? t - last : -1, lead: t < Trip.LEAD, going: !stay && t > Trip.LEAD && t < this.end, passed: this.passes.filter((q) => q.leg < n || (q.leg === n && q.part <= done)).length, drawn: ease(1.5, Trip.LEAD - 0.5, t), far: g.sum + g.way.len * done, city: CITIES[this.cities[n] ?? 0] }
  }
  /** The moment the truck has covered this many kilometres. */
  time(km: number) { let n = 0; while (n < 4 && km > this.legs[n + 1].km) n++; const g = this.legs[n], part = Math.max(0, Math.min(1, (km - g.km) / g.way.km)); let a = g.t0, b = g.t1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (ease(g.t0, g.t1, m) < part) a = m; else b = m } return b }
}
export type Moment = ReturnType<Trip['at']>
