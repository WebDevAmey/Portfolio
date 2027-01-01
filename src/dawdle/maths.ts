// Small maths for the animals. x runs along the bar, y away from you, z up.
export type V3 = [number, number, number]
export type Q = [number, number, number, number]
export const PI = Math.PI, TAU = PI * 2
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** 0 before a, 1 after b, eased between. */
export const smooth = (x: number, a = 0, b = 1) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u) }
/** Up between a and b, down again between c and d. */
export const hump = (x: number, a: number, b: number, c: number, d: number) => smooth(x, a, b) * (1 - smooth(x, c, d))
/** A throw: 0 at both ends, 1 in the middle. */
export const arc = (k: number) => (k <= 0 || k >= 1 ? 0 : 4 * k * (1 - k))
/** The same random number for the same i, every time. */
export const pick = (i: number) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x) }
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1))
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const lerp = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
export const NONE: Q = [0, 0, 0, 1]
export const qmul = (...all: Q[]): Q => all.reduce((a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]])
export const rx = (a: number): Q => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)]
export const ry = (a: number): Q => [0, Math.sin(a / 2), 0, Math.cos(a / 2)]
export const rz = (a: number): Q => [0, 0, Math.sin(a / 2), Math.cos(a / 2)]
export const turn = ([x, y, z, w]: Q, v: V3): V3 => {
  const a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]
}
/** A point given in something else's own directions. */
export const inside = (at: V3, q: Q, v: V3): V3 => add(at, turn(q, v))
/** The turn that carries a onto b, both of length one. */
export const between = (a: V3, b: V3): Q => { const c = cross(a, b), w = 1 + dot(a, b); if (w < 1e-4) return [0, 0, 1, 0]; const l = Math.hypot(...c, w); return [c[0] / l, c[1] / l, c[2] / l, w / l] }
/** Something loose that chases a value: bounces, overshoots, comes to rest. */
export class Loose {
  v = 0
  constructor(public x: number, public hz: number, public damp: number) {}
  go(to: number, dt: number) { const w = TAU * this.hz; this.v += (w * w * (to - this.x) - 2 * this.damp * w * this.v) * dt; this.x += this.v * dt; return this.x }
}
/** Moves towards a value at no more than a given speed, easing in. */
export const chase = (x: number, to: number, ease: number, most: number, dt: number) => x + clamp((to - x) * (1 - Math.exp(-ease * dt)), -most * dt, most * dt)
/** A smooth curve through points, sampled n + 1 times. */
export function curve(p: V3[], n: number): V3[] {
  const out: V3[] = [], m = p.length - 1
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * m, k = Math.min(m - 1, Math.floor(t)), u = t - k, a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(m, k + 2)]
    out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u)) as V3)
  }
  return out
}
/** One soft hill between a and b. */
export const hill = (x: number, a: number, b: number) => (x <= a || x >= b ? 0 : Math.sin((PI * (x - a)) / (b - a)) ** 2)
/** 0 to 1, a bit past it and back. */
export const spring = (x: number, past = 1.7) => { const u = clamp(x) - 1; return u <= -1 ? 0 : 1 + (past + 1) * u ** 3 + past * u * u }
/** A wobble that starts at 0 and dies away. */
export const wobble = (t: number, hz: number, fades: number) => (t < 0 ? 0 : Math.exp(-t / fades) * Math.sin(TAU * hz * t))
/** Part of the way from one turn to another. */
export const qmix = (a: Q, b: Q, k: number): Q => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = [0, 1, 2, 3].map((i) => mix(a[i], b[i] * s, k)), l = Math.hypot(...q) || 1; return q.map((x) => x / l) as Q }
export const mixC = (a: V3, b: V3, k: number): V3 => lerp(a, b, k)
