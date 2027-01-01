import { clamp, lerp } from '../lib/motion'
export type Pt = [number, number]
const N = 33
/** The rope hanging between two hands `half` either side of the middle, `dip` below them. */
export const rope = (half: number, dip: number): Pt[] => Array.from({ length: N }, (_, i) => { const u = i / (N - 1), k = u * 2 - 1; return [k * half, dip * (1 - Math.abs(k) ** 2.6)] })
/** The same rope folded into the "next" arrow: the hands meet on the left, the middle becomes the point. */
export const arrow = (x: number, size = 7.5): Pt[] => Array.from({ length: N }, (_, i) => { const k = i / (N - 1) * 2 - 1; return [x + size * (1 - Math.abs(k)), k * size] })
export const between = (a: Pt[], b: Pt[], t: number): Pt[] => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)])
export const path = (p: Pt[]) => 'M' + p.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')

/** A lap just inside the edge of a pill. `s` runs clockwise from the middle of the top; the angle is the direction of travel. */
export function rim(s: number, w: number, h: number) {
  const r = h / 2, half = Math.max(0, w / 2 - r), arc = Math.PI * r, all = 4 * half + 2 * arc; s = ((s % all) + all) % all
  if (s < half) return { x: s, y: -r, a: 0 }; s -= half
  if (s < arc) { const a = s / r; return { x: half + Math.sin(a) * r, y: -Math.cos(a) * r, a } } s -= arc
  if (s < 2 * half) return { x: half - s, y: r, a: Math.PI }; s -= 2 * half
  if (s < arc) { const a = s / r; return { x: -half - Math.sin(a) * r, y: Math.cos(a) * r, a: Math.PI + a } } s -= arc
  return { x: -half + s, y: -r, a: Math.PI * 2 }
}
export const lap = (w: number, h: number) => 4 * Math.max(0, w / 2 - h / 2) + Math.PI * h

/** A pretend voice: phrases with breaths between them, syllables inside. 0 is silence, 1 is loud. */
export function voice(ms: number, i: number) {
  const t = ms / 1000, cycle = t % 4.4, talk = clamp(cycle * 5) * clamp((3.1 - cycle) * 5)
  const beat = Math.abs(Math.sin(t * 5.3 + i * .9)) * .6 + Math.abs(Math.sin(t * 8.9 - i * 1.7)) * .4
  return talk * beat * (.72 + .28 * Math.sin(t * 1.3 + i))
}
