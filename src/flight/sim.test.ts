import { describe, expect, it } from 'vitest'
import type { XY } from '../morpho/cells'
import { Flight, type Act } from './sim'
const grid = (w: number, h: number): XY[] => Array.from({ length: 72 }, (_, i) => [((i % 12) / 11 - 0.5) * w, (Math.floor(i / 12) / 5 - 0.5) * h] as XY)
const make = () => new Flight([grid(280, 76), grid(300, 200)])
const run = (s: Flight, sec: number) => { for (let i = 0; i < sec * 60; i++) s.step(1 / 60) }
const sane = (s: Flight) => s.chips.every((c) => [...c.p, ...c.v, ...c.f, ...c.u, c.m, c.crack, c.flap].every(Number.isFinite))

describe('flight', () => {
  it('goes button, butterfly, garden, globe, button and rests in each', () => {
    const s = make()
    for (const act of [1, 2, 3, 0] as Act[]) { s.go(40, 0); expect(s.target).toBe(act); run(s, 8); expect(s.settled).toBe(true); expect(sane(s)).toBe(true) }
    expect(s.intact).toBe(true); run(s, 3); expect(s.busy).toBe(false)
    s.chips.forEach((c, i) => { expect(c.p[0]).toBeCloseTo(s.homes[0][i][0], 0); expect(c.p[1]).toBeCloseTo(s.homes[0][i][1], 0) })
  })
  it('can be clicked at any moment and still gets home', () => {
    for (let k = 0; k < 40; k++) {
      const s = make(); for (let n = 0; n < 1 + (k % 7); n++) { s.go(0, 0); run(s, 0.07 + ((k * 37 + n * 53) % 100) / 34) }
      run(s, 12); expect(s.settled, `run ${k}`).toBe(true); expect(sane(s)).toBe(true)
    }
  })
  it('never jumps: nothing on screen skips a frame when clicked mid-flight', () => {
    for (const wait of [0.4, 0.9, 1.4, 2.6, 3.4]) {
      const s = make(); s.settle(1); s.go(); run(s, wait); s.go()
      for (let i = 0; i < 240; i++) { const was = s.chips.map((c) => [...c.p]); s.step(1 / 60); s.chips.forEach((c, j) => { if (Math.abs(was[j][0]) < 600) expect(Math.hypot(c.p[0] - was[j][0], c.p[1] - was[j][1])).toBeLessThan(75) }) }
    }
  })
  it('asked to fly a moment too early, it lands first and then takes off', () => {
    const s = make(); s.go(); run(s, 1); let n = 0; while (n++ < 600 && !s.chips.every((c) => c.mode === 'home' || c.mode === 'land')) s.step(1 / 60)
    expect(s.settled).toBe(false); s.go(); expect(s.flying).toBe(false); run(s, 1.2); expect(s.flying).toBe(true); run(s, 9); expect(s.settled).toBe(true)
  })
  it('holding longer stores more, and lets it out slower', () => {
    const a = make(); a.enter(); a.hold(); run(a, 0.1); expect(a.charge).toBeLessThan(0.05); run(a, 1.6); expect(a.charge).toBeGreaterThan(0.9)
    a.letGo(); a.go(); let low = 1; for (let i = 0; i < 60; i++) { a.step(1 / 60); low = Math.min(low, a.rate) } expect(low).toBeLessThan(0.15)
  })
  it('one visitor sits by a pointer that keeps still, and leaves when it moves', () => {
    const s = make(); s.mx = s.sx = 40; s.enter(); run(s, 4.5); const c = s.chips.find((q) => q.perch)!; expect(c).toBeTruthy(); expect(Math.hypot(c.p[0] - 40, c.p[1])).toBeLessThan(50)
    s.mx = -120; run(s, 0.2); expect(c.perch).toBe(false); s.leave(); run(s, 4); expect(s.intact).toBe(true)
  })
  it('comes to the flower you point at, and opens a bud', () => {
    const s = make(); s.settle(2); expect(s.settled).toBe(true); const spot = (i: number) => { const p = s.garden.plants[i], k = 900 / (900 - p.head[2]); s.mx = p.head[0] * k; s.my = (p.head[1] + p.axis[1] * p.size * 0.3) * k }
    spot(1); s.sx = s.mx; s.sy = s.my; s.enter(); run(s, 3); expect(s.seat).toBe(1); expect(s.garden.plants[1].load).toBe(1); expect(s.garden.plants[0].load).toBe(0)
    expect(s.garden.plants[6].open).toBeLessThan(0.2); spot(6); run(s, 5); expect(s.garden.plants[6].open).toBeGreaterThan(0.95); expect(s.seat).toBe(6)
    s.leave(); s.go(); run(s, 7); expect(s.garden.alive).toBe(false); expect(s.settled).toBe(true); expect(sane(s)).toBe(true)
  })
  it('stays sound when a frame takes no time at all, at phone width', () => {
    const s = make(); s.settle(1); s.reach = 187; s.garden.floor = 333; s.go(); for (let i = 0; i < 6 * 60; i++) { s.step(1 / 60); s.step(0) }
    expect([...s.body.p, ...s.body.f, ...s.body.u, s.body.s, s.fold].every(Number.isFinite)).toBe(true); expect(s.seat).toBe(0)
  })
  it('the globe can be thrown and slows down again', () => {
    const s = make(); s.settle(3); s.enter(); for (let i = 0; i < 10; i++) { s.drag(-30, 1 / 60); s.step(1 / 60) } s.letGo(); expect(s.spin).toBeLessThan(-6); run(s, 6); expect(s.spin).toBeCloseTo(-0.5, 1)
  })
})
