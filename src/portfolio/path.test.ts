import { expect, test } from 'vitest'
import { lay, link, measure, relax, whereabouts, type Hold } from './path'
import { quotes, today } from './quotes'
import { landing, tones, under } from './tones'
const line = (...p: number[]) => measure(new Float32Array(p))

test('points stay evenly spaced across joined lines', () => {
  const a = { line: line(0, 0, 100, 0), x: 0, y: 0 }, b = { line: line(0, 0, 0, 100), x: 100, y: 0 }, out = new Float32Array(22)
  lay([a, b], 0, 200, 11, out)
  for (let i = 1; i < 11; i++) expect(Math.hypot(out[i * 2] - out[i * 2 - 2], out[i * 2 + 1] - out[i * 2 - 1])).toBeCloseTo(20, 3)
  expect([out[20], out[21]]).toEqual([100, 100])
})
test('a full slide ends exactly on the next drawing', () => {
  const a = { line: line(0, 0, 50, 0), x: 0, y: 0 }, b = { line: line(0, 0, 80, 0), x: 200, y: 90 }, c = link(a, b), out = new Float32Array(20)
  lay([a, c, b], a.line.L + c.line.L, b.line.L, 10, out)
  expect(out[0]).toBeCloseTo(200, 1); expect(out[1]).toBeCloseTo(90, 1); expect(out[18]).toBeCloseTo(280, 1)
})
test('softening a corner keeps both ends in place', () => {
  const p = relax(new Float32Array([0, 0, 10, 0, 20, 0, 20, 10, 20, 20]), 4)
  expect([p[0], p[1], p[8], p[9]]).toEqual([0, 0, 20, 20]); expect(p[4]).toBeLessThan(20)
})
test('scroll position maps to drawings and the gaps between them', () => {
  const h: Hold[] = [[0, 100], [300, 400], [600, 900]]
  expect(whereabouts(h, -40)).toBe(0); expect(whereabouts(h, 100)).toBe(0); expect(whereabouts(h, 200)).toBeCloseTo(0.5); expect(whereabouts(h, 350)).toBe(1); expect(whereabouts(h, 5000)).toBe(2)
})
test('the quote of the day holds all day, moves on at midnight, and the collection has no repeats', () => {
  const a = today(new Date(2027, 0, 1, 0, 1)); expect(today(new Date(2027, 0, 1, 23, 59))).toBe(a); expect(today(new Date(2027, 0, 2, 0, 1))).toBe((a + 1) % quotes.length)
  expect(quotes.length).toBeGreaterThanOrEqual(365); quotes.forEach((q, i) => expect(q.by).not.toBe(quotes[(i + 1) % quotes.length].by))
  expect(new Set(quotes.map((q) => q.text)).size).toBe(quotes.length); for (const q of quotes) { expect(q.from).not.toBe(''); expect(q.text.length).toBeLessThan(95) }
})
test('the wheel always turns forward and stops on the slice it chose', () => {
  for (let i = 0; i < tones.length; i++) for (const from of [0, -135, 1234.5, 98765]) for (const off of [-1, 0, 1]) { const to = landing(from, i, 3, off); expect(under(to)).toBe(i); expect(to - from).toBeGreaterThanOrEqual(1080); expect(to - from).toBeLessThan(1441) }
})
