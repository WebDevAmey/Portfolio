// The shot. Units: the ball is 0.54 across its radius; x right, y up, z out of the wall.
export const ARM = 1.75, HALL = 0.62, BALL = 0.54, FLOOR = 0 // the ball rests dead centre, the same gap all round
export const HOOP = 1.98, RIM = 0.8, SQUASH = 0.27, WIRE = 0.045, COLS = 14, ROWS = 6
export const G = 20, PULL = 1.35, POWER = 12.4
/** How fast a ring runs through the wall. */
export const SPEED = 7.5
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export type V = [number, number]
/** How the ball sits before its first throw. */
const tilt = (a: number, b: number) => { const c = Math.cos(a), s = Math.sin(a), d = Math.cos(b), e = Math.sin(b); return [c, -s * d, s * e, s, c * d, -c * e, 0, e, d] }
type Phase = 'tray' | 'held' | 'auto' | 'sling' | 'fly' | 'net' | 'gone'
/** Speed that drops a ball thrown at this slope exactly into the middle of the hoop. */
export function perfect(tan: number, dx = 2 * ARM, dy = HOOP - FLOOR) { const c = 1 / (1 + tan * tan), k = dx * tan - dy; return k > 0.2 ? Math.sqrt((G * dx * dx) / (2 * c * k)) : Infinity }
const BEST = 3.05, TURN = 1.25, GLIDE = 1.05
/** How far the new theme has travelled, 0 to 1. Quick to leave, gentle to arrive. */
export const spread = (e: number) => 1 - (1 - e ** 1.5) ** 2.3

/** How the net hangs when nothing touches it, measured from the middle of the rim. Worked out once. */
let hung: Float32Array | null = null

export class World {
  night = false; turning = 0; phase: Phase = 'tray'
  p: V = [-ARM, FLOOR]; v: V = [0, 0]; z = 0; home = -ARM; spin = 0; turn = tilt(0.5, 0.62)
  /** The end of the stretched pocket, its speed, and the pull that is being aimed. */
  tip: V = [0, 0]; tipV: V = [0, 0]; pull: V = [0, 0]; aimed = false; locked = false; glow = 0
  hoop = ARM; hoopV = 0; hoopTo = ARM; kick: V = [0, 0]; kickV: V = [0, 0]; hover = 0; lift = 0
  net = new Float32Array(COLS * ROWS * 3); old = new Float32Array(COLS * ROWS * 3)
  /** Rings running through the wall: where from, how old, how strong. */
  ripples: { x: number; y: number; t: number; a: number }[] = []
  /** Which end the ball landed in, and so where the new theme starts. */
  source = ARM
  squash = 0; private squashV = 0; private landing = false; private from = ARM; private glide = 1
  half: V = [5, 4]; mid = 1.2
  news = { twang: 0, clank: 0, swish: 0, thud: 0, scored: false, lost: false }
  private goal: V = [0, 0]; private start: V = [0, 0]; private time = 0.42; private slip: V = [0, 0]; private rose = false
  private t = 0; private len = 0; private dir: V = [0, 0]; private speed = 0; private after = -1
  constructor() { this.hang() }
  get ready() { return this.phase === 'tray' && Math.abs(this.p[0] - this.home) < 0.25 && Math.abs(this.hoop - this.hoopTo) < 0.3 && this.hoopTo === -this.home }
  /** The hand can take the ball: whenever it is in its slot or in the air. */
  get free() { return (this.phase === 'tray' && !this.landing) || this.phase === 'fly' }
  /** Nothing is moving at all, so nothing needs drawing. */
  get still() {
    if (!this.ready || this.turning < 1 || this.glide < 1 || this.after >= 0 || this.ripples.length || Math.hypot(this.v[0], this.v[1], this.p[0] - this.home) > 1e-3 || Math.abs(this.spin) > 1e-3 || Math.abs(this.lift - this.hover) > 2e-3 || this.glow > 2e-3 || Math.hypot(this.sway, this.swayV, ...this.tip, ...this.tipV, ...this.kickV, this.squashV) > 2e-3) return false
    for (let k = COLS * 3; k < this.net.length; k++) if (Math.abs(this.net[k] - this.old[k]) > 6e-5) return false
    return true
  }
  /** Which way the shot goes: 1 to the right. */
  get way() { return -Math.sign(this.home) }

  fit(w: number, h: number, mid: number) {
    this.half = [w, h]; this.mid = mid
  }
  set(night: boolean) {
    this.night = night; this.turning = 1; this.home = night ? ARM : -ARM; this.hoop = this.hoopTo = this.from = -this.home; this.glide = 1; this.hoopV = 0; this.p = [this.home, FLOOR]; this.v = [0, 0]; this.z = 0; this.spin = 0; this.phase = 'tray'; this.after = -1; this.tip = [0, 0]; this.tipV = [0, 0]; this.pull = [0, 0]
    this.rose = false; this.sway = this.swayV = 0; this.ripples.length = 0; this.squash = this.squashV = 0; this.landing = false; this.hang()
  }
  private hang() {
    if (!hung) { for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const k = (j * COLS + i) * 3, a = ((i + (j % 2) / 2) / COLS) * Math.PI * 2, r = RIM * (1 - 0.40 * Math.sqrt(j / (ROWS - 1))); this.net[k] = this.old[k] = this.hoop + Math.cos(a) * r; this.net[k + 1] = this.old[k + 1] = HOOP - j * 0.17; this.net[k + 2] = this.old[k + 2] = Math.sin(a) * r }; const p = this.p; this.p = [99, 99]; for (let i = 0; i < 900; i++) this.cloth(1 / 240, 0); this.p = p; hung = this.net.map((v, k) => v - (k % 3 === 0 ? this.hoop : k % 3 === 1 ? HOOP : 0)) }
    for (let k = 0; k < this.net.length; k++) this.net[k] = this.old[k] = hung[k] + (k % 3 === 0 ? this.hoop : k % 3 === 1 ? HOOP : 0)
  }

  // ── aiming ──
  /** Pull the ball to here, measured from its home. */
  hold(x: number, y: number) { const l = Math.hypot(x, y) || 1e-6, m = PULL * (1 - Math.exp(-l / PULL)) * 1.12; this.pull = [(x / l) * m, (y / l) * m]; this.phase = 'held'; this.aim() }
  /** The speed the ball will leave with. Near a good shot it eases into the good shot, so the arc never jumps. */
  aim(): V {
    const [x, y] = this.pull, l = Math.hypot(x, y); this.locked = false; if (l < 0.07) { this.aimed = false; return [0, 0] }
    this.aimed = true; const go = Math.max(l * POWER, 3.2); let vx = (-x / l) * go, vy = (-y / l) * go; // even a small pull is a toss
    const way = this.way
    if (vx * way > 0.2 && vy > 0) { const tan = vy / (vx * way), want = perfect(tan, 2 * ARM), now = Math.hypot(vx, vy), off = Math.abs(now / want - 1); if (tan > 1.6 && off < 0.42) { const q = clamp((off - 0.24) / 0.18, 0, 1), k = 1 + (want / now - 1) * (1 - q * q * (3 - 2 * q)); this.locked = q === 0; vx *= k; vy *= k } }
    return [vx, vy]
  }
  /** Points along the way, for the dotted arc. */
  path(n: number, gap: number): V[] { const [vx, vy] = this.aim(), out: V[] = []; if (!this.aimed) return out; for (let i = 1; i <= n; i++) { const t = i * gap, x = this.home + vx * t, y = FLOOR + vy * t - (G * t * t) / 2; if ((this.locked && y < HOOP && vy - G * t < 0) || (vy > 0 && y < FLOOR && Math.abs(x) < ARM + 0.32) || Math.abs(x) > this.half[0] - BALL) break; out.push([x, y]) } return out }
  release() {
    const v = this.aim(); this.speed = Math.hypot(v[0], v[1]); if (!this.aimed) { this.phase = 'tray'; this.v = [0, 0]; this.pull = [0, 0]; this.aimed = false; return false }
    this.dir = [v[0] / this.speed, v[1] / this.speed]; this.len = Math.max(0.05, Math.hypot(this.p[0] - this.home, this.p[1] - FLOOR)); this.slip = [this.p[0] - this.home + this.dir[0] * this.len, this.p[1] - FLOOR + this.dir[1] * this.len]; this.rose = false; this.t = 0; this.phase = 'sling'; this.aimed = false; this.news.twang = clamp(this.speed / 14, 0.3, 1); return true
  }
  /** Take the perfect shot by itself. */
  shoot() { if (!this.ready) return false; const l = perfect(BEST) / POWER, c = 1 / Math.hypot(1, BEST); this.wind([-this.way * c * l, -BEST * c * l], 0.42); return true }
  /** A pull that was made while the ball was busy: draw back to the same place, then let go. */
  fling(x: number, y: number) { this.hold(x, y); this.wind(this.pull, 0.18) }
  private wind(goal: V, time: number) { this.goal = [...goal]; this.start = [...this.p]; this.time = time; this.phase = 'auto'; this.t = 0 }

  step(dt: number) {
    const { p, v } = this, ease = (k: number) => 1 - Math.exp(-dt * k), way = this.way
    this.lift += ((this.hover && this.phase === 'tray' ? 1 : 0) - this.lift) * ease(12); this.glow += ((this.locked && this.aimed ? 1 : 0) - this.glow) * ease(14); this.turning = Math.min(1, this.turning + dt / TURN)
    if (this.phase === 'auto') { // wind up, then let go
      this.t += dt; const q = clamp(this.t / this.time, 0, 1), e = q * q * (3 - 2 * q); this.pull = [this.goal[0] * e, this.goal[1] * e]; this.aim(); if (q === 1) { this.p[0] = this.home + this.pull[0]; this.p[1] = FLOOR + this.pull[1]; this.release() }
    }
    if (this.phase === 'held' || this.phase === 'auto') {
      const auto = this.phase === 'auto', q = clamp(this.t / this.time, 0, 1), k = q * q * (3 - 2 * q), e = auto ? 1 : ease(34), a = auto ? this.start[0] + (this.home + this.goal[0] - this.start[0]) * k : this.home + this.pull[0], b = auto ? this.start[1] + (FLOOR + this.goal[1] - this.start[1]) * k : FLOOR + this.pull[1], was = p[0]; p[0] += (a - p[0]) * e; p[1] += (b - p[1]) * e; this.spin = clamp(-(p[0] - was) / dt / BALL, -9, 9); this.z += (0.18 - this.z) * ease(14); v[0] = v[1] = 0
    } else if (this.phase === 'sling') { // the pocket pushes until it is flat again
      const left = this.len, k = Math.sqrt(Math.max(0, 1 - (left / Math.max(left, Math.hypot(this.pull[0], this.pull[1]))) ** 2)); this.t += dt
      const go = Math.min(left, this.speed * Math.max(k, 0.22 + this.t * 7) * dt); this.len -= go; for (const i of [0, 1]) this.slip[i] *= Math.exp(-dt * 45); p[0] = this.home - this.dir[0] * this.len + this.slip[0]; p[1] = FLOOR - this.dir[1] * this.len + this.slip[1]; this.spin = way * 7
      if (this.len <= 1e-4) { this.phase = 'fly'; v[0] = this.dir[0] * this.speed; v[1] = this.dir[1] * this.speed; this.tipV = [v[0] * 0.55, v[1] * 0.55]; this.tip = [0, 0]; this.pull = [0, 0] }
    } else if (this.phase === 'fly' || this.phase === 'net') {
      const inNet = this.phase === 'net'; v[1] -= G * dt; if (inNet) { const deep = clamp((HOOP - p[1]) / 0.9, 0, 1); v[0] += ((this.home - p[0]) * 17 - v[0]) * ease(34); v[1] += (-3.4 - v[1]) * ease(9 * (1 - deep * 0.6)) }
      p[0] += v[0] * dt; p[1] += v[1] * dt + (inNet ? 0 : (G * dt * dt) / 2)
      this.z += ((inNet && p[1] < HOOP - 0.55 ? 0 : 1) - this.z) * ease(inNet ? 13 : 9)
      if (!inNet) {
        if (p[1] > FLOOR + 0.1) this.rose = true; const wall = this.half[0] - BALL // the sides of the page are walls
        if (Math.abs(p[0]) > wall && p[0] * v[0] > 0) { const hit = Math.abs(v[0]); p[0] = Math.sign(p[0]) * wall; v[0] *= -0.72; this.spin *= -0.5; this.news.thud = clamp(hit / 14, 0.1, 0.8); this.ring(p[0] + Math.sign(p[0]) * BALL, p[1], clamp(hit / 26, 0.05, 0.4)) }
        for (const s of [-1, 1]) { const dx = p[0] - (this.hoop + s * RIM), dy = p[1] - HOOP, l = Math.hypot(dx, dy), gap = BALL + WIRE - l; if (gap > 0 && l > 1e-5) { const nx = dx / l, ny = dy / l, hit = v[0] * nx + v[1] * ny; p[0] += nx * gap; p[1] += ny * gap; if (hit < 0) { v[0] -= 1.58 * hit * nx; v[1] -= 1.58 * hit * ny; this.kickV[0] += nx * hit * 0.35; this.kickV[1] += ny * hit * 0.35; this.spin = this.spin * 0.6 - (v[0] * ny - v[1] * nx) * 0.5; if (hit < -0.6) { this.news.clank = clamp(-hit / 9, 0.15, 1); this.ring(this.hoop + s * RIM, HOOP, clamp(-hit / 22, 0.05, 0.32)) } } } }
        if (v[1] < 0 && p[1] < HOOP && p[1] > HOOP - 0.5 && Math.abs(p[0] - this.hoop) < RIM - 0.2 && this.hoopTo === -this.home && Math.abs(this.hoop - this.hoopTo) < 0.25) this.score()
        else if (this.rose && p[1] < FLOOR + 0.1 && p[1] > FLOOR - 0.35 && v[1] < 0 && Math.abs(p[0]) < ARM + 0.32) this.phase = 'tray'
        else if (p[1] < this.mid - this.half[1] - 1.2 || Math.abs(p[0]) > this.half[0] + 14) { this.phase = 'gone'; this.t = 0; this.news.lost = true }
      } else if (p[1] < FLOOR + 0.12) { this.phase = 'tray'; if (Math.abs(p[0] - this.home) < 0.03) { p[0] = this.home; v[0] = 0 } }
    } else if (this.phase === 'gone') { this.t += dt; if (this.t > 0.25) { this.p = [this.home, this.mid + this.half[1] + 0.9]; this.v = [0, -2]; this.z = 1; this.phase = 'tray' } }
    if (this.phase === 'tray') { // rolls in the slot, always tipping gently towards its end
      const v = this.v, p = this.p, low = FLOOR + this.lift * 0.035; v[1] -= G * dt; v[0] += (-(p[0] - this.home) * 26 - v[0] * 7.5) * dt; p[0] += v[0] * dt; p[1] += v[1] * dt
      if (p[1] < low) { p[1] = low; if (v[1] < -0.55) { this.news.thud = clamp(-v[1] / 7, 0.1, 1); this.land(-v[1]); v[1] *= -0.46 } else v[1] = 0 }
      this.z += (0 - this.z) * ease(p[1] > 1.2 ? 0 : 12); this.spin += (-v[0] / BALL - this.spin) * ease(p[1] < low + 0.02 ? 22 : 1)
    }
    this.roll(dt)
    // the pocket follows the ball while it is pulled, then rings like a drum skin
    if (this.phase === 'held' || this.phase === 'auto' || this.phase === 'sling') { this.tip = [p[0] - this.home, p[1] - FLOOR]; this.tipV = [0, 0] }
    else for (const i of [0, 1]) { this.tipV[i] += (-this.tip[i] * 900 - this.tipV[i] * 17) * dt; this.tip[i] = clamp(this.tip[i] + this.tipV[i] * dt, -0.5, 0.5) }
    for (const r of this.ripples) { const b = r.t; r.t += dt; const d = Math.hypot(this.hoop - r.x, HOOP - r.y); if (b * SPEED < d && r.t * SPEED >= d) this.kickV[1] += r.a * 1.5 / (1 + d * 0.3) } // the rim feels the ring go by
    while (this.ripples.length && this.ripples[this.ripples.length - 1].t > 1.6) this.ripples.pop()
    this.squashV += (-this.squash * 1500 - this.squashV * 42) * dt; this.squash += this.squashV * dt
    // the hoop: a stiff spring for knocks, one long soft glide to the other end
    if (this.after >= 0) { this.after += dt; if (this.after > 0.42) { this.from = this.hoop; this.hoopTo = -this.home; this.glide = 0; this.after = -1 } }
    const was = this.hoop; this.glide = Math.min(1, this.glide + dt / GLIDE); const q = this.glide; this.hoop = this.from + (this.hoopTo - this.from) * q * q * q * (q * (q * 6 - 15) + 10); this.hoopV = (this.hoop - was) / dt; const moved = this.hoop - was
    for (const i of [0, 1]) { this.kickV[i] += (-this.kick[i] * 700 - this.kickV[i] * 20) * dt; this.kick[i] += this.kickV[i] * dt }
    this.cloth(dt, moved)
  }
  private score() {
    this.phase = 'net'; this.news.swish = clamp(Math.abs(this.v[1]) / 9, 0.4, 1); this.home = this.hoopTo; this.landing = true
  }
  /** The ball meets the wall: it flattens a little, the wall rings, and after a basket the ring carries the new theme. */
  private land(speed: number) {
    this.squashV += Math.min(speed, 8) * 0.62; const turn = this.landing; this.ring(this.p[0], this.p[1] - BALL * 0.7, clamp(speed / 9, 0.05, 0.5))
    if (turn) { this.source = this.home; this.landing = false; this.night = !this.night; this.turning = 0; this.after = 0; this.news.scored = true }
  }
  private ring(x: number, y: number, a: number) { this.ripples.unshift({ x, y, t: 0, a }); this.ripples.length = Math.min(this.ripples.length, 3) }
  /** The whole net swinging from the rim, like a hanging weight. */
  private sway = 0; private swayV = 0
  /** A finger brushing past the net. */
  brush(x: number, y: number, dx: number) {
    this.swayV += clamp(dx, -0.2, 0.2) * Math.exp(-((x - this.hoop) ** 2) * 2.2 - (y - HOOP + 0.5) ** 2 * 5) * 3
    const n = this.net, o = this.old; for (let k = COLS * 3; k < n.length; k += 3) { const f = Math.exp(-((n[k] - x) ** 2 + (n[k + 1] - n[k + 2] * SQUASH - y) ** 2) * 6) * 0.11; o[k] -= clamp(dx, -0.12, 0.12) * f * 0.5 }
  }
  private roll(dt: number) { // turn about an axis that leans a little, so the seams keep changing
    const a = this.spin * dt; if (!a) return; const x = 0.16, y = 0.22, z = Math.sqrt(1 - x * x - y * y), c = Math.cos(a), s = Math.sin(a), k = 1 - c, r = [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k], m = this.turn, o = new Array(9)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = r[i * 3] * m[j] + r[i * 3 + 1] * m[3 + j] + r[i * 3 + 2] * m[6 + j]; this.turn = o
  }
  private cloth(dt: number, moved: number) {
    const n = this.net, o = this.old, hx = this.hoop + this.kick[0], hy = HOOP + this.kick[1], damp = Math.exp(-dt * 2.6), g = -9 * dt * dt
    for (let i = 0; i < COLS; i++) { const a = (i / COLS) * Math.PI * 2, k = i * 3; n[k] = hx + Math.cos(a) * RIM; n[k + 1] = hy; n[k + 2] = Math.sin(a) * RIM }
    for (let k = COLS * 3; k < n.length; k += 3) for (let d = 0; d < 3; d++) { if (d === 0) { n[k] += moved * 0.75; o[k] += moved * 0.75 } const vel = (n[k + d] - o[k + d]) * damp; o[k + d] = n[k + d]; n[k + d] += vel + (d === 1 ? g : 0) }
    this.swayV += (-this.sway * 62 - this.swayV * 3.4) * dt; this.sway = clamp(this.sway + this.swayV * dt, -0.36, 0.36)
    const bz = this.z > 0.2 ? 0 : -3
    for (let pass = 0; pass < 4; pass++) {
      for (let j = 1; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
        const k = (j * COLS + i) * 3, odd = j % 2, l = 0.245 - j * 0.004
        for (const q of odd ? [i, (i + 1) % COLS] : [(i + COLS - 1) % COLS, i]) { const m = ((j - 1) * COLS + q) * 3, dx = n[k] - n[m], dy = n[k + 1] - n[m + 1], dz = n[k + 2] - n[m + 2], d = Math.hypot(dx, dy, dz) || 1e-6, f = (d - l) / d * (j === 1 ? 1 : 0.5); if (j > 1) { n[m] += dx * f; n[m + 1] += dy * f; n[m + 2] += dz * f } n[k] -= dx * f; n[k + 1] -= dy * f; n[k + 2] -= dz * f }
        // it always eases back to the way it hangs, leaning with the swing, so no strand can stay folded
        const lean = this.sway * (j / (ROWS - 1)) ** 1.3, ease = this.phase === 'net' ? 0.02 : 0.035
        if (hung) { n[k] += (hx + hung[k] + lean - n[k]) * ease; n[k + 1] += (hy + hung[k + 1] + lean * lean * 0.45 - n[k + 1]) * (this.phase === 'net' ? 0.004 : ease); n[k + 2] += (hung[k + 2] - n[k + 2]) * ease }
        else { const r = RIM * (1 - 0.40 * Math.sqrt(j / (ROWS - 1))), a = ((i + odd / 2) / COLS) * Math.PI * 2, s = 0.02; n[k] += (hx + Math.cos(a) * r - n[k]) * s; n[k + 2] += (Math.sin(a) * r - n[k + 2]) * s }
        const ex = n[k] - this.p[0], ey = n[k + 1] - this.p[1], ez = n[k + 2] - bz, e = Math.hypot(ex, ey, ez); if (e < BALL + 0.02 && e > 1e-5) { const f = (BALL + 0.02) / e; n[k] = this.p[0] + ex * f; n[k + 1] += (this.p[1] + ey * f - n[k + 1]) * 0.6; n[k + 2] = bz + ez * f }
        const top = hy - j * 0.07; if (n[k + 1] > top) n[k + 1] = top // the net hangs: it can swing, never climb over the rim
      }
    }
  }
}
