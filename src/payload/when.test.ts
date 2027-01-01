import { expect, it } from 'vitest'
import { date, iso, parse, time, when } from './when'
import { journey, CORNERS, through } from './world'

const leaves = new Date(2026, 11, 28)
it('turns kilometres into a date and a time of day', () => { expect(date(when(leaves, 0))).toBe('Mon 28 Dec'); expect(time(when(leaves, 0))).toBe('08:00'); expect(time(when(leaves, 225))).toBe('13:00'); expect(time(when(leaves, 449.99))).toBe('18:00'); expect(date(when(leaves, 450))).toBe('Tue 29 Dec'); expect(date(when(leaves, 5981))).toBe('Sun 10 Jan') })
it('agrees with the day of every stop', () => { for (const s of journey(CORNERS, [0, 1, 2, 3]).stops) expect(when(leaves, s.km).getDate()).toBe(new Date(2026, 11, 27 + s.day).getDate()) })
it('reads back its own dates and refuses the rest', () => { expect(iso(parse('2026-12-28')!)).toBe('2026-12-28'); expect(parse('')).toBeNull() })
it('lists the cities on a way in the order they are driven', () => { for (const w of journey(CORNERS, [0, 1, 2, 3]).legs) { const t = through(w); expect(t.map((p) => p.city)).toEqual(w.via.slice(1, -1)); t.forEach((p, i) => { expect(p.part).toBeGreaterThan(i ? t[i - 1].part : 0); expect(p.part).toBeLessThan(1) }) } })
