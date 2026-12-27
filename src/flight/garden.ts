import type { V3 } from './sim'
/** Iceland poppies: where each one stands, how far it has grown and opened, how it bends. No drawing in here. */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
const near = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt)
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export type Tone = 'coral' | 'apricot' | 'blush' | 'lemon'
type Seed = { x: number; y: number; z: number; r: number; root: number; face: V3; tone: Tone; wait: number; bud?: true }
export type Plant = Seed & {
  seed: number; /** 0 under the ground, 1 grown */ grow: number; /** 1 hangs its head */ nod: number; open: number
  /** how far the head is pushed, and how fast */ q: [number, number]; vq: [number, number]; load: number; awake: number; /** the husk has fallen */ bare: boolean
  /** worked out every step */ head: V3; axis: V3; foot: V3; size: number
}
const bed: Seed[] = [
  { x: 26, y: 6, z: 40, r: 98, root: 6, face: [-0.12, -0.62, 0.78], tone: 'coral', wait: 0 },
  { x: -196, y: 58, z: 0, r: 82, root: -120, face: [-0.42, -0.62, 0.66], tone: 'blush', wait: 0.16 },
  { x: 232, y: 82, z: -10, r: 80, root: 128, face: [0.45, -0.56, 0.7], tone: 'lemon', wait: 0.26 },
  { x: -82, y: 192, z: 70, r: 70, root: -46, face: [-0.2, -0.5, 0.84], tone: 'apricot', wait: 0.42 },
  { x: 128, y: 206, z: 80, r: 64, root: 64, face: [0.26, -0.55, 0.8], tone: 'blush', wait: 0.36 },
  { x: -104, y: -122, z: -90, r: 62, root: -40, face: [-0.3, -0.75, 0.58], tone: 'lemon', wait: 0.3 },
  { x: 164, y: -96, z: -80, r: 58, root: 70, face: [0.36, -0.7, 0.62], tone: 'coral', wait: 0.5, bud: true },
  { x: -292, y: 186, z: -30, r: 56, root: -190, face: [-0.4, -0.6, 0.7], tone: 'apricot', wait: 0.56, bud: true },
]
export class Garden {
  plants: Plant[]; /** seconds since it began to grow; below zero there is no garden */ age = -1; private going = -1; private t = 0
  /** half the room to the sides, and the way down to the edge of the window */ reach = 700; floor = 420
  constructor() { this.plants = bed.map((b, i) => ({ ...b, seed: i * 1.618, grow: 0, nod: 1, open: 0, q: [0, 0], vq: [0, 0], load: 0, awake: -1, bare: false, head: [0, 0, 0], axis: [0, -1, 0], foot: [0, 0, 0], size: b.r })); this.place() }
  get alive() { return this.age >= 0 }
  get ready() { return this.alive && this.going < 0 && this.plants.every((p) => p.bud || p.open > 0.98) }
  start() { if (!this.alive) for (const p of this.plants) { p.grow = p.open = p.load = 0; p.nod = 1; p.q = [0, 0]; p.vq = [0, 0]; p.awake = -1; p.bare = false } this.age = 0; this.going = -1; this.place() }
  leave() { if (this.alive && this.going < 0) this.going = 0 }
  finish() { this.age = 9; this.going = -1; for (const p of this.plants) { p.grow = 1; p.nod = p.bud ? 0.82 : 0; p.open = p.bud ? 0.1 : 1; p.q = [0, 0]; p.vq = [0, 0]; p.load = 0; p.bare = !p.bud } this.place() }
  clear() { this.age = this.going = -1 }
  /** Buds open when they are pointed at. */
  wake(i: number) { const p = this.plants[i]; if (p.bud && p.awake < 0) p.awake = 0 }
  push(i: number, x: number, y: number) { this.plants[i].vq[0] += x; this.plants[i].vq[1] += y }
  /** Which flower is at x, y on the page. */
  at(x: number, y: number) { let best = -1, d = 1; this.plants.forEach((p, i) => { const k = 900 / (900 - p.head[2]), e = Math.hypot(x - p.head[0] * k, y - (p.head[1] + p.axis[1] * p.size * 0.3) * k) / (p.size * k * 1.05); if (e < d && p.grow > 0.9) { d = e; best = i } }); return best }
  /** Where a butterfly sits on flower i. */
  seat(i: number): V3 { const { head, axis, size } = this.plants[i]; return [head[0] + axis[0] * size * 0.42 + size * 0.16, head[1] + axis[1] * size * 0.42 - size * 0.4, head[2] + axis[2] * size * 0.5 + 14] }
  step(dt: number, wind: { x: number; y: number; vx: number; vy: number } | null) {
    if (!this.alive) return; this.t += dt; this.age += dt; if (this.going >= 0) this.going += dt; const t = this.t
    this.plants.forEach((p) => {
      const a = this.age - p.wait, out = this.going >= 0; if (p.awake >= 0) p.awake += dt
      let grow = soft(a / 1.55) ** 0.85, nod = 1 - soft((a - 0.85) / 1), open = soft((a - 1.2) / 1.7)
      if (p.bud) { const w = p.awake < 0 ? 0 : p.awake; nod = 1 - 0.18 * soft((a - 1) / 1) - 0.82 * soft(w / 0.9); open = 0.1 * soft((a - 1) / 1) + 0.9 * soft((w - 0.45) / 1.5) }
      if (out) { const g = this.going - p.wait * 0.45; grow *= 1 - soft((g - 0.12) / 1.05); open *= 1 - 0.62 * soft(g / 0.7) }
      p.grow = near(p.grow, grow, 16, dt); p.nod = near(p.nod, clamp(nod), 12, dt); p.open = near(p.open, open, 12, dt)
      if (p.open > 0.5) p.bare = true
      // a slow breath of wind, the hand passing by, and whoever is sitting on it
      let fx = Math.sin(t * 0.9 + p.seed * 1.3) * 46 + Math.sin(t * 1.7 + p.seed * 3.1) * 22, fy = Math.sin(t * 1.2 + p.seed * 2) * 14 + p.load * 330
      if (wind) { const d = Math.hypot(wind.x - p.head[0], wind.y - p.head[1]), k = Math.exp(-((d / (p.size * 1.5)) ** 2)); fx += clamp(wind.vx, -1400, 1400) * 1.15 * k; fy += clamp(wind.vy, -1400, 1400) * 0.7 * k }
      const f = [fx, fy]; for (const j of [0, 1] as const) { p.vq[j] += (f[j] - p.q[j] * 24 - p.vq[j] * 3.6) * dt; p.q[j] = clamp(p.q[j] + p.vq[j] * dt, -70, 70) }
    })
    this.place(); if (this.going > 0.6 && this.plants.every((p) => p.grow < 0.004)) this.clear()
  }
  private place() {
    const w = Math.min(1, this.reach / 400), s = 0.72 + 0.28 * w
    for (const p of this.plants) {
      p.size = p.r * s * (0.8 + 0.2 * p.grow); const below = this.floor + 130, hang = p.nod * p.size * 0.5
      p.foot = [p.root * w, below + 40, p.z - 30]
      p.head = [(p.x * p.grow + p.root * (1 - p.grow)) * w + p.q[0], p.y * s + (below - p.y * s) * (1 - p.grow) + hang + p.q[1], p.z + Math.abs(p.q[0]) * -0.1]
      const side = p.face[0] < 0 ? -1 : 1, k = soft(p.nod), up: V3 = [p.face[0] + p.q[0] * 0.011, p.face[1] + p.q[1] * 0.006, p.face[2] + p.q[1] * 0.007]
      // from hanging down, over the side, to facing us
      const th = k * 2.6, e1 = unit([up[0] * 0.5, -1, 0.1]), e2: V3 = [side, 0, 0.25], hangs: V3 = [e1[0] * Math.cos(th) + e2[0] * Math.sin(th), e1[1] * Math.cos(th), e1[2] * Math.cos(th) + e2[2] * Math.sin(th)]
      const m = soft(p.nod * 2.2); p.axis = unit([up[0] + (hangs[0] - up[0]) * m, up[1] + (hangs[1] - up[1]) * m, up[2] + (hangs[2] - up[2]) * m])
    }
  }
}
