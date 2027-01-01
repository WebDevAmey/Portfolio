import { describe, expect, it } from 'vitest'
import { AXLES, BOXES, by, blocking, COLS, near, plan, rest, round, ROWS, settle, trouble, weigh, without, type Load } from './load'

const loadOf = (steps: ReturnType<typeof plan>): Load => Object.fromEntries(steps.map((s) => [s.id, s.spot]))
describe('payload', () => {
  it('drops a box onto whatever is below it', () => {
    expect(rest({}, by('tiles'), 0)).toEqual({ x: 0, y: 0 })
    expect(rest({ tiles: { x: 0, y: 0 } }, by('bath'), 0)).toEqual({ x: 0, y: 1 })
    expect(rest({ tiles: { x: 0, y: 0 } }, by('bath'), 2)).toBeNull()
    expect(rest({}, by('tiles'), COLS - 2)).toBeNull()
  })
  it('finds the nearest place that holds', () => { expect(near({ tiles: { x: 0, y: 0 } }, by('bath'), 2)!.x).not.toBe(2) })
  it('lets boxes come down when one is pulled from under them', () => {
    expect(without({ tiles: { x: 0, y: 0 }, bath: { x: 0, y: 1 } }, 'tiles')).toEqual({ bath: { x: 0, y: 0 } })
    expect(settle({ cups: { x: 4, y: 3 } })).toEqual({ cups: { x: 4, y: 0 } })
  })
  it('puts all the weight somewhere, and moves it between axles', () => {
    const f = weigh({ tiles: { x: 0, y: 0 } }), r = weigh({ tiles: { x: 12, y: 0 } }), empty = AXLES.front.empty + AXLES.rear.empty
    expect(f.front + f.rear).toBeCloseTo(empty + 980); expect(f.front).toBeGreaterThan(r.front); expect(r.front).toBeLessThan(AXLES.front.empty)
  })
  it('knows what is in the way', () => {
    expect(blocking({ beans: { x: 0, y: 0 }, tiles: { x: 5, y: 0 } }, 0)).toEqual(['tiles'])
    expect(blocking({ tiles: { x: 0, y: 0 }, beans: { x: 5, y: 0 } }, 0)).toEqual([])
    expect(blocking({ beans: { x: 0, y: 0 }, basin: { x: 0, y: 2 } }, 0)).toEqual(['basin'])
    expect(round({ beans: { x: 0, y: 0 }, tiles: { x: 5, y: 0 } }).shifts).toBe(1)
  })
  it('can load the whole truck in order and within the limits', () => {
    const steps = plan(), load = loadOf(steps), t = trouble(load)
    expect(steps).toHaveLength(BOXES.length); expect(round(load).shifts).toBe(0); expect(t.over.front).toBeLessThanOrEqual(0); expect(t.over.rear).toBeLessThanOrEqual(0); expect(t.light).toBe(false)
    let so: Load = {}; for (const s of steps) { expect(rest(so, by(s.id), s.spot.x)).toEqual(s.spot); so = { ...so, [s.id]: s.spot } }
    const used = new Set<string>(); for (const [id, s] of Object.entries(load)) for (let i = 0; i < by(id).w; i++) for (let j = 0; j < by(id).h; j++) { const k = `${s.x + i},${s.y + j}`; expect(used.has(k)).toBe(false); expect(s.y + j).toBeLessThan(ROWS); used.add(k) }
  })
  it('makes weight matter: a careless load is not legal', () => {
    let load: Load = {}; for (const v of [...BOXES].sort((p, q) => q.stop - p.stop || q.kg - p.kg)) { const s = near(load, v, 0); if (s) load = { ...load, [v.id]: s } }
    const t = trouble(load); expect(t.over.front > 0 || t.over.rear > 0 || t.light || round(load).shifts > 0).toBe(true)
  })
  it('stacks the dock without overlaps', () => { for (const a of BOXES) for (const c of BOXES) if (a !== c && a.stop === c.stop) expect(a.dock.x < c.dock.x + c.w && c.dock.x < a.dock.x + a.w && a.dock.y < c.dock.y + c.h && c.dock.y < a.dock.y + a.h).toBe(false) })
  it('follows the route it is given', () => {
    expect(blocking({ beans: { x: 0, y: 0 }, tiles: { x: 5, y: 0 } }, 0, [3, 0, 1, 2])).toEqual([]); expect(blocking({ tiles: { x: 0, y: 0 }, beans: { x: 5, y: 0 } }, 0, [3, 0, 1, 2])).toEqual(['beans'])
    expect(round({}, [2]).stops).toHaveLength(1)
  })
  it('can load the truck for any route', () => {
    const all: number[][] = [], go = (so: number[], rest: number[]): void => { if (!rest.length) all.push(so); rest.forEach((c) => go([...so, c], rest.filter((q) => q !== c))) }; go([], [0, 1, 2, 3])
    const bad = all.map((r) => { const steps = plan(260, r), t = trouble(loadOf(steps)); return { r: r.join(''), n: steps.length, lost: round(loadOf(steps), r).shifts, f: Math.round(t.over.front), b: Math.round(t.over.rear), light: t.light } }).filter((v) => v.n < BOXES.length || v.f > 0 || v.b > 0 || v.light || v.lost); expect(bad).toEqual([])
  }, 30000)
})
