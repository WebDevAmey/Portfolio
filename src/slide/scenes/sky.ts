/** Things that leave the button and fly over the page are drawn on their own clear canvas. */
import { clamp } from '../slide'
type C = CanvasRenderingContext2D; type P = [number, number]
/** One picture from a sheet, centred on 0,0. */
export const cel = (c: C, im: HTMLImageElement, cols: number, rows: number, i: number, w: number, h: number) => { const sw = im.width / cols, sh = im.height / rows; c.drawImage(im, (i % cols) * sw, Math.floor(i / cols) * sh, sw, sh, -w / 2, -h / 2, w, h) }
/** A smooth path through cubic pieces, walked by distance. */
export const path = (pts: P[]) => {
  const at: { x: number; y: number; s: number }[] = []; let s = 0
  for (let k = 0; k + 3 < pts.length; k += 3) for (let i = k ? 1 : 0; i <= 60; i++) { const t = i / 60, u = 1 - t, b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], x = b.reduce((a, v, j) => a + v * pts[k + j][0], 0), y = b.reduce((a, v, j) => a + v * pts[k + j][1], 0), l = at[at.length - 1]; if (l) s += Math.hypot(x - l.x, y - l.y); at.push({ x, y, s }) }
  const find = (d: number) => { let a = 0, b = at.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (at[m].s <= d) a = m; else b = m } const p = at[a], q = at[b], t = clamp((d - p.s) / (q.s - p.s || 1)); return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t } }
  return { length: s, at: (d: number) => { const p = find(d), a = find(Math.max(0, d - 5)), b = find(Math.min(s, d + 5)), l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { ...p, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l } } }
}
/** Side-on pictures turn round by narrowing, like something turning in the air. */
export const turn = (dx: number) => (dx / (Math.abs(dx) + 0.14)) * 1.12
export const glint = (c: C, x: number, y: number, r: number, thin = 0.2) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, k = i % 2 ? r * thin : r; c.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k) } c.fill() }
export const noise = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v) }
