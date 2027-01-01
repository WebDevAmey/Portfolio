// One face for everybody: two big eyes, a mouth, and feelings that glide from one to the next.
import { add, clamp, inside, mix, mul, norm, qmul, rz, smooth, turn, type Q, type V3 } from './maths'
import { ball, wrap } from './shapes'
import { EYE, GLOSS, PLAIN } from './shaders'
import type { Stage } from './stage'

export interface Mood {
  /** Which way the eyes look, as you see it: right and up. */
  x: number; y: number
  /** How big the eyes are, and how much of them is pupil. */
  wide: number; pupil: number
  /** Eyelids: 0 up, 1 down. Fully down they become a line. */
  lid: number
  /** Eyes shut from joy ^ ^, or screwed up > <. */
  happy: number; squeeze: number
  smile: number; open: number; blush: number
  /** Eyebrows: below 0 worried, above 0 determined. 0 hides them. */
  brow: number
}
export const CALM: Mood = { x: 0, y: 0, wide: 1, pupil: 0.62, lid: 0, happy: 0, squeeze: 0, smile: 0.9, open: 0, blush: 0.6, brow: 0 }
const QUICK: Mood = { x: 22, y: 22, wide: 20, pupil: 14, lid: 14, happy: 26, squeeze: 26, smile: 16, open: 26, blush: 7, brow: 16 }
export function glide(m: Mood, to: Mood, dt: number, by = 1) { for (const k of Object.keys(QUICK) as (keyof Mood)[]) m[k] += (to[k] - m[k]) * (1 - Math.exp(-dt * by * QUICK[k])) }
/** Blinks now and then, sometimes twice. */
export class Blink { t: number; k = 0; constructor(first = 1.4) { this.t = first } step(dt: number) { this.t -= dt; if (this.t < 0) this.t = Math.random() < 0.2 ? 0.28 : 1.6 + Math.random() * 3; this.k = this.t < 0.15 ? Math.sin((this.t / 0.15) * Math.PI) : 0 } }

export const BEAD = wrap(ball([0, 0, 0], 1), undefined, 12)
const INK: V3 = [0.02, 0.014, 0.014], INSIDE: V3 = [0.13, 0.014, 0.018], TONGUE: V3 = [0.86, 0.24, 0.2], PINK: V3 = [0.95, 0.32, 0.26]
export type Skin = {
  /** The middle of the face and its turn: x out of the face, y to your right, z up. */
  at: V3; q: Q
  /** How far the skin is from the middle at (y, z). */
  out: (y: number, z: number) => number
  /** Size of an eye, how far apart, how high, and how far below them the mouth is. */
  eye: number; apart: number; high: number; mouth: number
  lid: V3; cheeks?: V3
}
export function drawFace(s: Stage, f: Skin, m: Mood, blink = 0) {
  const { at, q, eye: e } = f, on = (y: number, z: number, up = 0): V3 => inside(at, q, [f.out(y, z) + up, y, z]), back: Q = [-q[0], -q[1], -q[2], q[3]]
  const closed = Math.max(m.happy, m.squeeze, smooth(m.lid, 0.8, 0.98)), shut = smooth(closed, 0.15, 0.6)
  // the look is meant for you, whichever way the face is tilted: a bit of straight ahead, a bit of towards the camera
  const look = norm(add(mul(turn(back, [m.x * 0.85, -0.68 + m.y * 0.55, 0.73 + m.y * 0.5]), 1), [0.55, 0, 0]))
  for (const d of [-1, 1]) {
    const lean = Math.atan2(d * f.apart, 1.6 * f.out(0, 0) + 0.2), eq = qmul(q, rz(lean)), big = e * (0.84 + 0.16 * m.wide)
    if (shut < 0.98) s.put(BEAD, on(d * f.apart, f.high, -big * 0.22), eq, { m: EYE, c: f.lid, seed: clamp(Math.max(m.lid, blink) , 0, 1), s: [big * 0.62, big, big * 1.1 * (1 - 0.9 * shut)], more: [...turnBack(lean, look), 1 - 0.52 * m.pupil] })
    if (closed > 0.4) {
      const k = smooth(closed, 0.4, 0.85), line: V3[] = Array.from({ length: 9 }, (_, i) => {
        const u = i / 4 - 1
        if (m.squeeze > 0.5) { const w = Math.abs(u); return on(d * (f.apart - e * 0.62 + e * 1.15 * w * k), f.high + u * e * 0.6 * k, e * 0.1) }
        const y = m.happy > 0.4 ? 0.62 * (1 - u * u) - 0.2 : -0.62 * (1 - u * u) + 0.2
        return on(d * f.apart + u * e * (m.happy > 0.4 ? 0.95 : 0.78) * k, f.high + y * e * k, e * 0.08)
      })
      s.line(line, e * 0.15 * k, INK)
    }
    if (Math.abs(m.brow) > 0.08) s.line(Array.from({ length: 6 }, (_, i) => { const u = i / 2.5 - 1; return on(d * (f.apart + u * e * 0.75), f.high + e * (1.5 + 0.25 * m.wide) + u * e * 0.42 * m.brow - 0.12 * e * u * u, e * 0.06) }), e * 0.14 * smooth(Math.abs(m.brow), 0.08, 0.3), INK)
    if (f.cheeks && m.blush > 0.05) s.put(BEAD, on(d * f.apart * 1.62, f.high - e * 1.22, -e * 0.17), qmul(q, rz(lean * 1.6)), { m: PLAIN, c: [mix(f.cheeks[0], PINK[0], Math.min(1, m.blush)), mix(f.cheeks[1], PINK[1], Math.min(1, m.blush)), mix(f.cheeks[2], PINK[2], Math.min(1, m.blush))], s: [e * 0.2, e * 0.5, e * 0.32], more: [0.2, 0, 0, 0] })
  }
  const my = f.high - f.mouth
  if (m.open > 0.1) {
    const w = e * (0.42 + 0.22 * Math.max(0, m.smile) * m.open), h = e * 0.72 * m.open
    s.put(BEAD, on(0, my, -e * 0.10), q, { m: GLOSS, c: INSIDE, s: [e * 0.2, w, h], more: [0, 0, 0, 0] })
    if (m.open > 0.4) s.put(BEAD, on(0, my - h * 0.45, -e * 0.03), q, { m: GLOSS, c: TONGUE, s: [e * 0.16, w * 0.66, h * 0.42], more: [0.05, 0, 0, 0] })
  } else s.line(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return on(u * e * 0.62, my + (u * u - 0.5) * e * 0.42 * m.smile, e * 0.03) }), e * 0.13, INK)
}
const turnBack = (a: number, v: V3): V3 => turn(rz(-a), v)
