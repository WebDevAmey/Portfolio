import { ends, lay, link, whereabouts, type Hold, type Line, type Placed } from './path'
import { renderer, type Look } from './render'
import { offstage } from './shapes'

/** One stop on the page. `stage` is the box it is drawn in, `hold` is the scroll range in which it stays finished. A `live` line is worked out again every frame. */
export type Scene = { id: string; stage: HTMLElement; section: HTMLElement; line: (w: number, h: number) => Line; hold: (top: number, h: number, vh: number) => Hold; live?: boolean }
export type Silk = [number, number, number]
type Hooks = { move: (pos: number, vh: number) => void; frame: (dt: number) => boolean; pluck: (at: number, force: number) => void; unravel: () => void }

const N = 640, FINE = 4, STEP = 1 / 240, PAD = 160, STIFF = 78, DRAG = 6.2, TENSION = 11000
const calm = matchMedia('(prefers-reduced-motion: reduce)')

export class Thread {
  pos = 0
  vh = innerHeight
  private R: ReturnType<typeof renderer>
  private scenes: Scene[] = []
  private lines: (Line | null)[] = []
  private holds: Hold[] = []
  private size: [number, number] = [innerWidth, innerHeight]
  private ratio = 0
  private home = new Float32Array(N * 2) // where each point belongs right now
  private d = new Float32Array(N * 2) // how far it has been pulled from there
  private v = new Float32Array(N * 2)
  private m = new Float32Array(N * 2) // how far it still has to glide from its last drawing
  private mv = new Float32Array(N * 2)
  private debt = 0
  private len = 1
  private intro = 0
  private started = 0
  private raf = 0
  private last = 0
  private scroll = -1
  private held = -1
  private pull = { on: false, x: 0, y: 0, gone: 0 }
  private mouse = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, t: 0, in: false }
  private rung = 0
  private dir = { x: 1, y: 0 }
  private dye = 0
  private was: Silk
  private now: Silk
  private slide = 0
  private quiet = 0
  private off = new AbortController()

  constructor(private canvas: HTMLCanvasElement, silk: Silk, private hooks: Hooks) {
    this.was = this.now = silk
    this.R = renderer(canvas, N * FINE)
  }
  get ok() { return !!this.R }
  get radius() { return this.size[0] < 860 ? 2.3 : 2.9 }
  /** True once the opening drawing has been written. */
  get written() { return this.intro >= 1 }
  get needle() { return this.radius * 17 }

  start() {
    const on = { signal: this.off.signal }
    addEventListener('scroll', this.wake, { ...on, passive: true })
    addEventListener('resize', () => this.layout(), on)
    addEventListener('pointermove', this.moved, on); addEventListener('pointerdown', this.pressed, on)
    addEventListener('pointerup', this.dropped, on); addEventListener('pointercancel', this.dropped, on); addEventListener('blur', this.dropped, on)
    addEventListener('touchstart', (e) => { if (this.touchable(e.target) && this.reachable(e.touches[0].clientX, e.touches[0].clientY) >= 0 && e.cancelable) e.preventDefault() }, { ...on, passive: false })
    document.addEventListener('visibilitychange', () => { this.last = 0; this.wake() }, on)
    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault(), on)
    this.canvas.addEventListener('webglcontextrestored', () => { this.R = renderer(this.canvas, N * FINE); this.ratio = 0; this.layout() }, on)
    const seen = new ResizeObserver(() => this.layout()); seen.observe(document.body); this.off.signal.addEventListener('abort', () => seen.disconnect())
    if (calm.matches) this.intro = 1
  }
  /** Moves the thread to a new page. It keeps flying from wherever it was. */
  visit(scenes: Scene[]) {
    if (this.pull.gone || this.pull.on) this.pull = { on: false, x: 0, y: 0, gone: 0 }
    const before = this.home.slice(), fresh = !this.scenes.length || this.intro < 0.02; this.scenes = scenes; this.lines = []; this.held = -1; this.layout(); this.pos = this.target()
    if (!fresh) { this.intro = 1; this.glide(before) }
  }
  /** Keeps what is on screen where it is, then lets it settle onto the new drawing with no jump in place or speed. */
  private glide(before: Float32Array) {
    if (calm.matches) return
    this.base(); for (let k = 0; k < N * 2; k++) this.m[k] = before[k] - this.home[k]
    for (let k = 0; k < N * 2; k++) this.home[k] += this.m[k]; this.wake()
  }
  private settle(dt: number) {
    const { m, mv } = this; let far = 0
    // The needle leads and the tail follows, so a change of drawing reads as one pull through the thread.
    for (let i = 0; i < N; i++) { const w = 7 + 5 * (i / N), e = Math.exp(-w * dt); for (let j = i * 2; j < i * 2 + 2; j++) { const a = mv[j] + w * m[j]; m[j] = (m[j] + a * dt) * e; mv[j] = (mv[j] - w * a * dt) * e; const q = Math.abs(m[j]) + Math.abs(mv[j]) * 0.05; if (q > far) far = q } }
    if (far < 0.03) { m.fill(0); mv.fill(0) } return far > 0.03
  }
  stop() { this.off.abort(); cancelAnimationFrame(this.raf) }

  layout() {
    if (!this.scenes.length) return
    const size: [number, number] = [document.documentElement.clientWidth, this.canvas.clientHeight || innerHeight + PAD * 2], ratio = Math.min(2, devicePixelRatio || 1); this.vh = innerHeight
    // Resizing wipes the canvas, so only do it when the window really changed, not every time a row opens.
    if (this.ratio !== ratio || size[0] !== this.size[0] || size[1] !== this.size[1]) { this.size = size; this.ratio = ratio; this.R?.resize(...size) } this.lines = []
    let low = 0
    this.holds = this.scenes.map((s) => { const r = s.section.getBoundingClientRect(), h = s.hold(r.top + scrollY, r.height, this.vh); const a = Math.max(low, h[0]), b = Math.max(a, h[1]); low = b + 1; return [a, b] as Hold })
    const end = document.documentElement.scrollHeight - this.vh, n = this.holds.length - 1; if (n >= 0 && this.holds[n][0] > end - 4) this.holds[n] = [Math.max(this.holds[n - 1]?.[1] ?? 0, end - 4), 1e9]
    this.scroll = -1; this.wake()
  }
  /** Redraws one scene in a new shape. The thread keeps its place and springs across. */
  reshape(id: string) {
    const i = this.scenes.findIndex((s) => s.id === id); if (i < 0) return
    const before = this.home.slice(); this.lines[i] = null
    if (Math.abs(this.pos - i) < 0.6) this.glide(before); this.wake()
  }
  recolour(silk: Silk) { this.was = this.now; this.now = silk; this.dye = calm.matches ? 0 : 1.05; this.wake() }
  /** Bends the thread like a played string. `shape` gives a height from -1 to 1 along it, `px` is the tallest swing. A `word` ripples up and down from left to right, so its letters keep their shape. */
  wave(shape: (at: number) => number, px: number, dt: number, word = false) {
    if (calm.matches || this.held >= 0 || this.pull.gone) return
    const { home: h, d, v } = this, k = 1 - Math.exp(-dt / 0.03)
    if (word) {
      let l = 1e9, r = -1e9; for (let i = 0; i < N; i++) { l = Math.min(l, h[i * 2]); r = Math.max(r, h[i * 2]) }
      for (let i = 0; i < N; i++) { const u = (h[i * 2] - l) / (r - l || 1), j = i * 2; d[j] -= d[j] * k; d[j + 1] += (shape(u) * px * Math.sin(Math.PI * u) - d[j + 1]) * k; v[j] = v[j + 1] = 0 }
      return
    }
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 2) * 2, b = Math.min(N - 1, i + 2) * 2, x = h[b] - h[a], y = h[b + 1] - h[a + 1], l = Math.sqrt(x * x + y * y) || 1, u = i / (N - 1), s = shape(u) * px * Math.sin(Math.PI * u)
      d[i * 2] += ((-y / l) * s - d[i * 2]) * k; d[i * 2 + 1] += ((x / l) * s - d[i * 2 + 1]) * k; v[i * 2] = v[i * 2 + 1] = 0
    }
  }
  /** A small push outward from the middle of the drawing, as if it took a breath. */
  breathe(force = 150) {
    if (calm.matches) return
    let x = 0, y = 0; for (let i = 0; i < N; i++) { x += this.home[i * 2] / N; y += this.home[i * 2 + 1] / N }
    for (let i = 0; i < N; i++) { const a = this.home[i * 2] - x, b = this.home[i * 2 + 1] - y, l = Math.hypot(a, b) || 1; this.v[i * 2] += (a / l) * force; this.v[i * 2 + 1] += (b / l) * force }
    this.wake()
  }
  /** Knocks the thread at a fraction of its length. */
  tug(at: number, x: number, y: number) { if (calm.matches) return; const c = at * (N - 1); for (let i = Math.max(0, Math.floor(c - 60)); i < Math.min(N, c + 60); i++) { const g = Math.exp(-(((i - c) / 22) ** 2)); this.v[i * 2] += x * g; this.v[i * 2 + 1] += y * g } this.hooks.pluck(at, 0.35); this.wake() }

  private target() { return whereabouts(this.holds, scrollY) }
  private placed(i: number): Placed {
    const r = this.scenes[i].stage.getBoundingClientRect(); return { line: this.scenes[i].live ? this.scenes[i].line(r.width, r.height) : (this.lines[i] ??= this.scenes[i].line(r.width, r.height)), x: r.left, y: r.top }
  }
  private arrange() { this.base(); const { home, m } = this; for (let k = 0; k < N * 2; k++) home[k] += m[k] }
  private base() {
    const go = (chain: Placed[], from: number, len: number) => { this.len = len; lay(chain, from, len, N, this.home) }
    if (this.intro < 1) { const b = this.placed(0), a: Placed = { line: offstage(this.size[0], this.vh), x: 0, y: 0 }, c = link(a, b), t = this.intro; return go([a, c, b], t * (a.line.L + c.line.L), a.line.L + (b.line.L - a.line.L) * t) }
    const i = Math.max(0, Math.min(this.scenes.length - 1, Math.floor(this.pos + 1e-4))), t = Math.max(0, this.pos - i), a = this.placed(i)
    if (t < 1e-3 || i === this.scenes.length - 1) {
      const out = Math.hypot(this.pull.x, this.pull.y) + this.pull.gone; if (out < 0.5) return go([a], 0, a.line.L)
      const e = ends(a), l = Math.hypot(this.pull.x, this.pull.y) || 1, x = (this.pull.x / l) * out, y = (this.pull.y / l) * out
      const tail: Placed = { line: { p: new Float32Array([0, 0, x, y]), s: new Float32Array([0, out]), L: out }, x: e.to[0], y: e.to[1] }
      return go([a, tail], out, a.line.L)
    }
    const b = this.placed(i + 1), c = link(a, b); go([a, c, b], t * (a.line.L + c.line.L), a.line.L + (b.line.L - a.line.L) * t)
  }

  private touchable(t: EventTarget | null) { return !(t instanceof Element) || !t.closest('a,button,input,dialog,[data-solid]') }
  private near(x: number, y: number, reach: number) {
    const tip = this.tipAt(); if (Math.hypot(x - tip.x - this.dir.x * this.needle * 0.5, y - tip.y - this.dir.y * this.needle * 0.5) < this.needle * 0.55) return N - 1
    let best = reach * reach, at = -1; for (let i = 0; i < N; i++) { const a = this.home[i * 2] + this.d[i * 2] - x, b = this.home[i * 2 + 1] + this.d[i * 2 + 1] - y, q = a * a + b * b; if (q < best) { best = q; at = i } } return at
  }
  /** A finger mostly wants to scroll, so past the opening it can only take hold of the needle. */
  private reachable(x: number, y: number) { const i = this.near(x, y, 24); return i > N * 0.965 || this.pos < 0.01 ? i : -1 }
  private tipAt() { return { x: this.home[N * 2 - 2] + this.d[N * 2 - 2], y: this.home[N * 2 - 1] + this.d[N * 2 - 1] } }
  private settled() { return this.intro >= 1 && Math.abs(this.pos - Math.round(this.pos)) < 2e-3 }

  private pressed = (e: PointerEvent) => {
    this.mouse.x = this.mouse.px = e.clientX; this.mouse.y = this.mouse.py = e.clientY
    if (e.button || calm.matches || !this.touchable(e.target) || this.pull.gone) return
    const i = e.pointerType === 'touch' ? this.reachable(e.clientX, e.clientY) : this.near(e.clientX, e.clientY, 18); if (i < 0) return
    e.preventDefault(); getSelection()?.removeAllRanges(); this.held = i; this.pull.on = i > N * 0.965 && this.settled(); document.documentElement.dataset.thread = 'held'; this.wake()
  }
  private dropped = () => {
    if (this.held < 0) return
    const i = this.held, out = Math.hypot(this.pull.x, this.pull.y); this.held = -1; delete document.documentElement.dataset.thread
    this.hooks.pluck(i / N, Math.min(1, Math.hypot(this.d[i * 2], this.d[i * 2 + 1], out) / 160))
    if (this.pull.on && Math.round(this.pos) === 0 && out > Math.min(this.size[0] * 0.2, 200)) { this.pull.gone = 1; this.hooks.unravel() }
    this.pull.on = false; this.wake()
  }
  private moved = (e: PointerEvent) => {
    const m = this.mouse, dt = Math.max(4, e.timeStamp - m.t); m.x = e.clientX; m.y = e.clientY; m.t = e.timeStamp
    if (this.held >= 0) { this.wake(); return }
    if (e.pointerType === 'touch' || calm.matches || m.px < -9e3) { m.px = m.x; m.py = m.y; return }
    const free = this.touchable(e.target), near = free ? this.near(m.x, m.y, 16) : -1
    if (near >= 0) document.documentElement.dataset.thread = 'near'; else delete document.documentElement.dataset.thread
    // Brushing past pushes the thread along with the pointer.
    const sx = m.x - m.px, sy = m.y - m.py, L2 = sx * sx + sy * sy, k = Math.min(2600, (Math.sqrt(L2) / dt) * 1000) * 0.13
    if (L2 > 1 && L2 < 90000 && !(e.target instanceof Element && e.target.closest('dialog'))) {
      const l = Math.sqrt(L2); let hit = -1, most = 0
      for (let i = 0; i < N; i++) {
        const x = this.home[i * 2] + this.d[i * 2] - m.px, y = this.home[i * 2 + 1] + this.d[i * 2 + 1] - m.py, t = Math.min(1, Math.max(0, (x * sx + y * sy) / L2)), q = Math.hypot(x - sx * t, y - sy * t); if (q > 22) continue
        const g = Math.exp(-((q / 11) ** 2)); this.v[i * 2] += (sx / l) * k * g; this.v[i * 2 + 1] += (sy / l) * k * g; if (g > most) { most = g; hit = i }
      }
      if (hit >= 0) { this.wake(); if (most > 0.6 && k > 55 && e.timeStamp - this.rung > 130) { this.rung = e.timeStamp; this.hooks.pluck(hit / N, Math.min(1, k / 260)) } }
    }
    m.px = m.x; m.py = m.y
  }

  /** The thread is a string with a weak pull back to its drawing: a knock travels along it, then dies away. */
  private swing(dt: number) {
    const { d, v } = this, h = STEP, keep = Math.exp(-DRAG * h), i0 = this.held, hold = i0 >= 0 && !this.pull.on
    const hx = this.mouse.x - this.home[i0 * 2], hy = this.mouse.y - this.home[i0 * 2 + 1]; let e = 0
    // Equal steps, however long the frame took. A dropped frame is caught up instead of slowing the thread down.
    this.debt += dt; const steps = Math.floor(this.debt / STEP); this.debt -= steps * STEP
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < N; i++) for (let j = i * 2; j < i * 2 + 2; j++) { const a = i ? d[j - 2] : d[j], b = i < N - 1 ? d[j + 2] : d[j]; v[j] = (v[j] + (TENSION * (a + b - 2 * d[j]) - STIFF * d[j]) * h) * keep }
      for (let j = 0; j < N * 2; j++) d[j] += v[j] * h
      if (hold) { d[i0 * 2] += (hx - d[i0 * 2]) * 0.35; d[i0 * 2 + 1] += (hy - d[i0 * 2 + 1]) * 0.35; v[i0 * 2] = v[i0 * 2 + 1] = 0 }
    }
    for (let j = 0; j < N * 2; j++) e = Math.max(e, Math.abs(d[j]) + Math.abs(v[j]) * 0.02)
    if (e < 0.04 && i0 < 0) { d.fill(0); v.fill(0) } return e
  }

  wake = () => { this.quiet = 0; this.raf ||= requestAnimationFrame(this.tick) }
  private tick = (now: number) => {
    this.raf = 0; if (!this.scenes.length) return
    const dt = Math.min(1 / 15, this.last ? Math.max(1 / 500, (now - this.last) / 1000) : 1 / 60); this.last = now
    let busy = this.held >= 0
    if (this.intro < 1) { this.started ||= now; const t = Math.min(1, (now - this.started) / 2600); this.intro = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; busy = true; if (t === 1) { this.intro = 1; this.breathe(26) } }
    const to = this.target(), gap = to - this.pos
    if (calm.matches) this.pos = Math.round(to); else if (Math.abs(gap) > 4e-4) { this.pos += gap * (1 - Math.exp(-dt / 0.1)); busy = true } else this.pos = to
    if (this.pull.on) { const a = this.placed(Math.round(this.pos)), t = ends(a).to, k = 1 - Math.exp(-dt / 0.035); this.pull.x += (this.mouse.x - t[0] - this.dir.x * this.needle * 0.6 - this.pull.x) * k; this.pull.y += (this.mouse.y - t[1] - this.dir.y * this.needle * 0.6 - this.pull.y) * k }
    else if (this.pull.gone) { this.pull.gone += dt * (900 + this.pull.gone * 5); busy = true; if (this.pull.gone > this.len + this.size[0]) { this.pull = { on: false, x: 0, y: 0, gone: 0 }; this.intro = this.started = 0; this.d.fill(0); this.v.fill(0) } }
    else if (this.pull.x || this.pull.y) { const k = Math.exp(-dt / 0.11); this.pull.x *= k; this.pull.y *= k; busy = true; if (Math.hypot(this.pull.x, this.pull.y) < 0.4) { this.pull.x = this.pull.y = 0; this.breathe(40) } }
    if (this.dye > 0) { this.dye = Math.max(0, this.dye - dt * 0.95); busy = true }
    if (this.settle(dt)) busy = true
    this.arrange()
    if (!calm.matches && this.swing(dt) > 0.04) busy = true
    if (scrollY !== this.scroll) { this.scroll = scrollY; busy = true }
    this.hooks.move(this.pos, this.vh); if (this.hooks.frame(dt)) busy = true
    this.paint(dt)
    if (busy) this.quiet = 0
    if (++this.quiet < 3) this.raf ||= requestAnimationFrame(this.tick); else this.last = 0
  }

  private paint(dt: number) {
    const { home: h, d } = this, R = this.R; if (!R) return
    // The ribbon follows a smooth curve through the simulated points, so tight bends stay round.
    const M = (N - 1) * FINE + 1, o = R.data, X = (i: number, j: number) => { const k = Math.max(0, Math.min(N - 1, i)) * 2 + j; return h[k] + d[k] + (j ? PAD : 0) }
    let s = 0, px = X(0, 0), py = X(0, 1)
    for (let i = 0; i < N; i++) {
      const ax = X(i - 1, 0), ay = X(i - 1, 1), bx = X(i, 0), by = X(i, 1), cx = X(i + 1, 0), cy = X(i + 1, 1), ex = X(i + 2, 0), ey = X(i + 2, 1), ux = (cx - ax) / 2, uy = (cy - ay) / 2, wx = (ex - bx) / 2, wy = (ey - by) / 2
      for (let f = 0; f < (i < N - 1 ? FINE : 1); f++) {
        const t = f / FINE, t2 = t * t, t3 = t2 * t, p = 2 * t3 - 3 * t2 + 1, q = t3 - 2 * t2 + t, r = 3 * t2 - 2 * t3, g = t3 - t2, p1 = 6 * t2 - 6 * t, q1 = 3 * t2 - 4 * t + 1, g1 = 3 * t2 - 2 * t
        const x = p * bx + q * ux + r * cx + g * wx, y = p * by + q * uy + r * cy + g * wy; let tx = p1 * (bx - cx) + q1 * ux + g1 * wx, ty = p1 * (by - cy) + q1 * uy + g1 * wy
        const l = Math.sqrt(tx * tx + ty * ty) || 1; tx /= l; ty /= l; s += Math.sqrt((x - px) * (x - px) + (y - py) * (y - py)); px = x; py = y
        const k = i * FINE + f; for (const e of [-1, 1]) { const z = k * 14 + (e > 0 ? 7 : 0); o[z] = x; o[z + 1] = y; o[z + 2] = -ty; o[z + 3] = tx; o[z + 4] = e; o[z + 5] = s; o[z + 6] = k / (M - 1) }
      }
    }
    const tx = X(N - 1, 0) - X(N - 7, 0), ty = X(N - 1, 1) - X(N - 7, 1), l = Math.hypot(tx, ty) || 1, r = this.radius
    const turn = calm.matches ? 1 : 1 - Math.exp(-dt / 0.045); if (Math.hypot(tx / l - this.dir.x, ty / l - this.dir.y) > 0.004) this.quiet = 0
    this.dir.x += (tx / l - this.dir.x) * turn; this.dir.y += (ty / l - this.dir.y) * turn; const dl = Math.hypot(this.dir.x, this.dir.y) || 1, dx = this.dir.x / dl, dy = this.dir.y / dl
    const look: Look = { size: this.size, r, len: s, flood: 1e6, dye: this.dye, was: this.was, now: this.now, slide: this.slide, needle: this.needle, tip: { x: X(N - 1, 0) - dx * r * 1.6, y: X(N - 1, 1) - dy * r * 1.6, dx, dy } }
    // The canvas travels with the page, so scrolling never pulls the thread away from what it is drawn on.
    this.canvas.style.transform = `translate3d(0,${scrollY - PAD}px,0)`; R.draw(M, look)
  }
}
