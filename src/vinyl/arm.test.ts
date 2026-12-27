import { expect, test } from 'vitest'
import { angleAt, progressAt, time } from './arm'
test('needle position and arm angle agree', () => { for (const p of [0, 0.2, 0.5, 0.9, 1]) expect(progressAt(angleAt(p))).toBeCloseTo(p, 6) })
test('the arm swings inwards as the record plays', () => { expect(angleAt(0)).toBeGreaterThan(38); expect(angleAt(1)).toBeGreaterThan(angleAt(0)); expect(angleAt(1)).toBeLessThan(73) })
test('a needle off the edge starts at the beginning', () => expect(progressAt(20)).toBe(0))
test('time', () => { expect(time(0)).toBe('0:00'); expect(time(75.9)).toBe('1:15') })
