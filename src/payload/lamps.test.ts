import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Board, ROWS, STRIP } from './lamps'
import { BOXES, plan, type Load } from './load'
import { Trip } from './trip'
import { CORNERS } from './world'

const load: Load = Object.fromEntries(plan(260).map((v) => [v.id, v.spot])), trip = new Trip(load, [0, 1, 2, 3], CORNERS)
type Inside = { goal: Float32Array; lit: Float32Array; hue: Uint8Array; compose: (s: ReturnType<Trip['at']>, t: Trip) => void; paint: (dt: number) => boolean }
const make = (cols: number, map: boolean) => { const canvas = { style: {}, width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }, b = new Board(canvas as unknown as HTMLCanvasElement); b.lay(trip); b.size({ cols, map }); const i = b as unknown as Inside; return { b, i, at: (t: number) => { i.goal.fill(0); i.compose(trip.at(t), trip) } } }
beforeAll(() => { vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => {}); vi.stubGlobal('devicePixelRatio', 1) })
describe('the board', () => {
  it('draws every moment of the round at every width', () => { for (const [cols, map, rows] of [[84, true, ROWS], [88, false, STRIP], [230, false, STRIP]] as const) { const m = make(cols, map); expect(m.i.goal).toHaveLength(cols * rows); for (let t = 0; t <= trip.end; t += 0.1) { m.at(t); let lit = 0; for (const v of m.i.goal) { if (!(v >= 0 && v <= 1)) throw Error(`lamp at ${v}, ${t.toFixed(1)}s`); if (v > 0.5) lit++ } expect(lit).toBeGreaterThan(60) } } })
  it('takes boxes out of the truck only when they really leave', () => { expect(trip.flights).toHaveLength(BOXES.length); trip.flights.forEach((f, i) => { const s = trip.stays[f.n]; expect(f.o0).toBeGreaterThanOrEqual(s.t0); expect(f.t0).toBeGreaterThanOrEqual(f.o1 - 0.05); expect(f.t1).toBeLessThanOrEqual(s.t1); if (i) expect(f.n).toBeGreaterThanOrEqual(trip.flights[i - 1].n) }) })
  it('says when a drop is done, once for each stop', () => { trip.stays.forEach((s, n) => { const now = trip.at(s.t1); expect(now.gone).toBe(n + 1); expect(now.landed).toBeGreaterThan(0); expect(now.landed).toBeLessThan(1.5) }); expect(trip.at(1).landed).toBe(-1) })
  it('settles, so nothing is drawn at rest', () => { const m = make(84, true); m.at(8); let n = 0; while (m.i.paint(1 / 60) && n < 400) n++; expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(120); expect(m.i.paint(1 / 60)).toBe(false) })
})
