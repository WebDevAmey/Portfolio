import { random, type XY } from './cells'
/** Where every chip is and what it is doing. No drawing in here. */
export type Mode = 'home' | 'fly' | 'land'
export type Chip = { x: number; y: number; z: number; vx: number; vy: number; vz: number; /** heading */ a: number; /** 0 chip, 1 butterfly */ m: number; crack: number; glow: number; flap: number; home: 0 | 1; mode: Mode; lift: number; land: number; since: number; guest: boolean; r: number; r2: number }
export const LIFT = [5, 9] as const // resting height of the slab and of the big butterfly
export const SLAB = { w: 150, h: 46 }
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const near = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt)
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

export class Swarm {
  chips: Chip[]; t = 0; target: 0 | 1 = 0
  /** wing fold of the big butterfly, how far the slab is pressed, a light running across after landing */
  fold = 0; vf = 0; press = 0; vp = 0; glint = 9; thud = 0; vt = 0
  over = false; down = false; held = 0; mx = 0; my = 0; sx = 0; sy = 0
  /** half the room there is sideways */
  reach = 400
  private next = 0; private flapAt = -9
  constructor(public homes: [XY[], XY[]]) {
    const rnd = random(7)
    this.chips = homes[0].map(([x, y]) => ({ x, y, z: LIFT[0], vx: 0, vy: 0, vz: 0, a: 0, m: 0, crack: 0, glow: 0, flap: 0, home: 0, mode: 'home', lift: Infinity, land: Infinity, since: 0, guest: false, r: rnd(), r2: rnd() }))
  }
  /** The place a chip belongs, folded with the wing it is part of. */
  spot(i: number, home: 0 | 1): [number, number, number] {
    const [x, y] = this.homes[home][i]
    return home ? [x * Math.cos(this.fold), y, LIFT[1] + Math.abs(x) * Math.sin(this.fold)] : [x, y, LIFT[0]]
  }
  get whole() { return this.chips.every((c) => c.mode === 'home' && c.lift === Infinity && c.crack < 0.004 && c.home === this.target) }
  get busy() { return !this.whole || this.over || this.down || this.target === 1 || this.glint < 1.2 || Math.abs(this.press) + Math.abs(this.vp) + Math.abs(this.thud) + Math.abs(this.vt) > 0.002 || this.chips.some((c) => c.glow > 0.004) }

  /** Break it, starting at x, y, and land as the other thing. Safe at any moment. */
  toggle(x = 0, y = 0) {
    this.target = this.target ? 0 : 1
    this.chips.forEach((c, i) => {
      const [hx, hy] = this.homes[this.target][i], out = Math.hypot(hx / (this.target ? 170 : 150), hy / 170)
      c.guest = false
      if (c.mode === 'home') c.lift = this.t + 0.07 + Math.hypot(c.x - x, c.y - y) / 780 + c.r * 0.035
      else if (c.mode === 'land') { c.mode = 'fly'; c.since = this.t }
      c.land = this.t + 1.02 + out * 0.4 + c.r2 * 0.08 // the middle first, the tips last
    })
  }
  enter() {
    this.over = true
    if (this.target) { this.flapAt = this.t; return }
    this.next = this.t + 0.06
  }
  leave() { this.over = false; this.down = false; this.chips.forEach((c) => { if (c.guest && c.mode === 'fly') c.land = Math.min(c.land, this.t + 0.1 + c.r * 0.25) }) }
  /** A chip from the rim goes for a short flight round the cursor. */
  private peel() {
    const rim = this.chips.map((c, i) => ({ c, p: this.homes[0][i] })).filter(({ c, p }) => c.mode === 'home' && c.lift === Infinity && (Math.abs(p[1]) > 24 || Math.abs(p[0]) > 132) && Math.hypot(p[0] - this.mx, p[1] - this.my) > 48)
    const out = this.chips.filter((c) => c.guest)
    if (!rim.length || out.length >= 3) return
    const far = (q: { p: XY }) => Math.min(170, ...out.map((o) => Math.hypot(o.x - q.p[0], o.y - q.p[1]))) + Math.random() * 60
    const { c } = rim.map((q) => ({ ...q, s: far(q) })).sort((a, b) => b.s - a.s)[0]
    c.guest = true; c.lift = this.t + 0.12; c.land = this.t + 1.7 + Math.random() * 0.9
  }

  step(dt: number) {
    for (let n = Math.max(1, Math.ceil(dt / 0.006)), i = 0; i < n; i++) this.tick(dt / n)
  }
  private tick(dt: number) {
    this.t += dt; const t = this.t
    this.sx = near(this.sx, this.mx, 22, dt); this.sy = near(this.sy, this.my, 22, dt)
    const atHome = this.chips.filter((c) => c.mode === 'home').length / this.chips.length
    this.held = this.down ? this.held + dt : 0
    // soft body: hovering rests a finger on it, pressing pushes in, letting go wobbles
    const push = this.target === 0 && this.over ? (this.down ? 1 + Math.min(0.35, this.held * 0.5) : 0.34) : 0
    this.vp += ((push - this.press) * 520 - this.vp * 19) * dt; this.press += this.vp * dt
    this.vt += (-this.thud * 420 - this.vt * 17) * dt; this.thud += this.vt * dt
    const beat = t - this.flapAt, breathe = 0.16 + 0.13 * Math.sin(t * 1.7)
    const wing = this.target && atHome === 1 ? (this.down ? 0.95 : breathe + (this.over ? 0.12 : 0) + (beat < 0.62 ? Math.sin((beat / 0.62) * Math.PI * 2) ** 2 * 0.75 : 0)) : 0
    this.vf += ((wing - this.fold) * 260 - this.vf * 27) * dt; this.fold += this.vf * dt
    this.glint += dt
    if (this.over && !this.down && this.target === 0 && t > this.next && atHome > 0.93) { this.peel(); this.next = t + (this.chips.filter((c) => c.guest).length < 3 ? 0.13 : 0.9) }

    let landed = false
    this.chips.forEach((c, i) => {
      if (c.mode === 'home') {
        const s = this.spot(i, c.home); [c.x, c.y, c.z] = s; c.vx = c.vy = c.vz = 0
        // holding it down spreads cracks before it goes
        const strain = this.down && this.held > 0.12 ? clamp(1 - (Math.hypot(c.x - this.sx, c.y - this.sy) - this.held * 150) / 40) * 0.55 : 0
        const due = c.lift - t
        c.crack = near(c.crack, due < 0.1 ? 1 : strain, due < 0.1 ? 34 : 13, dt); c.m = near(c.m, 0, 24, dt); c.a = near(c.a, 0, 24, dt)
        if (due <= 0) {
          c.mode = 'fly'; c.lift = Infinity; c.since = t
          const l = Math.hypot(c.x, c.y * 2) || 1, kick = c.guest ? 150 : 90 + c.r * 90
          c.vx = (c.x / l) * kick; c.vy = ((c.y * 2) / l) * kick; c.vz = 150
        }
      } else {
        const age = t - c.since
        if (c.mode === 'fly') {
          const ring = 0.5 + c.r * 0.62, side = Math.min(1, this.reach / 215)
          const cx = c.guest ? this.sx * 0.25 : 0, cy = c.guest ? this.sy * 0.25 : -4, rx = c.guest ? 188 * side : 142 * ring * side, ry = c.guest ? 92 : 122 * ring
          const qx = (c.x - cx) / rx, qy = (c.y - cy) / ry, rho = Math.hypot(qx, qy) || 1e-3, spin = c.guest && c.r2 > 0.5 ? -1 : 1
          let tx = -qy * rx * spin, ty = qx * ry * spin; const tl = Math.hypot(tx, ty) || 1
          const speed = c.guest ? 190 : 330 + c.r2 * 110, pull = clamp(1 - rho, -1.2, 1.2) * (c.guest ? 330 : 620)
          tx = (tx / tl) * speed + (qx / rho) * pull; ty = (ty / tl) * speed + (qy / rho) * pull
          // butterflies never fly straight
          const wob = c.guest ? 95 : 70; tx += Math.sin(t * 8 + c.r * 40) * wob; ty += Math.cos(t * 7 + c.r2 * 40) * wob
          if (!c.guest && this.over) { const dx = c.x - this.sx, dy = c.y - this.sy, d = Math.hypot(dx, dy) || 1, f = clamp(1 - d / 85) * 420; tx += (dx / d) * f; ty += (dy / d) * f }
          const k = 1 - Math.exp(-dt * (c.guest ? 5 : 10)); c.vx += (tx - c.vx) * k; c.vy += (ty - c.vy) * k
          c.vz += (((c.guest ? 34 : 40 + 34 * Math.sin(t * 3 + c.r * 9)) - c.z) * 60 - c.vz * 12) * dt
          c.m = near(c.m, 1, 13, dt)
          if (c.m > 0.97) c.home = this.target // only while no trace of the old chip is showing
          if (t >= c.land && c.home === this.target) { c.mode = 'land'; c.since = t }
        } else {
          const [hx, hy, hz] = this.spot(i, c.home), w = 6 + 15 * clamp(age / 0.42) ** 1.5
          c.vx += ((hx - c.x) * w * w - c.vx * 2 * w) * dt; c.vy += ((hy - c.y) * w * w - c.vy * 2 * w) * dt; c.vz += ((hz - c.z) * w * w - c.vz * 2 * w) * dt
          const d = Math.hypot(hx - c.x, hy - c.y), close = d < 20 && age > 0.14
          c.m = near(c.m, close ? 0 : 1, close ? 20 : 13, dt); c.crack = 1
          if (d < 0.5 && c.m < 0.03) { c.mode = 'home'; c.guest = false; c.land = Infinity; c.glow = 1; this.vt += 0.9 / 12; landed = true }
        }
        c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt
        const v = Math.hypot(c.vx, c.vy), way = c.m > 0.5 && v > 25 ? Math.atan2(c.vy, c.vx) + Math.PI / 2 : 0
        c.a += turn(c.a, way) * (1 - Math.exp(-dt * (way ? 11 : 20)))
        const rate = c.guest ? 21 : 27; c.flap = (0.42 + 0.72 * Math.sin(t * rate + c.r * 30)) * clamp(age * 9)
      }
      c.glow = near(c.glow, 0, 5.5, dt)
    })
    if (landed && this.chips.every((c) => c.mode === 'home') && this.chips.filter((c) => c.glow > 0.05).length > 6) { this.glint = 0; this.vt += 1.1 }
  }
  /** For people who asked for less motion: straight to the end. */
  settle(target: 0 | 1) {
    this.target = target; this.fold = this.vf = this.thud = this.vt = this.press = this.vp = 0
    this.chips.forEach((c, i) => { c.home = target; [c.x, c.y, c.z] = this.spot(i, target); c.mode = 'home'; c.lift = c.land = Infinity; c.m = c.a = c.crack = c.glow = 0; c.guest = false })
  }
}
