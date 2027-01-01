import { expect, test } from 'vitest'
import { ANIMALS } from './animals'
import { HEADS } from './heads'
import { across, leds } from './holo'
test('the holograms are the same nine animals', () => expect(HEADS.map((h) => h.replace('holo-', '')).sort()).toEqual([...ANIMALS].sort()))
test('the field always has a middle LED, and stays affordable', () => { for (const d of [20, 56, 176, 352, 900]) { expect(across(d) % 2).toBe(1); expect(leds(across(d))).toBeLessThan(12000) } })
