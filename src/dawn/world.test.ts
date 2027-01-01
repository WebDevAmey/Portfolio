import { expect, test, vi } from 'vitest'
import { ARM, BANG, curve, DONE, END, GO, World } from './world'

vi.setConfig({ testTimeout: 40000 }) // plays whole loads, so a busy machine needs the time
const run = (w: World, value: number, secs: number) => { for (let i = 0; i < secs * 120; i++) { w.step(1 / 120, value); if (w.done) return i / 120 } return secs }

test('nothing happens before the load starts', () => { const w = new World(); run(w, 0, 5); expect([w.s, w.bang, w.end]).toEqual([0, 0, 0]) })
test('the bang comes first, then the bar moves', () => { const w = new World(); run(w, 30, GO - 0.05); expect(w.s).toBe(0); expect(w.bang).toBeGreaterThan(0.6); run(w, 30, 4); expect(w.s).toBeCloseTo(0.3, 2) })
test.each([false, true])('waits at 99 and finishes soon after 100 (still: %s)', (still) => {
  const w = new World(still); run(w, 99, 8); expect(w.done).toBe(false); expect(w.end).toBe(0)
  expect(run(w, 100, 10)).toBeLessThan(DONE + 1.5); expect(w.done).toBe(true)
})
test('0 straight to 100 still plays the whole thing', () => { const w = new World(); expect(run(w, 100, 12)).toBeLessThan(7.5); expect(w.done).toBe(true) })
test.each([0, 25, 50, 80])('at %s the front stands where the progress is', (v) => { const w = new World(); run(w, v, 6); expect(w.px).toBeCloseTo(-ARM + (2 * ARM * v) / 100, 1) })
test.each([0.4, 1.6, 3, 4.2, 6, 9])('taken back after %s s, it crunches to nothing within four seconds and can finish again', (t) => {
  const w = new World(); for (let i = 0; i < t * 120; i++) w.step(1 / 120, 100)
  for (let i = 0; i < 3.9 * 120; i++) w.step(1 / 120, 0)
  expect([w.s, w.bang, w.end]).toEqual([0, 0, 0]); run(w, 100, 12); expect(w.done).toBe(true)
})
test('sizes change smoothly', () => {
  const w = new World(); let worst = 0
  for (let i = 0; i < 1500; i++) { const r = w.radius, d = w.disc, x = w.px; w.step(1 / 120, i / 12); worst = Math.max(worst, Math.abs(w.radius - r), Math.abs(w.disc - d), Math.abs(w.px - x)) }
  expect(worst).toBeLessThan(0.04)
})
test('the curve passes through its keys and never overshoots', () => {
  const k = [[0, 0], [1, 3], [2, 3], [4, 1]] as const
  for (const [x, y] of k) expect(curve(k, x)).toBeCloseTo(y)
  for (let x = 0; x < 4; x += 0.01) { expect(curve(k, x)).toBeLessThanOrEqual(3.0001); expect(curve(k, x)).toBeGreaterThanOrEqual(-0.0001) }
})
test('bad numbers do no harm', () => {
  const w = new World(); for (const v of [NaN, -20, 240, Infinity, 3]) run(w, v, 0.5)
  expect([w.s, w.px, w.radius, w.disc, w.end, ...w.turn].every(Number.isFinite)).toBe(true); expect(w.bang).toBeLessThanOrEqual(BANG); expect(w.end).toBeLessThanOrEqual(END)
})
