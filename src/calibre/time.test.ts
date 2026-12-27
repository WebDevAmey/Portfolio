import { expect, test } from 'vitest'
import { clock, day, left, light, moon, next, snap, toDate, toFull, until } from './time'
const now = new Date(2026, 11, 25, 10, 0)
test('five minute steps', () => { expect(clock(toDate(now, snap(32.03)))).toBe('8:00 AM'); expect(clock(toDate(now, snap(32.06)))).toBe('8:05 AM') })
test('day names', () => { expect(day(toDate(now, 32), now)).toBe('Tomorrow'); expect(day(toDate(now, 56), now)).toBe('Sunday') })
test('time left', () => { expect(until(0.5)).toBe('in 30 min'); expect(until(22)).toBe('in 22 hr'); expect(until(72)).toBe('in 3 days') })
test('moon phase', () => {
  // full moon of 3 January 2026, 10:03 UTC
  expect(Math.abs(moon(new Date(Date.UTC(2026, 0, 3, 10))) - 0.5)).toBeLessThan(0.03)
  expect(toFull(now)).toBeGreaterThanOrEqual(0)
})
test('light', () => { expect(light(13).night).toBe(0); expect(light(1).night).toBe(1); expect(light(24).rgb).toEqual(light(0).rgb) })
test('countdown and repeats', () => {
  expect(left(20 * 6e4)).toBe('20:00'); expect(left(22 * 36e5)).toBe('22 hr 0 min')
  const fri = new Date(2026, 11, 25, 7, 0) // a Friday, already past
  expect(next(fri, 'weekdays', now).getDate()).toBe(28); expect(next(fri, 'weekly', now).getMonth()).toBe(0)
})
