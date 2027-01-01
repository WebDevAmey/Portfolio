import { expect, test } from 'vitest'
import { add, AUTO, clear, compact, finish, fresh, KEEP, step, total, undo, type Context } from './context'
const run = (c: Context, s: number) => { for (let i = 0; i < s * 60; i++) { step(c, 1 / 60); if (c.phase === 'playing' && !c.hand && (c.share = Math.min(1, c.share + 1 / 300)) === 1) finish(c); expect(total(c.used)).toBeLessThanOrEqual(c.size + 1) } }
const some = () => fresh(200000, { rules: 12000, files: 50000, tools: 30000, chat: 20000 }, { rules: 1, files: 3, tools: 4, chat: 9 })
test('what is added arrives in full', () => { const c = some(); add(c, 'files', 18000); run(c, 2); expect(c.used.files).toBeCloseTo(68000, 0); expect(c.items.files).toBe(4) })
test('compacting keeps the instructions and a short summary', () => { const c = some(); compact(c); run(c, 11); expect(c.phase).toBe('idle'); expect(c.used).toEqual({ rules: 12000, files: 0, tools: 0, chat: 0, summary: Math.round(100000 * KEEP) }) })
test('it can be undone', () => { const c = some(), was = { ...c.used }; compact(c); run(c, 11); undo(c); run(c, 3); expect(c.used).toEqual(was); expect(c.items.files).toBe(3); expect(c.before).toBeNull() })
test('it compacts by itself before it runs out, then takes what was waiting', () => { const c = fresh(200000, { rules: 12000, files: 150000 }); add(c, 'files', 40000); expect(c.auto).toBe(true); run(c, 15); expect(c.used.files).toBeCloseTo(40000, 0); expect(c.items.files).toBe(1); expect(total(c.used)).toBeLessThan(200000 * AUTO) })
test('many things at once never overflow', () => { const c = fresh(200000, { rules: 12000 }); for (let i = 0; i < 14; i++) add(c, 'tools', 30000); run(c, 200); expect(c.queue.length).toBe(0); expect(c.phase).toBe('idle') })
test('one kind can be cleared, instructions cannot', () => { const c = some(); clear(c, 'files'); clear(c, 'rules'); run(c, 4); expect(c.items.files).toBe(0); expect(c.used.files).toBe(0); expect(c.used.rules).toBe(12000); undo(c); run(c, 3); expect(c.used.files).toBe(50000); expect(c.items.files).toBe(3) })
test('undo is not offered while something is still coming in', () => { const c = some(); add(c, 'files', 18000); compact(c); expect(c.before).toBeNull(); run(c, 13); expect(c.used.files).toBeCloseTo(18000, 0) })
test('nothing to sum up, nothing happens', () => { const c = fresh(200000, { rules: 12000 }); compact(c); expect(c.phase).toBe('idle') })
test('played by hand it waits for the player, then ends the same way', () => {
  const c = some(); c.hand = true; compact(c); run(c, 40); expect(c.phase).toBe('playing'); expect(c.used.files).toBe(50000)
  c.share = 0.5; run(c, 5); expect(c.used.files).toBeCloseTo(25000, -1); finish(c); run(c, 7); expect(c.phase).toBe('idle'); expect(c.used.summary).toBe(Math.round(100000 * KEEP)); expect(c.used.files).toBe(0); undo(c); run(c, 3); expect(c.used.files).toBe(50000)
})
test('it can be handed over in the middle', () => { const c = some(); c.hand = true; compact(c); run(c, 5); c.share = 0.4; c.hand = false; run(c, 9); expect(c.phase).toBe('idle'); expect(c.used.files).toBe(0) })
