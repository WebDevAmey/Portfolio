import { expect, test } from 'vitest'
import { ANIMALS, inDisc, SIDE, Tube } from './animals'

test('the disc has the lamps of a round screen', () => {
  const widths = Array.from({ length: SIDE }, (_, y) => Array.from({ length: SIDE }, (_, x) => x).filter((x) => inDisc(x - 8, y - 8)).length)
  expect(widths).toEqual([7, 11, 13, 15, 15, 17, 17, 17, 17, 17, 17, 17, 15, 15, 13, 11, 7])
})
test.each(ANIMALS)('%s lights every lamp at every moment, and goes dark when it is off', (kind) => {
  const tube = new Tube(), lit = () => { let n = 0; for (let i = 0; i < tube.bytes.length; i += 4) if (tube.bytes[i] + tube.bytes[i + 1] + tube.bytes[i + 2] > 20) n++; return n }
  let all = 0, least = 999; for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (inDisc(x, y)) all++
  for (let t = 0; t < 14; t += 1 / 30) { tube.step(kind, t, 1 / 30, 1, null); if (t > 0.5) least = Math.min(least, lit()) }
  expect(least).toBe(all); for (let i = 0; i < 60; i++) tube.step(kind, 14, 1 / 30, 0, null); expect(lit()).toBe(0)
})
