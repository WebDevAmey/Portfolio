// Bits every animal shares: eyes that blink, feet that stay where they are put, and the shape of a scene.
import { arc, clamp, curve, inside, mix, qmul, rz, ry, smooth, type Q, type V3 } from './maths'
import { ball, capped, Tube, wrap } from './shapes'
import { GLOSS, PLAIN } from './shaders'
import type { Stage, View } from './stage'

export interface Scene {
  view: View
  /** Shares of the element: where the bar starts and ends, and the top of the words. */
  bar: [number, number]
  tones: number[]; band: number
  /** Little sounds waiting to be played. */
  cues: string[]
  step(dt: number, value: number): void
  draw(s: Stage): void
  /** Someone touched it, and where: -1 to 1 across and up. No place means the whole of it. */
  poke(at?: [number, number] | null): void
  /** Shown as a still picture, for people who ask for less motion: no naps, no blinks. */
  still?: boolean
  /** Held down, and let go. */
  press?(on: boolean, at: [number, number] | null): void
  /** Where the pointer is: -1 to 1 across and up, or null. */
  look: [number, number] | null
  done: boolean
}
export const BEAD = wrap(ball([0, 0, 0], 1), undefined, 9)
const lash = (up: number) => new Tube(10, 6).bend(curve([[0, -1, 0], [0.12, -0.55, up * 0.62], [0.16, 0, up * 0.85], [0.12, 0.55, up * 0.62], [0, 1, 0]], 10), capped(0.26, 0.15))
const HAPPY = lash(1), SHUT = lash(-1), DARK: V3 = [0.012, 0.009, 0.008]
/** A bead when it is open, a little line when it is shut. `out` is which way it faces, `kind` 1 smiles. */
export function eye(s: Stage, at: V3, q: Q, out: number, size: number, open: number, happy = false, tip = 0) {
  const e = qmul(q, rz(out), ry(-tip))
  if (open > 0.16 && !happy) s.put(BEAD, at, e, { m: GLOSS, c: DARK, s: [size * 0.8, size, size * 1.12 * clamp(open, 0, 1.15)], more: [1.1, 0, 0, 0] })
  else s.put(happy ? HAPPY : SHUT, inside(at, e, [size * 0.5, 0, happy ? -size * 0.35 : size * 0.3]), e, { m: PLAIN, c: DARK, s: size * 1.15 })
}
/** Blinks now and then, sometimes twice. */
export class Blink { t = 1.4; k = 0; step(dt: number) { this.t -= dt; if (this.t < 0) this.t = Math.random() < 0.2 ? 0.26 : 1.6 + Math.random() * 3; this.k = this.t < 0.15 ? Math.sin((this.t / 0.15) * Math.PI) : 0 } get open() { return 1 - this.k } }
/** A foot stays where it is until the body has gone too far, then swings to where it should be. */
export class Foot {
  k = 1; from: V3; to: V3; lift = 0
  constructor(public p: V3, public reach: number, public takes = 0.17, public high = 0.12) { this.from = p; this.to = p }
  step(dt: number, home: V3, speed: number, may = true) {
    const gap = Math.hypot(home[0] - this.p[0], home[1] - this.p[1])
    if (this.k >= 1 && may && gap > this.reach) { this.k = 0; this.from = this.p }
    if (this.k < 1) {
      this.k = Math.min(1, this.k + dt / (this.takes / (1 + Math.abs(speed) * 0.22)))
      this.to = [home[0] + clamp(speed * 0.09, -0.24, 0.24), home[1], home[2]]
      const e = smooth(this.k); this.lift = arc(this.k)
      this.p = [mix(this.from[0], this.to[0], e), mix(this.from[1], this.to[1], e), home[2] + this.lift * this.high]
    } else { this.p = [this.p[0], this.p[1], home[2]]; this.lift = 0 }
  }
  put(p: V3) { this.p = this.from = this.to = p; this.k = 1; this.lift = 0 }
  get down() { return this.k >= 1 }
}
export const mixC = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
