import { expect, it } from 'vitest'
import { arrow, between, lap, rim, rope, voice } from './rope'
import { match } from './word'
it('keeps the letters two words share', () => {
  expect(match('Copy', 'Copied')).toEqual([0, 1, 2, -1, -1, -1])
  expect(match('Follow', 'Following')).toEqual([0, 1, 2, 3, 4, 5, -1, -1, -1])
  expect(match('Sort', 'oSrt', true)).toEqual([1, 0, 2, 3]); expect(match('A to Z', 'Z to A', true)).toEqual([5, -1, 2, 3, -1, 0])
  for (const [a, b] of [['Mute', 'You’re on mute'], ['Refresh', 'Up to date'], ['Skip in 5', 'Skip in 4']]) { const l = match(a, b, true).filter((i) => i >= 0); expect(new Set(l).size).toBe(l.length) }
})
it('runs the edge without a jump and closes the lap', () => {
  const w = 164, h = 46, all = lap(w, h); let p = rim(0, w, h)
  for (let s = .5; s <= all; s += .5) { const q = rim(s, w, h); expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(.6); expect(Math.abs(q.y)).toBeLessThanOrEqual(h / 2 + 1e-9); p = q }
})
it('folds the rope into the arrow and keeps the voice in range', () => {
  between(rope(80, 20), arrow(40), 1).forEach((q, i) => { expect(q[0]).toBeCloseTo(arrow(40)[i][0]); expect(q[1]).toBeCloseTo(arrow(40)[i][1]) }); expect(rope(80, 20)[16]).toEqual([0, 20])
  for (let t = 0; t < 9000; t += 37) for (let i = 0; i < 4; i++) { const v = voice(t, i); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1) }
})
