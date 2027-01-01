import { describe, expect, it, vi } from 'vitest'
import { Slide } from './slide'
const run = (s: Slide, sec = 2) => { for (let i = 0; i < sec * 240; i++) s.step(1 / 240) }
const pull = (s: Slide, d: number) => { s.grab(); s.drag(d); run(s, 0.2) }
describe('Slide', () => {
  it('follows the finger and comes home when let go early', () => { const t = vi.fn(), s = new Slide(t); pull(s, 0.4); expect(s.u).toBeCloseTo(0.4, 2); s.release(0); run(s); expect([s.phase, s.u, t.mock.calls.length]).toEqual(['idle', 0, 0]) })
  it('finishes past the middle, once', () => { const t = vi.fn(), s = new Slide(t); pull(s, 0.6); s.release(0); run(s); s.finish(); run(s); expect([s.phase, t.mock.calls.length]).toEqual(['done', 1]) })
  it('takes a flick, but not a twitch', () => { const s = new Slide(); pull(s, 0.2); s.release(2); run(s); expect(s.phase).toBe('done'); const w = new Slide(); pull(w, 0.05); w.release(3); run(w); expect(w.phase).toBe('idle') })
  it('lets you change your mind at the last moment', () => { const s = new Slide(); pull(s, 0.8); s.release(-2); run(s); expect(s.phase).toBe('idle') })
  it('fires at the end without waiting for the finger', () => { const t = vi.fn(), s = new Slide(t); s.grab(); s.drag(1.2); run(s); expect([s.phase, t.mock.calls.length]).toEqual(['done', 1]); s.release(0); s.cancel(); expect(s.phase).toBe('done') })
  it('gives a little to the left, never runs away', () => { const s = new Slide(); pull(s, -5); expect(s.u).toBeGreaterThan(-0.04); s.release(-9); run(s); expect(s.u).toBe(0) })
  it('a tap only hints', () => { const t = vi.fn(), s = new Slide(t); s.hint(); let top = 0; for (let i = 0; i < 480; i++) { s.step(1 / 240); top = Math.max(top, s.u) } expect(top).toBeGreaterThan(0.02); expect(top).toBeLessThan(0.12); expect([s.phase, t.mock.calls.length]).toEqual(['idle', 0]) })
  it('waits for the task, and ignores hands meanwhile', async () => { let ok = () => {}; const s = new Slide(() => new Promise<void>((r) => { ok = r })); s.finish(); run(s); expect(s.phase).toBe('busy'); expect(s.grab()).toBe(false); ok(); await Promise.resolve(); await Promise.resolve(); expect(s.phase).toBe('done') })
  it('comes back when the task fails, and can be tried again', async () => { let n = 0; const s = new Slide(async () => { if (!n++) throw Error('offline') }); s.finish(); run(s); await new Promise((r) => setTimeout(r)); expect(s.failed).toBe(true); run(s); expect(s.phase).toBe('idle'); s.finish(); run(s); await new Promise((r) => setTimeout(r)); expect([s.phase, s.failed]).toEqual(['done', false]) })
  it('survives a task that throws straight away', () => { const s = new Slide(() => { throw Error('no') }); s.finish(); run(s); expect([s.phase, s.failed]).toEqual(['idle', true]) })
  it('can be put back', () => { const s = new Slide(); s.finish(); run(s); s.reset(); run(s); expect([s.phase, s.u]).toEqual(['idle', 0]) })
  it('cancel mid-pull goes home even when far', () => { const s = new Slide(); pull(s, 0.9); s.cancel(); run(s); expect(s.phase).toBe('idle') })
  const two = (t?: () => void) => new Slide(t, undefined, 0.3)
  it('two moves: the first one stays made, and never fires', () => { const t = vi.fn(), s = two(t); pull(s, 0.2); s.release(0); run(s); expect([s.phase, s.loose, t.mock.calls.length]).toEqual(['idle', true, 0]); expect(s.u).toBeCloseTo(0.3, 3); pull(s, 0.1); s.release(0); run(s); expect(s.u).toBeCloseTo(0.3, 3); pull(s, 0.45); s.release(0); run(s); expect([s.phase, t.mock.calls.length]).toEqual(['done', 1]) })
  it('two moves: a short first pull ties itself back', () => { const s = two(); pull(s, 0.1); s.release(0); run(s); expect([s.phase, s.loose, s.u]).toEqual(['idle', false, 0]) })
  it('two moves: one long pull, a key press and a reset', () => { const s = two(); s.grab(); s.drag(0.8); run(s, 0.3); s.release(0); run(s); expect(s.phase).toBe('done'); s.reset(); run(s); expect([s.phase, s.loose, s.u]).toEqual(['idle', false, 0]); s.finish(); run(s, 3); expect([s.phase, s.loose]).toEqual(['done', true]) })
  it('two moves: a flick makes only the first', () => { const t = vi.fn(), s = two(t); pull(s, 0.1); s.release(3); run(s); expect([s.phase, s.loose, t.mock.calls.length]).toEqual(['idle', true, 0]) })
  it('reduced motion lands at once', () => { const s = new Slide(); s.finish(); s.step(1 / 240, true); expect(s.phase).toBe('done') })
})
