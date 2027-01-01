import { expect, test } from 'vitest'
import { clock, inside, nearest, roll, times, wall } from './roll'
test('a photo half inside the range counts half', () => { expect(inside(3, 3.5, 6)).toBe(.5); expect(inside(3, 4, 6)).toBe(0); expect(inside(4, 4, 6)).toBe(1) })
test('the near miss is the photo past the side pulled hardest', () => { expect(roll[nearest(0, 2, 6, 8)].id).toBe('tattoo'); expect(roll[nearest(3, 1, 6, 8)].id).toBe('bay'); expect(nearest(0, 0, 6, 8)).toBe(-1); expect(nearest(0, 4, 6, roll.length)).toBe(-1); expect(nearest(1, 4, 6, roll.length)).toBe(5) })
test('words and numbers', () => { expect(clock(74)).toBe('1:14'); expect(times(2)).toBe('Twice'); expect(times(5)).toBe('5 times'); expect(wall(99)).toBe('Give it back.') })
