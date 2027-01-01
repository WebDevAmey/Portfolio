import { noise as hiss, tone as ring } from '../touch/sound'
import { Spring } from '../relief/spring'
export { Spring }
export type G = CanvasRenderingContext2D
export type Hue = [number, number, number]
export const W = 380, H = 200, TAU = Math.PI * 2
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
export const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
export const calm = matchMedia('(prefers-reduced-motion: reduce)')
export const tone = ring, noise = hiss
export const blend = (a: Hue, b: Hue, t: number): Hue => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const rgb = (c: Hue, a = 1) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0}/${a})`
export function pill(g: G, x: number, y: number, w: number, h: number, fill: string, r = Math.min(w, h) / 2) { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); g.fill() }
export function line(g: G, pts: [number, number][], w: number, color: string) { g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() }
export function dot(g: G, x: number, y: number, r: number, fill: string) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill() }

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', attrs: Record<string, string> = {}) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; for (const k in attrs) e.setAttribute(k, attrs[k]); return e }
/** Digits that turn like a counter; anything else stands between them. */
class Roll {
  el = make('span', 'roll'); private was = ''
  set(s: string) {
    if (s === this.was) return; const old = this.was; this.was = s
    if (s.length !== old.length || [...s].some((c, i) => /\d/.test(c) !== /\d/.test(old[i]))) {
      const kids = [...this.el.children] as HTMLElement[], next: HTMLElement[] = []
      for (let i = 0; i < s.length; i++) { const digit = /\d/.test(s[i]), k = kids[kids.length - (s.length - i)]; if (k && digit === (k.tagName === 'I')) { next.push(k); continue } if (!digit) next.push(make('span')); else { const c = make('i'), b = make('b'); for (let n = 0; n < 10; n++) b.append(make('span', '', String(n))); c.append(b); next.push(c) } }
      this.el.replaceChildren(...next)
    }
    ;[...this.el.children].forEach((k, i) => { if (k.tagName === 'I') (k.firstChild as HTMLElement).style.transform = `translateY(${-Number(s[i]) * 10}%)`; else if (k.textContent !== s[i]) k.textContent = s[i] })
  }
}
class Swap {
  el = make('span', 'swap'); private want = ''; private t = 0
  set(s: string) { if (s === this.want) return; const first = !this.want; this.want = s; if (first) { this.el.textContent = s; return } clearTimeout(this.t); this.el.classList.remove('in'); this.el.classList.add('out'); this.t = window.setTimeout(() => { this.el.textContent = this.want; this.el.classList.replace('out', 'in'); void this.el.offsetWidth; this.el.classList.remove('in') }, calm.matches ? 0 : 120) }
}
export type Hand = { down(x: number, y: number): void; move(x: number, y: number, dx: number, dy: number, dt: number): void; /** Speeds in units a second; `moved` is false for a tap. */ up(vx: number, vy: number, moved: boolean): void }
/** One black tile: a value and a label on the left, a status on the right, and one drawing you can take hold of. All drawings use a 380 by 200 space. */
export abstract class Card {
  el: HTMLElement; canvas = make('canvas', '', '', { 'aria-hidden': 'true' }); g = this.canvas.getContext('2d')!; grab: HTMLElement; k = 1; seen = true; held = false; t = 0
  /** Seconds since somebody last played with it. Until then, and again after a while, it lives by itself. */
  idle = 99; private big = new Roll(); private label = new Swap(); private side = new Swap()
  constructor(public name: string, public hue: Hue) {
    this.el = make('section', 'card', '', { 'aria-label': name }); this.el.style.setProperty('--hue', rgb(hue)); const head = make('div', 'head', '', { 'aria-hidden': 'true' }), p = make('p'), s = make('span', 'side'); this.big.el.classList.add('big'); p.append(this.big.el, this.label.el); s.append(this.side.el); head.append(p, s)
    this.grab = make('div', 'grab', '', { tabindex: '0', role: 'slider', 'aria-label': name }); this.el.append(this.canvas, this.grab, head)
  }
  c(a = 1) { return rgb(this.hue, a) }
  say(big: string, label: string, side: string) { this.big.set(big); this.label.set(label); this.side.set(side); const v = `${big} ${label}, ${side}`; if (this.grab.getAttribute('aria-valuetext') !== v) this.grab.setAttribute('aria-valuetext', v) }
  range(min: number, max: number, now: number) { for (const [k, v] of [['min', min], ['max', max], ['now', now]] as const) { const s = String(Math.round(v * 10) / 10); if (this.grab.getAttribute('aria-value' + k) !== s) this.grab.setAttribute('aria-value' + k, s) } }
  get alone() { return !this.held && this.idle > 6 && !calm.matches }
  abstract step(dt: number): void
  abstract draw(g: G): void
  frame(dt: number) { this.t += dt; if (!this.held) this.idle += dt; const n = Math.max(1, Math.round(dt * 240)); for (let i = 0; i < n; i++) this.step(dt / n); const { g } = this; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, W, H); this.draw(g) }
  hand(h: Hand) {
    let id = -1, moved = false, sx = 0, sy = 0, lx = 0, ly = 0, last = 0; const past: [number, number, number][] = [], at = (e: PointerEvent): [number, number] => { const r = this.el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H] }, el = this.grab
    el.addEventListener('pointerdown', (e) => { if (id !== -1 || e.button) return; id = e.pointerId; el.setPointerCapture(id); [lx, ly] = [sx, sy] = at(e); last = e.timeStamp; past.length = 0; past.push([lx, ly, last]); moved = false; this.held = true; this.idle = 0; h.down(lx, ly) })
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const [x, y] = at(e); if (!moved && Math.hypot(x - sx, y - sy) < 3) return; moved = true; const dt = clamp((e.timeStamp - last) / 1000, 0.001, 0.05); last = e.timeStamp; past.push([x, y, last]); while (past.length > 2 && last - past[0][2] > 90) past.shift(); h.move(x, y, x - lx, y - ly, dt); lx = x; ly = y })
    const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; this.held = false; this.idle = 0; const a = past[0], b = past[past.length - 1], s = Math.max(0.012, (b[2] - a[2]) / 1000), stale = e.timeStamp - b[2] > 90; h.up(stale ? 0 : (b[0] - a[0]) / s, stale ? 0 : (b[1] - a[1]) / s, moved) }
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end)
  }
  /** The mouse passing over without pressing. */
  brush(fn: (x: number, y: number, dx: number, dy: number) => void) { let px = NaN, py = 0; this.el.addEventListener('pointerleave', () => { px = NaN }); this.el.addEventListener('pointermove', (e) => { const r = this.el.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H; if (!Number.isNaN(px) && !e.buttons && e.pointerType === 'mouse' && !calm.matches) fn(x, y, clamp(x - px, -30, 30), clamp(y - py, -30, 30)); px = x; py = y }) }
  /** Arrow keys give -1 or 1, Enter and Space give 0. */
  keys(fn: (d: number) => void) { this.grab.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, Enter: 0, ' ': 0 }[e.key]; if (d === undefined || e.metaKey || e.ctrlKey) return; e.preventDefault(); this.idle = 0; fn(d) }) }
}
