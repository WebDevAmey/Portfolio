import { expect, it } from 'vitest'
import { DEPOT_TOP, sights, STRIDE, TOPS } from './sights'
import { ashore, CITIES, dot, gapOf, PICK, ROADS, S, type V } from './world'

const m = sights(), n = m.length / STRIDE
it('builds a landmark, streets and a warehouse for every city', () => {
  expect(Number.isInteger(n / 3)).toBe(true); expect(m.every(Number.isFinite)).toBe(true); expect(n).toBeLessThan(260000)
  const top = Array(36).fill(0), low = Array(36).fill(0), wide = Array(36).fill(0), homes = CITIES.map(() => new Set<string>()), all: V[] = []
  let bad = 0
  for (let i = 0; i < n; i++) { const o = i * STRIDE, w = m[o + 15]; if (Math.abs(Math.hypot(m[o + 3], m[o + 4], m[o + 5]) - 1) > 0.01) bad++; if (w < 0) continue; const p: V = [m[o], m[o + 1], m[o + 2]], b: V = [m[o + 9], m[o + 10], m[o + 11]], h = dot(p, b) / S; if (w >= 12 && w < 24) { const key = b.join(); if (!homes[w - 12].has(key)) { homes[w - 12].add(key); all.push(b) } } else if (gapOf(b, CITIES[w % 12].p) > 1e-3) bad++; top[w] = Math.max(top[w], h); low[w] = Math.min(low[w], h); wide[w] = Math.max(wide[w], Math.sqrt(Math.max(0, dot(p, p) / S / S - h * h))) }
  expect(bad).toBe(0)
  for (let i = 0; i <= PICK; i++) { const name = CITIES[i].name; expect(top[i], name).toBeGreaterThan(8); expect(TOPS[i], name).toBeGreaterThan(top[i] - 0.6); expect(DEPOT_TOP, name).toBeGreaterThan(top[i + 24]); expect(wide[i], name).toBeLessThan(11.5); expect(wide[i + 24], name).toBeLessThan(13.5); expect(homes[i].size, name).toBeGreaterThan(6) }
  low.forEach((h) => expect(h).toBeGreaterThan(-0.2))
  const line = ROADS.flatMap((r) => r.line); for (const b of all) { expect(ashore(b)).toBe(true); let g = 9; for (const q of line) g = Math.min(g, gapOf(q, b)); expect(g / S).toBeGreaterThan(8) }
}, 20000)
