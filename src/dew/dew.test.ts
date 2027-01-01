import { expect, test, vi } from 'vitest'
vi.hoisted(() => { Object.assign(globalThis, { Path2D: class {} }) })
import { Blob_, clamp, soft, Water } from './kit'
import { clock } from './covers'
test('past an end the drag gives less and less, and never more than its limit', () => { expect(soft(50, 0, 100)).toBe(50); expect(soft(120, 0, 100)).toBeLessThan(soft(150, 0, 100)); expect(soft(9999, 0, 100)).toBeLessThanOrEqual(116); expect(soft(-9999, 0, 100)).toBeGreaterThanOrEqual(-16) })
test('glass settles exactly where it was sent and stops asking for frames', () => { const b = new Blob_(0, 0, 40, 40); b.to(200, 90, 120, 60); let n = 0; while (b.step(1 / 60) && n < 600) n++; expect(n).toBeLessThan(150); expect([b.x.x, b.y.x, b.w.x, b.h.x]).toEqual([200, 90, 120, 60]) })
test('a corner is never rounder than its glass', () => { const b = new Blob_(0, 0, 80, 40), out = new Float32Array(12); b.write(out, 0, false); expect(out[4]).toBeLessThanOrEqual(20); expect(clamp(5, 0, 1)).toBe(1) })
const run = (w: Water, s: number) => { for (let t = 0; t < s; t += 1 / 60) if (!w.step(1 / 60)) return true; return false }
test('water waits for the first drop to land, then fills to the mark and goes quiet', () => { const w = new Water(400); w.y.to = 100; for (let i = 0; i < 6; i++) w.step(1 / 60); expect(w.jet[1]).toBeGreaterThan(0); expect(w.y.x).toBe(400); expect(run(w, 12)).toBe(true); expect(w.y.x).toBe(100); expect(w.jet[1]).toBe(0) })
test('a finger holds the surface exactly, and water leaves by the funnel', () => { const w = new Water(300); w.hold(180, 90); expect(w.y.x).toBe(180); w.y.to = 440; w.step(1 / 60); w.step(1 / 60); expect(w.sink.to).toBe(1); expect(run(w, 12)).toBe(true); expect(w.y.x).toBe(440) })
test('a pour cut off half way still ends clean', () => { const w = new Water(400); w.y.to = 100; for (let i = 0; i < 40; i++) w.step(1 / 60); w.y.to = 390; expect(run(w, 12)).toBe(true); expect(w.y.x).toBe(390); expect(w.jet[1]).toBe(0) })
test('song time', () => { expect(clock(61.9)).toBe('1:01') })
