import { describe, expect, it } from 'vitest'
import { NOTES, PAUSE, Ruler, Sand, TAPS, damp, swing, tap, track } from './plate'
import { synth, wav, type Kind } from './sound'

describe('plate', () => {
  it('is always still in the middle, where the screw is', () => { for (const k of NOTES) for (let mix = -3; mix < 3; mix += 0.37) expect(swing(k, mix, 0.5, 0.5)).toBeCloseTo(0, 10) })
  it('is still under a finger, with the nearest figure that is', () => {
    for (const k of NOTES) for (const [x, y] of [[0.2, 0.7], [0.61, 0.33], [0.9, 0.12]]) { const mix = damp(k, k.mix, x, y); expect(swing(k, mix, x, y)).toBeCloseTo(0, 8); expect(Math.abs(mix - k.mix)).toBeLessThanOrEqual(Math.PI / 2 + 1e-9) }
    expect(damp(NOTES[5], 0.3, 0.5, 0.5)).toBe(0.3) // the middle is still anyway, so nothing changes
  })
  it('climbs in pitch, note by note', () => { NOTES.forEach((n, i) => { if (i) expect(n.hz).toBeGreaterThan(NOTES[i - 1].hz) }); expect(NOTES.find((n) => n.name === 'A5')!.hz).toBeCloseTo(880) })
})

describe('sand', () => {
  const make = (i: number) => { const s = new Sand(1500), n = NOTES[i]; s.sprinkle(true); s.shape(n, n, 0, n.mix, 0); return s }
  const far = (s: Sand, i: number) => { let t = 0; for (let k = 0; k < s.at.length; k += 4) t += Math.abs(swing(NOTES[i], NOTES[i].mix, s.at[k], s.at[k + 1])); return t / s.count }
  it('gathers on the still lines of every note, and stays on the plate', () => {
    for (let i = 0; i < NOTES.length; i++) { const s = make(i), was = far(s, i); for (let j = 0; j < 260; j++) s.step(1 / 60, 1); expect(far(s, i), NOTES[i].name).toBeLessThan(was * 0.25); for (let k = 0; k < s.at.length; k += 4) { expect(s.at[k]).toBeGreaterThan(0.01); expect(s.at[k]).toBeLessThan(0.99); expect(s.at[k + 1]).toBeGreaterThan(0.01); expect(s.at[k + 1]).toBeLessThan(0.99); expect(Math.hypot(s.at[k] - 0.5, s.at[k + 1] - 0.5)).toBeGreaterThan(0.033) } }
  })
  it('spreads evenly: no quarter of a symmetric figure runs short', () => { const s = make(5); for (let j = 0; j < 300; j++) s.step(1 / 60, 1, 0.12); const q = [0, 0, 0, 0]; for (let k = 0; k < s.at.length; k += 4) q[(s.at[k] > 0.5 ? 1 : 0) + (s.at[k + 1] > 0.5 ? 2 : 0)]++; for (const n of q) expect(Math.abs(n - 375)).toBeLessThan(90) })
  it('rests when the plate is quiet, and when no time passes', () => { const s = make(3), was = s.at.slice(); s.step(1 / 60, 0); expect(s.at).toEqual(was); s.step(0, 1); expect(s.at).toEqual(was) })
  it('lands after it is shaken on, and is all gone after it is poured', () => { const s = make(2); s.sprinkle(); for (let j = 0; j < 80; j++) s.step(1 / 60, 0); for (let k = 2; k < s.at.length; k += 4) expect(s.at[k]).toBe(0); s.pour(); expect(s.gone).toBe(false); for (let j = 0; j < 90; j++) s.step(1 / 60, 0); expect(s.gone).toBe(true) })
  it('jumps away from a tap', () => { const s = make(4), near = () => { let n = 0; for (let k = 0; k < s.at.length; k += 4) if (Math.hypot(s.at[k] - 0.3, s.at[k + 1] - 0.3) < 0.04) n++; return n }, was = near(); s.kick(0.3, 0.3, 0.05); expect(near()).toBeLessThan(was) })
})

describe('ruler', () => {
  const run = (r: Ruler, sec: number) => { for (let i = 0; i < sec * 60; i++) r.step(1 / 60) }
  it('always stops on a note', () => { for (const [from, to] of [[5, 7.4], [5, 2.6], [0, -4], [12, 19]]) { const r = new Ruler(from); r.held = true; r.drag(to); run(r, 0.3); r.free(); run(r, 2); expect(Number.isInteger(r.at)).toBe(true); expect(r.at).toBeGreaterThanOrEqual(0); expect(r.at).toBeLessThan(NOTES.length); expect(r.busy).toBe(false) } })
  it('gives way past the ends', () => { const r = new Ruler(0); r.drag(-2); expect(r.to).toBeCloseTo(-0.6); r.drag(14); expect(r.to).toBeCloseTo(12.6) })
  it('carries on the way it was thrown', () => { const r = new Ruler(5); r.at = 5.1; r.v = 8; r.free(); expect(r.to).toBe(6) })
})

describe('rhythm', () => {
  it('keeps taps that follow each other, and starts again after a pause', () => { let p = tap({ from: -1e9, hits: [0] }, 1000); expect(p.hits).toEqual([0]); p = tap(p, 1200); p = tap(p, 1650); expect(p.hits).toEqual([0, 200, 650]); expect(tap(p, 1650 + PAUSE + 1)).toEqual({ from: 1651 + PAUSE, hits: [0] }) })
  it('holds only so many', () => { let p = { from: 0, hits: [0] }; for (let i = 1; i < TAPS; i++) p = tap(p, i * 100); expect(p.hits.length).toBe(TAPS); expect(tap(p, TAPS * 100).hits).toEqual([0]) })
  it('eases between keys', () => { expect(track([[0, 0], [1, 10]], 0.5)).toBe(5); expect(track([[0, 0], [1, 10]], 9)).toBe(10) })
})

describe('sound', () => {
  const tone = (kind: Kind, hits = [0], mix = 0.4) => ({ kind, hz: 659.26, mix, hits })
  it('is clean: finite, never clipping, quiet at both ends', () => { for (const k of ['glass', 'brass', 'wood'] as const) { const s = synth(tone(k), 22050); let top = 0; for (const v of s) { if (!Number.isFinite(v)) throw new Error(k); top = Math.max(top, Math.abs(v)) } expect(top).toBeCloseTo(0.72, 2); expect(Math.abs(s.at(-1)!)).toBeLessThan(0.001) } })
  it('lasts for the whole rhythm, and wood dies first', () => { expect(synth(tone('glass', [0, 500]), 22050).length - synth(tone('glass'), 22050).length).toBe(11025); expect(synth(tone('wood'), 22050).length).toBeLessThan(synth(tone('brass'), 22050).length) })
  it('changes with the figure', () => { const a = synth(tone('glass', [0], 0.4), 22050), b = synth(tone('glass', [0], 1.3), 22050); let d = 0; for (let i = 0; i < 4000; i++) d += Math.abs(a[i] - b[i]); expect(d / 4000).toBeGreaterThan(0.01) })
  it('saves as a proper wav', () => { const s = synth(tone('wood'), 22050), b = wav(s, 22050), v = new DataView(b), w = (o: number) => String.fromCharCode(...new Uint8Array(b, o, 4)); expect([w(0), w(8), w(36)]).toEqual(['RIFF', 'WAVE', 'data']); expect(v.getUint32(24, true)).toBe(22050); expect(v.getUint32(40, true)).toBe(s.length * 2); expect(b.byteLength).toBe(44 + s.length * 2) })
})
