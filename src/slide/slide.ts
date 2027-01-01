/** The hand part of a slide button: where the handle is, and what a grab, a pull or a flick means. No drawing and no DOM, so it can be tested alone. */
export class Spring {
  v = 0; to: number
  constructor(public x: number) { this.to = x }
  step(dt: number, k: number, c: number) { this.v += ((this.to - this.x) * k - this.v * c) * dt; this.x += this.v * dt; return this.x }
  still(e = 0.002) { return Math.abs(this.to - this.x) < e && Math.abs(this.v) < e * 20 }
  rest() { this.x = this.to; this.v = 0 }
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Past an end it still gives, but less and less. */
export const rubber = (v: number, room: number) => (v * room) / (Math.abs(v) + room)

/** idle: waiting. held: under a finger. going: let go far enough, finishing by itself. busy: the task is running. done. back: returning to the start. */
export type Phase = 'idle' | 'held' | 'going' | 'busy' | 'done' | 'back'
export class Slide {
  phase: Phase = 'idle'; /** True after the task failed, until the next grab. */ failed = false
  /** For a button with two moves: true once the first one is made. */ loose = false
  private s = new Spring(0); private from = 0; private runs = 0
  /** `task` runs when the handle arrives. If it throws, the handle comes back. */
  constructor(private task?: () => void | Promise<void>, private changed: () => void = () => {}, /** Where the first of two moves ends, 0..1. Past it the handle never falls back to the start. */ readonly latch = 0) {}
  private get floor() { return this.loose ? this.latch : 0 }
  private free() { if (this.latch && !this.loose) { this.loose = true; this.changed() } }
  /** 0 at the start, 1 at the end; a little outside while pulled past either. */
  get u() { return this.s.x } get v() { return this.s.v }
  private set(p: Phase) { if (p !== this.phase) { this.phase = p; this.changed() } }
  grab() { if (this.phase === 'busy' || this.phase === 'done') return false; this.failed = false; this.from = clamp(this.s.x); this.s.to = this.s.x; this.s.v = 0; this.set('held'); return true }
  drag(d: number) { if (this.phase !== 'held') return; const u = this.from + d; if (u >= this.latch) this.free(); const f = this.floor; this.s.to = u < f ? f + rubber(u - f, 0.035) : u; if (u >= 0.985) this.go(Math.max(this.s.v, 1.5)) }
  /** Far enough, or a flick that already got somewhere. Pulling back at the last moment always cancels. */
  release(v: number) { if (this.phase !== 'held') return; const first = this.latch > 0 && !this.loose, f = this.floor, room = (first ? this.latch : 1) - f, x = (this.s.x - f) / room; v /= room; const far = v > -0.9 && (x > 0.55 || (v > 1.3 && x > 0.12)); if (far && !first) return this.go(clamp(v, 0, 6) * room); if (far) this.free(); this.home(clamp(v, -6, 3) * room) }
  /** For anything taken away mid-pull: a call, a second finger, another window. */
  cancel() { if (this.phase === 'held') this.home(0) }
  private go(v: number) { this.s.to = 1; this.s.v = v; this.set('going') }
  private home(v: number) { this.s.to = this.floor; this.s.v = v; this.set(Math.abs(this.s.x - this.s.to) < 0.002 && Math.abs(v) < 0.05 ? 'idle' : 'back') }
  /** Does the whole slide by itself (keyboard, screen reader). */
  finish() { if (this.phase === 'idle' || this.phase === 'back') { this.failed = false; this.go(0) } }
  /** A tap is not a slide, so it only shows the way. */
  hint() { if (this.phase === 'idle' || this.phase === 'back') { this.s.v = 1.15; this.s.to = this.floor; this.set('back') } }
  reset() { if (this.phase === 'done') { this.loose = false; this.home(0) } }
  step(dt: number, calm = false) {
    const s = this.s; if (this.phase === 'going') { if (s.x > this.latch - 0.012) this.free(); s.to = this.latch && !this.loose ? this.latch : 1 }
    if (this.phase === 'held') s.step(dt, 2600, 98); else if (this.phase === 'going') s.step(dt, 74, 16.5); else s.step(dt, 105, 19.5)
    if (calm && this.phase !== 'held') s.rest(); if (this.phase === 'going' && s.x > 0.994) { s.x = s.to = 1; s.v = 0; this.arrive() } else if (this.phase === 'back' && s.still(0.0008)) { s.rest(); this.set('idle') }
    return this.phase === 'held' || !s.still(0.0008)
  }
  private arrive() {
    const run = ++this.runs, fail = () => { if (run === this.runs && this.phase === 'busy') { this.failed = true; this.home(0) } }
    this.set('busy'); let r: void | Promise<void>; try { r = this.task?.() } catch { return fail() }
    if (r && typeof r.then === 'function') r.then(() => { if (run === this.runs && this.phase === 'busy') this.set('done') }, fail); else this.set('done')
  }
}
