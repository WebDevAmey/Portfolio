// Every shape is made here, by hand or by shrink-wrapping a skin over a few soft lumps.
import { add, clamp, cross, dot, len, mix, mul, norm, sub, TAU, PI, type V3 } from './maths'
/** Per point: place 3, normal 3, uv 2, place at rest 3, colour 3, length of fur 1. */
export const STRIDE = 15
export type Mesh = { v: Float32Array; i: Uint32Array }
const grid = (w: number, h: number, from = 0, out: number[] = []) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = from + j * (w + 1) + i; out.push(a, a + 1, a + w + 1, a + 1, a + w + 2, a + w + 1) } return out }

/** How far p is from a lump. */
export type Sdf = (p: V3) => number
export const ball = (c: V3, r: V3 | number): Sdf => { const s: V3 = typeof r === 'number' ? [r, r, r] : r; return (p) => { const d = sub(p, c), k0 = Math.hypot(d[0] / s[0], d[1] / s[1], d[2] / s[2]), k1 = Math.hypot(d[0] / s[0] ** 2, d[1] / s[1] ** 2, d[2] / s[2] ** 2); return k1 < 1e-6 ? -Math.min(...s) : (k0 * (k0 - 1)) / k1 } }
/** A bone with two ends of different thickness. */
export const bone = (a: V3, b: V3, ra: number, rb: number): Sdf => { const ab = sub(b, a), l = dot(ab, ab); return (p) => { const h = clamp(dot(sub(p, a), ab) / l); return len(sub(p, add(a, mul(ab, h)))) - mix(ra, rb, h) } }
/** Lumps melted into each other. */
export const melt = (k: number, ...all: Sdf[]): Sdf => (p) => { let d = all[0](p); for (let i = 1; i < all.length; i++) { const e = all[i](p), h = clamp(0.5 + (0.5 * (e - d)) / k); d = mix(e, d, h) - k * h * (1 - h) } return d }
export type Paint = (p: V3, n: V3) => [number, number, number, number?]

/** A skin pulled tight over the lumps, seen from their middle. `paint` gives each point its colour and how long its fur is. */
export function wrap(f: Sdf, paint: Paint = () => [1, 1, 1], n = 30, c: V3 = [0, 0, 0], far = 2.4): Mesh {
  const v: number[] = [], i: number[] = [], even = (u: number) => Math.tan((u * PI) / 4), e = 0.004
  const sides: ((u: number, w: number) => V3)[] = [(u, w) => [1, u, w], (u, w) => [-1, w, u], (u, w) => [w, 1, u], (u, w) => [u, -1, w], (u, w) => [u, w, 1], (u, w) => [w, u, -1]]
  sides.forEach((side, k) => {
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
      const d = norm(side(even((a / n) * 2 - 1), even((b / n) * 2 - 1)))
      let t = far
      for (let s = 0; s < 48; s++) { const g = f(add(c, mul(d, t))); t -= g * 0.85; if (Math.abs(g) < 6e-4 || t < 0.005) break }
      const p = add(c, mul(d, Math.max(t, 0.005)))
      const m = norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])])
      const [r, gr, bl, fur = 1] = paint(p, m)
      v.push(...p, ...m, a / n, b / n, ...p, r, gr, bl, fur)
    }
    grid(n, n, k * (n + 1) ** 2, i)
  })
  return { v: new Float32Array(v), i: new Uint32Array(i) }
}
/** Turned on a lathe: [distance from the middle, height] from the bottom up. */
export function lathe(line: [number, number][], seg = 40): Mesh {
  const v: number[] = []
  line.forEach(([r, z], k) => {
    const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l
    for (let s = 0; s <= seg; s++) { const t = (s / seg) * TAU, x = Math.cos(t), y = Math.sin(t); v.push(r * x, r * y, z, nr * x, nr * y, nz, s / seg, k / (line.length - 1), r * x, r * y, z, 1, 1, 1, 1) }
  })
  return { v: new Float32Array(v), i: new Uint32Array(grid(seg, line.length - 1)) }
}
/** A long soft cushion: a rounded block, puffed up in the middle. */
export function cushion(w: number, d: number, h: number, nx = 150, na = 40): Mesh {
  const v: number[] = [], pow = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e
  // rings from the rim over the top to the middle
  for (let j = 0; j <= na; j++) for (let s = 0; s <= nx; s++) {
    const t = (s / nx) * TAU, el = (j / na) * PI - PI / 2, rim = Math.abs(Math.cos(el)) ** 0.42, z = h * (0.5 + 0.5 * pow(Math.sin(el), 0.62)), x0 = pow(Math.cos(t), 0.16), y0 = pow(Math.sin(t), 0.34)
    v.push((x0 * w * rim) / 2, (y0 * d * rim) / 2, z, 0, 0, 1, s / nx, j / na, 0, 0, 0, 1, 1, 1, 1)
  }
  const i = grid(nx, na)
  return normals({ v: new Float32Array(v), i: new Uint32Array(i) }, nx)
}
/** Works out which way each point faces from its triangles; `seam` joins the first and last column. */
export function normals(m: Mesh, seam = 0): Mesh {
  const { v, i } = m, S = STRIDE
  for (let k = 0; k < v.length; k += S) v[k + 3] = v[k + 4] = v[k + 5] = 0
  for (let k = 0; k < i.length; k += 3) {
    const [a, b, c] = [i[k] * S, i[k + 1] * S, i[k + 2] * S]
    const n = cross([v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]], [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]])
    for (const o of [a, b, c]) for (let j = 0; j < 3; j++) v[o + 3 + j] += n[j]
  }
  if (seam) for (let r = 0; r * (seam + 1) * S < v.length; r++) { const a = r * (seam + 1) * S, b = a + seam * S; for (let j = 3; j < 6; j++) v[a + j] = v[b + j] = v[a + j] + v[b + j] }
  for (let k = 0; k < v.length; k += S) { const l = Math.hypot(v[k + 3], v[k + 4], v[k + 5]) || 1; for (let j = 0; j < 3; j++) { v[k + 3 + j] /= l; v[k + 8 + j] = v[k + j] } }
  return m
}
/** A sheet z = f(x, y) with sides that reach the floor. */
export function sheet(w: number, d: number, nx: number, ny: number, f: (x: number, y: number) => V3): Mesh {
  const v: number[] = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(...f((i / nx - 0.5) * w, (j / ny - 0.5) * d), 0, 0, 1, i / nx, j / ny, 0, 0, 0, 1, 1, 1, 1)
  return normals({ v: new Float32Array(v), i: new Uint32Array(grid(nx, ny)) })
}
/** Something long that bends: remade every frame along a line of points. Lives in one buffer, so nothing is thrown away. */
export class Tube {
  mesh: Mesh
  constructor(public n: number, public m: number, tint: (t: number, a: number) => [number, number, number, number?] = () => [1, 1, 1, 1]) {
    this.mesh = { v: new Float32Array((n + 1) * (m + 1) * STRIDE), i: new Uint32Array(grid(m, n)) }
    for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const o = (j * (m + 1) + i) * STRIDE, [r, g, b, f = 1] = tint(j / n, (i / m) * TAU); this.mesh.v.set([r, g, b, f], o + 11) }
  }
  /** `r` gives the thickness (side, up) along it; `reach` is the length its pattern thinks it has. */
  bend(p: V3[], r: (t: number, a: number) => number, o: { flat?: number; up?: V3; reach?: number; around?: number; ribbon?: number } = {}) {
    const { n, m, mesh: { v } } = this, { flat = 1, up = [0, 0, 1], around = 1 } = o
    let dist = 0, total = 0
    for (let j = 1; j <= n; j++) total += len(sub(p[j], p[j - 1]))
    const k = (o.reach ?? total) / (total || 1)
    let side: V3 | null = null
    for (let j = 0; j <= n; j++) {
      const d = norm(sub(p[Math.min(n, j + 1)], p[Math.max(0, j - 1)])), t = j / n
      if (j) dist += len(sub(p[j], p[j - 1]))
      const raw: V3 = side ? sub(side, mul(d, dot(side, d))) : cross(up, d)
      side = norm(len(raw) < 1e-4 ? [0, 1, 0] : raw)
      const top = cross(d, side), e = 0.02, step = total * e || 1e-3
      for (let i = 0; i <= m; i++) {
        const a = (i / m) * TAU, c = Math.cos(a), s = Math.sin(a), q = r(t, a), slope = clamp((r(Math.min(1, t + e), a) - r(Math.max(0, t - e), a)) / ((Math.min(1, t + e) - Math.max(0, t - e)) / e * step), -3, 3)
        const x = c * q, y = s * q * flat, w = (j * (m + 1) + i) * STRIDE, nn = norm([c * flat, s, -slope])
        for (let h = 0; h < 3; h++) { v[w + h] = p[j][h] + side[h] * x + top[h] * y; v[w + 3 + h] = side[h] * nn[0] + top[h] * nn[1] + d[h] * nn[2] }
        v[w + 6] = o.ribbon ? 0.5 + x / o.ribbon : (i / m) * around; v[w + 7] = dist * k; v[w + 8] = c * 0.3; v[w + 9] = s * 0.3; v[w + 10] = dist * k
      }
    }
    return this
  }
}
/** A thickness that rounds off at both ends. */
export const capped = (r: number | ((t: number) => number), ends = 0.12) => (t: number) => (typeof r === 'number' ? r : r(t)) * Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - Math.min(t, 1 - t) / ends) ** 2))
/** Points round a rounded box, each with the way out from there, and how far round it is. */
export function roundBox(hw: number, hd: number, r: number, per = 14, side = 40): [number, number, number, number, number][] {
  const out: [number, number, number, number, number][] = [], c: [number, number, number][] = [[hw - r, -hd + r, -PI / 2], [hw - r, hd - r, 0], [-hw + r, hd - r, PI / 2], [-hw + r, -hd + r, PI]]
  let d = 0; const put = (x: number, y: number, nx: number, ny: number) => { const l = out[out.length - 1]; if (l) d += Math.hypot(x - l[0], y - l[1]); out.push([x, y, nx, ny, d]) }
  c.forEach(([x, y, a], k) => {
    for (let i = 0; i <= per; i++) { const t = a + ((i / per) * PI) / 2; put(x + r * Math.cos(t), y + r * Math.sin(t), Math.cos(t), Math.sin(t)) }
    const n = c[(k + 1) % 4], s = a + PI / 2, m = k % 2 ? side : 4, from = [x + r * Math.cos(s), y + r * Math.sin(s)], to = [n[0] + r * Math.cos(s), n[1] + r * Math.sin(s)]
    for (let i = 1; i < m; i++) put(mix(from[0], to[0], i / m), mix(from[1], to[1], i / m), Math.cos(s), Math.sin(s))
  })
  const [x, y, nx, ny] = out[0]; put(x, y, nx, ny); return out
}
/** An outline drawn again and again at other sizes and heights: [how far out, height]. A last ring of `shut` closes it. */
export function loft(line: [number, number, number, number, number][], cut: [number, number][], shut = false): Mesh {
  const v: number[] = [], w = line.length - 1
  for (const [o, z] of cut) for (const [x, y, nx, ny, d] of line) v.push(x + nx * o, y + ny * o, z, 0, 0, 1, d, z, 0, 0, 0, 1, 1, 1, 1)
  let rows = cut.length - 1
  if (shut) { const z = cut[cut.length - 1][1], o0 = Math.max(...line.map((p) => (Math.abs(p[3]) > 0.99 ? Math.abs(p[0]) : 0))); rows++; for (const [x, , , , d] of line) v.push(clamp(x, -o0, o0), 0, z, 0, 0, 1, d, z, 0, 0, 0, 1, 1, 1, 1) }
  return normals({ v: new Float32Array(v), i: new Uint32Array(grid(w, rows)) }, w)
}
/** A strip that can lie flat or be rolled up (the shader does the rolling). Place holds: how far along, how far across. */
export function strip(long: number, half: (s: number) => [number, number], ns = 160, nw = 48): Mesh {
  const v: number[] = []
  for (let j = 0; j <= ns; j++) { const s = (j / ns) * long, [a, b] = half(s); for (let i = 0; i <= nw; i++) { const w = mix(a, b, i / nw); v.push(s, w, 0, 0, 0, 1, i / nw, j / ns, s, w, 0, 1, 1, 1, 1) } }
  return { v: new Float32Array(v), i: new Uint32Array(grid(nw, ns)) }
}
/** A capsule for lines: a direction, and which end it belongs to. */
export function pill(around = 12, along = 8): Mesh {
  const v: number[] = []
  for (let j = 0; j <= along; j++) for (let i = 0; i <= around; i++) { const t = (j / along) * PI, a = (i / around) * TAU, d = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)]; v.push(...d, ...d, j < along / 2 ? 1 : j > along / 2 ? 0 : 0.5, 0, ...d, 1, 1, 1, 1) }
  return { v: new Float32Array(v), i: new Uint32Array(grid(around, along)) }
}
