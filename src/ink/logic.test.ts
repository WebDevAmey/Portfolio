import { expect, test } from 'vitest'
import { dayAt, price, reach, spot } from './logic'
test('days and positions agree', () => {
  for (let d = 1; d <= 31; d++) { const s = spot(d); expect(dayAt(s.x, s.row)).toBe(d) }
  expect(spot(3.75)).toEqual({ x: 0.25, row: 1 }) // Sunday runs on to Monday
})
test('booked nights stop the thread', () => { expect(reach(15, 25)).toBe(19); expect(reach(24, 10)).toBe(22) })
test('weekend nights cost more', () => { expect(price(8, 12)).toBe(340 + 340 + 260 + 260); expect(price(5, 7, 40)).toBe(600) })
