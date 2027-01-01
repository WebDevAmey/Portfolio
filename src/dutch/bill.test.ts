import { expect, it } from 'vitest'
import { cuts, dishes, open, owed, shares, total, wedge, wheels } from './bill'
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
it('never loses or invents a cent', () => { for (const c of [1, 100, 1900, 2399, 800]) for (const who of [[0], [1, 2], [2, 0, 1]]) expect(sum(shares(c, who))).toBe(c); expect(shares(1900, [0, 1, 2])).toEqual([634, 633, 633]) })
it('adds up to the bill once every dish has a home', () => { const e = dishes.map((_, i) => [i % 3, 2].filter((v, k, a) => a.indexOf(v) === k)); expect(sum(owed(e))).toBe(total); expect(open(e)).toBe(0); expect(open(dishes.map(() => []))).toBe(total) })
it('points each slice at its seat', () => { const mid = ([a, b]: number[]) => (a + b) / 2; const c = cuts([1, 1, 1]).map(mid); expect(c[1]).toBe(90); expect(Math.cos(c[0] * Math.PI / 180)).toBeLessThan(0); expect(Math.cos(c[2] * Math.PI / 180)).toBeGreaterThan(0); expect(cuts([1, 0, 1]).map(mid)[0]).toBe(180) })
it('leaves a whole plate uncut', () => { expect(wedge(-90, 270)).toBe('none'); expect(wedge(0, 120)).toMatch(/^polygon\(50% 50%/) })
it('splits money into wheels', () => expect(wheels(1234)).toEqual([1, 2, 3, 4]))
import { tipped } from './bill'
it('a tip is shared in proportion and always adds up', () => { for (const p of [0, 10, 15, 20]) { const d = [1701, 2600, 1699], t = tipped(d, p); expect(t.reduce((a, b) => a + b, 0)).toBe(6000 + Math.round(60 * p)); t.forEach((c, i) => expect(Math.abs(c - d[i] * (1 + p / 100))).toBeLessThan(3)) } })
