import { describe, expect, it } from 'vitest'
import { place } from './layout'
import { DISK, DOT, ITEMS, dots, easy, free, groups, pickFor, sum } from './model'
const S = { w: 720, h: 144, cols: 80, rows: 16 }, N = { w: 312, h: 249.6, cols: 40, rows: 32 }
describe('headroom', () => {
  it('has whole dots that add up to the disk', () => { expect(ITEMS.every((i) => Math.abs(dots(i) * DOT - i.gb) < 1e-9)).toBe(true); expect(S.cols * S.rows * DOT).toBe(DISK); expect(sum(ITEMS) + free(ITEMS)).toBeCloseTo(DISK) })
  it('picks safest first and only ever adds', () => { let last: string[] = []; for (let g = 0; g < 420; g += 3) { const p = pickFor(ITEMS, g); expect(p.slice(0, last.length)).toEqual(last); last = p } expect(last).not.toContain('macos'); expect(last.slice(0, easy(ITEMS).length).sort()).toEqual(easy(ITEMS).sort()) })
  it('shows everything once by kind and by age', () => { for (const v of ['kind', 'age'] as const) expect(groups(ITEMS, v, null).flatMap((g) => g.items).length).toBe(ITEMS.length) })
  it('never overlaps two dots or leaves the tank', () => {
    for (const s of [S, N]) for (const [v, k] of [['kind', 'block'], ['age', 'stacks']] as const) for (const pick of [[], easy(ITEMS), pickFor(ITEMS, 1e3)]) {
      const l = place(k, groups(ITEMS, v, null), [], pick, s), seen = new Set<string>()
      for (const a of l.at.values()) for (let i = 0; i < a.length; i += 2) { seen.add(a[i].toFixed(2) + ',' + a[i + 1].toFixed(2)); expect(a[i]).toBeGreaterThan(0); expect(a[i]).toBeLessThan(s.w); expect(a[i + 1]).toBeGreaterThan(0); expect(a[i + 1]).toBeLessThan(s.h + 0.01) }
      expect(seen.size).toBe(ITEMS.reduce((n, i) => n + dots(i), 0))
    }
  })
  it('fits every disc, wide or narrow', () => { for (const s of [S, N]) for (const [v, o] of [['size', null], ['kind', 'apps'], ['kind', 'cache']] as const) for (const b of place('discs', groups(ITEMS, v, o), groups(ITEMS, 'kind', null), [], s).boxes.values()) { expect(Math.min(...b)).toBeGreaterThan(-7); expect(Math.max(...b.filter((_, i) => i % 2 === 0))).toBeLessThan(s.w + 7); expect(Math.max(...b.filter((_, i) => i % 2))).toBeLessThan(s.h + 7) } })
  it('finds what is under the pointer', () => { const l = place('block', groups(ITEMS, 'kind', null), [], [], S); expect(l.hit(5, 5)).toBe('apps'); expect(l.hit(715, 100)).toBe(null) })
})
