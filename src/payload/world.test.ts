import { describe, expect, it } from 'vitest'
import { along, ashore, CITIES, CORNERS, dot, gapOf, journey, north, PICK, place, ROADS, shortest, swing, way, YARD, type V } from './world'

const EARTH = 6371, name = (i: number) => CITIES[i].name
describe('the world', () => {
  it('puts places where they are on Earth', () => { expect(place(0, 90)[1]).toBeCloseTo(1); expect(gapOf(place(0, 0), place(90, 0))).toBeCloseTo(Math.PI / 2); expect(gapOf(CITIES[0].p, CITIES[1].p) * EARTH).toBeGreaterThan(1130); expect(gapOf(CITIES[0].p, CITIES[1].p) * EARTH).toBeLessThan(1170) })
  it('knows land from sea', () => { for (const c of CITIES.filter((c) => c.name !== 'Mumbai')) expect(ashore(c.p), c.name).toBe(true); expect(ashore(place(70, 15))).toBe(false); expect(ashore(place(88, 15))).toBe(false) })
  it('points north', () => { const p = place(77, 28); expect(dot(north(p), p)).toBeCloseTo(0); expect(gapOf(place(77, 29), p)).toBeCloseTo(dot(north(p), place(77, 29)), 4) })
  it('has a road that is longer than a straight line, and not by much', () => { for (const r of ROADS) { const straight = gapOf(CITIES[r.a].p, CITIES[r.b].p) * EARTH; expect(r.km / straight, `${name(r.a)} to ${name(r.b)}`).toBeGreaterThan(1); expect(r.km / straight, `${name(r.a)} to ${name(r.b)}`).toBeLessThan(1.6) } })
  it('finds a way between any two cities that can be picked', () => { for (let a = 0; a <= PICK; a++) for (let b = 0; b <= PICK; b++) if (a !== b) { const w = way(a, b); expect(Number.isFinite(w.km)).toBe(true); expect(gapOf(w.line[0], CITIES[a].p)).toBeLessThan(1e-6); expect(gapOf(w.line.at(-1)!, CITIES[b].p)).toBeLessThan(1e-6); expect(w.km).toBeCloseTo(way(b, a).km) } })
  it('goes from Mumbai to Delhi by way of Ahmedabad and Jaipur', () => expect(way(0, 1).via.map(name)).toEqual(['Mumbai', 'Surat', 'Ahmedabad', 'Udaipur', 'Jaipur', 'Delhi']))
  it('has no bend a truck could not take', () => { for (let a = 0; a <= PICK; a++) for (let b = a + 1; b <= PICK; b++) { const w = way(a, b); let was = along(w, 0).dir; for (let d = 0.002; d < w.len; d += 0.002) { const dir = along(w, d).dir; expect(dot(dir, was), `${name(a)} to ${name(b)}`).toBeGreaterThan(0.9); was = dir } } })
  it('picks the shortest way round', () => { const j = journey(CORNERS, shortest(CORNERS)); expect(j.legs.map((l) => name(l.a))).toEqual(['Mumbai', 'Delhi', 'Kolkata', 'Chennai', 'Bengaluru']); expect(j.legs.at(-1)!.b).toBe(YARD); expect(j.km).toBeGreaterThan(5700); expect(j.km).toBeLessThan(6100); for (const r of [[1, 0, 2, 3], [0, 2, 1, 3], [3, 1, 2, 0]]) expect(journey(CORNERS, r).km).toBeGreaterThanOrEqual(j.km) })
  it('turns the short way round', () => { const up: V = [0, 0, 1], v = swing([1, 0, 0], [0, 1, 0], up, 0.5); expect(v[0]).toBeCloseTo(Math.SQRT1_2); expect(v[1]).toBeCloseTo(Math.SQRT1_2) })
})
