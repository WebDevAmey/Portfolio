/** A small spring engine. Every spring can be caught and sent elsewhere at any moment and keeps its speed. Timers run on the same clock, so `step` can walk through a whole sequence one exact frame at a time. */
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }

export class Spring {
  v = 0; to: number; private k = 0; private c = 0
  constructor(private m: Motion, public x: number, seconds: number, bounce: number, private fade: boolean) { this.to = x; this.feel(seconds, bounce) }
  /** Apple's two dials: how long it takes, and how much it bounces (0 to 1). */
  feel(seconds: number, bounce = 0) { this.k = (Math.PI * 2 / seconds) ** 2; this.c = 4 * Math.PI * (1 - bounce) / seconds; return this }
  set(to: number) { this.to = to; if (calm.matches && !this.fade) { this.x = to; this.v = 0 } this.m.wake(); return this }
  jump(x: number) { this.x = this.to = x; this.v = 0; this.m.wake(); return this }
  kick(v: number) { if (!calm.matches) this.v += v; this.m.wake(); return this }
  get rest() { return Math.abs(this.x - this.to) < .002 && Math.abs(this.v) < .02 }
  tick(dt: number) { if (this.rest) { this.x = this.to; this.v = 0; return } this.v += (this.k * (this.to - this.x) - this.c * this.v) * dt; this.x += this.v * dt }
}

export class Motion {
  t = 0; private springs = new Set<Spring>(); private timers = new Set<{ at: number; run: () => void }>(); private raf = 0; private last = 0; private held = false; private until = 0; private busy = false
  constructor(private draw: () => void) {}
  /** `fade` springs keep moving when the visitor asked for less motion; the others arrive at once. */
  spring(x = 0, seconds = .45, bounce = 0, fade = false) { const s = new Spring(this, x, seconds, bounce, fade); this.springs.add(s); return s }
  drop(s: Spring) { this.springs.delete(s) }
  after(ms: number, run: () => void) { const e = { at: this.t + ms, run }; this.timers.add(e); this.wake(); return () => { this.timers.delete(e) } }
  /** Keep drawing for a while, for things that follow the clock instead of a spring. */
  keep(ms: number) { this.until = this.t + ms; this.wake() }
  /** Asking for another frame while one is being drawn is fine: that frame decides itself whether to go on. */
  wake() { if (!this.raf && !this.held && !this.busy) { this.last = 0; this.raf = requestAnimationFrame(this.frame) } }
  private frame = (now: number) => { this.raf = 0; const dt = this.last ? Math.min(now - this.last, 64) : 8; this.last = now; this.busy = true; const more = this.step(dt); this.busy = false; if (more && !this.held) this.raf = requestAnimationFrame(this.frame) }
  step(ms: number) {
    const n = Math.max(1, Math.ceil(ms / 4)), d = ms / n
    for (let i = 0; i < n; i++) { this.t += d; for (const e of [...this.timers]) if (e.at <= this.t && this.timers.delete(e)) e.run(); for (const s of this.springs) s.tick(d / 1000) }
    this.draw()
    if (this.timers.size || this.t < this.until) return true
    for (const s of this.springs) if (!s.rest) return true
    return false
  }
  hold() { this.held = true; cancelAnimationFrame(this.raf); this.raf = 0 }
  go() { this.held = false; this.wake() }
  stop() { this.hold(); this.springs.clear(); this.timers.clear() }
}

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
/** Past an edge, things follow the finger less and less instead of stopping dead. */
export const rubber = (over: number, room = 90) => Math.sign(over) * room * (1 - 1 / (Math.abs(over) * .55 / room + 1))

/** Rolling digits. `wheels` holds the characters on each wheel; a plain string between them stays put. */
export class Roll {
  private wheels: { el: HTMLElement; faces: HTMLElement[]; p: Spring; w?: Spring; drawn: number }[] = []
  constructor(m: Motion, host: HTMLElement, parts: (string | { faces: string; hides?: boolean })[], seconds = .55) {
    host.classList.add('roll'); host.setAttribute('aria-hidden', 'true')
    for (const part of parts) {
      const el = document.createElement('span'); host.append(el)
      if (typeof part === 'string') { el.className = 'fix'; el.textContent = part; continue }
      el.className = 'wheel'
      const faces = [...part.faces].map((f) => { const s = document.createElement('i'); s.textContent = f; el.append(s); return s })
      this.wheels.push({ el, faces, p: m.spring(0, seconds, .08), w: part.hides ? m.spring(1, .4) : undefined, drawn: NaN })
    }
  }
  /** `at` is the face each wheel should show. Going up turns the wheels one way, going down the other. */
  set(at: number[], up = true, now = false) {
    this.wheels.forEach((w, i) => {
      const n = w.faces.length, cur = Math.round(w.p.to), here = ((cur % n) + n) % n; let d = ((at[i] - here) % n + n) % n
      if (!up && d) d -= n
      now ? w.p.jump(at[i]) : w.p.set(cur + d)
      if (w.w) now ? w.w.jump(+(at[i] > 0)) : w.w.set(+(at[i] > 0))
    })
  }
  draw() {
    for (const w of this.wheels) {
      const key = w.p.x + (w.w?.x ?? 0) * 1e4; if (key === w.drawn) continue; w.drawn = key
      const n = w.faces.length
      w.faces.forEach((f, i) => { let d = ((i - w.p.x) % n + n) % n; if (d > n / 2) d -= n; const near = Math.abs(d) < 1; f.style.visibility = near ? '' : 'hidden'; if (near) { f.style.transform = `translateY(${(d * 100).toFixed(2)}%)`; f.style.opacity = String(1 - Math.abs(d) ** 1.5) } })
      if (w.w) { w.el.style.width = `${(w.w.x * .64).toFixed(3)}em`; w.el.style.opacity = String(clamp(w.w.x)) }
    }
  }
}

/** One line of text that changes: the old line leaves upward while the new one arrives from below. */
export class Swap {
  text = ''; private items: { el: HTMLElement; s: Spring; dir: number; out: boolean }[] = []
  constructor(private m: Motion, private host: HTMLElement, text = '') { host.classList.add('swap'); if (text) this.set(text, 1, true) }
  set(text: string, dir = 1, now = false) {
    if (text === this.text) return; this.text = text
    for (const i of this.items) { i.out = true; i.dir = dir; i.s.feel(.22).set(0) }
    if (!text) return
    const el = document.createElement('span'); el.textContent = text; this.host.append(el)
    const s = this.m.spring(now ? 1 : 0, .34, 0, true); s.set(1); this.items.push({ el, s, dir, out: false })
  }
  get width() { const i = this.items.at(-1); return i && !i.out ? i.el.offsetWidth : 0 }
  draw() {
    for (const i of [...this.items]) {
      if (i.out && i.s.x < .01) { i.el.remove(); this.m.drop(i.s); this.items.splice(this.items.indexOf(i), 1); continue }
      const q = 1 - clamp(i.s.x); i.el.style.opacity = String(1 - q); i.el.style.transform = `translateY(${((i.out ? -1 : 1) * i.dir * q * 7).toFixed(2)}px)`; i.el.style.filter = q > .02 ? `blur(${(q * 2.5).toFixed(2)}px)` : ''
    }
  }
}

/** Drag bookkeeping: one finger at a time, position and speed in page pixels. A press that never moved counts as a tap. */
export function drag(el: HTMLElement, on: { start?: (e: PointerEvent) => boolean | void; move: (dx: number, dy: number, e: PointerEvent) => void; end: (vx: number, vy: number, tapped: boolean) => void }) {
  let id = -1, x0 = 0, y0 = 0, far = false, trail: { x: number; y: number; t: number }[] = []
  const move = (e: PointerEvent) => { if (e.pointerId !== id) return; trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp }); if (trail.length > 6) trail.shift(); const dx = e.clientX - x0, dy = e.clientY - y0; if (!far && Math.hypot(dx, dy) < 4) return; far = true; on.move(dx, dy, e) }
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; const a = trail[0], b = trail.at(-1)!, s = Math.max(8, b.t - a.t) / 1000, still = e.timeStamp - b.t > 80; on.end(still ? 0 : (b.x - a.x) / s, still ? 0 : (b.y - a.y) / s, !far && e.type === 'pointerup') }
  const down = (e: PointerEvent) => { if (id !== -1 || e.button) return; if (on.start?.(e) === false) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; far = false; trail = [{ x: x0, y: y0, t: e.timeStamp }]; el.setPointerCapture(id) }
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
}

export const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, q: string) => root.querySelector(q) as T
