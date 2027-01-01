import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { plan, USUAL, type Load } from './load'
import { Planet } from './planet'
import { Trip } from './trip'
import { CORNERS, shortest } from './world'

/** No graphics card here: the Earth still moves, it only skips the picture. */
let queue: FrameRequestCallback[] = [], now = 0
const canvas = () => ({ width: 0, height: 0, getContext: () => null, addEventListener: () => {} }) as unknown as HTMLCanvasElement
/** Plays the frames and gives back the most that were ever waiting at once. */
const run = (frames: number) => { let most = 0; for (let i = 0; i < frames && queue.length; i++) { most = Math.max(most, queue.length); const q = queue; queue = []; now += 16; q.forEach((f) => f(now)); if (most > 4) break } return most }
const disc = (r: number) => ({ x: 640, y: 440, r }), route = shortest(CORNERS, USUAL), load: Load = Object.fromEntries(plan(20, route).map((s) => [s.id, s.spot]))
const ready = () => { const p = new Planet(canvas()); p.far = false; p.size(1280, 800, { load: { x: 500, y: 500, u: 40 }, earth: disc(230), land: disc(860), road: disc(2600), stop: disc(9500), done: disc(400) }); return p }

describe('the Earth', () => {
  beforeEach(() => { queue = []; now = 0; vi.stubGlobal('devicePixelRatio', 1); vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => queue.push(f)); vi.stubGlobal('cancelAnimationFrame', () => { queue = [] }); vi.spyOn(performance, 'now').mockImplementation(() => now) })
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
  it('drives the whole round, tells every stop, and says when it is home', () => {
    const p = ready(), trip = new Trip(load, route, CORNERS), seen = new Set<number>(); let home = 0; p.ontick = (s) => { expect(Number.isFinite(s.km)).toBe(true); seen.add(s.gone) }; p.onend = () => { home++; p.onend = () => {} }
    run(50); p.play(trip); void p.travel('run', 2.3); let k = 1, big = 0; p.onframe = (_, s) => { expect(Number.isFinite(s.k)).toBe(true); if (k) big = Math.max(big, s.k / k, k / s.k); k = s.k }
    expect(run(Math.ceil((trip.end + 3) / 0.016))).toBe(1); expect(home).toBe(1); expect([...seen]).toEqual([0, 1, 2, 3, 4])
    // The camera never jumps: from one frame to the next, sizes change by a few hundredths at the most.
    expect(big).toBeLessThan(1.12)
  })
  it('asks for one frame at a time while a flick is still turning it, and then comes to rest', () => {
    const p = ready(); run(200); p.play(new Trip({}, route, CORNERS)); void p.travel('run', 0.4); run(60); void p.wind(p.trip!.end, 0.4); void p.travel('done', 0.6); run(80)
    p.press(640, 470, now); for (let i = 1; i <= 8; i++) { now += 16; p.drag(640 + i * 14, 470, now) } p.drop(now)
    expect(queue.length).toBeGreaterThan(0); expect(run(2600)).toBe(1); expect(queue.length).toBe(0)
  })
  it('goes back to the yard, forgets the round and stops asking for frames', async () => {
    const p = ready(); run(50); p.play(new Trip({}, route, CORNERS)); void p.travel('run', 0.4); run(60); p.park(); let there = false; const w = p.travel('load', 0.5).then(() => { there = true }); run(200); await w; p.clear(); run(50); expect(there).toBe(true); expect(p.trip).toBe(null); expect(queue.length).toBe(0)
  })
})
