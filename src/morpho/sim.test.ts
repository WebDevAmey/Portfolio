import { expect, test } from 'vitest'
import { COUNT, cut, spread } from './cells'
import { Swarm } from './sim'
const slab = spread(150, 46, () => true, 3), wing = spread(165, 120, (x, y) => (x / 165) ** 2 + (y / 120) ** 2 < 1, 5, true)
const run = (s: Swarm, sec: number) => { for (let i = 0; i < sec * 60; i++) s.step(1 / 60) }
test('cells fill the slab with no gaps', () => {
  expect(slab.length).toBe(COUNT); expect(wing.length).toBe(COUNT)
  const area = cut(slab, 150, 46).reduce((n, { ring }) => n + ring.reduce((a, p, i) => { const q = ring[(i + 1) % ring.length]; return a + (p[0] * q[1] - p[1] * q[0]) / 2 }, 0), 0)
  expect(area / (300 * 92)).toBeGreaterThan(0.995); expect(area / (300 * 92)).toBeLessThan(1.001)
})
test('every chip lands, both ways, in good time', () => {
  const s = new Swarm([slab, wing])
  s.toggle(); run(s, 0.8); expect(s.chips.every((c) => c.mode === 'fly')).toBe(true)
  run(s, 2); expect(s.whole).toBe(true); expect(s.chips.every((c) => c.home === 1)).toBe(true)
  s.toggle(); run(s, 2.8); expect(s.whole).toBe(true); expect(s.chips.every((c) => c.home === 0)).toBe(true)
  run(s, 1.5); expect(s.busy).toBe(false) // nothing is drawn while it rests
})
test('clicking at any moment still ends in one piece', () => {
  for (const gap of [0.05, 0.2, 0.5, 1.2, 1.6, 1.9]) {
    const s = new Swarm([slab, wing]); s.enter()
    for (let i = 0; i < 5; i++) { s.toggle(40, 10); run(s, gap) }
    s.leave(); run(s, 4); expect(s.whole).toBe(true); expect(s.target).toBe(1)
  }
})
test('hover sends out a few chips, leaving calls them back', () => {
  const s = new Swarm([slab, wing]); s.enter(); run(s, 1)
  expect(s.chips.filter((c) => c.mode !== 'home').length).toBe(3)
  s.leave(); run(s, 2.5); expect(s.whole).toBe(true); expect(s.busy).toBe(false)
})
