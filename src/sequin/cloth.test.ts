import { expect, test } from 'vitest'
import { Cloth, HOLD, Knob, seen, slot, turnFor } from './cloth'
const run = (c: Cloth, s: number) => { for (let i = 0; i < s * 240; i++) c.step(1 / 240) }
const make = (side: 0 | 1 = 0) => { const c = new Cloth(); c.lay(5, 3.3, 0.155, side); return c }

test('the big sequin sits exactly under the finger', () => {
  for (let x = -1.05; x <= 1.05; x += 0.05) expect(seen(turnFor(x))).toBeCloseTo(x, 3)
  expect(turnFor(-9)).toBe(HOLD); expect(turnFor(9)).toBe(Math.PI - HOLD)
})
test('no sequin is sewn inside the slot', () => { const c = make(); for (let i = 0; i < c.n; i++) expect(slot(c.x[i], c.y[i])).toBeGreaterThan(0) })
test('a turn reaches every sequin, both ways', () => {
  const c = make(); c.release(1); run(c, 3); expect(c.loose).toBe(false); expect(c.side.every((s) => s === 1)).toBe(true); expect(c.night).toBeGreaterThan(0.97)
  c.release(0); run(c, 3); expect(c.side.every((s) => s === 0)).toBe(true); expect(c.night).toBeLessThan(0.03)
})
test('flipping back halfway ends clean', () => { const c = make(); c.release(1); run(c, 0.4); expect(c.night).toBeGreaterThan(0.05); expect(c.night).toBeLessThan(0.95); c.settle(); c.release(0); run(c, 3); expect(c.side.every((s) => s === 0)).toBe(true) })
test('brushing right lays night, left lays day, passing over changes nothing', () => {
  const c = make(); c.brush(0, 2, 0.1, 0, false); expect(c.side.some(Boolean)).toBe(false)
  c.brush(0, 2, 0.1, 0, true); expect(c.side.some(Boolean)).toBe(true); for (let i = 0; i < 3; i++) c.brush(0, 2, -0.1, 0, true); expect(c.side.some(Boolean)).toBe(false)
})
test('the big sequin lands, bounces and comes to rest', () => {
  const k = new Knob(); k.goal = 1; let hits = 0, land = 0
  for (let i = 0; i < 480; i++) { k.step(1 / 240); if (k.hit > 0.2) { hits++; land ||= i / 240 } }
  expect(hits).toBeGreaterThan(1); expect(land).toBeGreaterThan(0.2); expect(land).toBeLessThan(0.5); expect(k.at).toBeCloseTo(Math.PI - HOLD, 1)
})
