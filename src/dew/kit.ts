import { Spring } from '../relief/spring'
import { icons, type Icon } from './icons'
export { Spring }
export type Ctx = CanvasRenderingContext2D
export const INK = '#101218', SOFT = 'rgb(16 18 24 / .74)'
export const GEL = [1, 0.4, 0.17] as const
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export type Ripple = { x: number; y: number; t: number; a: number }
/** What a widget tells the shader besides its shapes. */
export type Fx = { level: number[]; jet: number[]; wet: number[]; dent: number[]; beam: number[]; mood: number[] }
export type Box = [x: number, y: number, w: number, h: number]

/** One piece of glass. It never gets swapped for another: it moves, grows, splits off and melts back. */
export class Blob_ {
  x: Spring; y: Spring; w: Spring; h: Spring; r: Spring; gel: Spring; press = new Spring(0, 420, 0.55); hole = new Spring(0, 230, 0.8); hue: readonly number[] = GEL
  private px: number; private py: number; private vx = 0; private vy = 0; private born = 0
  constructor(x: number, y: number, w: number, h: number, r = 999, gel = 0, public bevel = 999, k = 210, damp = 0.8) {
    const s = (v: number) => new Spring(v, k, damp); this.x = s(x); this.y = s(y); this.w = s(w); this.h = s(h); this.r = new Spring(r, k, 1); this.gel = new Spring(gel, 420, 1); this.px = x; this.py = y
  }
  to(x: number, y: number, w: number, h: number, r?: number) { this.x.to = x; this.y.to = y; this.w.to = w; this.h.to = h; if (r !== undefined) this.r.to = r; return this }
  set(x: number, y: number, w: number, h: number, r?: number) { this.x.set(x); this.y.set(y); this.w.set(w); this.h.set(h); if (r !== undefined) this.r.set(r); this.px = x; this.py = y; return this }
  get box(): Box { return [this.x.to, this.y.to, this.w.to, this.h.to] }
  get all() { return [this.x, this.y, this.w, this.h, this.r, this.gel, this.press, this.hole] }
  step(dt: number) {
    const all = this.all; for (const s of all) s.step(dt)
    const f = 1 - Math.exp(-dt / 0.05), d = Math.max(dt, 1e-3); this.vx += ((this.x.x - this.px) / d - this.vx) * f; this.vy += ((this.y.x - this.py) / d - this.vy) * f; this.px = this.x.x; this.py = this.y.x
    if (Math.abs(this.vx) + Math.abs(this.vy) < 0.6) this.vx = this.vy = 0
    return this.vx !== 0 || this.vy !== 0 || all.some((s) => s.awake)
  }
  down() { this.press.to = 1; this.born = performance.now() }
  /** Even a quick tap swells all the way before it lets go. */
  up() { const wait = 90 - (performance.now() - this.born); if (wait > 0) setTimeout(() => (this.press.to = 0), wait); else this.press.to = 0 }
  /** Twelve numbers for the shader. Moving glass runs long in the direction it moves and thin across it. */
  write(out: Float32Array, i: number, top: boolean) {
    const p = this.press.x, run = clamp(Math.abs(this.vx) * 0.012, 0, 16), rise = clamp(Math.abs(this.vy) * 0.012, 0, 16), grow = top ? p * 5 : 0
    const w = Math.max(0, this.w.x / 2 + run - rise * 0.35 + (this.w.x > 8 ? grow : 0)), h = Math.max(0, this.h.x / 2 + rise - run * 0.35 + (this.h.x > 8 ? grow : 0)), least = Math.min(w, h)
    out.set([this.x.x, this.y.x, w, h, Math.min(this.r.x + grow, least), Math.max(2, Math.min(this.bevel, (least - this.hole.x) * (this.hole.x > 0.5 ? 0.5 : 0.96))), p, Math.max(0, this.hole.x + (this.hole.x > 0.5 ? grow * 0.3 : 0)), this.hue[0] * this.gel.x, this.hue[1] * this.gel.x, this.hue[2] * this.gel.x, clamp(this.gel.x, 0, 1)], i)
  }
}

export const font = (size: number, weight = 500) => `${weight} ${size}px "Mona Sans Variable", system-ui, sans-serif`
export function text(c: Ctx, s: string, x: number, y: number, size: number, weight = 500, color = INK, align: CanvasTextAlign = 'left') { c.font = font(size, weight); c.textAlign = align; c.fillStyle = color; c.fillText(s, x, y); c.textAlign = 'left' }
export function icon(c: Ctx, name: Icon, x: number, y: number, size: number, color = INK, alpha = 1) { if (alpha <= 0.01) return; c.save(); c.globalAlpha *= clamp(alpha, 0, 1); c.translate(x, y); c.scale(size / 256, size / 256); c.translate(-128, -128); c.fillStyle = color; c.fill(icons[name]); c.restore() }
/** Play turning into pause: the triangle parts down the middle and each half straightens. `t` 1 is pause. */
export function playPause(c: Ctx, x: number, y: number, s: number, t: number, alpha = 1) {
  t = clamp(t, 0, 1); const q = (a: number, b: number) => lerp(a, b, t) * s; c.save(); c.globalAlpha *= alpha; c.translate(x + (1 - t) * s * 0.07, y); c.fillStyle = c.strokeStyle = INK; c.lineJoin = 'round'; c.lineWidth = s * 0.11
  for (const p of [[q(-0.36, -0.3), q(-0.42, -0.36), q(0, -0.14), q(-0.21, -0.36), q(0, -0.14), q(0.21, 0.36), q(-0.36, -0.3), q(0.42, 0.36)], [q(0, 0.14), q(-0.21, -0.36), q(0.36, 0.3), q(0, -0.36), q(0.36, 0.3), q(0, 0.36), q(0, 0.14), q(0.21, 0.36)]]) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < 8; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); c.stroke() }
  c.restore()
}
/** One thing giving way to another. The old one is nearly gone before the new one shows, so they never cross. */
export function swap(c: Ctx, t: number, was: () => void, is: () => void) { const base = c.globalAlpha, a = 1 - ramp(0, 0.45, t), b = ramp(0.35, 1, t); if (a > 0.01) { c.globalAlpha = base * a; was() } if (b > 0.01) { c.globalAlpha = base * b; is() } c.globalAlpha = base }

/** A mark on the face of a drum, `turn` radians from the front: it rises, foreshortens and goes round the back. */
export function drum(c: Ctx, s: string, x: number, y: number, size: number, turn: number, radius = size * 0.66) { const k = Math.cos(turn); if (k <= 0.02) return; const mid = y - size * 0.36; c.save(); c.translate(x, mid + Math.sin(turn) * radius); c.scale(1, k); c.fillText(s, 0, size * 0.36); c.restore() }

/** Water in a glass box. It pours in from above, sloshes when it is moved and leaves by a funnel. */
export class Water {
  y: Spring; amp = new Spring(0, 26, 0.5); tilt = new Spring(0, 60, 0.32); hit = new Spring(0, 90, 1); sink = new Spring(0, 60, 1); fizz = new Spring(0, 14, 1); width = new Spring(0, 160, 0.9)
  x = 110; private head = 0; private tail = 0; private hv = 0; private tv = 0; private hand = 0; private up = false; private on = false
  constructor(y: number, public slow = 30) { this.y = new Spring(y, slow, 1) }
  get all() { return [this.y, this.amp, this.tilt, this.hit, this.sink, this.fizz, this.width] }
  /** The finger holds the surface. Going up, water has to come from somewhere, so it pours. */
  hold(y: number, x: number) { const by = this.y.x - y; this.x += (clamp(x, 40, 180) - this.x) * 0.35; this.y.set(y); this.amp.v += clamp(Math.abs(by) * 3, 0, 40); if (by > 0.2) this.hand = 0.22 }
  step(dt: number, drain = 0) {
    const gap = this.y.x - this.y.to; this.hand = Math.max(0, this.hand - dt); const pour = this.hand > 0 || gap > 5
    if (pour && !this.up) { this.up = true; if (!this.on || this.tail > 0) { this.on = true; this.head = 0; this.hv = 260 } this.tail = this.tv = 0 }
    if (!pour) this.up = false
    this.width.to = this.on ? 6.5 + clamp(gap * 0.03, 0, 3) : 0
    if (this.on) { const s = this.y.x + 60; this.hv += 2600 * dt; this.head = Math.min(s, this.head + this.hv * dt); if (!this.up) { this.tv += 2600 * dt; this.tail += this.tv * dt; if (this.tail >= Math.min(s, this.head)) { this.on = false; this.tail = 0; this.head = 0 } } }
    const landed = this.on && this.head > this.y.x - 14; this.hit.to = landed ? 1 : 0; if (landed) this.amp.v += 26 * dt
    this.sink.to = Math.max(drain, clamp((-gap - 6) / 40, 0, 1)); this.fizz.to = landed ? 1 : drain > 0 ? 0.35 : 0
    // Nothing fills before the first drop has landed.
    let on = this.on; for (const s of this.all) { if (s === this.y && gap > 5 && this.hand <= 0 && !landed && this.hit.x < 0.02) continue; s.step(dt); on = s.awake || on } return on
  }
  settle() { this.on = this.up = false; this.hand = 0; for (const s of this.all) s.set(s === this.y ? s.to : 0) }
  get level() { return [this.y.x, this.amp.x, this.tilt.x, 1] } get jet() { return [this.x, this.on ? this.width.x : 0, this.tail, this.head] } get wet() { return [this.hit.x, this.sink.x, this.fizz.x] }
}

/** Digits that roll into place, each by its shortest way round. */
export class Roll {
  private cols: { at: Spring; on: Spring }[]
  constructor(places: number, value: number, private least = 1) { this.cols = Array.from({ length: places }, () => ({ at: new Spring(0, 190, 1), on: new Spring(0, 220, 1) })); this.set(value); for (const c of this.cols) { c.at.set(c.at.to); c.on.set(c.on.to) } }
  set(v: number) { const s = String(Math.round(v)).padStart(this.least, '0'); this.cols.forEach((c, i) => { const ch = s[s.length - 1 - i]; c.on.to = ch === undefined ? 0 : 1; if (ch !== undefined) { const now = ((Math.round(c.at.to) % 10) + 10) % 10; c.at.to = Math.round(c.at.to) + ((+ch - now + 15) % 10) - 5 } }) }
  /** Straight to a number, for when a finger is choosing it. */
  jump(v: number) { this.set(v); this.settle() }
  settle() { for (const c of this.cols) { c.at.set(c.at.to); c.on.set(c.on.to) } }
  step(dt: number) { let on = false; for (const c of this.cols) for (const s of [c.at, c.on]) { s.step(dt); on ||= s.awake } return on }
  width(c: Ctx, size: number) { c.font = font(size, 500); return this.cols.reduce((w, k) => w + c.measureText('0').width * k.on.x, 0) }
  draw(c: Ctx, x: number, y: number, size: number, color = INK) {
    c.font = font(size, 500); c.textAlign = 'center'; c.fillStyle = color; const base = c.globalAlpha, w0 = c.measureText('0').width
    for (const { at, on } of [...this.cols].reverse()) {
      if (on.x < 0.01) continue; const f = Math.floor(at.x), w = w0 * on.x
      for (const n of [f, f + 1]) { const o = n - at.x, a = ramp(0.2, 0.95, 1 - Math.abs(o)) * ramp(0.45, 1, on.x); if (a > 0.01) { c.globalAlpha = base * a; drum(c, String(((n % 10) + 10) % 10), x + w / 2, y, size, o * 1.15) } }
      x += w
    }
    c.globalAlpha = base; c.textAlign = 'left'; return x
  }
}

export type Slide = { label: string; min: number; max: number; step: number; upright?: boolean; at: () => Box; now(): number; say(): string; grab?(x: number, y: number): void; drag(x: number, y: number): void; drop?(): void; to(v: number): void; off?: () => boolean; /** Keys that mean something else here. True if used. */ key?(k: string): boolean; firm?: number }
export abstract class Widget {
  abstract id: string; abstract label: string; abstract cols: number; abstract rows: number
  hull: Blob_[] = []; tops: Blob_[] = []; rolls: Roll[] = []; springs: Spring[] = []; water: Water | null = null
  /** Going on by itself, so the light behind should not come to rest. */
  lively = false
  /** Where the glass gives under a finger. */
  dent = { x: new Spring(0, 900, 1), y: new Spring(0, 900, 1), a: new Spring(0, 240, 0.6) }
  mood = [0, 0]; beam = [0, 0, 0, 0]; drain = 0
  get fx(): Fx { const w = this.water; return { level: w?.level ?? [0, 0, 0, 0], jet: w?.jet ?? [0, 0, 0, 0], wet: w?.wet ?? [0, 0, 0], dent: [this.dent.x.x, this.dent.y.x, this.dent.a.x, 34], beam: this.beam, mood: this.mood } }
  /** Where the pointer is, from the middle of the widget, -1 to 1. Only for widgets that look back. */
  look(_x: number, _y: number) {}
  private feel(x: number, y: number, a?: number) { const d = this.dent; if (d.a.x < 0.05) { d.x.set(x); d.y.set(y) } else { d.x.to = x; d.y.to = y } if (a !== undefined) d.a.to = a }
  /** How far apart two pieces can be and still reach for each other. */
  melt = 26; meltTops = 14
  ripple: Ripple = { x: 0, y: 0, t: 9, a: 0 }
  wake: () => void = () => {}; point: (e: { clientX: number; clientY: number }, w: Widget) => [number, number] = () => [0, 0]
  el = document.createElement('section'); private sync: (() => void)[] = []
  get w() { return this.cols * 240 - 20 } get h() { return this.rows * 240 - 20 }
  /** Drawn in the glass, under the controls. */
  abstract paint(c: Ctx): void
  /** Drawn on the controls. */
  over(_c: Ctx) {}
  abstract mount(): void
  /** For things that go on by themselves. True asks for a new drawing. */
  tick(_dt: number) { return false }
  step(dt: number) {
    let on = this.tick(dt); this.ripple.t += dt
    for (const b of this.hull) on = b.step(dt) || on; for (const b of this.tops) on = b.step(dt) || on; for (const r of this.rolls) on = r.step(dt) || on
    for (const s of [...this.springs, ...Object.values(this.dent)]) { s.step(dt); on = s.awake || on } if (this.water) on = this.water.step(dt, this.drain) || on; return on
  }
  /** For people who asked for less motion: everything is simply where it was going. */
  settle() { const all = [...this.springs, ...[...this.hull, ...this.tops].flatMap((b) => b.all)]; for (const s of all) s.set(s.to); this.dent.a.set(0); this.water?.settle(); for (const r of this.rolls) r.settle(); this.ripple.a = 0 }
  touch(x: number, y: number, a = 1) { this.ripple = { x, y, t: 0, a } }
  protected tell() { const a = document.activeElement; for (const f of this.sync) f(); if (a instanceof HTMLElement && this.el.contains(a) && a.hidden) // the browser lets go of a button that disappears
      this.el.querySelector<HTMLElement>('button:not([hidden]),[tabindex="0"]:not([hidden])')?.focus() }
  changed() { this.tell(); this.wake() }
  private fit(el: HTMLElement, at: () => Box, gone?: () => boolean) { this.el.append(el); this.sync.push(() => { const [x, y, w, h] = at(), W = Math.max(w, 44), H = Math.max(h, 44); el.style.cssText = `left:${x - W / 2}px;top:${y - H / 2}px;width:${W}px;height:${H}px;border-radius:${Math.min(W, H, 100) / 2}px`; el.hidden = gone?.() ?? false }) }
  /** An invisible button that always lies where its glass is going to be. */
  protected button(label: () => string, b: Blob_, act: () => void, o: { gone?: () => boolean; on?: () => boolean; dim?: boolean } = {}) {
    const el = document.createElement('button'); el.type = 'button'; this.fit(el, () => b.box, o.gone)
    const up = () => { b.up(); this.dent.a.to = 0; this.wake() }
    el.onpointerdown = (e) => { if (e.button) return; b.down(); const p = this.point(e, this); this.feel(...p, 1); this.touch(...p, o.dim ? 0.5 : 0.8); this.wake() }; el.onpointermove = (e) => { if (this.dent.a.to) { this.feel(...this.point(e, this)); this.wake() } }; el.onpointerup = el.onpointerleave = el.onpointercancel = up
    el.onclick = (e) => { if (!e.detail) { b.down(); b.up(); this.touch(b.x.x, b.y.x, 0.8) } act(); this.changed() }
    this.sync.push(() => { el.setAttribute('aria-label', label()); if (o.on) el.setAttribute('aria-pressed', String(o.on())) }); return el
  }
  protected slider(o: Slide) {
    const el = document.createElement('div'); el.className = o.upright ? 'slide up' : 'slide'; el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', o.label); if (o.upright) el.setAttribute('aria-orientation', 'vertical')
    this.fit(el, o.at, o.off); let id = -1
    const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; this.dent.a.to = 0; o.drop?.(); this.changed() }
    el.onpointerdown = (e) => { if (e.button || id !== -1) return; id = e.pointerId; el.setPointerCapture(id); const p = this.point(e, this); this.feel(...p, o.firm ?? 0.8); this.touch(...p, 0.6); o.grab?.(...p); this.changed() }
    el.onpointermove = (e) => { if (e.pointerId !== id) return; const p = this.point(e, this); this.feel(...p); o.drag(...p); this.changed() }; el.onpointerup = el.onpointercancel = end
    el.onkeydown = (e) => { if (!e.metaKey && !e.ctrlKey && !e.altKey && o.key?.(e.key)) { e.preventDefault(); this.changed(); return } const big = (o.max - o.min) / 5, n = { ArrowRight: o.step, ArrowUp: o.step, ArrowLeft: -o.step, ArrowDown: -o.step, PageUp: big, PageDown: -big, Home: -1e9, End: 1e9 }[e.key]; if (n === undefined || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); o.to(clamp(o.now() + n, o.min, o.max)); this.changed() }
    this.sync.push(() => { for (const [k, v] of [['min', o.min], ['max', o.max], ['now', Math.round(o.now())]] as const) el.setAttribute(`aria-value${k}`, String(v)); el.setAttribute('aria-valuetext', o.say()) }); return el
  }
  /** Says something once to a screen reader. */
  protected said = document.createElement('p')
  protected voice() { this.said.className = 'sr'; this.said.setAttribute('role', 'status'); this.el.append(this.said) }
}
/** Past an end, a drag still gives a little, less and less. */
export const soft = (x: number, a: number, b: number, give = 16) => (x < a ? a - (1 - Math.exp((x - a) / 90)) * give : x > b ? b + (1 - Math.exp((b - x) / 90)) * give : x)
