import { vi } from 'vitest'
import { expect, test } from 'vitest'
import { hatch } from './hatch'
import { long } from './long'
import { purl } from './purl'
import type { Scene } from './parts'
import type { Stage } from './stage'

vi.setConfig({ testTimeout: 40000 }) // plays whole loads, so a busy machine needs the time

const run = (s: Scene, value: number, secs: number) => { for (let i = 0; i < secs * 120; i++) { s.step(1 / 120, value); if (s.done) return i / 120 } return secs }
/** Draws into nothing, but notices anything that has gone wrong with the numbers. */
const checker = () => { let n = 0; return { get n() { return n }, stage: { put: (_k: unknown, p: number[], q: number[]) => { n++; for (const x of [...(p ?? []), ...(q ?? [])]) if (!Number.isFinite(x)) throw new Error('not a number') }, dent: () => {} } as unknown as Stage } }
for (const [name, make] of Object.entries({ long, hatch, purl })) {
  test(`${name}: waits at 99, finishes at 100, soon`, () => { const s = make(); run(s, 99, 12); expect(s.done).toBe(false); const took = run(s, 100, 12); expect(s.done).toBe(true); expect(took).toBeLessThan(4.6) })
  test(`${name}: straight from 0 to 100 still finishes`, () => { const s = make(); run(s, 100, 12); expect(s.done).toBe(true) })
  test(`${name}: can be sent back at any moment and finish again`, () => {
    for (const wait of [0.3, 0.9, 1.5, 2.4, 5]) { const s = make(); run(s, 99, 5); for (let i = 0; i < wait * 120; i++) s.step(1 / 120, 100); for (let i = 0; i < 240; i++) s.step(1 / 120, 0); expect(s.done).toBe(false); run(s, 100, 14); expect(s.done).toBe(true) }
  })
  test(`${name}: every number stays a number, whatever the progress does`, () => {
    const s = make(), c = checker(); let v = 0, seed = 7; for (let i = 0; i < 1500; i++) { if (i % 60 === 0) { seed = (seed * 16807) % 2147483647; v = (seed % 111) - 4 } if (i % 97 === 0) s.poke(); s.step(1 / 60, Math.max(0, Math.min(100, v))); if (i % 25 === 0) s.draw(c.stage) } expect(c.n).toBeGreaterThan(100)
  })
}
