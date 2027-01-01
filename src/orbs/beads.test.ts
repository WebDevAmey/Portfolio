import { expect, test } from 'vitest'
import { BEADS, count, DOING } from './beads'
test('every size gets whole rings, and more beads as it grows', () => {
  const whole = Array.from({ length: 12 }, (_, k) => 1 + 3 * k * (k + 1)), n = [24, 56, 120, 360].map(count)
  for (const c of n) expect(whole).toContain(c); expect([...n].sort((a, b) => a - b)).toEqual(n)
})
test('every bead loader says what it is doing', () => { for (const b of BEADS) expect(DOING[b]).toMatch(/ing$/) })
