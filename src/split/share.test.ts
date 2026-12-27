import { expect, test } from 'vitest'
import { evenly, holds, money, nearest, shares, snap, squares, whole } from './share'
test('shares always add up to the bill', () => {
  for (const total of [1, 18600, 21390, 9999]) for (const s of [[8, 8, 8], [4, 20], [6, 6, 6, 6], [1, 2, 21], [24]]) expect(shares(total, s).reduce((a, b) => a + b)).toBe(total)
  expect(shares(100, [8, 8, 8])).toEqual([34, 33, 33])
})
test('even breaks give everyone the same', () => {
  for (const n of [2, 3, 4, 6]) { let bs = [whole]; for (const g of evenly[n]) bs = bs.flatMap((b) => { const k = snap(b, g); return squares(k[0]) > 0 && squares(k[1]) > 0 && k.every((x) => holds(b, x)) ? k : [b] }); expect(bs.map(squares)).toEqual(Array(n).fill(24 / n)) }
})
test('finds the groove under the hand, never the outer edge', () => {
  expect(nearest(whole, 162, 40)).toEqual({ up: true, at: 2 }); expect(nearest(whole, 120, 158)).toEqual({ up: false, at: 2 })
  expect(nearest(whole, 2, 40)).toBe(null); expect(nearest(whole, 120, 82)).toEqual({ up: true, at: 2 }); expect(nearest({ c0: 0, c1: 1, r0: 0, r1: 1 }, 79, 79)).toBe(null)
})
test('writes money', () => expect(money(123456)).toBe('$1,234.56'))
