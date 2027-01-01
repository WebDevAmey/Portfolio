/** Half the straight part of the slot, and its radius. The front of the bar travels from -ARM to ARM. */
export const ARM = 2.6, HALL = 0.62
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const ease = (x: number) => { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10) }
type Quat = [number, number, number, number]
type Keys = readonly (readonly [number, number])[]

/** A smooth curve through the keys that never overshoots them (monotone cubic). */
export function curve(keys: Keys, x: number) {
  const n = keys.length - 1
  if (x <= keys[0][0]) return keys[0][1]
  if (x >= keys[n][0]) return keys[n][1]
  let i = 0; while (x > keys[i + 1][0]) i++
  const slope = (j: number) => (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0])
  const at = (j: number) => { if (j === 0 || j === n) return 0; const a = slope(j - 1), b = slope(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b) }
  const [x0, y0] = keys[i], [x1, y1] = keys[i + 1], h = x1 - x0, t = (x - x0) / h, u = 1 - t
  return y0 * (1 + 2 * t) * u * u + at(i) * h * t * u * u + y1 * t * t * (3 - 2 * t) - at(i + 1) * h * t * t * u
}
/** What stands at the front of the bar: fireball, core of a galaxy, young sun, molten planet, Earth. */
const RADIUS: Keys = [[0, 0.27], [0.05, 0.3], [0.13, 0.27], [0.25, 0.13], [0.45, 0.13], [0.58, 0.2], [0.68, 0.27], [0.84, 0.46], [1, 0.55]]
/** The disc round it: a spiral galaxy, then dust round the sun, then gone. */
const DISC: Keys = [[0.1, 0], [0.22, 0.62], [0.36, 1.08], [0.5, 1.12], [0.64, 0.98], [0.8, 0.5], [0.88, 0]]

/** The bang: seconds of gathering before the flash, seconds until the bar may move, and the whole of it. */
export const FLASH = 0.45, GO = 0.75, BANG = 4.6
/** How long the ending lasts, when the light starts to cross the page, and when the page may be swapped. */
export const END = 3, SWEEP = 0.5, DONE = 2.5

export class World {
  /** Progress as shown, 0 to 1. It follows the real one smoothly. */
  s = 0
  speed = 0
  /** Seconds into the bang. Runs backwards for the big crunch. */
  bang = 0
  /** Seconds into the ending. Runs backwards if the progress is taken back. */
  end = 0
  t = 0
  bump = 0
  spin: [number, number] = [0, 0.4]
  held = false
  turn: Quat = [0.18, 0, 0.2, 0.963]
  private bumpV = 0
  private struck = false

  constructor(public still = false) {}
  get px() { return -ARM + 2 * ARM * this.s + this.bump }
  get radius() { return curve(RADIUS, this.s) }
  get disc() { return curve(DISC, this.s) }
  /** 0 before the light crosses the page, 1 after. */
  get sweep() { const t = clamp((this.end - SWEEP) / (END - 0.3 - SWEEP)); return t * t * (3 - 2 * t) }
  get glint() { const t = this.end; return this.still ? 0 : ease((t - 0.16) / 0.4) * (1 - ease((t - 0.95) / 0.9)) }
  get done() { return this.end >= DONE }

  step(dt: number, value: number) {
    const goal = clamp(Number.isFinite(value) ? value / 100 : 0)
    this.t += dt
    // first the light goes back, then the ages, then everything falls into the point it came from
    if (goal > 0 || this.s > 0) this.bang = Math.min(BANG, this.still ? BANG : this.bang + dt)
    else this.bang = Math.max(0, this.bang - dt * 3)

    const free = goal >= this.s ? this.bang >= GO : this.end <= SWEEP
    if (free) {
      const want = clamp((goal - this.s) * 5, -1.1, 0.5)
      this.speed += (want - this.speed) * (1 - Math.exp(-dt * 8))
      this.s = clamp(this.s + this.speed * dt)
      if (Math.abs(goal - this.s) < 4e-4 && Math.abs(this.speed) < 0.01) { this.s = goal; this.speed = 0 }
    } else this.speed = 0

    const full = goal >= 1 && this.s >= 0.999 && this.bang >= 3.4
    this.end = clamp(this.end + (full ? dt : -dt * 2.4), 0, END)
    if (full && !this.struck) { this.struck = true; if (!this.still) this.bumpV = 0.8 }
    if (!full && this.end === 0) this.struck = false
    this.bumpV += (-190 * this.bump - 17 * this.bumpV) * dt
    this.bump += this.bumpV * dt

    if (!this.held) {
      const k = 1 - Math.exp(-dt * 0.9)
      this.spin[0] += (0 - this.spin[0]) * k
      this.spin[1] += ((this.still ? 0 : 0.24) - this.spin[1]) * k
      this.rotate(this.spin[0] * dt, this.spin[1] * dt)
    }
  }
  /** Turns the planet by hand: angles about the across and the up axis. */
  rotate(ax: number, ay: number) {
    const [x, y, z, w] = this.turn, a = ax / 2, b = ay / 2
    const q: Quat = [x + a * w + b * z, y + b * w - a * z, z + a * y - b * x, w - a * x - b * y], l = Math.hypot(...q)
    this.turn = q.map((v) => v / l) as Quat
  }
}
