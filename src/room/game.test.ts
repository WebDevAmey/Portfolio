import { describe, expect, it } from 'vitest'
import { Game, build, HALF } from './game'
import { ITEMS, dots, easy, pickFor } from './model'
const sets = { safe: easy(ITEMS), one: ['installers'], big: ['library'], half: pickFor(ITEMS, 120), all: pickFor(ITEMS, 1e4) }
const make = (ids: string[], cols: number, rows: number) => build(ITEMS.filter((i) => !ids.includes(i.id)), ITEMS.filter((i) => ids.includes(i.id)), cols, rows)
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647)
describe('breaking files up', () => {
  for (const [name, ids] of Object.entries(sets)) for (const [cols, rows] of [[80, 36], [80, 41], [60, 40]]) {
    it(`gives every dot its own cell and leaves room to play: ${name} ${cols}x${rows}`, () => {
      const w = make(ids, cols, rows), seen = new Set<number>()
      for (const a of w.at.values()) for (let k = 0; k < a.length; k += 2) { expect(a[k]).toBeLessThan(cols * 0.72); expect(a[k + 1]).toBeLessThan(rows); seen.add(a[k] * 1000 + a[k + 1]) }
      expect(seen.size).toBe(ITEMS.reduce((n, i) => n + dots(i), 0))
    })
    it(`can always be won, and never touches what you keep: ${name} ${cols}x${rows}`, () => {
      for (let s = 1; s < 9; s++) {
        const r = seeded(s * 77), g = new Game(make(ids, cols, rows), {}, r); let t = 0, lean = 0; g.serve()
        while (!g.ended && t < 240) { const b = g.balls.reduce((a, c) => (c.u > a.u ? c : a)); if (r() < 0.02) lean = (r() - 0.5) * HALF * 1.5; g.aim = b.v + lean; g.step(1 / 120); t += 1 / 120 }
        expect(g.ended).toBe(true); expect(g.done.length).toBe(ids.length); for (const f of g.wall.files) expect(f.left).toBe(f.keep ? f.n : 0)
        if (s === 1) console.log(name, cols, rows, t.toFixed(1) + 's')
      }
    })
  }
  it('serves again after a miss, and can finish by itself', () => {
    const g = new Game(make(sets.safe, 80, 36), {}, seeded(5)); g.serve(); g.aim = 0; for (let i = 0; i < 120 * 40 && !g.misses; i++) { g.aim = g.balls[0]?.v > 18 ? 0 : 36; g.step(1 / 120) }
    expect(g.misses).toBe(1); expect(g.balls[0].held).toBeGreaterThan(0); g.finish(); for (let i = 0; i < 300; i++) g.step(1 / 120); expect(g.ended).toBe(true); expect(g.done.length).toBe(sets.safe.length)
  })
})
