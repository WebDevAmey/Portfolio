import { expect, test } from 'vitest'
import { END, front, World } from './world'
const make = (night: boolean) => { const w = new World(); w.set(night); return w }
const run = (w: World, s: number, each?: () => void) => { for (let i = 0; i < s * 240; i++) { w.step(1 / 240); each?.() } }
test('a tap lands on the other side within a second and a half', () => { for (const n of [false, true]) { const w = make(n); w.goal = 1; let at = 0, i = 0; run(w, 2, () => { i++; if (!at && w.night !== n) at = i / 240 }); expect(at).toBeGreaterThan(0.6); expect(at).toBeLessThan(1.5); expect(w.s).toBe(0); expect(w.goal).toBe(0) } })
test('speed never jumps, even when you change your mind', () => { const w = make(false); w.goal = 1; let was = 0, worst = 0, i = 0; run(w, 3, () => { if (++i === 100) w.goal = 0; if (i === 190) w.goal = 1; if (w.s) worst = Math.max(worst, Math.abs(w.v - was)); was = w.v }); expect(worst).toBeLessThan(0.12) })
test('turning back at any moment ends at rest where it began', () => { for (const t of [0.05, 0.2, 0.4, 0.6]) { const w = make(false); w.goal = 1; run(w, t); expect(w.night).toBe(false); w.goal = 0; run(w, 4); expect(w.night).toBe(false); expect(w.s).toBeLessThan(0.001) } })
test('a hand moves the front evenly and can never finish the spill', () => { const w = make(false); w.held = true; const at = (f: number) => { w.hold(f); return front(w.aim) / front(0.46) }; expect(at(0.25)).toBeCloseTo(0.25, 2); expect(at(0.75)).toBeCloseTo(0.75, 2); w.hold(50); run(w, 2); expect(w.s).toBeLessThan(END); expect(w.night).toBe(false); w.hold(-9); expect(w.aim).toBe(0) })
