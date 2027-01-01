export const HX = 124, HY = 40, PAD = 48, CW = HX * 2 + PAD * 2, CH = HY * 2 + PAD * 2
/** What a material can read and change on every frame. Distances are CSS pixels from the middle of the button, y down. */
export interface State {
  t: number; x: number; y: number; hover: number; press: number; down: boolean; over: boolean; on: boolean; calm: boolean
  /** Sent to the shader as uA. */
  a: Float32Array
  /** Sent to the shader as texture F, four numbers a cell. */
  field: Float32Array
  /** Change state; the new one spreads from x, y. */
  set(on: boolean, x?: number, y?: number): void
  /** Rewrite the second or third label inside the material. */
  write(done: string, mid?: string): void
  /** What a screen reader hears while the button is between its two states. */
  tell(text: string): void
}
export interface Live {
  /** Returns true while something still moves. */
  step?(s: State, dt: number): boolean
  down?(s: State): void
  move?(s: State, dx: number, dy: number): void
  /** inside: let go over the button. */
  up?(s: State, inside: boolean): void
  /** Enter, Space or a screen reader. Without it, `up` is used. */
  key?(s: State): void
  changed?(s: State): void
}
export interface Kind {
  id: string; label: string; done: string; frag: string; make(): Live
  /** A third label for the time in between. */
  mid?: string
  /** Drawn instead of `label`, for marks a screen reader should not read out. */
  ink?: string
  /** Give every digit of the second label the same width. */
  clock?: boolean
  grid?: [number, number]; crisp?: boolean; size?: number; shift?: number; doneShift?: number
  /** Milliseconds before it returns to its first state by itself. */
  back?: number; drag?: 'none' | 'pan-y'
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const ease = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt)
export class Spring {
  v = 0
  constructor(public x: number, public k: number, public c: number) {}
  to(goal: number, dt: number) { const n = Math.ceil(dt * 240); for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - goal) - this.c * this.v) * dt / n; this.x += this.v * dt / n } return Math.abs(this.v) > .02 || Math.abs(this.x - goal) > .002 }
}
/** A small sheet of water: every cell is pulled toward its neighbours. */
export class Waves {
  u: Float32Array; v: Float32Array
  constructor(public n: number, public m: number, public speed: number, public loss: number, public pull = 0) { this.u = new Float32Array(n * m); this.v = new Float32Array(n * m) }
  push(cx: number, cy: number, r: number, f: number) {
    for (let j = Math.max(0, Math.floor(cy - r * 2.5)); j < Math.min(this.m, cy + r * 2.5); j++) for (let i = Math.max(0, Math.floor(cx - r * 2.5)); i < Math.min(this.n, cx + r * 2.5); i++)
      this.v[j * this.n + i] += f * Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / (r * r))
  }
  step(dt: number) {
    const { n, m, u, v } = this, sub = Math.max(1, Math.round(dt * 240)), h = dt / sub, keep = Math.exp(-this.loss * h), k = this.speed * h; let top = 0
    for (let s = 0; s < sub; s++) {
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const c = j * n + i; v[c] = (v[c] + k * (u[j * n + Math.max(0, i - 1)] + u[j * n + Math.min(n - 1, i + 1)] + u[Math.max(0, j - 1) * n + i] + u[Math.min(m - 1, j + 1) * n + i] - 4 * u[c]) - this.pull * u[c] * h) * keep }
      for (let c = 0; c < u.length; c++) { u[c] += v[c] * h; if (s === 0) top = Math.max(top, Math.abs(u[c]), Math.abs(v[c]) * .05) }
    }
    return top > .004
  }
}
