import { expect, test } from 'vitest'
import { flight, frame, nearest, read, sees, toward, toWorld, zoomAt } from './camera'
import { pieces } from './pieces'
const v = { w: 1200, h: 800 }, at = (id: string) => pieces.find((p) => p.id === id)!
test('no two pieces overlap', () => { for (const a of pieces) for (const b of pieces) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, `${a.id} ${b.id}`).toBe(false) })
test('zooming keeps the point under the cursor', () => { const c = { x: 10, y: 20, z: 0.5 }, p = toWorld(c, v, 900, 100), q = toWorld(zoomAt(c, v, 900, 100, 1.7), v, 900, 100); expect(q.x).toBeCloseTo(p.x); expect(q.y).toBeCloseTo(p.y) })
test('a flight starts and ends exactly where asked, both ways', () => { const a = { x: 0, y: 0, z: 1 }, b = { x: 3000, y: 900, z: 0.4 }; for (const [f, t] of [[a, b], [b, a]]) { const p = flight(f, t, v); expect(p.at(0).x).toBeCloseTo(f.x); expect(p.at(0).z).toBeCloseTo(f.z); expect(p.at(0.999).x).toBeCloseTo(t.x, -2); expect(p.at(1)).toEqual(t); expect(p.S).toBeGreaterThan(0) } })
test('framing shows the whole piece', () => { for (const p of pieces) { const c = frame(p, v); expect(p.w * c.z).toBeLessThanOrEqual(1120.01); expect(p.h * c.z).toBeLessThanOrEqual(660.01); expect(sees(c, v, p)).toBe(true) } })
test('arrows can reach every piece', () => { const seen = new Set([pieces[0].id]), q = [pieces[0]]; for (const p of q) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = toward(pieces, p, x, y); if (n && !seen.has(n.id)) { seen.add(n.id); q.push(n) } } expect(seen.size).toBe(pieces.length) })
test('nearest is the piece you are on', () => { const e = at('ember'); expect(nearest(pieces, { x: e.x + 30, y: e.y + 30 }).id).toBe('ember') })
test('damaged saves are ignored', () => { expect(read('{oops')).toEqual({ moved: {} }); expect(read('{"cam":{"x":null,"y":1,"z":1},"moved":{"a":{"x":"1"},"b":{"x":1,"y":2}}}')).toEqual({ cam: undefined, moved: { b: { x: 1, y: 2 } } }) })
