import { describe, expect, it } from 'vitest'
import { limit, onWhite, rgb } from './colour'
import { bare, clock, drafts, follow, forms } from './words'

describe('colour', () => {
  it('matches known contrast', () => { expect(onWhite([0, 0, 0])).toBeCloseTo(21, 1); expect(onWhite([255, 255, 255])).toBeCloseTo(1, 2); expect(rgb(0, 1, 1)).toEqual([255, 0, 0]) })
  it('keeps every hue readable on the wall', () => { for (let h = 0; h < 360; h += 15) for (const s of [0, .5, 1]) expect(onWhite(rgb(h, s, limit(h, s)))).toBeGreaterThanOrEqual(4.5) })
})
describe('clock', () => { it('reads the time', () => { expect(clock(80).text).toBe('7:40 PM'); expect(clock(280).text).toBe('11:00 PM') }) })
describe('amounts', () => {
  it('only ever rounds a little', () => { for (const v of [1204381, 862940, 97415, 8206, 2172942]) for (const f of forms(v)) expect(Math.abs(f.says - v) / v).toBeLessThan(.03) })
  it('writes them short', () => { expect(forms(1204381).map((f) => f.text)).toEqual(['$1,204,381', '$1,204K', '$1.20M', '$1.2M']); expect(forms(8206).at(-1)!.text).toBe('$8K') })
})
describe('drafts', () => {
  it('get shorter each time', () => { const n = drafts.map((d) => d.text.split(' ').length); expect([...n].sort((a, b) => b - a)).toEqual(n) })
  it('keep words in order', () => { const w = follow('a b c d'.split(' '), 'a c d'.split(' ')); expect(w).toEqual([0, 2, 3]); expect(bare('Tom,')).toBe('tom') })
})
