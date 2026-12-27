import { expect, test } from 'vitest'
import { day, morning, sky, snap, toDate, when } from './time'

const now = new Date(2026, 11, 25, 10, 0)
test('snaps to half hours, and to common times nearby', () => {
  expect(snap(11.2)).toBe(11)
  expect(snap(32.6)).toBe(32)
  expect(snap(17.4)).toBe(18)
})
test('mornings are always ahead', () => {
  expect(morning(12, 10)).toBe(32)
  expect(morning(50, 10)).toBe(56)
})
test('names days the way people do', () => {
  expect(when(toDate(now, 32), now)).toBe('Tomorrow, 8:00 AM')
  expect(day(toDate(now, 20), now)).toBe('Tonight')
  expect(day(toDate(now, 56), now)).toBe('Sunday')
  expect(day(toDate(now, 24 * 9 + 8), now)).toBe('Sun, Jan 3')
})
test('the sky wraps at midnight', () => {
  expect(sky(24).top).toBe(sky(0).top)
  expect(sky(36).night).toBe(0)
  expect(sky(23).night).toBe(1)
})
