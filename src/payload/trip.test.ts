import { describe, expect, it } from 'vitest'
import { BOXES, plan, type Load } from './load'
import { apart, parked, Trip } from './trip'
import { add, ashore, CITIES, CORNERS, dot, north, PICK, unit, YARD } from './world'

const loadOf = (s: ReturnType<typeof plan>): Load => Object.fromEntries(s.map((v) => [v.id, v.spot])), good = loadOf(plan(260)), trip = new Trip(good, [0, 1, 2, 3], CORNERS), short = new Trip(good, [3, 0, 2, 1], [2, 3, 1, 4])
describe('the round', () => {
  it('starts full at the yard and ends there empty', () => { const a = trip.at(0), b = trip.at(trip.end); expect(apart(a.truck.c, CITIES[YARD].p)).toBeLessThan(0.1); expect(apart(b.truck.c, CITIES[YARD].p)).toBeLessThan(0.1); expect(a.km).toBe(0); expect(b.km).toBeCloseTo(trip.km); expect(a.items).toHaveLength(BOXES.length); expect(b.items).toHaveLength(0); expect(b.gone).toBe(4) })
  it('stops in the middle of each city, in order', () => { trip.stays.forEach((s, i) => expect(apart(trip.at(s.t0 + 0.1).truck.c, CITIES[CORNERS[i]].p)).toBeLessThan(0.1)) })
  it('never jumps: the truck and every box move a little at a time', () => {
    for (const t of [trip, short]) { let was = t.at(0); for (let x = 1 / 120; x < t.end; x += 1 / 120) { const now = t.at(x); expect(apart(now.truck.c, was.truck.c)).toBeLessThan(1.6); expect(dot(now.truck.x, was.truck.x), `turn at ${x.toFixed(2)}`).toBeGreaterThan(0.985); expect(now.km).toBeGreaterThanOrEqual(was.km); for (const i of now.items) { const w = was.items.find((v) => v.id === i.id); if (w) expect(Math.hypot(i.c[0] - w.c[0], i.c[1] - w.c[1], i.c[2] - w.c[2]) / 0.0012).toBeLessThan(2.4) } was = now } }
  })
  it('keeps the camera times in order', () => { for (const t of [trip, short]) { let last = -1; for (let x = 0; x < t.end; x += 0.05) { const s = t.shot(x); expect(s.a.t).toBeGreaterThanOrEqual(last); expect(s.b.t).toBeGreaterThan(s.a.t); last = s.a.t } } })
  it('puts what was in the way back in the truck', () => { const t = new Trip(good, [3, 2, 1, 0], CORNERS); expect(t.moved).toBeGreaterThan(0); const s = t.stays[0]; expect(Object.keys(t.aboard(s.shut))).toHaveLength(BOXES.filter((b) => b.stop !== 3).length) })
  it('stands every building on land, behind the truck and clear of the roads it drives', () => {
    for (let a = 1; a <= PICK; a++) { const others = [1, 6, 9, 10, 8, 2].filter((c) => c !== a).slice(0, 3), t = new Trip({}, [0, 1, 2, 3], [a, ...others]); [...t.cities, YARD].forEach((c, n) => { const p = CITIES[c].p, d = t.door(n), v = unit(add(d, p, -dot(d, p))); expect(dot(v, north(p)), CITIES[c].name).toBeGreaterThan(0.3); expect(ashore(d), CITIES[c].name).toBe(true); for (const l of [t.legs[n].way, t.legs[(n + 1) % 5].way]) for (const q of l.line) expect(apart(q, d), `${CITIES[c].name}, ${CITIES[l.a].name} to ${CITIES[l.b].name}`).toBeGreaterThan(7.5) }) }
  })
  it('parks side on', () => { for (const w of [true, false]) expect(Math.abs(dot(parked(CITIES[1].p, w), north(CITIES[1].p)))).toBeLessThan(0.25) })
})
