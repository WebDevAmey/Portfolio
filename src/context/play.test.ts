import { expect, test } from 'vitest'
import { Board, WIDE, type Event } from './play'
const make = (tall = 14, rows = 4, seed = 7) => { let id = 0, s = seed; return new Board(tall, rows, () => [id++, id++, id++, id++], () => (s = (s * 16807) % 2147483647) / 2147483647) }
const run = (b: Board, s: number) => { const out: Event[] = []; for (let i = 0; i < s * 60; i++) out.push(...b.step(1 / 60)); return out }
const until = (b: Board, type: Event['type'], max = 20) => { for (let i = 0; i < max * 60; i++) { const e = b.step(1 / 60).find((q) => q.type === type); if (e) return e } throw Error('no ' + type) }
const ready = (b: Board) => { while (!b.piece) b.step(1 / 60); return b.piece }

test('a piece falls without steps, lands and stays', () => { const b = make(), p = ready(b), y = p.y; run(b, 0.6); expect(p.y).toBeLessThan(y - 4); const z = p.y; run(b, 0.2); expect(z - p.y).toBeCloseTo(1.3, 0); until(b, 'land'); expect(b.cells.flat().filter((t) => t >= 0).sort()).toEqual(p.tiles) })
test('it never leaves the well or enters another piece', () => {
  const b = make(14, 6), dice = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  for (let i = 0; i < 60 * 240 && !b.done; i++) { const d = dice(); if (d < 0.05) b.move(-1); else if (d < 0.1) b.move(1); else if (d < 0.14) b.turn(d < 0.12 ? 1 : -1); else if (d < 0.15) b.drop(); b.step(1 / 60); const p = b.piece; if (p) { expect(b.fits(p.cells, p.x, Math.floor(p.y))).toBe(true); expect(b.fits(p.cells, p.x, Math.ceil(p.y))).toBe(true) } }
})
test('four turns bring it back', () => { const b = make(), p = ready(b); run(b, 1); const was = JSON.stringify(p.cells), x = p.x; for (let i = 0; i < 4; i++) expect(b.turn()).toBe(true); expect(JSON.stringify(p.cells)).toBe(was); expect(p.x).toBe(x) })
test('it can be moved to both edges, by holding and by pointing', () => { const b = make(), p = ready(b), left = () => Math.min(...p.cells.map((c) => c[0])) + p.x, right = () => Math.max(...p.cells.map((c) => c[0])) + p.x; b.hold(-1); run(b, 0.8); expect(left()).toBe(0); b.hold(0); b.aim = WIDE; run(b, 0.1); expect(right()).toBe(WIDE - 1) })
test('a full row goes, the rows above come down, and so does the heap beside it', () => {
  const b = make(14, 3), p = ready(b); b.cells[0] = Array(WIDE).fill(500); b.cells[1][0] = 77; for (const [a] of p.cells) b.cells[0][a + p.x] = -1
  // Make the piece fit the gap whatever its shape is: a flat bar.
  p.cells = [[0, 0], [1, 0], [2, 0], [3, 0]]; p.x = 3; b.cells[0] = b.cells[0].map((_, c) => (c >= 3 && c < 7 ? -1 : 500)); b.drop()
  const e = until(b, 'rows') as Extract<Event, { type: 'rows' }>; expect(e.walls).toEqual([0]); expect(e.tiles.length).toBe(WIDE); expect(b.cells[0][0]).toBe(77); expect(b.walls.slice(0, 3)).toEqual([1, 2, -1]); expect(b.done).toBe(false)
})
test('it is over when no heap is left', () => { const b = make(14, 1), p = ready(b); p.cells = [[0, 0], [1, 0], [2, 0], [3, 0]]; p.x = 0; b.cells[0] = b.cells[0].map((_, c) => (c < 4 ? -1 : 500)); b.drop(); until(b, 'done'); expect(b.done).toBe(true); expect(run(b, 1)).toEqual([]) })
test('too high empties the well and nothing else', () => { const b = make(8, 5); b.aim = 0; let full = false; for (let i = 0; i < 60 * 60 && !full; i++) { b.drop(); full = b.step(1 / 60).some((e) => e.type === 'full') } expect(full).toBe(true); expect(b.cells.flat().every((t) => t < 0)).toBe(true); expect(b.walls.filter((r) => r >= 0).length).toBe(5); expect(b.done).toBe(false) })
test('nothing moves while it is paused', () => { const b = make(), p = ready(b), y = p.y; b.paused = true; run(b, 2); expect(b.move(1)).toBe(false); expect(p.y).toBe(y) })
test('by itself it clears every heap quickly and never piles up', () => {
  for (let rows = 1; rows <= 24; rows++) for (let seed = 1; seed < 5; seed++) {
    const b = make(rows + 4, rows, seed * 977); b.auto = true; let pieces = 0, t = 0
    while (!b.done && t < 120) { t += 1 / 60; for (const e of b.step(1 / 60)) { if (e.type === 'land') pieces++; expect(e.type).not.toBe('full') } }
    expect(b.done).toBe(true); expect(pieces).toBeLessThanOrEqual(Math.ceil(rows * 2.5) + 20); expect(t).toBeLessThan(45)
  }
}, 20000)
test('it takes over a piece you were moving, and gives it back', () => { const b = make(14, 4), p = ready(b); b.hold(-1); run(b, 0.5); b.auto = true; until(b, 'land', 3); expect(p.drop).toBe(true); b.auto = false; const q = ready(b); run(b, 0.3); expect(q.drop).toBe(false) })
test('the next piece waits until this one has landed', () => { const b = make(), p = ready(b); while (b.piece === p) b.step(1 / 60); expect(b.piece).toBeNull(); expect(p.tiles.every((t) => b.cells.flat().includes(t))).toBe(true) })
