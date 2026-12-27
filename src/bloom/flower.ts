import { FRAG, VERT } from './shader'
import { SPECIES, type Species } from './species'

export const MAX = 12
const TAU = Math.PI * 2
type V3 = [number, number, number]

class Spring {
  v = 0
  t: number
  constructor(public x: number, public k = 210, public c = 21) { this.t = x }
  step(dt: number) { this.v += ((this.t - this.x) * this.k - this.v * this.c) * dt; this.x += this.v * dt }
  set(x: number) { this.x = this.t = x; this.v = 0 }
  get still() { return Math.abs(this.v) < 0.002 && Math.abs(this.t - this.x) < 0.0008 }
}

type Petal = {
  ang: Spring; len: Spring; open: Spring; seed: number
  deep: V3; mid: V3; tip: V3; goal: Species; colorAt: number
  fall: null | { x: number; y: number; vx: number; vy: number; spin: number; a: number; wait: number }
}
type Dust = { x: number; y: number; vx: number; vy: number; s: number; life: number; max: number }

const lerp3 = (a: V3, b: V3, k: number) => { for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k }
const far = (a: V3, b: V3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 0.006
/** Petals stay just wide enough to overlap, whatever the count. */
const widthFor = (n: number) => Math.min(0.43, Math.max(0.15, 0.68 * Math.sin(Math.PI / Math.max(n, 3))))

/**
 * The flower: a small spring simulation drawn by one fragment shader.
 * It sleeps when nothing moves, so an idle card costs nothing.
 */
export class Flower {
  static VIEW = 1.36
  petals: Petal[]
  count: number
  species: Species
  private width: Spring
  private rot = new Spring(0, 130, 15)
  private glow = new Spring(0.2, 60, 11)
  private sat = new Spring(1, 90, 19)
  private core = new Spring(1, 260, 17)
  private droop = new Spring(0, 70, 11)
  private press = new Spring(1, 420, 26)
  private ptr = [new Spring(0, 120, 20), new Spring(0, 120, 20), new Spring(0, 90, 19)]
  private coreCol: V3; private pollen: V3
  private dust: Dust[] = []
  private held = false
  private progress: number | null = null
  private breathing = false
  private raf = 0
  private last = 0
  private clock = 0
  private gl: WebGLRenderingContext | null
  private u: Record<string, WebGLUniformLocation | null> = {}
  private timers = new Set<number>()

  constructor(private canvas: HTMLCanvasElement, count: number, species: Species, private calm: boolean) {
    this.count = count
    this.species = species
    const s = SPECIES[species].gl
    this.coreCol = [...s.core]; this.pollen = [...s.pollen]
    this.width = new Spring(widthFor(count), 170, 20)
    this.petals = Array.from({ length: MAX }, (_, i) => ({
      ang: new Spring(i < count ? (i * TAU) / count : TAU, 150, 17),
      len: new Spring(0, 190, 17),
      open: new Spring(1, 120, 15),
      seed: (i * 0.618) % 1,
      deep: [...s.deep], mid: [...s.mid], tip: [...s.tip], goal: species, colorAt: 0, fall: null,
    }))
    this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (this.gl) this.compile(this.gl)
  }

  private compile(gl: WebGLRenderingContext) {
    const prog = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src); gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh))
      gl.attachShader(prog, sh)
    }
    gl.linkProgram(prog); gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a')
    const at = gl.getAttribLocation(prog, 'a')
    gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    for (const n of ['uPx', 'uView', 'uW', 'uGlow', 'uSat', 'uCore', 'uShade', 'uP', 'uO', 'uA', 'uB', 'uC', 'uK0', 'uK1', 'uPtr', 'uD'])
      this.u[n] = gl.getUniformLocation(prog, n)
  }

  private later(ms: number, fn: () => void) {
    const id = window.setTimeout(() => { this.timers.delete(id); fn(); this.wake() }, ms)
    this.timers.add(id)
  }
  private clearTimers() { this.timers.forEach(clearTimeout); this.timers.clear() }

  /* ---- commands ---- */

  sprout() {
    this.clearTimers()
    this.progress = null
    this.core.set(0.2); this.core.t = 1
    this.glow.t = 0.2; this.sat.t = 1; this.droop.t = 0; this.breathing = false
    this.petals.forEach((p, i) => {
      p.fall = null
      p.len.set(0); p.open.set(this.calm ? 1 : 0.25)
      p.ang.set(i < this.count ? (i * TAU) / this.count : TAU)
      if (i < this.count) this.later(this.calm ? 0 : 60 + i * 42, () => { p.len.t = 1; p.open.t = 1 })
    })
    this.width.set(widthFor(this.count))
    this.wake()
  }

  setCount(n: number) {
    if (n === this.count) return
    const old = this.count
    this.count = n
    this.width.t = widthFor(n)
    this.petals.forEach((p, i) => {
      if (p.fall) return
      p.ang.t = i < n ? (i * TAU) / n : TAU
      if (i < n && i >= old) {
        // a new petal slides out from under its neighbour
        if (p.len.x < 0.05) { p.ang.set(((old - 0.4) * TAU) / old); p.ang.t = (i * TAU) / n; p.len.set(0.3) }
        p.open.set(1)
      }
      p.len.t = i < n ? 1 : 0
    })
    this.glow.v += 0.8; this.core.v += 2.4
    this.wake()
  }

  setSpecies(s: Species) {
    if (s === this.species) return
    this.species = s
    this.petals.forEach((p, i) => { p.goal = s; p.colorAt = this.clock + (this.calm ? 0 : i * 0.045) })
    // each petal gives a small nod as the colour reaches it
    if (!this.calm) this.petals.slice(0, this.count).forEach((p, i) => this.later(i * 45, () => { p.len.v += 1.5 }))
    this.wake()
  }

  /** null = fully open; otherwise the number of petals open so far, fractional. */
  setProgress(v: number | null) {
    const prev = this.progress
    this.progress = v
    this.breathing = v !== null && !this.calm
    if (v === null) { this.petals.forEach((p) => { p.open.t = 1 }); this.glow.t = 0.2 }
    else {
      this.glow.t = 0.16 + 0.22 * (v / this.count)
      for (let i = 0; i < this.count; i++) {
        const o = Math.min(1, Math.max(0, v - i))
        this.petals[i].open.t = o < 1 ? o * o * (3 - 2 * o) * 0.92 : 1
        if (prev !== null && Math.floor(prev) === i && v >= i + 1) this.pop(i)
      }
    }
    this.wake()
  }
  private pop(i: number) { this.petals[i].len.v += 2.2; this.petals[i].open.v += 1.4; this.glow.v += 3.4; this.core.v += 2 }

  /** Close into a bud, one petal after another, before a session begins. */
  close(done: () => void) {
    for (let i = 0; i < this.count; i++) this.later(this.calm ? 0 : i * 28, () => { this.petals[i].open.t = 0 })
    this.glow.t = 0.12
    this.later(this.calm ? 0 : 320 + this.count * 28, done)
    this.wake()
  }

  setPaused(on: boolean) {
    this.sat.t = on ? 0.38 : 1; this.droop.t = on ? 1 : 0
    this.breathing = !on && this.progress !== null && !this.calm
    if (!on) this.glow.v += 2
    this.wake()
  }

  finish() {
    this.progress = null; this.breathing = false
    this.sat.t = 1; this.droop.t = 0
    this.glow.t = 0.42; this.glow.v += 5; this.core.v += 5
    for (let i = 0; i < this.count; i++) {
      this.petals[i].open.t = 1
      if (!this.calm) this.later(i * 32, () => { this.petals[i].len.v += 2.6 })
    }
    if (!this.calm) this.scatter()
    this.wake()
  }
  private scatter() {
    this.dust = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * TAU + Math.random() * 0.4, v = 0.9 + Math.random() * 0.8
      return { x: Math.sin(a) * 0.12, y: Math.cos(a) * 0.12, vx: Math.sin(a) * v, vy: Math.cos(a) * v + 0.35, s: 0.009 + Math.random() * 0.011, life: 0, max: 1.1 + Math.random() * 0.7 }
    })
  }

  /** Let go of petals from `keep` upward. */
  drop(keep: number) {
    for (let i = keep; i < this.count; i++) {
      const p = this.petals[i], a = p.ang.x + this.rot.x
      p.fall = { x: 0, y: 0, vx: Math.sin(a) * 0.25, vy: 0.12 + Math.cos(a) * 0.1, spin: (i % 2 ? 1 : -1) * (0.5 + (i % 3) * 0.3), a: 1, wait: (i - keep) * 0.045 }
    }
    this.wake()
  }

  vanish() {
    this.clearTimers()
    this.petals.forEach((p) => { p.len.set(0); p.fall = null })
    this.core.set(0); this.glow.set(0); this.dust = []; this.draw()
  }

  grab() { this.held = true; this.press.t = 0.965; this.wake() }
  turn(rad: number) { this.rot.x = this.rot.t = rad; this.rot.v = 0; this.wake() }
  letGo(velocity: number) {
    this.held = false; this.press.t = 1
    // The flower repeats every 1/n turn, so settle to the nearest repeat instead of unwinding.
    const unit = TAU / this.count, k = Math.round(this.rot.x / unit)
    if (k) {
      const n = this.count, live = this.petals.slice(0, n)
      const next = live.map((_, i) => live[(((i - k) % n) + n) % n])
      next.forEach((p, i) => {
        const goal = (i * TAU) / n
        const err = p.ang.x - p.ang.t
        p.ang.x = goal + err; p.ang.t = goal
        this.petals[i] = p
      })
      this.rot.x -= k * unit
    }
    this.rot.t = 0; this.rot.v = Math.max(-9, Math.min(9, velocity))
    this.wake()
  }
  pointer(x: number, y: number, on: boolean) {
    if (this.calm) return
    if (on) {
      if (this.ptr[2].x < 0.02) { this.ptr[0].set(x); this.ptr[1].set(y) }
      this.ptr[0].t = x; this.ptr[1].t = y
    }
    this.ptr[2].t = on ? 1 : 0
    this.wake()
  }

  /* ---- loop ---- */

  wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame) } }
  destroy() { cancelAnimationFrame(this.raf); this.raf = 0; this.clearTimers() }
  resize() { this.draw() }

  private frame = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now; this.clock += dt
    const steps = Math.max(1, Math.ceil(dt / 0.005))
    let moving = this.held || this.breathing || this.dust.length > 0
    const globals = [this.width, this.rot, this.glow, this.sat, this.core, this.droop, this.press, ...this.ptr]
    for (let s = 0; s < steps; s++) {
      const h = dt / steps
      for (const g of globals) if (!(this.held && g === this.rot)) g.step(h)
      for (const p of this.petals) { p.ang.step(h); p.len.step(h); p.open.step(h) }
    }
    if (globals.some((g) => !g.still)) moving = true
    for (const p of this.petals) {
      if (!p.ang.still || !p.len.still || !p.open.still) moving = true
      const s = SPECIES[p.goal].gl
      if (far(p.mid, s.mid) || far(p.tip, s.tip) || far(p.deep, s.deep)) {
        moving = true
        if (this.clock >= p.colorAt) { const k = 1 - Math.exp(-dt * 13); lerp3(p.deep, s.deep, k); lerp3(p.mid, s.mid, k); lerp3(p.tip, s.tip, k) }
      }
      const f = p.fall
      if (f) {
        moving = true
        if ((f.wait -= dt) < 0) {
          f.vy -= 2.1 * dt; f.x += (f.vx + Math.sin(this.clock * 7 + p.seed * 9) * 0.22) * dt; f.y += f.vy * dt
          p.ang.x += f.spin * dt; p.ang.t = p.ang.x
          f.a -= dt * 1.5
          if (f.a <= 0) { p.fall = null; p.len.set(0); p.ang.set(TAU) }
        }
      }
    }
    const s = SPECIES[this.species].gl, k = 1 - Math.exp(-dt * 9)
    if (far(this.coreCol, s.core) || far(this.pollen, s.pollen)) moving = true
    lerp3(this.coreCol, s.core, k); lerp3(this.pollen, s.pollen, k)
    this.dust = this.dust.filter((d) => {
      d.life += dt; const drag = Math.exp(-dt * 2.3)
      d.vx *= drag; d.vy = d.vy * drag - 0.5 * dt
      d.x += d.vx * dt; d.y += d.vy * dt
      return d.life < d.max
    })
    this.draw()
    this.raf = moving ? requestAnimationFrame(this.frame) : 0
  }

  private draw() {
    const breath = this.breathing ? Math.sin(this.clock * 1.7) * 0.012 : 0
    const P = new Float32Array(48), O = new Float32Array(36)
    const [px, py, pz] = this.ptr.map((s) => s.x)
    const pr = Math.hypot(px, py) || 1
    this.petals.forEach((p, i) => {
      const a = p.ang.x + this.rot.x
      const reach = pz * 0.055 * Math.max(0, (Math.sin(a) * px + Math.cos(a) * py) / pr) ** 3 * Math.min(1, pr * 2)
      P.set([
        a + Math.sin(a) * 0.17 * this.droop.x,
        Math.max(0, p.len.x * this.press.x * (1 + breath * (1 + p.seed) + reach - 0.05 * this.droop.x)),
        Math.min(1.12, Math.max(0, p.open.x)), p.fall ? Math.max(0, p.fall.a) : 1,
      ], i * 4)
      O.set([p.fall?.x ?? 0, p.fall?.y ?? 0, p.seed], i * 3)
    })
    const D = new Float32Array(56)
    this.dust.forEach((d, i) => D.set([d.x, d.y, d.s, Math.min(1, (d.max - d.life) * 3)], i * 4))
    this.paint(this.canvas.width, Flower.VIEW, P, O, D, {
      w: this.width.x, glow: Math.max(0, this.glow.x), sat: this.sat.x, core: Math.max(0, this.core.x * this.press.x), shade: Math.min(1, Math.max(0, this.petals[0].len.x)),
      ptr: [px, py, Math.max(0, pz)], k0: this.coreCol, k1: this.pollen,
      deep: this.petals.flatMap((p) => p.deep), mid: this.petals.flatMap((p) => p.mid), tip: this.petals.flatMap((p) => p.tip),
    })
  }

  private paint(size: number, view: number, P: Float32Array, O: Float32Array, D: Float32Array, g: {
    w: number; glow: number; sat: number; core: number; shade: number; ptr: number[]; k0: V3; k1: V3; deep: number[]; mid: number[]; tip: number[]
  }) {
    const { gl, u } = this
    if (!gl) return this.paintFlat(size, view, P, O, g)
    gl.viewport(0, 0, size, size)
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(u.uPx, size); gl.uniform1f(u.uView, view); gl.uniform1f(u.uW, g.w)
    gl.uniform1f(u.uGlow, g.glow); gl.uniform1f(u.uSat, g.sat); gl.uniform1f(u.uCore, g.core); gl.uniform1f(u.uShade, g.shade)
    gl.uniform4fv(u.uP, P); gl.uniform3fv(u.uO, O); gl.uniform4fv(u.uD, D)
    gl.uniform3fv(u.uA, g.deep); gl.uniform3fv(u.uB, g.mid); gl.uniform3fv(u.uC, g.tip)
    gl.uniform3fv(u.uK0, g.k0); gl.uniform3fv(u.uK1, g.k1); gl.uniform3fv(u.uPtr, g.ptr)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** Plain 2D drawing for browsers without WebGL. */
  private paintFlat(size: number, view: number, P: Float32Array, O: Float32Array, g: { w: number; core: number; mid: number[]; k0: V3 }) {
    const c = this.canvas.getContext('2d')
    if (!c) return
    const k = size / 2 / view, css = (a: ArrayLike<number>, i = 0) => `rgb(${[0, 1, 2].map((j) => Math.round(a[i + j] * 255)).join()})`
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size)
    for (let i = 0; i < MAX; i++) {
      const [a, len, open, alpha] = P.subarray(i * 4, i * 4 + 4), L = 0.92 * len * (0.46 + 0.54 * open) * k
      if (len < 0.02) continue
      c.setTransform(1, 0, 0, 1, size / 2 + O[i * 3] * k, size / 2 - O[i * 3 + 1] * k); c.rotate(a)
      c.globalAlpha = 0.86 * alpha; c.fillStyle = css(g.mid, i * 3)
      c.beginPath(); c.ellipse(0, -L * 0.55, g.w * (0.36 + 0.64 * open) * k, L * 0.45, 0, 0, TAU); c.fill()
    }
    c.setTransform(1, 0, 0, 1, size / 2, size / 2); c.globalAlpha = 1; c.fillStyle = css(g.k0)
    c.beginPath(); c.arc(0, 0, 0.135 * g.core * k, 0, TAU); c.fill()
  }

  /** A settled flower on its own canvas, for the week and for the flight. */
  still(species: Species, n: number, size: number): HTMLCanvasElement {
    const s = SPECIES[species].gl, P = new Float32Array(48), O = new Float32Array(36)
    const px = Math.min(size, this.canvas.width)
    for (let i = 0; i < n; i++) { P.set([(i * TAU) / n, 1, 1, 1], i * 4); O[i * 3 + 2] = (i * 0.618) % 1 }
    const rep = (c: V3) => Array.from({ length: MAX }, () => c).flat()
    this.paint(px, 1, P, O, new Float32Array(56), {
      w: widthFor(n), glow: 0, sat: 1, core: 1, shade: 0, ptr: [0, 0, 0], k0: s.core, k1: s.pollen, deep: rep(s.deep), mid: rep(s.mid), tip: rep(s.tip),
    })
    const out = document.createElement('canvas')
    out.width = out.height = px
    const y = this.gl ? this.canvas.height - px : 0
    out.getContext('2d')!.drawImage(this.canvas, 0, y, px, px, 0, 0, px, px)
    this.draw()
    return out
  }
}
