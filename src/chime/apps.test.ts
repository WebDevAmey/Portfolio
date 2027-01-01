import { describe, expect, it } from 'vitest'
import { ALL, RINGS, clock, fresh, give, left, press, same } from './apps'
import { NOTES, TAPS } from './plate'
describe('alerts', () => {
  it('start with a tone of their own each', () => { for (const a of ALL) { expect(RINGS[a.id].note).toBeLessThan(NOTES.length); expect(RINGS[a.id].hits.length).toBeLessThanOrEqual(TAPS); expect(RINGS[a.id].hits[0]).toBe(0) } for (const a of ALL) for (const b of ALL) if (a !== b) expect(same(RINGS[a.id], RINGS[b.id])).toBe(false) })
  it('take a tone without sharing it', () => { const r = give(RINGS, 'calendar', 'bank'); expect(same(r.bank, r.calendar)).toBe(true); expect(r.bank.hits).not.toBe(r.calendar.hits); expect(same(RINGS.bank, RINGS.calendar)).toBe(false); expect(give(r, 'calendar', 'bank')).toBe(r); expect(give(r, 'mail', 'mail')).toBe(r) })
})
describe('timers', () => {
  it('run, pause and go on', () => { let t = press(fresh(30), 30, 1000); expect(left(t, 11000)).toBe(20000); t = press(t, 30, 11000); expect(t).toEqual({ left: 20000, end: null }); t = press(t, 30, 90000); expect(left(t, 100000)).toBe(10000); expect(left(t, 1e9)).toBe(0) })
  it('start again from the top once they are over', () => expect(press({ left: 0, end: 5000 }, 30, 9000)).toEqual({ left: 30000, end: 39000 }))
  it('write the time', () => { expect(clock(180000)).toBe('3:00'); expect(clock(29001)).toBe('0:30'); expect(clock(0)).toBe('0:00') })
})
