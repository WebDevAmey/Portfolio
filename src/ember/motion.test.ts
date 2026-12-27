import { expect, test } from 'vitest'
import { BANG, drums, nova, spring, step, throwTo } from './motion'
test('drums carry forward from 99 to 100', () => { expect(drums(99, 3)).toEqual([99, 9, 0]); expect(drums(100, 3)).toEqual([100, 10, 1]) })
test('spring lands on its target at any frame rate', () => { for (const dt of [1 / 144, 1 / 60, 1 / 12]) { const s = spring(); for (let t = 0; t < 2; t += dt) step(s, 7, 17, 0.86, dt); expect(s.x).toBeCloseTo(7, 2) } })
test('a flick stays inside the bar', () => { expect(throwTo(90, 400)).toBe(100); expect(throwTo(5, -400)).toBe(0); expect(throwTo(40, 0)).toBe(40) })
test('the light is fully gathered before it goes off, then lets go', () => { expect(nova(0).fall).toBe(0); expect(nova(BANG - 0.01)).toEqual({ fall: 1, age: -1 }); expect(nova(BANG).age).toBe(0); expect(nova(BANG + 1.5).fall).toBeLessThan(0.001) })
