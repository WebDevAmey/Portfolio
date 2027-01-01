import { mesh } from './mesh'
import { RIDGES } from './ridges'

/** Everything is measured in widths of the print, so x runs 0 to 1 and y runs 0 to TALL. */
export const TALL = 900 / 678
export type Mark = { x: number; y: number; /** a ridge that splits in two, or one that stops */ fork: boolean; a: number; at: number }
/** The print as beads on a string: points in ridge order, and which ones have a neighbour. */
export const { X, Y, next, prev, marks, sides } = (() => {
  const raw = Uint8Array.from(atob(RIDGES), (c) => c.charCodeAt(0)), d = new Uint16Array(raw.buffer), k = 8 * 678, xs: number[] = [], ys: number[] = [], nx: number[] = [], pv: number[] = []; let i = 1
  for (let l = 0; l < d[0]; l++) { const n = d[i++]; for (let j = 0; j < n; j++) { const me = xs.length; xs.push(d[i++] / k); ys.push(d[i++] / k); pv.push(j ? me - 1 : -1); nx.push(j < n - 1 ? me + 1 : -1) } }
  const list: Mark[] = Array.from({ length: d[i++] }, () => ({ x: d[i++] / k, y: d[i++] / k, fork: d[i++] === 1, a: d[i++] / 1000, at: 0 }))
  for (const m of list) { let best = 9; xs.forEach((x, j) => { const f = Math.hypot(x - m.x, ys[j] - m.y); if (f < best) { best = f; m.at = j } }) }
  return { X: Float32Array.from(xs), Y: Float32Array.from(ys), next: Int16Array.from(nx), prev: Int16Array.from(pv), marks: list, sides: mesh(list.map((m) => [m.x, m.y] as const), .3) }
})()
export const N = X.length
/** Points of the template that must lie under the finger before it counts as the same finger. */
export const MATCH = 8
export const under = (x: number, y: number, r: number) => marks.filter((m) => Math.hypot(m.x - x, m.y - y) < r).length
