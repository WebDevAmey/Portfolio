import type { Rect } from './camera'
export type Spot = Rect & { id: string; k: number }
/** Small pieces are drawn a little larger and big ones a little smaller, so a single button can hold its own beside a whole calendar. */
const scale = (w: number, h: number) => Math.min(1.5, Math.max(0.62, (620000 / (w * h)) ** 0.34))
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
/** The shortest way from a to b on a strip that joins up with itself. */
export const near = (d: number, size: number) => d - Math.round(d / size) * size
/** The empty space between two pieces on the endless sheet. Below zero they overlap. */
export const gap = (a: Rect, b: Rect, size: number) => Math.max(Math.abs(near(a.x + a.w / 2 - b.x - b.w / 2, size)) - (a.w + b.w) / 2, Math.abs(near(a.y + a.h / 2 - b.y - b.h / 2, size)) - (a.h + b.h) / 2)
/** Drops every piece somewhere of its own, in no rows or columns. The sheet repeats in all directions, so it never ends. Same places every visit. */
export function scatter(all: { id: string; w: number; h: number }[], room = 110, seed = 7): { size: number; spots: Spot[] } {
  const made = all.map((p) => { const k = scale(p.w, p.h); return { id: p.id, k, w: Math.round(p.w * k), h: Math.round(p.h * k), x: 0, y: 0 } }), area = made.reduce((n, p) => n + (p.w + room) * (p.h + room + 40), 0)
  for (let size = Math.ceil(Math.sqrt(area * 1.55)); ; size = Math.ceil(size * 1.04)) {
    const r = rng(seed), put: Spot[] = []
    for (const p of [...made].sort((a, b) => b.w * b.h - a.w * a.h)) {
      let best: Spot | null = null, score = Infinity
      // Of many random places that are free, take the one that sits closest to what is there, so no big holes are left.
      for (let i = 0; i < 900; i++) { const s = { ...p, x: Math.round(r() * size), y: Math.round(r() * size) }; let g = put.length ? Infinity : room; for (const q of put) { g = Math.min(g, gap(s, q, size)); if (g < room) break } if (g >= room && g < score) { score = g; best = s } }
      if (!best) break; put.push(best)
    }
    if (put.length === made.length) return { size, spots: made.map((p) => put.find((q) => q.id === p.id)!) }
  }
}
