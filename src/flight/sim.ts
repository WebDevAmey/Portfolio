import { random, type XY } from '../morpho/cells'
import { Garden } from './garden'
/** Four acts: a button, one big butterfly, the garden it lands in, a turning globe of small ones. Where every piece is and what it is doing; no drawing in here. */
export type Act = 0 | 1 | 2 | 3
export type V3 = [number, number, number]
export type Mode = 'home' | 'fly' | 'land' | 'orbit'
export type Chip = {
  p: V3; v: V3; /** which way the head points, and which way its back faces */ f: V3; u: V3
  /** 0 chip, 1 butterfly */ m: number; crack: number; glow: number; flap: number; ruffle: number
  home: 0 | 1; mode: Mode; lift: number; land: number; since: number; guest: boolean; perch: boolean; /** place in the ribbon */ phase: number; /** how big it is drawn */ s: number; r: number; r2: number
}
export type Dust = { p: V3; v: V3; age: number; life: number; size: number; gold?: boolean }
export const LIFT = [5, 9] as const, SLAB = { w: 150, h: 46 }, EYE = 900 // EYE: how far the lens is from the page
/** how a butterfly holds itself on a flower */
const SIT: V3 = [-0.62, -0.68, -0.39], BACK: V3 = [0.40, -0.44, 0.80]
const GLOBE: V3 = [0, 0, 190], AHEAD: V3 = [0, -1, 0], FACE: V3 = [0, 0, 1]
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const near = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt)
const soft = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Turns a heading and a back into three clean axes: right, tail, back. */
export const axes = (f: V3, u: V3): [V3, V3, V3] => { const x = unit(cross(u, f)), z = unit(cross(x, [-f[0], -f[1], -f[2]])); return [x, unit(cross(z, x)), z] }
const lean = (c: { f: V3; u: V3 }, f: V3, u: V3, rate: number, dt: number) => { const k = 1 - Math.exp(-rate * dt), mix = (a: V3, b: V3): V3 => unit([a[0] + (b[0] - a[0]) * k + 1e-4, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); c.f = mix(c.f, f); c.u = mix(c.u, u) }

export class Flight {
  chips: Chip[]; dust: Dust[] = []; t = 0; target: Act = 0
  /** the button or the big butterfly as one body */
  body = { p: [0, 0, LIFT[0]] as V3, f: AHEAD, u: FACE, s: 1 }
  garden = new Garden(); /** the flower it sits on, or none */ seat = -1; private bv: V3 = [0, 0, 0]; private near = -1; private dwell = 0; private satAt = 0
  private trip: { p: V3; v: V3; k: number; T: number; to: number; arc: number } | null = null
  cam = { x: 0, y: 0, zoom: 1, roll: 0 }; private vc = [0, 0, 0, 0]
  /** how fast time runs */
  rate = 1; private slowAt = Infinity; private slowFor = 0; private slowTo = 1
  fold = 0; vf = 0; press = 0; vp = 0; glint = 9; thud = 0; vt = 0; charge = 0; private spent = 0
  over = false; down = false; held = 0; mx = 0; my = 0; sx = 0; sy = 0; speed = 0; still = 0
  /** half the room there is around the button */
  reach = 700
  /** the globe */
  yaw = 0; spin = 0.5; pitch = 0.34; private vPitch = 0; dragging = false; private squeeze = 1; private inhale = Infinity
  /** asked to fly before the last piece was down */
  private waiting = false; private take = -1; private next = 0; private flapAt = -9; private bz = 0; private tx = 0; private ty = 0; private head = 0; private waves: { x: number; y: number; t: number; k: number }[] = []
  private balls: V3[]
  constructor(public homes: [XY[], XY[]]) {
    const rnd = random(7), n = homes[0].length
    this.chips = homes[0].map(([x, y]) => ({ p: [x, y, LIFT[0]], v: [0, 0, 0], f: AHEAD, u: FACE, m: 0, crack: 0, glow: 0, flap: 0, ruffle: 0, home: 0, mode: 'home', lift: Infinity, land: Infinity, since: 0, guest: false, perch: false, phase: 0, s: 1, r: rnd(), r2: rnd() }))
    this.balls = homes[0].map((_, i) => { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r] })
  }
  /** Out through the lens and off the screen: where the body is, seconds after take-off. */
  route(s: number): V3 {
    const w = this.reach, at: [number, V3][] = [[-0.3, [0, 10, 9]], [0.24, [0, 0, 9]], [0.75, [70, -105, 130]], [1.2, [Math.min(250, w * 0.34), -120, 300]], [1.6, [Math.min(110, w * 0.15), 30, 450]], [2.05, [-(w / 3 + 300), 130, 600]], [2.5, [-(w / 3 + 900), 60, 610]]]
    let i = 1; while (i < at.length - 3 && s > at[i + 1][0]) i++
    const [[ta, a], [tb, b], [tc, c], [td, d]] = [at[i - 1], at[i], at[i + 1], at[i + 2]], k = clamp((s - tb) / (tc - tb)), h = tc - tb
    return [0, 1, 2].map((j) => { const m0 = ((c[j] - a[j]) / (tc - ta)) * h, m1 = ((d[j] - b[j]) / (td - tb)) * h, q = k * k, r = q * k; return (2 * r - 3 * q + 1) * b[j] + (r - 2 * q + k) * m0 + (3 * q - 2 * r) * c[j] + (r - q) * m1 }) as V3
  }
  /** A point on the body, in the room. */
  private onBody(x: number, y: number, z: number): V3 { const [a, b, c] = axes(this.body.f, this.body.u), p = this.body.p; const k = this.body.s; return [0, 1, 2].map((i) => p[i] + (a[i] * x + b[i] * y + c[i] * z) * k) as V3 }
  spot(i: number, home: 0 | 1): V3 { const [x, y] = this.homes[home][i]; return home ? this.onBody(x * Math.cos(this.fold), y, Math.abs(x) * Math.sin(this.fold)) : this.onBody(x, y, 0) }
  /** A place on the globe, facing out, and the way it travels. */
  ball(i: number, wide = 1, ahead = 0): { p: V3; f: V3; u: V3 } {
    const [bx, by, bz] = this.balls[i], a = this.yaw + ahead, x = bx * Math.cos(a) + bz * Math.sin(a), z0 = bz * Math.cos(a) - bx * Math.sin(a), T = this.pitch, y = by * Math.cos(T) - z0 * Math.sin(T), z = z0 * Math.cos(T) + by * Math.sin(T)
    const R = 138 * Math.min(1, this.reach / 250) * wide * this.squeeze, d = Math.sign(this.spin) || 1, e = unit([z0 * d, x * Math.sin(T) * d, -x * Math.cos(T) * d])
    return { p: [GLOBE[0] + x * R, GLOBE[1] + y * R, GLOBE[2] + z * R], f: e, u: [x, y, z] }
  }
  get intact() { return this.chips.every((c) => c.mode === 'home' && c.lift === Infinity && c.crack < 0.004 && c.ruffle < 0.004) }
  get settled() { return this.target === 2 ? this.intact && this.seat >= 0 && this.garden.ready : this.target === 3 ? this.chips.every((c) => c.mode === 'orbit') : this.intact && this.take < 0 && this.chips.every((c) => c.home === this.target) }
  get flying() { return this.take >= 0 }
  get busy() { return !this.settled || this.over || this.down || this.target > 0 || this.glint < 1.2 || this.dust.length > 0 || this.waves.length > 0 || Math.abs(this.cam.zoom - 1) + Math.abs(this.cam.roll) + Math.abs(this.cam.x) / 200 > 0.0008 || Math.abs(this.tx) + Math.abs(this.ty) + Math.abs(this.press) + Math.abs(this.vp) + Math.abs(this.thud) + Math.abs(this.vt) > 0.002 || this.chips.some((c) => c.glow > 0.004) }

  private slow(at: number, to: number, real: number) { this.slowAt = this.t + at; this.slowTo = to; this.slowFor = real }
  /** On to the next act, starting at x, y. Safe at any moment. */
  go(x = 0, y = 0) {
    const from = this.target, power = this.spent; this.spent = 0; this.waiting = false; this.target = ((from + 1) % 4) as Act; this.inhale = Infinity
    for (const c of this.chips) { c.guest = c.perch = false; if (from !== 1) c.land = Infinity }
    if (from === 0) {
      this.chips.forEach((c, i) => {
        const [hx, hy] = this.homes[1][i]
        if (c.mode === 'home') c.lift = this.t + 0.05 + Math.hypot(c.p[0] - x, c.p[1] - y) / (760 + power * 700) + c.r * 0.035
        else this.release(c)
        c.land = this.t + 1.25 + power * 0.25 + Math.hypot(hx, hy) / 170 * 0.4 + c.r2 * 0.08
      })
      this.kick = 1 + power * 1.5; this.slow(0.2, 0.2 - power * 0.1, 0.42 + power * 0.75)
    } else if (from === 1) {
      this.waiting = true // it lands first if it has to, then takes off
    } else if (from === 2) {
      this.take = -1; this.trip = null; this.seat = -1; this.garden.leave(); this.puff(16, this.body.p, 150)
      this.chips.forEach((c, i) => { const [bx, , bz] = this.balls[i], w = this.yaw + this.spin * 1.3, to = Math.atan2(bz * Math.cos(w) - bx * Math.sin(w), bx * Math.cos(w) + bz * Math.sin(w)); c.phase = Math.PI - 0.3 + 1.3 * 4.1 - to; // it leaves the ring just where it belongs on the globe
        if (c.mode === 'home') c.lift = this.t + 0.04 + c.r * 0.3; else this.toGlobe(c) })
    } else {
      this.inhale = this.t + 0.3
      this.chips.forEach((c, i) => { c.land = this.t + 1.0 + ((this.homes[0][i][0] + 150) / 300) * 0.42 + c.r2 * 0.1 })
      this.slow(0.47, 0.05, 0.85)
    }
  }
  private kick = 1
  private reset() { this.body = { p: [0, 0, LIFT[this.target === 0 ? 0 : 1]], f: AHEAD, u: FACE, s: 1 }; this.trip = null; this.seat = -1; this.bv = [0, 0, 0]; this.bz = 0; this.head = 0 }
  private release(c: Chip) { if (c.mode !== 'fly') { c.mode = 'fly'; c.since = this.t } }
  private toGlobe(c: Chip) { c.mode = 'orbit'; c.since = this.t; c.lift = Infinity }
  puff(n: number, p: V3, push = 60, gold = false) { for (let i = 0; i < n && this.dust.length < 170; i++) { const a = Math.random() * 6.283, s = push * (0.3 + Math.random()); this.dust.push({ p: [p[0] + Math.cos(a) * 8, p[1] + Math.sin(a) * 8, p[2]], v: [Math.cos(a) * s, Math.sin(a) * s - 14, 20 + Math.random() * s], age: 0, life: 0.6 + Math.random() * 1.1, size: (0.8 + Math.random() * 1.7) * (gold ? 0.8 : 1), gold }) } }
  /** Lifts the scales in a ring that runs outwards. */
  ripple(x: number, y: number, k = 1) { this.waves.push({ x, y, t: this.t, k }) }
  enter() { this.over = true; this.still = 0; if (this.target === 1) this.flapAt = this.t; this.next = this.t + 0.1 }
  leave() { this.over = this.down = this.dragging = false; for (const c of this.chips) if (c.guest && c.mode === 'fly') { c.perch = false; c.land = Math.min(c.land, this.t + 0.1 + c.r * 0.25) } }
  hold() { this.down = true; this.held = 0; if (this.target === 0) this.ripple(this.sx, this.sy, 0.75) }
  letGo() { this.spent = this.charge; this.down = this.dragging = false }
  /** Turns the globe with the hand. */
  drag(dx: number, dt: number, dy = 0) { const by = dx / 138; this.yaw += by; this.pitch = clamp(this.pitch - dy / 170, -1.1, 1.1); this.vPitch = 0; this.dragging = true; this.spin = clamp(near(this.spin, by / Math.max(dt, 0.004), 18, dt), -14, 14) }
  private peel() {
    const out = this.chips.filter((c) => c.guest); if (out.length >= 3) return
    const rim = this.chips.map((c, i) => ({ c, p: this.homes[0][i] })).filter(({ c, p }) => c.mode === 'home' && c.lift === Infinity && (Math.abs(p[1]) > 24 || Math.abs(p[0]) > 132) && Math.hypot(p[0] - this.mx, p[1] - this.my) > 48); if (!rim.length) return
    const { c } = rim.map((q) => ({ ...q, s: Math.min(170, ...out.map((o) => Math.hypot(o.p[0] - q.p[0], o.p[1] - q.p[1]))) + Math.random() * 60 })).sort((a, b) => b.s - a.s)[0]
    c.guest = true; c.lift = this.t + 0.12; c.land = this.t + 1.9 + Math.random() * 1.1
  }

  /** dt is real time; the film may run slower than that. */
  step(dt: number) {
    if (!(dt > 0)) return // two frames can share one moment on fast screens
    this.speed = near(this.speed, Math.hypot(this.mx - this.sx, this.my - this.sy) * 22, 14, dt); this.still = this.speed < 40 ? this.still + dt : 0
    let want = 1; if (this.t >= this.slowAt && this.slowFor > 0) { this.slowFor -= dt; want = this.slowTo }
    this.rate = near(this.rate, want, want < this.rate ? 22 : 6, dt)
    const slow = 1 - this.rate, b = this.body.p, to = this.take >= 0 ? [b[0] * 0.12, b[1] * 0.2, 0.96, -0.02] : [...(this.target === 2 ? [this.sx * 0.03, this.sy * 0.025] : [0, 0]), 1 + 0.09 * this.charge + slow * 0.1 + (this.target === 1 ? 0.05 : 0), slow * (this.target ? 0.05 : -0.05)] as number[]
    const c = this.cam, at = [c.x, c.y, c.zoom, c.roll]
    for (let n = Math.ceil(dt / 0.008), i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const h = dt / n; this.vc[k] += ((to[k] - at[k]) * 30 - this.vc[k] * 11) * h; at[k] += this.vc[k] * h }
    ;[c.x, c.y, c.zoom, c.roll] = at
    const run = dt * this.rate; for (let n = Math.max(1, Math.ceil(run / 0.006)), i = 0; i < n; i++) this.tick(run / n)
  }
  private tick(dt: number) {
    this.t += dt; const t = this.t, first = this.target === 0
    this.sx = near(this.sx, this.mx, 22, dt / this.rate); this.sy = near(this.sy, this.my, 22, dt / this.rate)
    const atHome = this.chips.filter((c) => c.mode === 'home').length / this.chips.length, whole = atHome === 1
    this.held = this.down ? this.held + dt : 0; this.charge = near(this.charge, this.down && first ? soft((this.held - 0.18) / 1.3) : 0, this.down ? 30 : 7, dt)
    const push = first && this.over ? (this.down ? 1 + Math.min(0.35, this.held * 0.5) : 0.34) : 0
    this.vp += ((push - this.press) * 520 - this.vp * 19) * dt; this.press += this.vp * dt
    this.vt += ((-0.055 * this.charge - this.thud) * 420 - this.vt * 17) * dt; this.thud += this.vt * dt; this.glint += dt
    this.waves = this.waves.filter((w) => t - w.t < 1)
    this.fly(dt, whole)
    this.garden.reach = this.reach; const vx = (this.mx - this.sx) * 22, vy = (this.my - this.sy) * 22; this.garden.step(dt, this.over ? { x: this.sx, y: this.sy, vx, vy } : null); if (this.target === 2) this.tend(dt)
    if (!this.dragging) { this.vPitch += ((0.34 - this.pitch) * 7 - this.vPitch * 4.5) * dt; this.pitch += this.vPitch * dt }
    // the globe turns by itself, and coasts after a throw
    if (!this.dragging) { this.spin = near(this.spin, (Math.sign(this.spin) || 1) * (0.5 + (t > this.inhale - 0.3 && this.inhale < Infinity ? 9 : 0)), this.inhale < Infinity ? 12 : 1.3, dt); this.yaw += this.spin * dt } else this.spin = near(this.spin, 0, 5, dt)
    this.squeeze = near(this.squeeze, this.inhale < Infinity ? 0.55 : 1 + 0.03 * Math.sin(t * 1.6), this.inhale < Infinity ? 13 : 5, dt)
    if (t >= this.inhale) { this.inhale = Infinity; this.take = -1; this.reset(); this.puff(50, [...GLOBE], 420); this.chips.forEach((c) => { const d = unit([c.p[0] - GLOBE[0], c.p[1] - GLOBE[1], c.p[2] - GLOBE[2]]), k = 620 + c.r ** 2 * 1250; c.mode = 'fly'; c.since = t; c.v = [d[0] * k * Math.min(1, this.reach / 500), d[1] * k * 0.8, d[2] * k * (d[2] < 0 ? 0.25 : 0.62)] }) }
    if (this.over && !this.down && first && t > this.next && atHome > 0.93) { this.peel(); this.next = t + (this.chips.filter((c) => c.guest).length < 3 ? 0.13 : 0.9) }
    // stay still for a moment and one of them comes to sit by the pointer
    const guests = this.chips.filter((c) => c.guest && c.mode === 'fly'), sat = guests.find((c) => c.perch)
    if (this.over && this.still > 0.7 && !this.down && !sat && guests[0]) { const c = guests[0]; c.perch = true; c.land = Infinity }
    else if (sat && (this.speed > 90 || this.down)) { sat.perch = false; sat.v[2] += 160; sat.v[1] -= 120; sat.land = t + 1.6; this.puff(3, sat.p, 40) }

    let landed = false; this.chips.forEach((c, i) => { landed = this.move(c, i, dt) || landed })
    for (const d of this.dust) { d.age += dt; const k = Math.exp(-2.6 * dt); d.v = [d.v[0] * k + Math.sin(t * 5 + d.size * 40) * 34 * dt, d.v[1] * k + 60 * dt, d.v[2] * k]; for (let j = 0; j < 3; j++) d.p[j] += d.v[j] * dt }
    this.dust = this.dust.filter((d) => d.age < d.life)
    if (landed && this.chips.every((c) => c.mode === 'home') && this.chips.filter((c) => c.glow > 0.05).length > 6) { this.glint = 0; this.vt += 1.3; if (this.target === 0) this.ripple(150, 0, 0.5); else this.puff(26, [0, 0, 20], 190) }
  }
  /** The body: leaning towards the pointer while it rests, or away through the lens. */
  private fly(dt: number, whole: boolean) {
    const t = this.t, b = this.body
    if (this.waiting && this.chips.every((c) => c.mode === 'home' && c.crack < 0.2)) { this.waiting = false; this.take = 0; this.flapAt = -9 }
    if (this.take >= 0) {
      const was = this.take; this.take += dt; if (was < 0.95 && this.take >= 0.95 && this.target === 2) this.garden.start()
      const s = this.take, p = this.route(s), a = this.route(s - 0.03), n = this.route(s + 0.03), v = p.map((_, i) => (n[i] - a[i]) / 0.06) as V3, g = p.map((_, i) => (n[i] - 2 * p[i] + a[i]) / 0.0009) as V3
      b.p = p; const up = soft((s - 0.24) / 0.5), f = unit([v[0] * up, v[1] * up - 30, v[2] * 0.4 * up]); lean(b, f, unit([g[0] * 0.00035 * up, g[1] * 0.00035 * up, 1]), 9, dt)
      const beat = (s - 0.24) * 30, want = s < 0.24 ? 1.2 : 0.38 + 0.8 * Math.cos(beat); this.vf = 0; this.fold = near(this.fold, want, s < 0.24 ? 16 : 40, dt)
      if (s > 0.3 && Math.random() < dt * 60) this.puff(1, p, 80)
      // out of sight: it comes back smaller, from further away, to the flowers
      if (s > 2.12) { this.take = -1; const w = this.reach; b.p = [-w - 240, -210, 250]; b.s = 0.62; b.f = [1, 0.1, 0]; this.trip = { p: [...b.p], v: [w * 0.95 + 260, 120, 60], k: 0, T: 1.75, to: 0, arc: 40 } }
      return
    }
    if (this.inhale < Infinity) return
    if (this.target === 2) { if (this.trip || this.seat >= 0) this.visit(dt); if (this.trip || this.seat >= 0 || !this.waiting) return }
    if (this.target === 3) { if (this.chips.some((c) => c.mode === 'home' && c.home === 1)) { for (let j = 0; j < 3; j++) b.p[j] += this.bv[j] * dt; return } if (b.s < 1) this.reset(); return }
    const rest = whole, big = this.target > 0, on = this.over && rest, k = big ? 0.22 : 0.13, idle = big && rest ? 0.05 : 0
    this.tx = near(this.tx, on ? clamp(this.sx / 150, -1, 1) * k : idle * Math.sin(t * 0.9), 9, dt); this.ty = near(this.ty, on ? clamp(this.sy / (big ? 110 : 46), -1, 1) * k * 0.8 : idle * Math.cos(t * 1.1), 9, dt)
    this.head = near(this.head, on && big ? clamp(this.sx / 170, -1, 1) * 0.2 : 0, 4, dt)
    if (big && on && this.speed > 750 && t - this.flapAt > 0.7) { this.flapAt = t; this.bz += 330; this.puff(9, [0, 0, 20], 150) } // startled
    this.bz += ((LIFT[big ? 1 : 0] - b.p[2]) * 190 - this.bz * 15) * dt; b.p = [near(b.p[0], on ? clamp(this.sx / 150, -1, 1) * (big ? 7 : 5) : 0, 8, dt), near(b.p[1], on ? clamp(this.sy / 60, -1, 1) * (big ? 6 : 3) : 0, 8, dt), b.p[2] + this.bz * dt]
    b.u = unit([this.tx, this.ty, 1]); b.f = unit([Math.sin(this.head), -Math.cos(this.head), 0])
    const beat = t - this.flapAt, breathe = 0.16 + 0.13 * Math.sin(t * 1.7)
    const wing = big && whole ? (this.down ? 0.95 : breathe + (this.over ? 0.12 : 0) + (beat < 0.62 ? Math.sin((beat / 0.62) * Math.PI * 2) ** 2 * 0.75 : 0)) : 0
    this.vf += ((wing - this.fold) * 260 - this.vf * 27) * dt; this.fold += this.vf * dt
  }
  /** On its way to a flower, or sitting on one. */
  private visit(dt: number) {
    const t = this.t, b = this.body, sit = SIT, back = BACK; b.s = near(b.s, 0.38 * Math.min(1, 0.72 + 0.28 * Math.min(1, this.reach / 400)), 1.5, dt)
    if (this.trip) {
      const o = this.trip, T = o.T; o.k = Math.min(1, o.k + dt / T); const k = o.k, q = k * k, r = q * k, e = this.garden.seat(o.to), ve: V3 = [0, 70, -70], was = [...b.p]
      const hop = Math.sin(k * Math.PI), up = -o.arc * hop + Math.sin(t * 24) * 4.5 * hop * clamp((1 - k) * 4)
      b.p = [0, 1, 2].map((j) => (2 * r - 3 * q + 1) * o.p[j] + (r - 2 * q + k) * o.v[j] * T + (3 * q - 2 * r) * e[j] + (r - q) * ve[j] * T + (j === 1 ? up : j === 2 ? hop * 26 : 0)) as V3
      this.bv = b.p.map((v, j) => (v - was[j]) / dt) as V3; const calm = soft((k - 0.72) / 0.28), v = this.bv, go = unit([v[0], v[1] * 0.7 - 60, v[2] * 0.3]), f = go.map((g, j) => g + (sit[j] - g) * calm) as V3
      lean(b, unit(f), unit([clamp(-v[0] * 0.0006, -0.4, 0.4) * (1 - calm) + back[0] * calm, 0.1 * (1 - calm) + back[1] * calm, 1]), 9, dt)
      this.vf = 0; this.fold = near(this.fold, 0.42 + 0.74 * Math.sin(t * 27) * (1 - calm * 0.7) + calm * 0.3, 40, dt); if (k < 0.8 && Math.random() < dt * 14) this.puff(1, b.p, 50)
      if (k >= 1) { this.trip = null; this.seat = o.to; this.satAt = t; this.garden.push(o.to, clamp(v[0] * 0.3, -70, 70), 150); this.garden.plants[o.to].load = 1; this.puff(9, e, 90, true) }
      return
    }
    // sitting: it opens and closes slowly, and turns a little towards the hand
    b.p = this.garden.seat(this.seat); this.bv = [0, 0, 0]; const q = this.garden.plants[this.seat].q, a = t - this.satAt, look = this.over ? clamp((this.sx - b.p[0]) / 260, -1, 1) * 0.28 : 0
    lean(b, unit([sit[0] + look + q[0] * 0.006, sit[1], sit[2]]), unit([back[0] + q[0] * 0.008, back[1] + q[1] * 0.004, back[2]]), 5, dt)
    const slow = 0.5 - 0.5 * Math.cos(a * 1.55 + 0.6), wing = this.down ? 1.2 : 0.28 + 0.62 * slow * slow; this.vf += ((wing - this.fold) * 120 - this.vf * 19) * dt; this.fold += this.vf * dt
  }
  /** Point at a flower and it comes to you. Point at a bud and it opens. */
  private tend(dt: number) {
    if (!this.over || this.waiting || this.take >= 0) return; const at = this.garden.at(this.sx, this.sy); this.dwell = at === this.near ? this.dwell + dt : 0; this.near = at; const here = this.trip ? this.trip.to : this.seat
    if (at >= 0 && this.dwell > 0.09) this.garden.wake(at)
    const open = at >= 0 && this.garden.plants[at].open > 0.6
    if (open && at !== here && this.dwell > 0.16 && (!this.trip || this.trip.k > 0.3)) this.hop(at)
    else if (this.seat >= 0 && this.speed > 1500 && this.t - this.satAt > 0.6 && Math.hypot(this.sx - this.body.p[0], this.sy - this.body.p[1]) < 95) this.hop(this.away())
  }
  private away() { let best = this.seat, d = 0; this.garden.plants.forEach((p, i) => { if (i === this.seat || p.open < 0.6) return; const e = Math.hypot(p.head[0] - this.sx, p.head[1] - this.sy); if (e > d) { d = e; best = i } }); return best }
  hop(to: number) {
    const b = this.body, e = this.garden.seat(to), d = Math.hypot(e[0] - b.p[0], e[1] - b.p[1]), v: V3 = this.trip ? [...this.bv] : [(e[0] - b.p[0]) * 0.5, -230, 110]
    if (this.seat >= 0) { this.garden.plants[this.seat].load = 0; this.garden.push(this.seat, clamp((b.p[0] - e[0]) * 0.3, -70, 70), 110); this.puff(5, b.p, 80, true) }
    this.seat = -1; this.trip = { p: [...b.p], v, k: 0, T: 0.62 + d / 520, to, arc: 24 + d * 0.12 }
  }
  /** One piece. True when it has just landed. */
  private move(c: Chip, i: number, dt: number) {
    const t = this.t, age = t - c.since; let done = false; c.s = c.mode === 'home' ? this.body.s : near(c.s, 1, 7, dt)
    if (c.mode === 'home') {
      c.p = this.spot(i, c.home); c.v = [0, 0, 0]; const [hx, hy] = this.homes[c.home][i], dx = hx - this.sx, dy = hy - this.sy, d = Math.hypot(dx, dy) || 1
      // stroking it lifts the scales
      let r = 0, nx = dx / d, ny = dy / d
      if (c.home === 0) { if (this.over && !this.down) r = Math.exp(-((d / 52) ** 2)) * clamp((this.speed - 60) / 480) * 0.8; for (const w of this.waves) { const q = Math.hypot(hx - w.x, hy - w.y) || 1, e = Math.exp(-(((q - (t - w.t) * 430) / 26) ** 2)) * w.k * Math.exp(-(t - w.t) * 2); if (e > r) { r = e; nx = (hx - w.x) / q; ny = (hy - w.y) / q } } }
      c.ruffle = near(c.ruffle, r, r > c.ruffle ? 30 : 7, dt)
      const strain = this.down && c.home === 0 && this.held > 0.12 ? clamp(1 - (d - this.held * 170) / 40) * (0.4 + 0.5 * this.charge) : 0, due = c.lift - t, shake = this.charge * 1.5
      c.crack = near(c.crack, due < 0.1 ? 1 : Math.max(strain, c.ruffle * 0.32), due < 0.1 ? 34 : 13, dt); c.m = near(c.m, 0, 24, dt)
      c.p[0] += Math.sin(t * 71 + c.r * 40) * shake; c.p[1] += Math.cos(t * 83 + c.r2 * 40) * shake; c.p[2] += c.ruffle * 11 + shake * 3
      const u = this.body.u; lean(c, this.body.f, unit([u[0] - nx * c.ruffle * 0.42, u[1] - ny * c.ruffle * 0.42, u[2]]), 60, dt)
      if (due <= 0) {
        c.lift = Infinity; c.ruffle = 0; this.puff(1, c.p, 70)
        if (this.target === 3) { this.toGlobe(c); return false }
        c.mode = 'fly'; c.since = t
        const l = Math.hypot(c.p[0], c.p[1] * 2) || 1, k = c.guest ? 150 : (120 + c.r * 160) * this.kick
        c.v = [(c.p[0] / l) * k, ((c.p[1] * 2) / l) * k, c.guest ? 150 : (240 + c.r2 ** 2 * 900) * this.kick]
      }
    } else {
      const v = c.v, p = c.p; let up: V3 = FACE, ahead: V3 | null = null
      if (c.mode === 'orbit') {
        // the ribbon winds in from far out until it is a globe
        const s = soft((age - 0.75) / 1.15), b = this.ball(i), w = 5.5 + 6 * s, a = Math.PI - 0.3 + age * 4.1 - c.phase, far = 1 - clamp(age / 1.7), wide = Math.min(1, this.reach / 520), R = (165 + 285 * far * far) * wide + (c.r - 0.5) * 34, h = 1 - s
        b.p = [(Math.cos(a) * R) * h + b.p[0] * s, (100 - 150 * clamp(age / 1.7) + Math.sin(a) * 85 * wide + (c.r2 - 0.5) * 40) * h + b.p[1] * s, (190 + Math.sin(a) * R * 0.85) * h + b.p[2] * s]
        const dx = p[0] - this.sx, dy = p[1] - this.sy, d = Math.hypot(dx, dy); if (this.over && !this.dragging && d < 75 && b.u[2] > 0) { const k = (1 - d / 75) * 46; for (let j = 0; j < 3; j++) b.p[j] += b.u[j] * k }
        for (let j = 0; j < 3; j++) v[j] += ((b.p[j] - p[j]) * w * w - v[j] * 2 * w) * dt
        c.m = near(c.m, 1, 16, dt); if (s > 0.55) { up = b.u; ahead = b.f }
        c.flap = 0.34 + (0.62 - 0.28 * s) * Math.sin(t * (27 - 17 * s + c.r * 2) + c.r * 30)
      } else if (c.mode === 'fly') {
        if (c.guest) this.wander(c, dt)
        else if (this.target === 0) { const k = Math.exp(-2.1 * dt); for (let j = 0; j < 3; j++) v[j] *= k; v[0] += Math.sin(t * 8 + c.r * 40) * 260 * dt; v[1] += Math.cos(t * 7 + c.r2 * 40) * 260 * dt; if (p[2] > 620) v[2] = Math.min(v[2], 0) }
        else this.ring(c, dt)
        c.m = near(c.m, 1, 13, dt); const shape = this.target === 0 ? 0 : 1; if (c.m > 0.97 && this.target < 3) c.home = shape
        if (t >= c.land && c.home === shape && this.inhale === Infinity) { c.mode = 'land'; c.since = t }
        c.flap = c.perch ? 0.75 + 0.55 * Math.sin(t * 3.1) : (0.42 + 0.72 * Math.sin(t * (c.guest ? 21 : 27) + c.r * 30)) * clamp(age * 9)
      } else {
        const h = this.spot(i, c.home), w = 6 + 15 * clamp(age / 0.42) ** 1.5; for (let j = 0; j < 3; j++) v[j] += ((h[j] - p[j]) * w * w - v[j] * 2 * w) * dt
        const d = Math.hypot(h[0] - p[0], h[1] - p[1]), close = d < 20 && Math.abs(h[2] - p[2]) < 60 && age > 0.14
        c.m = near(c.m, close ? 0 : 1, close ? 20 : 13, dt); c.crack = 1; c.flap = (0.42 + 0.72 * Math.sin(t * 27 + c.r * 30)) * clamp(age * 9)
        if (close) { up = this.body.u; ahead = this.body.f }
        if (d < 0.6 && c.m < 0.03) { c.mode = 'home'; c.guest = false; c.land = Infinity; c.glow = 1; this.vt += 0.07; done = true; if (c.r > 0.6) this.puff(1, h, 46) }
      }
      for (let j = 0; j < 3; j++) p[j] += v[j] * dt
      const fast = Math.hypot(...v)
      if (!ahead) { ahead = c.perch && fast < 60 ? unit([0.35, -1, 0]) : fast > 25 && c.m > 0.4 ? unit([v[0], v[1], v[2] * 0.45]) : AHEAD; up = unit([Math.sin(t * 3 + c.r * 20) * 0.3, 0.12, 1]) }
      lean(c, ahead, up, c.mode === 'land' ? 18 : 11, dt)
    }
    c.glow = near(c.glow, 0, 5.5, dt); return done
  }
  /** A tilted ring: the near side swings out towards the lens. */
  private ring(c: Chip, dt: number) {
    const ring = 0.55 + c.r * 0.6, side = Math.min(1, this.reach / 230), rx = 165 * ring * side, ry = 112 * ring, qx = c.p[0] / rx, qy = (c.p[1] + 4) / ry, rho = Math.hypot(qx, qy) || 1e-3, t = this.t
    let tx = -qy * rx, ty = qx * ry; const l = Math.hypot(tx, ty) || 1, go = 350 + c.r2 * 120, pull = clamp(1 - rho, -1.2, 1.2) * 620
    tx = (tx / l) * go + (qx / rho) * pull + Math.sin(t * 8 + c.r * 40) * 70; ty = (ty / l) * go + (qy / rho) * pull + Math.cos(t * 7 + c.r2 * 40) * 70
    if (this.over) { const dx = c.p[0] - this.sx, dy = c.p[1] - this.sy, d = Math.hypot(dx, dy) || 1, f = clamp(1 - d / 85) * 420; tx += (dx / d) * f; ty += (dy / d) * f }
    const k = 1 - Math.exp(-dt * 7); c.v[0] += (tx - c.v[0]) * k; c.v[1] += (ty - c.v[1]) * k; c.v[2] += ((150 + (qy / rho) * 190 + 40 * Math.sin(t * 3 + c.r * 9) - c.p[2]) * 40 - c.v[2] * 9) * dt
  }
  /** Visitors circle the pointer. One of them may sit down beside it. */
  private wander(c: Chip, dt: number) {
    const t = this.t
    if (c.perch) { const h: V3 = [this.sx + 15, this.sy - 15, 24], w = 7; for (let j = 0; j < 3; j++) c.v[j] += ((h[j] - c.p[j]) * w * w - c.v[j] * 2 * w) * dt; return }
    const cx = this.sx * 0.25, cy = this.sy * 0.25, rx = 188 * Math.min(1, this.reach / 215), qx = (c.p[0] - cx) / rx, qy = (c.p[1] - cy) / 92, rho = Math.hypot(qx, qy) || 1e-3, way = c.r2 > 0.5 ? -1 : 1
    let tx = -qy * rx * way, ty = qx * 92 * way; const l = Math.hypot(tx, ty) || 1, pull = clamp(1 - rho, -1.2, 1.2) * 330
    tx = (tx / l) * 190 + (qx / rho) * pull + Math.sin(t * 8 + c.r * 40) * 95; ty = (ty / l) * 190 + (qy / rho) * pull + Math.cos(t * 7 + c.r2 * 40) * 95
    const k = 1 - Math.exp(-dt * 5); c.v[0] += (tx - c.v[0]) * k; c.v[1] += (ty - c.v[1]) * k; c.v[2] += ((60 + (qy / rho) * 40 - c.p[2]) * 60 - c.v[2] * 12) * dt
  }
  /** For people who asked for less motion: straight to the end. */
  settle(target: Act) {
    this.target = target; this.take = -1; this.waiting = false; this.inhale = Infinity; this.reset(); this.dust = []; this.waves = []; this.pitch = 0.34; this.vPitch = 0; this.garden.clear(); if (target === 2) { this.garden.reach = this.reach; this.garden.finish(); this.seat = 0; Object.assign(this.body, { p: this.garden.seat(0), f: SIT, u: BACK, s: 0.38 }) } this.rate = this.squeeze = 1; this.slowFor = 0; this.cam = { x: 0, y: 0, zoom: 1, roll: 0 }; this.vc = [0, 0, 0, 0]
    this.fold = target === 1 ? 0.12 : target === 2 ? 0.5 : 0; this.vf = this.thud = this.vt = this.press = this.vp = this.charge = this.tx = this.ty = 0; this.glint = 9
    this.chips.forEach((c, i) => {
      c.m = c.crack = c.glow = c.ruffle = 0; c.lift = c.land = Infinity; c.guest = c.perch = false; c.v = [0, 0, 0]
      c.s = this.body.s
      if (target === 3) { const b = this.ball(i); Object.assign(c, b); c.mode = 'orbit'; c.since = this.t - 9; c.m = 1; c.flap = 0.3 } else { c.home = target ? 1 : 0; c.p = this.spot(i, c.home); c.f = this.body.f; c.u = this.body.u; c.mode = 'home' }
    })
  }
}
