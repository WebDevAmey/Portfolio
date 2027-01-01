import { Painter, type Light } from './gl'
import { Sound, TUNES } from './sound'
import { heading, rayUnder, toward } from './aim'
import { Spring } from './spring'
import { LAST, markAt, secondsAt } from './time'
export type TileId = 'theme' | 'light' | 'sound' | 'wifi' | 'mail' | 'torch' | 'lock' | 'music' | 'timer'
export type State = { night: boolean; bright: number; volume: number; wifi: boolean; unread: number; torch: boolean; locked: boolean; playing: boolean; tune: string; timer: number; ticking: boolean; ringing: boolean; dim: boolean; said: string }
export const START: State = { night: false, bright: 0.72, volume: 0.62, wifi: true, unread: 3, torch: false, locked: false, playing: false, tune: TUNES[0].name, timer: 0, ticking: false, ringing: false, dim: false, said: '' }
type Tile = { id: TileId; el: HTMLElement; u: Float32Array; last: Float32Array; rise: Spring; press: Spring; tx: Spring; ty: Spring; hov: Spring; r: { x: number; y: number; w: number; h: number }; hot: boolean; shown: number
  /** Where the finger is, in cells; a second, smaller dent for rays and skip buttons; when the press began; whether it is already let go. */
  fx: Spring; fy: Spring; side: Spring; sx: Spring; sy: Spring; at: number; due: boolean }
// Where each piece sits on its plate, and the shortest a press may last: long enough to see it hit the bottom.
const MID: Record<TileId, number> = { theme: 0.07, light: 0, sound: 0, wifi: -0.03, mail: 0.045, torch: 0.05, lock: -0.03, music: 0.12, timer: 0.12 }, DEEP = 120
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TURN = Math.PI * 2, STEP = TURN / 12
export class Engine {
  s: State = { ...START }; sound = new Sound()
  private tiles = new Map<TileId, Tile>(); private painter?: Painter; private canvas = document.createElement('canvas'); private raf = 0; private was = 0; private cell = 150; private gone = false; private late = [0, 0]; private sharp = 2; private quick = 1.5; private rough = false; private hadWhole = false; private lastWhole = 0; private eased = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private light: Light = { night: 0, bright: 1, torch: 0, x: 0, y: 0, ax: 0, ay: 1 }; private lit = ''; private waits = new Set<number>(); private size = [0, 0]
  // Everything that moves, each on its own spring.
  private sp = {
    moon: new Spring(0, 58, 0.74), ray: new Spring(1, 280, 0.6), spin: new Spring(0, 80, 0.75), bright: new Spring(START.bright, 420, 0.8), torch: new Spring(0, 260, 0.9), aim: new Spring(-0.5, 190, 0.8), kick: new Spring(0, 420, 0.6),
    bx: new Spring(0, 420, 0.5), by: new Spring(0, 420, 0.5), ball: new Spring(0.118, 380, 0.5), root: new Spring(0, 500, 0.9), goo: new Spring(0, 600, 1), burst: new Spring(0, 130, 1), drop: new Spring(0, 90, 1),
    open: new Spring(1, 210, 0.66), shake: new Spring(0, 1500, 0.13), play: new Spring(0, 320, 0.75), bead: new Spring(0, 150, 0.9), beat: new Spring(0, 420, 0.8), left: new Spring(0, 620, 0.5), right: new Spring(0, 620, 0.5), dial: new Spring(0, 260, 0.75), knob: new Spring(0, 2600, 0.08), ring: new Spring(0, 200, 0.8),
  }
  private ribs = Array.from({ length: 8 }, () => new Spring(0, 420, 0.6)); private tint = Array.from({ length: 8 }, () => new Spring(0, 700, 1)); private waves = Array.from({ length: 4 }, () => new Spring(1, 380, 0.55)); private dots = Array.from({ length: 3 }, () => new Spring(0, 420, 0.55)); private pegs = Array.from({ length: 12 }, () => new Spring(0, 520, 0.5)); private brushed = -1
  private rays = Array.from({ length: 10 }, () => new Spring(0, 520, 0.5)); private struck = -1; private struckAt = 0; private heldAt = 0
  private bands = new Float32Array(8); private pulled = false; private popAt = [0, 0]; private endsAt = 0; private turning = false; private lastMark = 0; private point = { x: 0, y: 0, seen: false }
  constructor(home: HTMLElement, private board: HTMLElement, private count: HTMLElement, private say: (s: State) => void) {
    for (const el of board.querySelectorAll<HTMLElement>('[data-tile]')) {
      const id = el.dataset.tile as TileId
      this.tiles.set(id, { id, el, u: new Float32Array(28), last: new Float32Array(28), rise: new Spring(0, 170, 0.7), press: new Spring(0, 620, 0.5), tx: new Spring(0, 360, 0.62), ty: new Spring(0, 360, 0.62), hov: new Spring(0, 260, 1), r: { x: 0, y: 0, w: 0, h: 0 }, hot: false, shown: 0, fx: new Spring(0, 1200, 0.9), fy: new Spring(0, 1200, 0.9), side: new Spring(0, 900, 0.55), sx: new Spring(0, 900, 0.8), sy: new Spring(0, 900, 0.8), at: 0, due: false })
    }
    // The canvas belongs to the engine, so a fresh engine never inherits a used-up one.
    this.canvas.setAttribute('aria-hidden', 'true'); home.prepend(this.canvas); this.begin()
    this.canvas.addEventListener('webglcontextlost', (e) => { if (this.gone) return; e.preventDefault(); this.painter = undefined; this.plain(true) })
    this.canvas.addEventListener('webglcontextrestored', () => { this.begin(); this.size = [0, 0]; this.measure() })
    this.sound.volume(START.volume); this.applyVolume(); this.measure(); this.wave('theme', 1, 55); this.queueMail(9000)
    addEventListener('pointermove', this.move, { passive: true }); addEventListener('pointerdown', this.move, { passive: true }); document.addEventListener('visibilitychange', this.seen)
  }
  private plain(on: boolean) { document.documentElement.toggleAttribute('data-plain', on) }
  private begin() { try { this.painter = new Painter(this.canvas); this.plain(false) } catch (e) { console.warn('Relief: drawing the plain version.', e); this.plain(true) } }
  free() { this.gone = true; this.canvas.remove(); cancelAnimationFrame(this.raf); this.waits.forEach(clearTimeout); this.sound.free(); this.painter?.free(); removeEventListener('pointermove', this.move); removeEventListener('pointerdown', this.move); document.removeEventListener('visibilitychange', this.seen) }
  private seen = () => { this.was = 0; this.go() }
  private set(p: Partial<State>) { this.s = { ...this.s, ...p }; this.say(this.s); this.go() }
  private wait(ms: number, f: () => void) { const id = window.setTimeout(() => { this.waits.delete(id); if (!this.gone) f() }, ms); this.waits.add(id); return id }
  private t(id: TileId) { return this.tiles.get(id)! }
  measure() {
    const c = this.canvas.getBoundingClientRect(), W = this.canvas.offsetWidth, H = this.canvas.offsetHeight; if (!W || !H) return
    const dpr = Math.min(devicePixelRatio || 1, this.rough ? Math.min(this.quick, this.sharp) : this.sharp); if (this.size[0] !== W || this.size[1] !== H || this.painter?.dpr !== dpr) { this.painter?.size(W, H, dpr); this.size = [W, H] }
    this.cell = this.board.offsetWidth / 4; for (const t of this.tiles.values()) { const r = t.el.getBoundingClientRect(); t.r = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height } }
    // Resizing wipes the canvas, so fill it again before the browser shows it.
    this.lit = ''; this.paint(); this.go()
  }
  /** Raises or sinks every tile, spreading out from one of them. */
  private wave(from: TileId, to: number, gap: number) {
    const a = this.t(from).r; for (const t of this.tiles.values()) { if (t.id === 'lock' && to === 0) continue; const d = Math.hypot(t.r.x + t.r.w / 2 - a.x - a.w / 2, t.r.y + t.r.h / 2 - a.y - a.h / 2) / this.cell; if (this.calm) { t.rise.set(to); continue } this.wait(d * gap, () => { t.rise.k = to ? 170 : 240; t.rise.damp = to ? 0.65 : 0.85; t.rise.to = to; this.go() }) }
  }
  /** False when the panel is locked; the lock then rattles to say why. */
  private free_() { if (!this.s.locked) return true; this.refuse(); return false }
  refuse() { this.sp.shake.v = 1.5; this.sound.tap(46, 0.2); this.set({ said: 'The panel is locked' }) }
  down(id: TileId, e: { clientX: number; clientY: number }) { if (this.s.locked && id !== 'lock') return; const t = this.t(id), r = t.el.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - 0.5) * 2, y = (0.5 - (e.clientY - r.top) / r.height) * 2; const fresh = !t.press.to || t.due; if (fresh) { t.at = performance.now(); t.due = false } this.under(t, e.clientX - r.left, e.clientY - r.top, fresh && Math.abs(t.press.x) < 0.1); t.press.k = 900; t.press.damp = 0.92; t.press.to = 1; t.tx.to = clamp(x, -1, 1) * -0.27; t.ty.to = clamp(y, -1, 1) * -0.27; this.sound.wake(); if (fresh) { this.sound.tap(50, 0.07); if (id === 'wifi' && this.s.wifi) this.waves.forEach((w, i) => this.wait(i * 42, () => { w.v -= 6; this.go() })); if (id === 'mail') this.dots.forEach((d, i) => this.wait(i * 60, () => { d.v += 8; this.go() })) } this.go() }
  /** Tells the soft plate where the finger is, in cells from its middle. */
  private under(t: Tile, x: number, y: number, now = false) { const a = (x - t.r.w / 2) / this.cell, b = (t.r.h / 2 - y) / this.cell; if (now) { t.fx.set(a); t.fy.set(b) } else { t.fx.to = a; t.fy.to = b } }
  /** Lets go. A quick tap still travels all the way down before it springs back. */
  up(id: TileId) {
    const t = this.t(id), left = DEEP - (performance.now() - t.at); if (id === 'light') { this.sp.bright.damp = 0.6; this.sp.bright.to = this.s.bright } if (id === 'sound') this.applyVolume()
    if (t.press.to && !t.due) { if (left > 0 && !this.calm) { t.due = true; const at = t.at; this.wait(left, () => { if (t.due && t.at === at) this.rise(t) }) } else this.rise(t) } this.go()
  }
  /** The piece jumps past its place and wobbles home. */
  private rise(t: Tile) { t.due = false; if (!this.calm) { t.press.v -= 13 * clamp(t.press.x); this.sound.tap(58, 0.05) } t.press.k = 600; t.press.damp = 0.45; t.press.to = t.tx.to = t.ty.to = 0; this.go() }
  /** The sun ray under a point, or -1. Rays only exist by day. */
  rayAt(e: { clientX: number; clientY: number }) {
    if (this.s.locked || this.s.night || this.sp.ray.x < 0.7) return -1
    const r = this.t('theme').el.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / this.cell, y = (r.top + r.height / 2 - e.clientY) / this.cell - MID.theme, d = Math.hypot(x, y); return d < 0.52 || d > 0.84 ? -1 : rayUnder(x, y, this.sp.spin.x)
  }
  /** Presses one ray like a key and lets go of the last one; -1 only lets go. */
  strum(n: number) {
    if (n === this.struck) return; const t = this.t('theme'), old = this.struck, left = DEEP - (performance.now() - this.struckAt); this.struck = n
    if (old >= 0) { const s = this.rays[old], off = () => { if (this.struck === old) return; s.k = 600; s.damp = 0.45; if (!this.calm) s.v -= 13; s.to = 0; if (this.struck < 0) { t.side.k = 620; t.side.damp = 0.6; if (!this.calm) t.side.v -= 5; t.side.to = t.tx.to = t.ty.to = 0 } this.go() }; if (left > 0 && !this.calm) this.wait(left, off); else off() }
    if (n >= 0) {
      const a = (n * TURN) / 10 + this.sp.spin.x, x = Math.cos(a), y = Math.sin(a), s = this.rays[n]; this.struckAt = performance.now(); s.k = 900; s.damp = 0.92; s.to = 1
      if (Math.abs(t.side.x) < 0.1 && !t.side.to) { t.sx.set(x * 0.665); t.sy.set(y * 0.665 + MID.theme) } else { t.sx.to = x * 0.665; t.sy.to = y * 0.665 + MID.theme } t.side.k = 900; t.side.damp = 0.92; t.side.to = 1
      t.tx.to = x * -0.16; t.ty.to = y * -0.16; this.sound.wake(); this.sound.tap([60, 62, 65, 67, 70, 72, 74, 77, 79, 82][n], 0.16)
      if (!this.calm) { t.press.v += 3; for (const d of [-1, 1]) this.wait(40, () => { this.rays[(n + d + 10) % 10].v -= 5; this.go() }) }
    } this.go()
  }
  /** The mouse alone is a light touch: pieces lean to it, and ribs and marks flick as it brushes past. */
  private brush(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || this.s.locked || this.calm) return
    for (const t of this.tiles.values()) { if (!t.hov.to || t.press.to) continue
      const x = (this.point.x - t.r.x) / t.r.w - 0.5, y = 0.5 - (this.point.y - t.r.y) / t.r.h; t.tx.to = x * -0.16; t.ty.to = y * -0.16
      const ux = (x * t.r.w) / this.cell, uy = (y * t.r.h) / this.cell; let n = -1
      if (t.id === 'sound') n = Math.round((uy + 0.53) / 0.183); else if (t.id === 'timer' && Math.abs(Math.hypot(ux, uy - 0.14) - 0.64) < 0.1) n = 20 + (Math.round(Math.atan2(ux, uy - 0.14) / STEP) + 12) % 12; else if (t.id === 'theme' && this.struck < 0) { const k = this.rayAt(e); if (k >= 0) n = 40 + k }
      if (n !== this.brushed) { this.brushed = n; if (n >= 0 && n < 8) this.ribs[n].v += 3; else if (n >= 40) this.rays[n - 40].v += 3; else if (n >= 20) this.pegs[n - 20].v += 6 } this.go()
    }
  }
  hover(id: TileId, on: boolean) { const t = this.t(id); t.hov.to = on && !this.s.locked ? 1 : 0; if (!on && !t.press.to) { t.tx.to = t.ty.to = 0; this.brushed = -1 } if (id === 'mail' && this.s.unread && !this.pulled) this.sp.ball.to = on && !this.s.locked ? 0.128 : 0.118; if (on && !this.s.locked && id === 'mail') this.dots.forEach((d, i) => this.wait(i * 70, () => { d.v += 6; this.go() })); this.go() }
  // Theme
  /** While a finger drags, the bite follows it. */
  eclipse(x: number) { if (!this.free_()) return; this.sp.moon.k = 700; this.sp.moon.damp = 0.9; this.sp.moon.to = clamp(x); this.sp.ray.to = 1 - clamp(x * 1.8); this.go() }
  theme(night = !this.s.night) {
    if (!this.free_()) return; this.sp.moon.k = 58; this.sp.moon.damp = 0.74; this.sp.moon.to = night ? 1 : 0; if (night !== this.s.night) { this.sp.spin.to += night ? 1.3 : -1.3; this.wait(this.calm ? 0 : 390, () => this.land('theme', night ? 1 : -1)) }
    if (night) this.sp.ray.to = 0; else this.wait(this.calm ? 0 : 290, () => { this.sp.ray.to = this.s.night ? 0 : 1; this.go() })
    if (night !== this.s.night) this.sound.chime(night ? [76, 69] : [69, 76], 0.09, 0.14); this.set({ night })
  }
  /** Something came down on its tile: it dips and rocks to that side. */
  private land(id: TileId, side: number) { const t = this.t(id); t.press.v += 8; t.tx.v -= side * 2.2; this.sound.tap(48, 0.16); this.go() }
  // Sliders
  bright(v: number, quick = true) { if (!this.free_()) return; const raw = v; v = clamp(v); this.sp.bright.damp = quick ? 0.82 : 0.5; this.sp.bright.to = v + clamp(raw - v, -0.5, 0.5) * 0.28; this.set({ bright: v }) }
  volume(v: number) { if (!this.free_()) return; const raw = v; v = clamp(v); const a = Math.ceil(this.s.volume * 8 - 0.02), b = Math.ceil(v * 8 - 0.02); this.sound.volume(v); this.s = { ...this.s, volume: v }; if (a !== b && !this.s.playing) this.sound.tap(64 + b * 2, 0.2); this.applyVolume(); if (a !== b) { const n = clamp(Math.max(a, b) - 1, 0, 7); this.ribs.forEach((r, i) => { const d = Math.abs(i - n); if (d < 4) r.v += (d ? 5 : 9) * Math.exp(-d * 0.7) }) } if (raw !== v) this.ribs.forEach((r, i) => { r.to += clamp(raw - v, -0.5, 0.5) * 0.09 * (i + 1) }); this.set({ volume: v }) }
  private applyVolume() { for (let i = 0; i < 8; i++) { const on = clamp(this.s.volume * 8 - i); this.ribs[i].to = on * (0.55 + this.bands[i] * 0.75); this.tint[i].to = on > 0.02 ? 0.25 + on * 0.75 : 0 } }
  // Wi-Fi: rings go out one after another and come back the other way
  wifi() { if (!this.free_()) return; const on = !this.s.wifi; this.waves.forEach((w, i) => this.wait(this.calm ? 0 : (on ? i : 3 - i) * 75, () => { w.damp = on ? 0.5 : 0.75; w.to = this.s.wifi ? 1 : 0; if (i || on) this.sound.tap((on ? 67 : 60) + i * 4, 0.08); this.go() })); this.set({ wifi: on }); if (on) this.queueMail(2600) }
  // Messages
  private mailId = 0
  private queueMail(ms = 40000) { clearTimeout(this.mailId); this.mailId = this.wait(ms, () => {
    if (!this.s.wifi || document.hidden || this.pulled || this.s.unread > 8) { if (this.s.wifi) this.queueMail(); return }
    // Somebody is typing, then it lands.
    if (!this.calm) for (let n = 0; n < 6; n++) this.wait(n * 210, () => { this.dots[n % 3].v = 9; this.go() })
    this.wait(1450, () => { if (this.s.wifi) { this.sp.ball.to = 0.118; this.sp.ball.v = 1.6; this.t('mail').press.v = 14; this.sound.chime([79, 84], 0.07, 0.1); this.set({ unread: this.s.unread + 1 }) } this.queueMail() })
  }) }
  /** Pulls the badge by x, y in grid units. It stretches, then lets go. */
  pull(x: number, y: number) {
    if (this.s.locked || !this.s.unread || this.pulled) return; const { bx, by, root, goo, ball } = this.sp, d = Math.hypot(x, y)
    // The tile is small: hold the ball inside it.
    x = clamp(x, -0.56, 0.12); y = clamp(y, -0.5, 0.1); if (d > 0.44) { this.popAt = [x, y]; this.clear(); return }
    for (const s of [bx, by]) { s.k = 1500; s.damp = 0.9 } bx.to = x; by.to = y; goo.set(1); root.to = Math.max(0.028, 0.088 - d * 0.13); ball.to = 0.118 - d * 0.03; this.go()
  }
  letGo() { if (this.pulled || !this.s.unread) return; const { bx, by, root, ball } = this.sp; if (Math.hypot(bx.x, by.x) > 0.05) this.sound.tap(58, 0.14); for (const s of [bx, by]) { s.k = 420; s.damp = 0.45; s.to = 0 } root.to = 0; ball.to = 0.118; this.go() }
  clear() {
    if (!this.free_()) return; if (!this.s.unread) { this.sound.tap(70, 0.1); return }
    const { bx, by, root, goo, ball, burst, drop } = this.sp; if (Math.hypot(bx.x, by.x) < 0.02) this.popAt = [0, 0]
    this.pulled = true; ball.set(0); root.to = 0; goo.to = 0; burst.set(0.05); burst.to = 0.24; drop.set(0.04); drop.to = 0; this.sound.pop(); this.set({ unread: 0, said: 'All messages read' })
    this.wait(420, () => { this.pulled = false; bx.set(0); by.set(0) }); this.queueMail()
  }
  // Torch
  torch() { if (!this.free_()) return; const on = !this.s.torch; this.sp.torch.to = on ? 1 : 0; this.sp.kick.v = on ? 2.6 : -1.3; this.sound.tap(on ? 76 : 69, 0.22); this.set({ torch: on }) }
  /** Turns the torch by hand, clockwise for a positive angle. The beam goes wherever it points. */
  turn(by: number) { if (!this.free_()) return; this.sp.aim.to -= by; this.go() }
  private move = (e: PointerEvent) => { const c = this.canvas.getBoundingClientRect(); this.point = { x: e.clientX - c.left, y: e.clientY - c.top, seen: true }; for (const t of this.tiles.values()) if (t.press.to) this.under(t, this.point.x - t.r.x, this.point.y - t.r.y); this.brush(e); if (this.s.torch && !this.s.locked) { this.aim(); this.go() } }
  /** Points the torch itself at the finger. */
  private aim() { const r = this.t('torch').r, dx = this.point.x - r.x - r.w / 2, dy = r.y + r.h * 0.41 - this.point.y; if (Math.hypot(dx, dy) < this.cell * 0.4) return; this.sp.aim.to = toward(dx, dy, this.sp.aim.to) }
  // Lock
  lock() {
    const locked = !this.s.locked; this.sp.open.to = locked ? 0 : 1; this.wait(70, () => { this.t('lock').press.v += locked ? 9 : -7; this.go() }); this.sound.tap(locked ? 50 : 62, 0.32); if (locked) for (const t of this.tiles.values()) t.hov.to = 0
    this.wait(this.calm ? 0 : 90, () => this.wave('lock', this.s.locked ? 0 : 1, 85)); this.set({ locked, said: locked ? 'Panel locked' : 'Panel unlocked' })
  }
  // Music
  play() { if (!this.free_()) return; const playing = !this.s.playing; this.sp.play.to = playing ? 1 : 0; this.sound.play(playing); if (!playing) { this.bands.fill(0); this.applyVolume(); this.sp.beat.to = 0 } this.set({ playing }) }
  /** Holds a skip button down for as long as the finger is on it. */
  hold(by: 1 | -1, on: boolean) { if (this.s.locked) return; const s = by > 0 ? this.sp.right : this.sp.left; if (s.to === +on) return; const t = this.t('music'), set = () => { for (const x of [s, t.side]) { x.k = on ? 900 : 620; x.damp = on ? 0.92 : 0.45; if (!on && !this.calm) x.v -= x === s ? 13 : 6; x.to = +on } this.go() }
    if (on) { this.heldAt = performance.now(); t.sx.set(by * 0.715); t.sy.set(-0.5); this.sound.tap(50, 0.07); set(); return }
    const at = this.heldAt, left = DEEP - (performance.now() - at); if (left > 0 && !this.calm) this.wait(left, () => { if (this.heldAt === at) set() }); else set() }
  skip(by: 1 | -1) { if (!this.free_()) return; const s = by > 0 ? this.sp.right : this.sp.left; if (!s.to && Math.abs(s.x) < 0.1) s.v = 14; this.t('music').tx.v = by * -2.4; this.sound.tap(by > 0 ? 74 : 70, 0.14); this.sound.skip(by); this.set({ tune: TUNES[this.sound.tune].name }) }
  // Timer
  /** Turns the dial to a mark, 0 to 11. Lifting the finger settles on the nearest one and starts it. */
  dial(mark: number) { if (!this.free_()) return; const raw = mark; mark = clamp(mark, 0, LAST); this.quiet(); this.turning = true; const near = Math.round(mark), off = mark - near; if (near !== this.lastMark) { this.sound.tap(60 + near, 0.13); this.flick(near); this.lastMark = near }
    // Each mark holds the dial a little, and past either end it only gives.
    this.sp.dial.k = 1400; this.sp.dial.damp = 0.8; this.sp.dial.to = (mark - (Math.sin(off * TURN) / TURN) * 0.6 + (raw - mark) * 0.3) * STEP; this.set({ timer: secondsAt(near), ticking: false }) }
  /** The mark under the pointer hops, and its neighbours feel it. */
  private flick(n: number) { for (let d = -1; d <= 1; d++) this.pegs[(n + d + 12) % 12].v += d ? 4 : 15; }
  start() { if (!this.turning) return; this.turning = false; const n = clamp(Math.round(this.sp.dial.to / STEP), 0, LAST); this.sp.dial.k = 380; this.sp.dial.damp = 0.6; this.sp.dial.to = n * STEP; this.lastMark = n; const s = secondsAt(n); this.endsAt = performance.now() + s * 1000 + 350; this.set({ timer: s, ticking: s > 0 }) }
  tapTimer() { if (!this.free_()) return; if (this.s.ringing) { this.quiet(); return } if (!this.s.timer) { this.dial(1); this.start(); return } const ticking = !this.s.ticking; if (ticking) this.endsAt = performance.now() + this.s.timer * 1000; this.sound.tap(ticking ? 67 : 60, 0.18); this.set({ ticking }) }
  private quiet() { if (!this.s.ringing) return; this.sp.ring.to = 0; this.set({ ringing: false }) }
  private ring() {
    this.sp.dial.to = 0; this.lastMark = 0; this.sp.ring.to = 1; this.set({ timer: 0, ticking: false, ringing: true, said: 'Time is up' })
    const go = (n: number) => { if (!this.s.ringing) return; if (n > 5) { this.quiet(); return } this.sound.chime([81, 85, 88], 0.09, 0.22); if (!this.calm) { this.sp.knob.v = 2.6; this.pegs.forEach((p, i) => this.wait(i * 26, () => { p.v += 13; this.go() })); this.wait(170, () => { this.sp.knob.v = -2.2; this.go() }) } this.go(); this.wait(950, () => go(n + 1)) }; go(0)
  }
  private go() { if (!this.raf && !this.gone && !document.hidden) this.raf = requestAnimationFrame(this.frame) }
  private frame = (now: number) => {
    this.raf = 0; const gap = this.was ? now - this.was : 16; this.was = now; const dt = Math.min(gap, 50) / 1000, { sp, s } = this
    const all = [...Object.values(sp), ...this.ribs, ...this.tint, ...this.waves, ...this.dots, ...this.pegs, ...this.rays]; for (const t of this.tiles.values()) all.push(t.fx, t.fy, t.side, t.sx, t.sy, t.rise, t.press, t.tx, t.ty, t.hov)
    { const at = this.sound.at, b = sp.bead.to; sp.bead.to = b + ((((at - b + 0.5) % 1) + 1) % 1) - 0.5 }
    if (s.playing) { this.sound.bands(this.bands); this.applyVolume(); sp.beat.to = this.calm ? 0 : Math.max(0, this.bands[0] - 0.35) * 1.3 }
    let awake = s.playing; for (const x of all) { if (this.calm) x.set(x.to); else x.step(dt); if (x.awake) awake = true }
    if (s.ticking) { const left = (this.endsAt - now) / 1000; if (left <= 0) this.ring(); else { if (now > this.endsAt - s.timer * 1000 - 1 && left < s.timer) { sp.dial.k = 260; sp.dial.damp = 1; const m = markAt(left); sp.dial.to = m * STEP; if (Math.ceil(m - 0.02) < this.lastMark) { this.flick(this.lastMark); this.lastMark = Math.ceil(m - 0.02) } } if (Math.ceil(left) !== Math.ceil(s.timer)) this.set({ timer: left }); else this.s.timer = Math.min(s.timer, left) } awake = true }
    // Light moving over the whole panel is the heavy case. If frames come late there, only that motion is drawn coarser; at rest it is sharp again.
    const whole = this.paint(), k = this.hadWhole ? 0 : 1; this.hadWhole = whole; if (whole) this.lastWhole = now // a late frame is the fault of the one before it
    if (gap > 19 && gap < 120) { if (++this.late[k] > (k ? 14 : 4)) { this.late[k] = 0; if (!k) this.quick = Math.max(1, Math.min(this.quick, devicePixelRatio) - 0.25); else { this.sharp = Math.max(1, this.sharp - 0.25); this.eased = now; this.measure() } } } else this.late[k] = Math.max(0, this.late[k] - 0.4)
    const settled = now - this.lastWhole > 220
    if (whole && this.quick < this.sharp && (!this.rough || this.painter?.dpr !== Math.min(devicePixelRatio, this.quick))) { this.rough = true; this.measure() } else if (this.rough && settled) { this.rough = false; this.measure() }
    if (awake || this.rough) this.go(); else { this.was = 0; if (this.sharp < 2 && now - this.eased > 6000) { this.sharp += 0.25; this.eased = now; this.measure() } } // the computer may only have been busy for a while
  }
  private paint() {
    const { sp, s } = this, L = this.light, put = (id: TileId, ...v: number[]) => this.t(id).u.set(v), T = (id: TileId) => { const t = this.t(id); return [t.press.x, t.tx.x, t.ty.x, t.hov.x] as const }, b = this.ribs.map((r) => r.x)
    const moon = clamp(sp.moon.x); L.night = moon * moon * (3 - 2 * moon); L.bright = 0.5 + sp.bright.x * 0.7; L.torch = clamp(sp.torch.x); { const r = this.t('torch').r, C = this.cell; [L.ax, L.ay] = heading(sp.aim.x); L.x = r.x + r.w / 2 + L.ax * 0.24 * C; L.y = r.y + r.h / 2 - (0.05 + L.ay * 0.24) * C }
    put('theme', sp.moon.x, sp.ray.x, sp.spin.x, ...T('theme'), ...this.rays.map((r) => r.x)); put('light', sp.bright.x, T('light')[3], sp.bright.v, T('light')[0]); put('sound', ...b, ...this.tint.map((r) => r.x)); put('wifi', ...this.waves.map((w) => w.x), ...T('wifi'))
    put('mail', sp.bx.x, sp.by.x, Math.max(0, sp.ball.x), Math.max(0, sp.root.x), this.popAt[0], this.popAt[1], sp.burst.x, sp.drop.x, ...this.dots.map((d) => Math.max(0, d.x)), ...T('mail'), sp.goo.x)
    put('torch', sp.aim.x, L.torch, T('torch')[0], T('torch')[3], sp.kick.x, T('torch')[1], T('torch')[2]); put('lock', sp.open.x, ...T('lock'), sp.shake.x)
    put('music', sp.play.x, ((sp.bead.x % 1) + 1) % 1 % 0.992, // a hair before the start still counts as the start
      ...T('music'), sp.left.x, sp.right.x, sp.beat.x); put('timer', sp.dial.x, T('timer')[0], T('timer')[3], sp.knob.x, sp.ring.x, T('timer')[1], T('timer')[2], ...this.pegs.map((p) => p.x))
    // The dents under the fingers live at the end of the same list of numbers. Sliders give way right at the finger, the rest under their piece.
    for (const t of this.tiles.values()) { const w = Math.min(t.r.w, t.r.h) / this.cell, big = w > 1.5, f = t.id === 'sound' ? 1 : 0.4, R = w * (t.id === 'sound' ? 0.4 : 0.47), y0 = t.id === 'light' ? -0.52 + 1.22 * clamp(sp.bright.x) : MID[t.id]
      t.u.set([t.fx.x * (t.id === 'sound' ? 0.5 : f), t.id === 'light' ? y0 : y0 + (t.fy.x - y0) * f, t.press.x * (big ? 0.12 : 0.08), 1 / (R * R), t.sx.x, t.sy.x, t.side.x * 0.07, 1 / 0.17], 20) }
    const dent = (t: Tile, x: number, y: number) => { const u = t.u, a = Math.max(0, 1 - ((x - u[20]) ** 2 + (y - u[21]) ** 2) * u[23]); return u[22] * a * a }
    const m = this.t('mail'), C = this.cell, show = s.unread > 0 && !this.pulled; this.count.style.transform = `translate(${m.r.w / 2 + (0.235 + sp.bx.x) * C}px,${m.r.h / 2 - (0.215 + sp.by.x + 0.36 * (0.035 + (0.185 - 0.13 * m.press.x) * m.rise.x - dent(m, 0.235, 0.215))) * C}px) translate(-50%,-50%) scale(${clamp(sp.ball.x / 0.118, 0.01, 1.4)})`; this.count.style.opacity = show && m.rise.x > 0.75 ? '1' : '0'
    // Where the beam falls at night, the words turn dark again. Same cone as in the shader.
    for (const t of this.tiles.values()) { const dx = (t.r.x + t.r.w / 2 - L.x) / C, dy = (L.y - t.r.y - t.r.h + C * 0.17) / C, al = dx * L.ax + dy * L.ay, ac = Math.abs(dy * L.ax - dx * L.ay), edge = clamp((1.25 - ac / (0.13 + Math.max(al, 0) * 0.4)) / 0.8), lit = edge * edge * (3 - 2 * edge) * clamp((al + 0.02) / 0.12) / (1 + 0.16 * al * al), on = L.torch * L.night > 0.5 && lit > (t.hot ? 0.2 : 0.26); if (on !== t.hot) { t.hot = on; t.el.toggleAttribute('data-hot', on) } }
    const P = this.painter; if (!P) { this.shine(s.night ? 30 : 225); return false }
    // How far above its resting height a tile may reach right now.
    const tall = { sound: Math.max(...b) - 1.3, wifi: Math.max(...this.waves.map((w) => w.x)) - 1, theme: Math.abs(Math.sin(sp.moon.x * Math.PI)) * 5.6, lock: Math.max(0, Math.sin(clamp(sp.open.x * 2.45, 0, Math.PI))) * 1.3 } as Partial<Record<TileId, number>>, leap = (t: Tile) => Math.max(0, -t.press.x) * 0.43 + Math.max(0, -t.side.x) * 0.25 + Math.max(0, t.rise.x - 1) * 0.35 + Math.hypot(t.tx.x, t.ty.x) * 0.5 + Math.max(0, tall[t.id] ?? 0) * 0.17
    const lit = [L.night, L.bright, L.torch, L.torch ? L.ax : 0, L.torch ? L.ay : 0].map((x) => x.toFixed(4)).join(), whole = lit !== this.lit
    if (whole) { this.lit = lit; P.draw('floor', 0, 0, this.size[0], this.size[1], C, 1, this.t('lock').u, L) }
    for (const t of this.tiles.values()) { if (!whole && t.shown === t.rise.x && t.u.every((x, i) => x === t.last[i])) continue; t.last.set(t.u); t.shown = t.rise.x; P.draw(t.id, t.r.x, t.r.y, t.r.w, t.r.h, C, t.rise.x, t.u, L, leap(t)) }
    if (whole) { const f = 0.88 * Math.min(1, L.bright) * (1 - L.night) * (1 - 0.3 * L.torch); this.shine(Math.round(255 * f ** 0.45)) }
    return whole
  }
  /** Turns the words light when the floor gets dark, so they can always be read. */
  private shine(v: number) { const dim = v < 118; if (dim !== this.s.dim) { document.documentElement.dataset.dim = String(dim); this.set({ dim }) } }
}
