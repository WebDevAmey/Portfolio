import { expect, test } from 'vitest'
import { allUp, checkout, clock, comingWeek, each, files, HOURS, left, monday, PLAN_GB, pct, people, price, renews, slot, span, tiers, uptime, used, waits } from './data'
test('files fit the plan, and emptying the bin frees exactly the bin', () => { expect(used(false)).toBeCloseTo(210.2); expect(used(false)).toBeLessThan(PLAN_GB); expect(used(false) - used(true)).toBeCloseTo(files[4].gb) })
test('bigger plans cost more in total and less per email', () => { for (const y of [false, true]) for (let i = 1; i < tiers.length; i++) { expect(price(i, y)).toBeGreaterThan(price(i - 1, y)); expect(each(i, y)).toBeLessThan(each(i - 1, y)) } })
test('a funnel only narrows', () => { for (const s of Object.values(checkout)) expect([...s].sort((a, b) => b - a)).toEqual(s); expect(left('phone')).toBe(2670) })
test('uptime counts only the days in view and never rounds an outage away', () => { expect(uptime(2, 30)).toBe(100); expect(uptime(2, 90)).toBeLessThan(100); expect(pct(99.999)).toBe('99.99'); expect(allUp(90)).toBeLessThan(100); expect(span(118)).toBe('1 h 58 min') })
test('hours', () => { expect(people.every((r) => r.length === HOURS)).toBe(true); expect(Math.min(...waits.flat())).toBe(0); expect([clock(8), clock(12), clock(22)]).toEqual(['8 am', '12 pm', '10 pm']) })
test('bookings are never in the past', () => {
  const now = new Date(2026, 11, 30, 14, 20), from = monday(now)
  expect(from.getDate()).toBe(28)
  for (let d = 0; d < 7; d++) for (let i = 0; i < HOURS; i++) for (const w of [0, 1]) expect(slot(from, comingWeek(now, w, d, i), d, i) > now).toBe(true)
  expect([comingWeek(now, 0, 2, 6), comingWeek(now, 0, 2, 7), comingWeek(now, 1, 5, 0)]).toEqual([1, 0, 1])
  expect(monday(new Date(2027, 0, 3)).getDate()).toBe(28)
})
test('renewal day', () => { expect(renews(new Date(2027, 0, 31), false).getDate()).toBe(28); expect(renews(new Date(2026, 11, 28), false).getFullYear()).toBe(2027); expect(renews(new Date(2028, 1, 29), true).getDate()).toBe(28) })
