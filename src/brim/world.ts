// Two liquids share one switch. `s` runs from "a drop at home" to "the drop is the page"; everything is drawn from it.
export const ARM = 1.2, HALL = 1, DROP = 0.8, END = 0.94
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** As far as a hand can push before the drop has to be let go. */
const REACH = 0.46

const win = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10) }
/** Where the front of the liquid is for a given `s`; the shader draws the same curve. */
export const front = (s: number) => (win(-0.12, 0.6, s) - win(-0.12, 0.6, 0)) / (1 - win(-0.12, 0.6, 0))
function reach(far: number) { let a = 0, b = REACH; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (front(m) < far * front(REACH)) a = m; else b = m } return b }

export class World {
  night = false; s = 0; v = 0; aim = 0; goal = 0; held = false; press = 0; pressed = 0
  /** How stretched the resting drop is, and how fast that changes. */
  wob = 0; wobV = 0
  news = { spill: false, landed: false }
  /** Day rests on the left, night on the right. */
  get home() { return this.night ? ARM : -ARM }
  set(night: boolean) { this.night = night; this.s = this.v = this.aim = this.goal = this.wob = this.wobV = 0; this.held = false }
  /** Follow a hand that has pushed the drop this far, 0 to 1 along the slot. */
  hold(far: number) { this.aim = far <= 0 ? 0 : far < 1 ? reach(far) : REACH * (1 + 0.18 * (1 - Math.exp(-(far - 1) * 2))) }
  step(dt: number) {
    this.pressed += (this.press - this.pressed) * (1 - Math.exp(-dt * 18))
    // the target glides and the liquid follows it, so speed never jumps, not even when you change your mind
    if (!this.held) this.aim += (this.goal * 1.06 - this.aim) * (1 - Math.exp(-dt * 5.2))
    const k = this.held ? 26 : 5, was = this.s; this.v += ((this.aim - this.s) * k * k - 2 * k * this.v) * dt; this.s = Math.max(0, this.s + this.v * dt)
    if (was < 0.5 && this.s >= 0.5 && this.goal) this.news.spill = true
    this.wobV += (-this.wob * 150 - this.wobV * 11 + (this.s < 0.2 ? this.v * 9 : 0)) * dt; this.wob += this.wobV * dt
    if (this.s >= END && this.goal && !this.held) { const v = this.v; this.set(!this.night); this.wobV = -v * 0.5; this.news.landed = true }
  }
}
