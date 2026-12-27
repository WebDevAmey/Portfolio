import type { Rect } from './pieces'
/** The point of the canvas at the middle of the screen, and how many screen pixels one unit covers. */
export type Cam = { x: number; y: number; z: number }
export type Size = { w: number; h: number }
export const MIN = 0.06, MAX = 3
export const clampZ = (z: number) => Math.min(MAX, Math.max(MIN, z))
export const toWorld = (c: Cam, v: Size, sx: number, sy: number) => ({ x: c.x + (sx - v.w / 2) / c.z, y: c.y + (sy - v.h / 2) / c.z })
/** Zooms so that whatever is under (sx, sy) stays under it. */
export function zoomAt(c: Cam, v: Size, sx: number, sy: number, to: number): Cam {
  const z = clampZ(to), p = toWorld(c, v, sx, sy)
  return { x: p.x - (sx - v.w / 2) / z, y: p.y - (sy - v.h / 2) / z, z }
}
export function bounds(r: Rect[]): Rect {
  const x = Math.min(...r.map((a) => a.x)), y = Math.min(...r.map((a) => a.y))
  return { x, y, w: Math.max(...r.map((a) => a.x + a.w)) - x, h: Math.max(...r.map((a) => a.y + a.h)) - y }
}
/** Frames a rectangle. `top` and `foot` are screen pixels kept clear for the name and the toolbar. */
export function frame(r: Rect, v: Size, side = 40, top = 56, foot = 84, max = 1.25): Cam {
  const z = clampZ(Math.min(max, (v.w - side * 2) / r.w, (v.h - top - foot) / r.h))
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 + (foot - top) / 2 / z, z }
}
export const sees = (c: Cam, v: Size, r: Rect, pad = 0) => (r.x - c.x) * c.z < v.w / 2 + pad && (r.x + r.w - c.x) * c.z > -v.w / 2 - pad && (r.y - c.y) * c.z < v.h / 2 + pad && (r.y + r.h - c.y) * c.z > -v.h / 2 - pad
/** The path a camera should take between two views: it pulls back, travels, then settles in, at an even apparent speed (van Wijk and Nuij, 2003). */
export function flight(a: Cam, b: Cam, v: Size) {
  const R = 1.25, w0 = v.w / a.z, w1 = v.w / b.z, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy)
  if (d < 1) { const S = Math.log(w1 / w0) / R; return { S: Math.abs(S), at: (t: number): Cam => ({ x: a.x + dx * t, y: a.y + dy * t, z: v.w / (w0 * Math.exp(R * t * S)) }) } }
  const R2 = R * R, b0 = (w1 * w1 - w0 * w0 + R2 * R2 * d * d) / (2 * w0 * R2 * d), b1 = (w1 * w1 - w0 * w0 - R2 * R2 * d * d) / (2 * w1 * R2 * d)
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / R
  return { S, at: (t: number): Cam => { if (t >= 1) return b; const s = t * S, u = (w0 / (R2 * d)) * (Math.cosh(r0) * Math.tanh(R * s + r0) - Math.sinh(r0)); return { x: a.x + u * dx, y: a.y + u * dy, z: (v.w * Math.cosh(R * s + r0)) / (w0 * Math.cosh(r0)) } } }
}
/** The nearest piece when stepping in a direction, favouring ones straight ahead. */
export function toward<T extends Rect>(all: T[], from: T, dx: number, dy: number): T | undefined {
  const c = (r: Rect) => [r.x + r.w / 2, r.y + r.h / 2], [fx, fy] = c(from); let best: T | undefined, score = Infinity
  for (const r of all) { if (r === from) continue; const [x, y] = c(r), along = (x - fx) * dx + (y - fy) * dy, off = Math.abs((x - fx) * dy) + Math.abs((y - fy) * dx); if (along > 20 && along + off * 2 < score) { score = along + off * 2; best = r } }
  return best
}
export const nearest = <T extends Rect>(all: T[], c: { x: number; y: number }) => all.reduce((a, b) => (gap(b, c) < gap(a, c) ? b : a))
const gap = (r: Rect, c: { x: number; y: number }) => Math.hypot(Math.max(r.x - c.x, 0, c.x - r.x - r.w), Math.max(r.y - c.y, 0, c.y - r.y - r.h)) + Math.hypot(r.x + r.w / 2 - c.x, r.y + r.h / 2 - c.y) * 0.01
const KEY = 'quest-lab-1'
export type Saved = { cam?: Cam; moved: Record<string, { x: number; y: number }> }
const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e6
export function read(raw: string | null): Saved {
  try {
    const j = JSON.parse(raw ?? '{}'), moved: Saved['moved'] = {}
    for (const [k, p] of Object.entries((j?.moved ?? {}) as Record<string, { x: unknown; y: unknown }>)) if (p && ok(p.x) && ok(p.y)) moved[k] = { x: p.x, y: p.y }
    const c = j?.cam; return { cam: c && ok(c.x) && ok(c.y) && ok(c.z) && c.z > 0 ? { x: c.x, y: c.y, z: clampZ(c.z) } : undefined, moved }
  } catch { return { moved: {} } }
}
export const load = () => { try { return read(localStorage.getItem(KEY)) } catch { return read(null) } }
export const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode */ } }
