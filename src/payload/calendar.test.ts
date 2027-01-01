import { expect, it } from 'vitest'
import { at, col, day, first, jump, month, num, row, says, spots, title, whole } from './month'

const n = (y: number, m: number, d: number) => num(new Date(y, m - 1, d)), start = n(2026, 12, 28), drops = [{ day: 3, name: 'Delhi' }, { day: 3, name: 'Agra' }, { day: 6, name: 'Kolkata' }, { day: 13, name: 'Chennai' }]
it('counts days one by one through years and clock changes', () => { for (let k = n(2026, 1, 1); k < n(2029, 1, 1); k++) { expect(num(day(k))).toBe(k); expect(at(row(k), col(k))).toBe(k); expect(col(k)).toBe((day(k).getDay() + 6) % 7) } })
it('needs no more than six rows for any month', () => { for (let m = 2026 * 12; m < 2040 * 12; m++) expect(row(first(m + 1) - 1) - row(first(m))).toBeLessThan(6) })
it('jumps by months and stops at the last day', () => { expect(jump(n(2027, 1, 31), 1)).toBe(n(2027, 2, 28)); expect(jump(n(2026, 12, 28), 1)).toBe(n(2027, 1, 28)); expect(jump(n(2027, 1, 5), -1)).toBe(n(2026, 12, 5)) })
it('names months', () => { expect(title(month(start))).toBe('December 2026'); expect(title(month(start) + 1)).toBe('January 2027') })
it('fills a day once and hangs the rest on it as beads', () => { const s = spots(start, 14, drops); expect(s.map((x) => x.n - start)).toEqual([0, 3, 3, 6, 13]); expect(s[1].dx).toBe(0); expect(s[2].dx).not.toBe(0); expect(s[2].r).toBeLessThan(s[1].r); expect(s[4].r).toBeLessThan(s[1].r); expect(spots(start, 5, [{ day: 0 }])[1].dx).not.toBe(0) })
it('says what happens on a day', () => { const say = (k: number) => says(start + k, start, 14, drops); expect(say(0)).toBe('Monday 28 December, leaves'); expect(say(1)).toBe('Tuesday 29 December, on the road'); expect(say(3)).toBe('Thursday 31 December, delivers Delhi and Agra'); expect(say(13)).toBe('Sunday 10 January, delivers Chennai, home'); expect(say(-1)).toBe('Sunday 27 December'); expect(say(14)).toBe('Monday 11 January') })
it('shows the month that has room for the whole round', () => { expect(whole(start, 14, 6)).toBe(month(start)); expect(whole(start + 1, 14, 6)).toBe(month(start) + 1); expect(whole(n(2026, 12, 21), 14, 6)).toBe(month(start)); expect(whole(n(2027, 1, 12), 14, 6)).toBe(month(start) + 1) })
