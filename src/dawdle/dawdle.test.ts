import { describe, expect, it, vi } from 'vitest'
import { crayon, END as WAX, tall } from './crayon'
import { END as BED, TAKES, tin } from './tin'
import { clamp } from './maths'
import type { Scene } from './scene'
import type { Stage } from './stage'

vi.setConfig({ testTimeout: 30000 }) // minutes of story in each, and the machine may be busy
/** A stage that draws nothing, but complains about anything that is not a number. */
const bad: string[] = []
const check = (what: string, v: unknown) => { if (typeof v === 'number' ? !Number.isFinite(v) : Array.isArray(v) && v.flat(3).some((x) => !Number.isFinite(x))) bad.push(what) }
const blank = () => ({ time: 0, chop: 0, scribble: [0, 0, 0, 0], ghost: [0, 0], bumps: new Float32Array(32), put: (_: unknown, p: unknown, q: unknown, o: Record<string, unknown> = {}) => { check('place', p); check('turn', q); check('size', o.s); check('more', o.more); check('colour', o.c) }, line: (p: unknown, r: unknown) => { check('line', p); check('thick', r) }, ring: (...a: number[]) => check('ring', a), dent: (...a: number[]) => check('dent', a) }) as unknown as Stage
const run = (s: Scene, v: number, secs: number, each?: () => void) => { const st = blank(); for (let t = 0, i = 0; t < secs; t += 1 / 60) { s.step(1 / 60, v); if (i++ % 20 === 0) s.draw(st); each?.() } }
const all = { tin, crayon }

describe.each(Object.entries(all))('%s', (_, make) => {
  it('plays its ending only at 100, and says full before done', () => {
    const s = make(); run(s, 99, 8); expect(s.full || s.done).toBe(false)
    let full = -1, done = -1, t = 0; run(s, 100, 6, () => { t += 1 / 60; if (s.full && full < 0) full = t; if (s.done && done < 0) done = t })
    expect(full).toBeGreaterThan(0.5); expect(done).toBeGreaterThan(full); expect(done).toBeLessThan(4)
  })
  it('gets there from nothing, even if the page loads at once', () => { const s = make(); run(s, 100, 11); expect(s.done).toBe(true) })
  it('can be sent back in the middle of the ending, at any moment, and start again', () => {
    const s = make(); for (let cut = 0.1; cut < 3.4; cut += 0.3) { run(s, 99, 7); run(s, 100, cut); run(s, 20, 5); expect(s.done || s.full, `cut at ${cut}`).toBe(false); run(s, 100, 11); expect(s.done, `again after ${cut}`).toBe(true) }
  })
  it('survives jumps, pokes and pointers without a number going missing', () => {
    bad.length = 0; const s = make(), st = blank(); let v = 0
    for (let i = 0; i < 4000; i++) { if (i % 50 === 0) v = [0, 7, 100, 55, 99, 30, 100, 100, 0, 83][(i / 50) % 10 | 0]; if (i % 37 === 0) s.poke(((i * 7) % 60) / 10 - 3); s.look = i % 90 < 45 ? [Math.sin(i) * 4, Math.cos(i)] : null; s.step(0.012, v); if (i % 7 === 0) s.draw(st) }
    expect([...new Set(bad)]).toEqual([])
  })
  it('keeps the number near where it belongs', () => { const s = make(); let far = 0, big = 0; run(s, 99, 8, () => { far = Math.max(far, Math.abs(s.number.y)); big = Math.max(big, Math.abs(s.number.size - 1)) }); run(s, 100, 5, () => { far = Math.max(far, Math.abs(s.number.y)); big = Math.max(big, Math.abs(s.number.size - 1)) }); expect(far).toBeLessThan(0.7); expect(big).toBeLessThan(0.35) })
})
describe('the crayon', () => {
  it('is never longer than what he has not drawn yet', () => { let last = 9; for (let p = 0; p < 57; p++) { const h = tall(p); expect(h).toBeLessThanOrEqual(last + 1e-9); last = h } expect(clamp(tall(58), 0, 0.2)).toBeLessThan(0.2) })
  it('spends himself, then peels, rolls and stands', () => { expect([WAX.goes, WAX.gone, WAX.peels, WAX.rolled, WAX.stands, WAX.done]).toEqual([...Object.values(WAX)].sort((a, b) => a - b)) })
})
describe('the tin', () => {
  it('has seven places and no eighth', () => { expect(TAKES).toHaveLength(7); expect(Math.max(...TAKES)).toBeLessThan(99) })
  it('has everyone in before the lid moves, and tucked before they sleep', () => { expect(BED.lands).toBeLessThan(BED.key); expect(BED.tucked).toBeLessThan(BED.asleep) })
})
