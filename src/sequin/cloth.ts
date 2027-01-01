/** The moving parts, with no drawing in here. One unit is the radius of the big sequin.
 *  Every sequin, big or small, hangs on a thread and turns about it: 0 lies left (day up), PI lies right (night up). */
export const ARM = 1.1, HALL = 1.24, REST = 0.17, HOLD = 0.06, EYE = 13
const BAND = 0.6, PI = Math.PI
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
/** Distance from the slot's edge: negative inside it. */
export const slot = (x: number, y: number) => Math.hypot(Math.max(Math.abs(x) - ARM, 0), y) - HALL

/** Where the middle of the big sequin appears on screen at a given turn, seen from a camera EYE units up. */
export const seen = (a: number) => (-Math.cos(a) * ARM * EYE) / (EYE - Math.sin(a) * ARM)
const LOW = Math.asin(ARM / EYE)
/** The other way round: how far it must turn to sit under the finger. */
export function turnFor(x: number) {
  if (x <= seen(LOW)) return HOLD
  if (x >= seen(PI - LOW)) return PI - HOLD
  let a = LOW, b = PI - LOW
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (seen(m) < x) a = m; else b = m }
  return clamp((a + b) / 2, HOLD, PI - HOLD)
}

export class Cloth {
  n = 0; r = 0.155
  x = new Float32Array(); y = new Float32Array(); at = new Float32Array(); v = new Float32Array(); side = new Uint8Array(); rnd = new Float32Array(); edge = new Float32Array()
  /** The turn travelling outward from the slot. `to` is the side it lays down, `reach` how far it has got. */
  to = 0; reach = -1; speed = 0; far = 1; loose = false
  /** How much of the cloth shows night, 0 to 1, and how many sequins turned over in the last step. */
  night = 0; turned = 0

  lay(w: number, h: number, r: number, side: 0 | 1) {
    const px = r * 1.24, py = r * 1.02, X: number[] = [], Y: number[] = []
    let s = 7; const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let j = -Math.ceil(h / py) - 2; j <= h / py + 2; j++) for (let i = -Math.ceil(w / px) - 2; i <= w / px + 2; i++) {
      const x = (i + (j & 1) * 0.5) * px + (rand() - 0.5) * r * 0.1, y = j * py + (rand() - 0.5) * r * 0.1
      if (slot(x, y) > 0.05) { X.push(x); Y.push(y) }
    }
    const n = (this.n = X.length); this.r = r
    this.x = Float32Array.from(X); this.y = Float32Array.from(Y); this.v = new Float32Array(n); this.side = new Uint8Array(n).fill(side)
    this.rnd = Float32Array.from({ length: n * 4 }, rand); this.edge = Float32Array.from(X, (x, i) => slot(x, Y[i]))
    this.at = Float32Array.from({ length: n }, (_, i) => this.rest(i, side)); this.far = Math.hypot(w, h) * 1.3 + 1; this.reach = -1; this.loose = false; this.night = side
  }
  rest(i: number, side: number) { const a = REST + (this.rnd[i * 4] - 0.5) * 0.09; return side ? PI - a : a }
  /** Distance the turn must travel to reach a sequin. It runs a little quicker the way it was brushed. */
  private path(i: number, to: number) { return this.edge[i] - (to ? 1 : -1) * this.x[i] * 0.16 + (this.rnd[i * 4 + 1] - 0.5) * 0.28 + 0.35 }

  /** Let the turn run on across the whole cloth. */
  release(to: number) { this.to = to; this.loose = true; this.speed = 2.8; this.reach = Math.max(this.reach, 0) }
  /** Freeze an unfinished turn where it is, so the next one can start from there. */
  settle() { if (this.loose) for (let i = 0; i < this.n; i++) if (this.path(i, this.to) < this.reach - BAND / 2) this.side[i] = this.to; this.loose = false; this.reach = -1 }
  snap(side: 0 | 1) { this.side.fill(side); this.v.fill(0); for (let i = 0; i < this.n; i++) this.at[i] = this.rest(i, side); this.loose = false; this.reach = -1; this.night = side }

  /** A hand on the cloth. Pressed, it lays sequins the way it moves; passing over, it only ruffles them. */
  brush(x: number, y: number, dx: number, dy: number, press: boolean, size = 0.44) {
    const go = Math.hypot(dx, dy); if (!go) return
    for (let i = 0; i < this.n; i++) {
      const d = Math.hypot(this.x[i] - x, this.y[i] - y); if (d > size) continue
      const k = 1 - d / size
      if (press && Math.abs(dx) > Math.abs(dy) * 0.35 && k > 0.12 + this.rnd[i * 4 + 2] * 0.2) this.side[i] = dx > 0 ? 1 : 0
      else this.v[i] += (this.side[i] ? -1 : 1) * k * Math.min(go * 34, 5)
    }
  }
  /** Air pushed out when the big sequin lands. */
  puff(force: number) { for (let i = 0; i < this.n; i++) this.v[i] += (this.side[i] ? -1 : 1) * force * Math.exp(-Math.max(this.edge[i], 0) * 2.4) }

  step(dt: number) {
    if (this.loose) { this.speed += dt * 9; this.reach += this.speed * dt; if (this.reach > this.far + BAND) { this.side.fill(this.to); this.loose = false; this.reach = -1 } }
    let sum = 0; this.turned = 0
    const { at, v, side, rnd, to, reach } = this
    for (let i = 0; i < this.n; i++) {
      let goal = this.rest(i, side[i])
      if (reach > 0 && side[i] !== to) { const a = smooth((reach - this.path(i, to)) / BAND); if (a) goal += (this.rest(i, to) - goal) * a }
      const k = 230 + rnd[i * 4 + 3] * 170, was = at[i]
      v[i] += ((goal - was) * k - v[i] * (15 + rnd[i * 4 + 2] * 5)) * dt; let now = was + v[i] * dt
      if (now < 0.07) { now = 0.07; v[i] *= -0.3 } else if (now > PI - 0.07) { now = PI - 0.07; v[i] *= -0.3 } // lands on its neighbour
      at[i] = now; if (was < PI / 2 !== now < PI / 2) this.turned++
      sum += now
    }
    if (this.n) this.night = clamp((sum / this.n - REST) / (PI - 2 * REST), 0, 1)
  }
}

/** The big sequin. Held it follows the finger exactly; let go it swings over and lands. */
export class Knob {
  at = HOLD; v = 0; goal: 0 | 1 = 0; held = false; lift = 0; sink = 0; press = 0; hit = 0
  get turn() { return clamp((this.at - HOLD) / (PI - 2 * HOLD), 0, 1) }
  step(dt: number) {
    this.hit = 0; this.sink += (this.press - this.sink) * (1 - Math.exp(-dt * 26)); if (this.held) return
    const lift = this.lift * 0.2, end = this.goal ? PI - HOLD - lift : HOLD + lift
    this.v += ((end - this.at) * 62 - this.v * 7.2) * dt; this.at += this.v * dt
    if (this.at < HOLD && this.v < 0) { this.hit = -this.v; this.at = HOLD; this.v *= -0.32 } else if (this.at > PI - HOLD && this.v > 0) { this.hit = this.v; this.at = PI - HOLD; this.v *= -0.32 }
  }
}
