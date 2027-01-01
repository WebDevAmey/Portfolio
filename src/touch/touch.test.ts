import { describe, expect, it } from 'vitest'
import { acts, kinds } from './kinds'
import { Waves, type State } from './types'
function run(k: (typeof kinds)[number], calm = false) {
  const live = k.make(), [n, m] = k.grid ?? [1, 1]
  const s: State = { t: 0, x: 0, y: 0, hover: 0, press: 0, down: false, over: false, on: false, calm, a: new Float32Array(32), field: new Float32Array(n * m * 4), set(v) { if (v === s.on) return; s.on = v; live.changed?.(s) }, write() {}, tell() {} }
  const wait = (sec: number) => { let busy = true; for (let i = 0; i < sec * 60; i++) { s.t += 1 / 60; busy = live.step?.(s, 1 / 60) ?? false } return busy }
  const enter = () => { if (live.key) live.key(s); else { live.down?.(s); live.up?.(s, true) } }
  return { live, s, wait, enter }
}
describe.each(kinds.map((k) => [k.id, k] as const))('%s', (id, k) => {
  it.each([false, true])('works from the keyboard and comes to rest (reduced motion: %s)', (calm) => {
    const { s, wait, enter } = run(k, calm); wait(.1); for (let i = 0; i < (id === 'wrap' ? 14 : 1); i++) enter()
    wait(({ mercury: 5, jelly: .6, wrap: 1.6, star: 1.8 } as Record<string, number>)[id] ?? .1); expect(s.on).toBe(true)
    if (k.back) s.set(false); else if (!['soap', 'fog', 'wrap'].includes(id)) { wait(.5); enter() }
    const busy = wait(14); expect(s.on).toBe(false); expect(busy).toBe(['water', 'star'].includes(id) && !calm)
    expect([...s.a, ...s.field].every(Number.isFinite)).toBe(true)
  })
})
const of = (id: string) => run([...kinds, ...acts].find((k) => k.id === id)!)
it('one tap never deletes; popping every other bubble sets off the rest', () => {
  const { live, s, wait } = of('wrap'), tap = (i: number, y: number) => { s.x = (i - 3) * 33.4; s.y = y; live.down!(s); live.up!(s, true); wait(.3) }
  tap(3, -25); wait(3); expect(s.on).toBe(false); for (const y of [-25, 25]) for (const i of [1, 3, 5]) tap(i, y); wait(1.6); expect(s.on).toBe(true)
})
it('holding a bubble sets off the whole sheet', () => { const { live, s, wait } = of('wrap'); s.y = -25; s.down = true; live.down!(s); wait(3); expect(s.on).toBe(true) })
it('the tank empties before it fills', () => { const { s, wait, enter } = of('mercury'); wait(.1); expect(s.a[0]).toBeLessThan(-50); enter(); wait(.75); expect(s.a[0]).toBeGreaterThan(38); expect(s.on).toBe(false); wait(5); expect(s.a[0]).toBeLessThan(-50); expect(s.on).toBe(true) })
it('goldfish and duck stay in the pond', () => { const { live, s, wait } = of('water'); s.over = true; for (let i = 0; i < 40; i++) { s.x = Math.sin(i * 9) * 124; s.y = Math.cos(i * 5) * 40; live.move!(s, 40, 20); live.down!(s); live.up!(s, true); wait(.4); for (const k of [0, 4, 8, 12]) { expect(Math.abs(s.a[k])).toBeLessThanOrEqual(107); expect(Math.abs(s.a[k + 1])).toBeLessThanOrEqual(30) } } })
it('glass pays only at the end of the track', () => { const { live, s, wait } = run(kinds.find((k) => k.id === 'glass')!); s.x = -84; live.down!(s); s.x = 10; wait(.3); live.up!(s, true); wait(1); expect(s.on).toBe(false); s.x = -84; live.down!(s); s.x = 90; wait(.6); expect(s.on).toBe(true) })
it('waves die down', () => { const w = new Waves(40, 20, 5200, 1.7, 14); w.push(20, 10, 3, 300); for (let i = 0; i < 900; i++) w.step(1 / 60); expect(w.step(1 / 60)).toBe(false) })
describe.each(acts.map((k) => [k.id, k] as const))('%s', (id, k) => {
  it.each([false, true])('works from the keyboard and comes to rest (reduced motion: %s)', (calm) => {
    const { s, wait, enter } = run(k, calm); wait(.2); enter(); for (let i = 0; i < (calm ? 1 : 60) && !s.on; i++) wait(.1); expect(s.on).toBe(true); wait(.5); if (k.back) s.set(false); else enter()
    const busy = wait(3); expect(s.on).toBe(false); expect(busy).toBe(false); expect([...s.a, ...s.field].every(Number.isFinite)).toBe(true)
  })
})
it('save is only done when the runner reaches the flag', () => { const { s, wait, enter } = of('lcd'); wait(.1); enter(); wait(1.2); expect(s.on).toBe(false); wait(.5); expect(s.on).toBe(true) })
it('the lock opens after the last ring stops', () => { const { s, wait, enter } = of('rings'); enter(); wait(.8); expect(s.a[0]).toBeCloseTo(4, 1); expect(s.a[7]).toBeLessThan(4); expect(s.on).toBe(false); wait(.6); expect(s.on).toBe(true); expect([...s.a.slice(0, 8)]).toEqual(Array(8).fill(4)) })
it('pause keeps your place, and the song ends by itself', () => { const { s, wait, enter } = of('cloth'); enter(); wait(5); enter(); wait(1); const at = s.a[1]; expect(at).toBeGreaterThan(.2); wait(2); expect(s.a[1]).toBe(at); enter(); wait(14); expect(s.on).toBe(false); expect(s.a[1]).toBe(0) })
it('go live can be cancelled during the count', () => { const { s, wait, enter } = of('neon'); enter(); wait(1); enter(); wait(3); expect(s.on).toBe(false) })
it('a delete can be taken back', () => { const { s, wait, enter } = of('paper'); enter(); wait(2.6); expect(s.on).toBe(true); enter(); wait(2.5); expect(s.on).toBe(false); expect(s.a[2]).toBe(-30) })
it('compress ends on the small size', () => { const { s, wait, enter } = of('foam'); enter(); wait(3); expect(s.on).toBe(true); expect(s.a[0]).toBeCloseTo(86, 0) })
