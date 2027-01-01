import { describe, expect, it } from 'vitest'
import { USUAL } from './load'
import { LIMIT, Pace, STEP } from './pace'
import { Trip } from './trip'
import { A_DAY, CORNERS, journey, shortest, type Towns } from './world'

const ROUNDS: Towns[] = [CORNERS, [2, 5, 7, 11], [3, 4, 8, 10], [1, 2, 3, 5]]
describe('pace', () => {
  it('never goes over the limit, and is close to standing at every stop', () => { for (const towns of ROUNDS) { const j = journey(towns, shortest(towns, USUAL)), p = new Pace(j.legs, j.km); expect(p.top).toBeLessThanOrEqual(LIMIT); expect(p.top).toBeGreaterThan(58); for (const s of j.stops) expect(p.speed(s.km)).toBeLessThan(18) } })
  it('drives from eight to six and never at night', () => { const j = journey(CORNERS, shortest(CORNERS)), p = new Pace(j.legs, j.km), d = new Date(2027, 0, 4); let was = 0; for (let k = 0; k <= j.km; k += STEP * 2) { const t = p.when(d, k), h = t.getHours() + t.getMinutes() / 60; expect(h).toBeGreaterThanOrEqual(8); expect(h).toBeLessThanOrEqual(18); expect(+t).toBeGreaterThanOrEqual(was); was = +t } expect(p.when(d, 0)).toEqual(new Date(2027, 0, 4, 8)); expect(p.when(d, j.km).getDate()).toBe(4 + j.days - 1); expect(p.when(d, A_DAY).getHours()).toBe(8) })
  it('has a clock that agrees with the speed', () => { const j = journey(CORNERS, shortest(CORNERS)), p = new Pace(j.legs, j.km), d = new Date(2027, 0, 4), a = 900, b = 1300; let h = 0; for (let k = a; k < b; k += 1) h += 1 / p.speed(k + 0.5); expect((+p.when(d, b) - +p.when(d, a)) / 36e5).toBeCloseTo(h, 0) })
})
describe('trip', () => {
  const route = shortest(CORNERS), t = new Trip(CORNERS, route)
  it('covers the whole round, stop by stop', () => { expect(t.at(0).km).toBe(0); expect(t.at(t.end).km).toBeCloseTo(t.km); expect(t.at(t.end).gone).toBe(4); let was = 0, gone = 0; for (let s = 0; s < t.end; s += 0.05) { const m = t.at(s); expect(m.km).toBeGreaterThanOrEqual(was - 1e-6); expect(m.gone).toBeGreaterThanOrEqual(gone); was = m.km; gone = m.gone } })
  it('is where you ask it to be', () => { for (const k of [10, 700, 1500, 3000, 5000, 5900]) expect(t.at(t.time(k)).km).toBeCloseTo(k, 0) })
  it('counts every box in before it calls a stop done', () => { for (const s of t.stays) { expect(t.at(s.boxes.at(-1)!.t1 - 0.01).gone).toBe(s.n); expect(t.at(s.boxes.at(-1)!.t1).gone).toBe(s.n + 1) } })
})
