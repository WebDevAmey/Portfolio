import { describe, expect, it } from 'vitest'
import { clock, LAST, markAt, MARKS, secondsAt, spoken } from './time'
import { SCENES } from './shader'
import { heading, rayUnder, toward } from './aim'
import { Spring } from './spring'
describe('timer dial', () => {
  it('goes there and back', () => { for (const s of [0, 5, 10, 47, 60, 299, 1801, 3600]) expect(secondsAt(markAt(s))).toBeCloseTo(s, 6) })
  it('stays on the dial', () => { expect(secondsAt(-3)).toBe(0); expect(secondsAt(99)).toBe(3600); expect(markAt(9e9)).toBe(LAST); expect(MARKS).toHaveLength(12) })
  it('reads well', () => { expect([clock(0), clock(9.2), clock(60), clock(3600)]).toEqual(['0:00', '0:10', '1:00', '1:00:00']); expect([spoken(0), spoken(30), spoken(60), spoken(3600)]).toEqual(['Off', '30 seconds', '1 minute', '1 hour']) })
})
it('every scene fits its numbers', () => { for (const s of Object.values(SCENES)) expect(s.u.length).toBeLessThanOrEqual(28) })
describe('spring', () => {
  it('lands exactly and falls asleep', () => { const s = new Spring(0, 300, 0.5); s.to = 1; for (let i = 0; i < 300; i++) s.step(1 / 60); expect(s.x).toBe(1); expect(s.awake).toBe(false) })
  it('survives a long pause', () => { const s = new Spring(0, 900, 0.4); s.to = 1; s.step(5); expect(Math.abs(s.x)).toBeLessThan(3) })
})
it('the pointer on the timer follows the finger, not the mirror of it', () => {
  // rot(a) in the shader turns a point by a, so the drawing turns by -a: the dial has to ask for rot(-ANG).
  expect(SCENES.timer.src).toContain('rot(-ANG)*p')
})
it('the torch points at the finger, the short way round', () => {
  for (const from of [-9, 0, 4]) for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [0.6, 0.8], [-0.6, -0.8]]) { const a = toward(x, y, from), [hx, hy] = heading(a); expect(hx).toBeCloseTo(x, 6); expect(hy).toBeCloseTo(y, 6); expect(Math.abs(a - from)).toBeLessThanOrEqual(Math.PI + 1e-9) }
})
it('a finger on a ray finds that ray, however far the sun has turned', () => {
  for (const spin of [0, 1.3, -1.3]) for (let n = 0; n < 10; n++) for (const off of [-0.25, 0, 0.25]) { const a = (n * Math.PI) / 5 + spin + off; expect(rayUnder(Math.cos(a), Math.sin(a), spin)).toBe(n) }
})
