import { points } from './path'
/** Amey's signature, drawn as one pen line. Each piece ends where the pen would lift. */
export const strokes = [
  'M16 104C42 96 70 50 88 14C92 6 98 7 97 17C95 42 94 66 99 87C101 99 92 101 82 93C68 81 52 74 45 68C38 61 47 56 63 58C86 61 102 65 117 61C127 58 130 64 127 73C125 80 122 86 124 87C127 88 131 68 143 62C150 59 151 66 148 74C146 80 144 86 146 87C149 88 154 68 165 62C172 59 173 66 170 73C166 83 164 90 173 89C186 87 199 72 195 64C191 56 178 66 180 78C182 91 197 89 207 77C212 71 215 64 218 60C220 57 222 59 220 63C215 73 212 87 221 85C231 82 239 70 244 60C246 56 249 57 247 62C240 86 226 121 207 136C194 146 182 139 191 125C206 101 254 88 296 70C318 61 334 50 350 47',
]
export const box = [6, -2, 366, 148] as const
export type Pen = { x: Float32Array; y: Float32Array; w: Float32Array; t: Float32Array; n: number; L: number }
const STEP = 0.8, SLANT = 0.2
/** Walks a stroke in even steps and gives every point a width: heavier going down, lighter going up, thin where the pen lands and leaves. */
export function trace(d: string, thick = 3.9): Pen {
  const { p, L } = points(d, (l) => Math.ceil(l / STEP)), n = p.length / 2, x = new Float32Array(n), y = new Float32Array(n), raw = new Float32Array(n), w = new Float32Array(n)
  for (let i = 0; i < n; i++) { x[i] = p[i * 2] + (92 - p[i * 2 + 1]) * SLANT; y[i] = p[i * 2 + 1] }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), l = Math.hypot(x[b] - x[a], y[b] - y[a]) || 1; raw[i] = 0.44 + 0.56 * Math.max(0, (y[b] - y[a]) / l) }
  const R = 16; for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = -R; j <= R; j++) { const q = i + j; if (q < 0 || q >= n) continue; const g = 1 - Math.abs(j) / (R + 1); s += raw[q] * g; k += g } const at = (i / (n - 1)) * L; w[i] = thick * (s / k) * Math.min(1, 0.25 + at / 14) * Math.min(1, 0.12 + (L - at) / 70) }
  // A hand slows into the bends and runs along the straights.
  const bend = new Float32Array(n), t = new Float32Array(n)
  for (let i = 4; i < n - 4; i++) { const a = Math.atan2(y[i] - y[i - 4], x[i] - x[i - 4]), b = Math.atan2(y[i + 4] - y[i], x[i + 4] - x[i]); bend[i] = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) }
  for (let i = 1; i < n; i++) { let s = 0; for (let j = -6; j <= 6; j++) s += bend[Math.max(0, Math.min(n - 1, i + j))] / 13; t[i] = t[i - 1] + 1 + s * 3.4 }
  for (let i = 0; i < n; i++) t[i] /= t[n - 1]
  return { x, y, w, t, n, L }
}
/** The outline of the first `upto` units of a stroke, as one closed shape, so its edges stay clean at any size. */
export function outline(p: Pen, upto: number) {
  const m = Math.min(p.n - 1, (upto / p.L) * (p.n - 1)), e = Math.floor(m); if (e < 1) return ''
  const f = m - e, left: string[] = [], right: string[] = [], f2 = (v: number) => v.toFixed(2)
  const put = (x: number, y: number, tx: number, ty: number, w: number) => { left.push(`${f2(x - ty * w)} ${f2(y + tx * w)}`); right.push(`${f2(x + ty * w)} ${f2(y - tx * w)}`) }
  for (let i = 0; i <= e; i++) { const a = Math.max(0, i - 1), b = Math.min(p.n - 1, i + 1), dx = p.x[b] - p.x[a], dy = p.y[b] - p.y[a], l = Math.hypot(dx, dy) || 1; put(p.x[i], p.y[i], dx / l, dy / l, p.w[i] / 2) }
  const k = Math.min(p.n - 1, e + 1), x = p.x[e] + (p.x[k] - p.x[e]) * f, y = p.y[e] + (p.y[k] - p.y[e]) * f, r = p.w[e] / 2
  if (f > 0.05) { const dx = p.x[k] - p.x[e], dy = p.y[k] - p.y[e], l = Math.hypot(dx, dy) || 1; put(x, y, dx / l, dy / l, r) }
  const R = f2(r), S = f2(p.w[0] / 2); right.reverse()
  return `M${left[0]}L${left.slice(1).join('L')}A${R} ${R} 0 0 0 ${right[0]}L${right.slice(1).join('L')}A${S} ${S} 0 0 0 ${left[0]}Z`
}
/** Where the pen tip is after `upto` units. */
export function tip(p: Pen, upto: number) { const m = Math.max(0, Math.min(p.n - 1, (upto / p.L) * (p.n - 1))), i = Math.floor(m), k = Math.min(p.n - 1, i + 1), f = m - i; return { x: p.x[i] + (p.x[k] - p.x[i]) * f, y: p.y[i] + (p.y[k] - p.y[i]) * f } }
/** How much of the line is written at time `u`, 0 to 1. */
export function written(p: Pen, u: number) { let a = 0, b = p.n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (p.t[c] <= u) a = c; else b = c } return (p.L * (a + (u - p.t[a]) / (p.t[b] - p.t[a] || 1))) / (p.n - 1) }
