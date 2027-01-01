import { expect, test } from 'vitest'
import { ANIMALS } from './animals'
import { BLOCKS, LEDS, Wall } from './walls'
test('both walls show every CRT animal', () => { for (const [set, tag] of [[BLOCKS, 'block-'], [LEDS, 'led-']] as const) expect(set.map((k) => k.replace(tag, ''))).toEqual([...ANIMALS]) })
test.each([...BLOCKS, ...LEDS])('%s runs, and its cells change at some point', (k) => {
  const w = new Wall(); let turned = false
  for (let i = 0; i < 200 && !turned; i++) { const b = w.step(k, i / 25, 1 / 25, 1, null, [0, 0, 9]); for (let n = 3; n < b.length; n += 252) for (let x = 0; x < 84; x += 4) if (b[n + x] > 0) turned = true }
  expect(turned).toBe(true)
})
test('a tap turns cells that were still', () => { const w = new Wall(), a = (b: Uint8Array) => b[(10 * 63 + 10) * 4 + 3]; expect(a(w.step('block-tiger', 3.1, 1 / 60, 1, null, [0, 0, 9]))).toBe(0); w.step('block-tiger', 3.1, 1 / 60, 1, null, [0, 0, 0]); let max = 0; for (let i = 1; i < 12; i++) max = Math.max(max, a(w.step('block-tiger', 3.1, 1 / 60, 1, null, [0, 0, i / 60]))); expect(max).toBeGreaterThan(20) })
