import type { Icon } from './icons'
import { clock, SONGS } from './covers'
import { Blob_, clamp, drum, font, icon, INK, lerp, playPause, ramp, Roll, SOFT, soft, Spring, swap, text, Water, Widget, type Ctx } from './kit'
const panel = (w: number, h: number, r = 48) => new Blob_(w / 2, h / 2, w, h, r, 0, 30, 170, 0.86)
/** The whole panel is the control. Pull anywhere and the liquid follows. */
export class Volume extends Widget {
  id = 'volume'; label = 'Volume'; cols = 1; rows = 2
  v = 62; private was = 62; private y0 = 0; private v0 = 0; private lx = 0
  hull = [panel(220, 460)]; water = new Water(460 - 4.6 * 62, 26); private read = new Roll(3, 62); rolls = [this.read]; private off = new Spring(0, 200, 1); springs = [this.off]
  tops = [new Blob_(110, 392, 88, 88)]
  /** Close to either end the surface goes past it, so full is full and empty is empty, waves and all. */
  private top() { return 460 - 4.6 * this.v - 24 * ramp(90, 100, this.v) + 16 * ramp(8, 0, this.v) }
  private moved = 0
  private put(v: number, byHand = false) { this.v = clamp(v, 0, 100); if (this.v > 0.5) this.was = this.v; if (byHand) this.read.jump(this.v); else { this.read.set(this.v); this.water.y.to = this.top() } this.off.to = this.v < 0.5 ? 1 : 0 }
  mount() {
    this.slider({ label: 'Volume', min: 0, max: 100, step: 5, upright: true, at: () => [110, 230, 220, 460], now: () => this.v, say: () => `${Math.round(this.v)} percent`, to: (v) => { this.water.x = 110; this.put(v) },
      grab: (x, y) => { this.moved = 0; this.y0 = y; this.v0 = clamp((460 - this.water.y.x) / 4.6, 0, 100); this.lx = x },
      drag: (x, y) => {
        this.moved = Math.max(this.moved, Math.abs(y - this.y0)); if (this.moved < 4) return
        const v = this.v0 + (this.y0 - y) / 4.6, over = soft(v, 0, 100, 14) - clamp(v, 0, 100), b = this.hull[0]
        this.put(v, true); this.water.hold(this.top(), x); this.water.tilt.v += clamp((x - this.lx) * 0.012, -0.3, 0.3); this.lx = x
        b.to(110, 230 - over, 220 - Math.abs(over) * 0.55, 460 + Math.abs(over) * 1.6)
      },
      drop: () => { this.hull[0].to(110, 230, 220, 460); if (this.moved < 4) { this.water.x = clamp(this.lx, 44, 176); this.put(Math.round((460 - this.y0) / 4.6)) } } })
    this.button(() => (this.v < 0.5 ? 'Unmute' : 'Mute'), this.tops[0], () => { this.water.x = 110; this.put(this.v < 0.5 ? this.was : 0) })
  }
  paint(c: Ctx) { text(c, 'Volume', 28, 44, 17, 500); const x = this.read.draw(c, 26, 104, 58); text(c, '%', x + 3, 104, 24, 500) }
  over(c: Ctx) { swap(c, this.off.x, () => icon(c, 'speaker', 110, 392, 34 * (1 + 0.1 * this.tops[0].press.x)), () => icon(c, 'muted', 110, 392, 34)) }
}

/** The panel is the record cover, seen through glass. A new song pours in from the side it comes from. */
export class Player extends Widget {
  id = 'player'; label = 'Now playing'; cols = 2; rows = 2; meltTops = 12
  private i = 0; private at = 47; private on = false; private t = 0; private beat = new Spring(0, 30, 1); private stack: { i: number; from: number; at: number; t: Spring }[] = [{ i: 0, from: 1, at: 47, t: new Spring(1) }]
  hull = [panel(460, 460, 52)]; private face = new Spring(0, 260, 0.9); private held = new Spring(0, 300, 0.8); springs = [this.face, this.held, this.beat]
  tops = [new Blob_(0, 0, 0, 0, 999, 0, 999, 260, 0.72), new Blob_(0, 0, 0, 0, 999, 1, 999, 260, 0.72), new Blob_(0, 0, 0, 0, 999, 0, 999, 260, 0.72), new Blob_(0, 326, 16, 16, 999, 0, 999, 420, 0.8)]
  private nudge = [new Spring(0, 320, 0.42), new Spring(0, 320, 0.42)]; private eye = [new Spring(0, 60, 1), new Spring(0, 60, 1)]
  /** The cover has layers at different depths; they part a little as you move past. */
  look(x: number, y: number) { this.eye[0].to = x; this.eye[1].to = y }
  private knob() { return 28 + 404 * (this.at / SONGS[this.i].long) }
  constructor() { super(); this.springs.push(...this.nudge, ...this.eye); this.row(-1); for (const b of this.tops.slice(0, 3)) b.set(...b.box); this.tops[3].x.set(this.knob()) }
  /** Three buttons share one row. The one being pressed takes room from its neighbours. */
  private row(down: number) { const w = [1, this.on ? 1.9 : 1.35, 1].map((v, i) => v + (i === down ? 0.34 : 0)), sum = w[0] + w[1] + w[2]; let x = 24; w.forEach((v, i) => { const W = (392 * v) / sum; this.tops[i].to(x + W / 2, 394, W, 84); x += W + 10 }) }
  private go(d: number) {
    this.nudge[d < 0 ? 0 : 1].v += d * 190; const from = this.at; if (d < 0 && this.at > 4) { this.at = 0; this.tops[3].x.to = this.knob(); return }
    this.i = (this.i + d + SONGS.length) % SONGS.length; this.at = 0; this.stack[this.stack.length - 1].at = from
    const t = new Spring(0, 62, 1); t.to = 1; this.stack.push({ i: this.i, from: d, at: 0, t }); this.tops[3].x.to = this.knob()
  }
  private seek(x: number) { this.at = clamp((x - 28) / 404, 0, 1) * SONGS[this.i].long; this.tops[3].x.to = this.knob() }
  mount() {
    this.slider({ label: 'Song position', min: 0, max: 100, step: 5, at: () => [230, 326, 420, 44], now: () => (this.at / SONGS[this.i].long) * 100, say: () => `${clock(this.at)} of ${clock(SONGS[this.i].long)}`,
      to: (v) => this.seek(28 + 4.04 * v), grab: (x) => { this.held.to = 1; this.tops[3].down(); this.tops[3].to(this.knob(), 326, 44, 32); this.seek(x) }, drag: (x) => { this.seek(x); if (Math.abs(this.tops[3].x.x - this.knob()) < 24) this.tops[3].x.set(this.knob()) }, drop: () => { this.held.to = 0; this.tops[3].up(); this.tops[3].to(this.knob(), 326, 16, 16) } })
    const names = [() => 'Previous song', () => (this.on ? 'Pause' : 'Play'), () => 'Next song'], acts = [() => this.go(-1), () => { this.on = !this.on; this.face.to = this.beat.to = this.on ? 1 : 0; this.row(-1) }, () => this.go(1)]
    names.forEach((n, i) => { const b = this.button(n, this.tops[i], acts[i]); b.addEventListener('pointerdown', () => { this.row(i); this.wake() }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, () => { this.row(-1); this.wake() }) }); this.voice()
  }
  changed() { const s = SONGS[this.i], say = this.on ? `${s.name} by ${s.by}` : ''; if (this.said.textContent !== say) this.said.textContent = say; super.changed() }
  settle() { super.settle(); for (const s of this.stack) s.t.set(1) }
  tick(dt: number) {
    let on = false; if (this.beat.x > 0.001) { this.t += dt * this.beat.x; on = true }
    this.lively = this.on; if (this.on && !this.held.to) { const was = Math.floor(this.at); this.at += dt; if (Math.floor(this.at) !== was && document.activeElement?.getAttribute('role') !== 'slider') this.tell(); if (this.at >= SONGS[this.i].long) this.go(1); this.tops[3].x.to = this.knob() }
    for (const s of this.stack) { s.t.step(dt); on ||= s.t.awake } while (this.stack.length > 1 && !this.stack[1].t.awake) this.stack.shift(); return on
  }
  paint(c: Ctx) {
    this.stack.forEach((s, n) => {
      const next = this.stack[n + 1]?.t.x ?? 0, words = (n || this.stack.length > 1 ? ramp(0.42, 0.85, s.t.x) : 1) * (1 - ramp(0.05, 0.42, next)), e = ramp(0, 1, s.t.x) * 0.35 + s.t.x * 0.65, last = s === this.stack[this.stack.length - 1]; c.save()
      if (s.t.x < 0.999) { const x = lerp(-10, 560, e), b = Math.sin(Math.PI * clamp(e, 0, 1)) * 92; c.beginPath(); c.save(); if (s.from > 0) { c.translate(460, 0); c.scale(-1, 1) } c.moveTo(-30, -30); c.lineTo(x - b, -30); c.bezierCurveTo(x + b * 0.5, 90, x + b * 1.1, 180, x + b * 0.35, 262); c.bezierCurveTo(x - b * 0.3, 330, x - b * 0.1, 400, x - b * 0.8, 490); c.lineTo(-30, 490); c.closePath(); c.restore(); c.clip() }
      SONGS[s.i].draw(c, this.t + s.i * 3, this.eye[0].x, this.eye[1].x); const g = c.createLinearGradient(0, 190, 0, 460); g.addColorStop(0, 'rgb(20 6 14 / 0)'); g.addColorStop(0.4, 'rgb(20 6 14 / .5)'); g.addColorStop(1, 'rgb(20 6 14 / .72)'); c.fillStyle = g; c.fillRect(-20, 190, 500, 290)
      const slide = (1 - s.t.x) * 40 * s.from, song = SONGS[s.i]; c.globalAlpha = words; text(c, song.name, 28 + slide, 264, 34, 600, '#fff'); swap(c, last ? this.held.x : 0, () => text(c, song.by, 28 + slide * 1.5, 292, 17, 500, 'rgb(255 255 255 / .86)'), () => text(c, clock(this.at), 28, 292, 17, 600, '#fff')); text(c, `−${clock(song.long - (last ? this.at : s.at))}`, 432, 292, 17, 500, 'rgb(255 255 255 / .86)', 'right'); c.restore()
    })
    const h = 5 + 5 * this.held.x, bar = (w: number, f: string) => { c.beginPath(); c.roundRect(28, 326 - h / 2, w, h, h / 2); c.fillStyle = f; c.fill() }; bar(404, 'rgb(255 255 255 / .32)'); bar(Math.max(h, this.tops[3].x.x - 28), '#fff')
  }
  over(c: Ctx) { const [a, b, d] = this.tops; icon(c, 'back', a.x.x - 1 + this.nudge[0].x, 394, 28, '#fff'); playPause(c, b.x.x, 394, 36 * (1 + 0.08 * b.press.x), this.face.x); icon(c, 'next', d.x.x + 1 + this.nudge[1].x, 394, 28, '#fff') }
}

/** Four switches. Whatever is on joins up with its neighbours into one piece. */
export class Connect extends Widget {
  id = 'connect'; label = 'Connections'; cols = 1; rows = 1; melt = 11
  private items: { name: string; icon: Icon; on: boolean }[] = [{ name: 'Wi-Fi', icon: 'wifi', on: true }, { name: 'Bluetooth', icon: 'bluetooth', on: true }, { name: 'Mobile', icon: 'mobile', on: false }, { name: 'Hotspot', icon: 'hotspot', on: false }]
  hull = [...this.items.map((_, i) => new Blob_(51 + (i % 2) * 118, 51 + (i >> 1) * 118, 102, 102, 36, 0, 26, 230, 0.7)), new Blob_(110, 110, 0, 0, 0, 1, 26, 230, 0.9)]; private sign = this.items.map((x) => new Spring(x.on ? 1 : 0, 34, 0.9)); springs = this.sign
  constructor() { super(); this.join(); for (const b of this.hull) { b.set(...b.box, b.r.to); b.gel.set(b.gel.to) } }
  private join() {
    const on = this.items.map((x) => x.on), all = on.every(Boolean)
    on.forEach((o, i) => { const across = o && on[i ^ 1] ? 30 : 0, down = o && on[i ^ 2] ? 30 : 0, sx = i % 2 ? -1 : 1, sy = i > 1 ? -1 : 1; this.hull[i].to(51 + (i % 2) * 118 + (sx * across) / 2, 51 + (i >> 1) * 118 + (sy * down) / 2, 102 + across, 102 + down); this.hull[i].gel.to = this.sign[i].to = o ? 1 : 0 })
    this.hull[4].to(110, 110, all ? 76 : 0, all ? 76 : 0, all ? 20 : 0)
  }
  mount() { this.items.forEach((it, i) => this.button(() => it.name, this.hull[i], () => { it.on = !it.on; this.join() }, { on: () => it.on, dim: true })) }
  /** Each sign comes on the way its radio does: waves travel out, bars climb, the rune turns over. */
  paint(c: Ctx) {
    this.items.forEach((it, i) => {
      const x = 51 + (i % 2) * 118, y = 51 + (i >> 1) * 118, b = this.hull[i], s = (it.name === 'Bluetooth' ? 32 : 34) * (1 - 0.1 * b.press.x), t = this.sign[i].x, cy = y - 11, live = this.sign[i].awake && t < 0.985
      if (it.icon === 'bluetooth') { c.save(); c.translate(x, cy); c.scale(live ? Math.max(0.04, Math.abs(Math.cos(t * Math.PI))) : 1, 1); icon(c, it.icon, 0, 0, s); c.restore() }
      else if (!live) icon(c, it.icon, x, cy, s)
      else { icon(c, it.icon, x, cy, s, INK, 0.26); c.save(); c.beginPath(); if (it.icon === 'mobile') c.rect(x - s / 2, cy - s, s * t, s * 2); else c.arc(x, it.icon === 'wifi' ? cy + s * 0.3 : cy, s * 0.95 * t, 0, 7); c.clip(); icon(c, it.icon, x, cy, s); c.restore() }
      text(c, it.name, x, y + 29, 14, 500, INK, 'center')
    })
  }
}

/** One wheel of a picker: it follows the finger, runs on when flicked and stops on a number. */
class Wheel {
  at: Spring; private from = 0; private y0 = 0; private last = 0; private when = 0; private v = 0; moved = 0
  constructor(n: number, public top: number) { this.at = new Spring(n, 130, 1) }
  get n() { return clamp(Math.round(this.at.to), 0, this.top) }
  grab(y: number) { this.at.set(this.at.x); this.from = this.at.x; this.y0 = this.last = y; this.when = performance.now(); this.v = this.moved = 0 }
  drag(y: number) { const now = performance.now(), dt = Math.max(1, now - this.when) / 1000; this.v = lerp(this.v, (this.last - y) / 40 / dt, 0.5); this.last = y; this.when = now; this.moved = Math.max(this.moved, Math.abs(y - this.y0)); this.at.set(soft((this.from + (this.y0 - y) / 40) * 40, 0, this.top * 40, 22) / 40) }
  drop() { if (performance.now() - this.when > 90) this.v = 0; const v = this.v; this.at.to = this.moved < 5 ? clamp(Math.round(this.at.x) + (this.y0 > 100 ? 1 : this.y0 < 52 ? -1 : 0), 0, this.top) : clamp(Math.round(this.at.x + v * 0.16), 0, this.top); this.at.v = this.moved < 5 ? 0 : clamp(v, -40, 40) }
}
/** Roll the wheels to set it. Time is the water: Start splits the button in two and the box drains until none is left. */
export class Timer extends Widget {
  id = 'timer'; label = 'Timer'; cols = 1; rows = 1; meltTops = 20
  private left = 90; private mode: 'ready' | 'run' | 'rest' | 'done' = 'ready'; private wait = 0
  private wm = new Wheel(1, 9); private ws = new Wheel(6, 11); private rim = new Spring(1, 120, 1)
  hull = [panel(220, 220)]; water = new Water(this.depth(), 34); private m = new Roll(1, 1); private s = new Roll(2, 30, 2); rolls = [this.m, this.s]; private apart = new Spring(0, 200, 0.95); private face = new Spring(1, 260, 0.9); private over_ = new Spring(0, 160, 1); springs = [this.apart, this.face, this.over_, this.rim, this.wm.at, this.ws.at]
  tops = [new Blob_(110, 170, 176, 58, 999, 0, 999, 230, 0.78), new Blob_(110, 170, 176, 58, 999, 0, 999, 230, 0.78)]
  private get set_() { return Math.max(5, this.wm.n * 60 + this.ws.n * 5) }
  /** A real tank empties slowly at first and quickly at the end; so does this one. */
  private depth() { return 232 - Math.pow(this.left / 600, 0.4) * 212 }
  private show() { const n = Math.ceil(this.left - 1e-6); this.m.set(Math.floor(n / 60)); this.s.set(n % 60); this.water.y.to = this.depth() }
  private chosen() { this.left = this.set_; this.show(); this.m.settle(); this.s.settle() }
  private to(mode: Timer['mode']) {
    if (this.mode === 'ready' && this.wm.n + this.ws.n === 0) { this.ws.at.to = 1; this.chosen() }
    this.mode = mode; const split = mode === 'run' || mode === 'rest'; this.apart.to = split ? 1 : 0; this.rim.to = mode === 'ready' ? 1 : 0; this.face.to = mode === 'rest' ? 0 : 1; this.over_.to = mode === 'done' ? 1 : 0; this.tops[0].to(split ? 60 : 110, 170, split ? 80 : 176, split ? 64 : 58); this.tops[1].to(split ? 160 : 110, 170, split ? 80 : 176, split ? 64 : 58)
    this.lively = mode === 'run'; this.drain = mode === 'run' ? 0.3 : 0; this.water.x = 110
    if (mode === 'ready') { this.left = this.set_; this.show() } if (mode === 'done') { this.wait = 2.4; this.said.textContent = 'Timer done' } else if (mode === 'run') this.said.textContent = ''
  }
  mount() {
    const wheel = (label: string, w: Wheel, x: number, wide: number, unit: number) => this.slider({ label, min: 0, max: w.top * unit, step: unit, upright: true, at: () => [x, 74, wide, 128], now: () => w.n * unit, say: () => `${w.n * unit} ${label.toLowerCase().slice(0, w.n * unit === 1 ? -1 : undefined)}`, off: () => this.mode !== 'ready', firm: 0.45, to: (v) => { w.at.to = Math.round(v / unit); this.chosen() },
      grab: (_x, y) => w.grab(y), drag: (_x, y) => { w.drag(y); this.chosen() }, drop: () => { w.drop(); this.chosen() } })
    wheel('Minutes', this.wm, 55, 98, 1); wheel('Seconds', this.ws, 159, 110, 5)
    this.button(() => ({ ready: 'Start timer', run: 'Pause timer', rest: 'Resume timer', done: 'Reset timer' })[this.mode], this.tops[0], () => this.to(this.mode === 'run' ? 'rest' : this.mode === 'done' ? 'ready' : 'run'))
    // While the two halves are one button, the right half must work too.
    const b = this.button(() => 'Stop timer', this.tops[1], () => this.to(this.mode === 'ready' ? 'run' : 'ready')); this.voice(); this.right = b
  }
  private right?: HTMLButtonElement
  protected tell() { super.tell(); if (this.right) { const one = this.mode === 'ready' || this.mode === 'done'; this.right.tabIndex = one ? -1 : 0; this.right.toggleAttribute('aria-hidden', one); if (one) { this.right.setAttribute('aria-hidden', 'true'); if (document.activeElement === this.right) this.el.querySelector('button')?.focus() } } }
  tick(dt: number) { if (this.mode === 'run') { const before = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); if (Math.ceil(this.left) !== before) this.show(); this.water.y.to = this.depth(); if (this.left === 0) { this.touch(110, 110, 1); this.to('done'); this.tell() } } else if (this.mode === 'done' && (this.wait -= dt) <= 0) { this.to('ready'); this.tell() } return this.mode === 'done' }
  paint(c: Ctx) {
    swap(c, this.over_.x, () => {
      c.font = font(56); const w = c.measureText('0').width, x = 110 - (w * 3 + 18) / 2, near = this.rim.x, pick = near > 0.01
      if (pick && this.mode === 'ready') {
        c.textAlign = 'center'; c.fillStyle = INK
        for (const [wh, cx, pad] of [[this.wm, [x + w / 2], 1], [this.ws, [x + w * 1.5 + 18, x + w * 2.5 + 18], 2]] as const) for (let i = Math.max(0, Math.floor(wh.at.x) - 2); i <= Math.min(wh.top, Math.ceil(wh.at.x) + 2); i++) {
          const a = (i - wh.at.x) * 0.82, k = Math.cos(a); if (k <= 0.05) continue; c.globalAlpha = lerp(Math.pow(k, 5) * 0.8, 1, ramp(0.3, 0, Math.abs(a))) * (Math.abs(a) < 0.3 ? 1 : near); const t = String(pad === 2 ? i * 5 : i).padStart(pad, '0'); cx.forEach((q, n) => drum(c, t[n], q, 94, 56, a, 52))
        } c.globalAlpha = 1
      } else { this.m.draw(c, x, 94, 56); this.s.draw(c, x + w + 18, 94, 56) }
      text(c, ':', x + w + 9, 89, 48, 500, INK, 'center')
    }, () => text(c, 'Time’s up', 110, 90, 34, 600, INK, 'center'))
  }
  over(c: Ctx) { swap(c, this.apart.x, () => swap(c, this.over_.x, () => text(c, 'Start', 110, 177, 20, 600, INK, 'center'), () => text(c, 'Reset', 110, 177, 20, 600, INK, 'center')), () => { playPause(c, this.tops[0].x.x, 170, 25, this.face.x); icon(c, 'stop', this.tops[1].x.x, 170, 25) }) }
}

type Plan = [string, string]
const PLANS: Plan[][] = [[['9:30', 'Stand-up with design'], ['14:00', 'Dentist']], [['11:00', 'Portfolio review'], ['19:30', 'Dinner at Ana’s']], [['8:15', 'Train to Porto']], [['10:00', 'Studio visit'], ['16:45', 'Call with Theo']], [['12:30', 'Lunch with Nora'], ['18:00', 'Pick up the keys']], [['9:00', 'Farmers’ market']], []]
/** A drop you slide along the week. It bends the date under it, and the day below follows. */
export class Week extends Widget {
  id = 'week'; label = 'This week'; cols = 2; rows = 1
  private days: Date[]; private now: number; private day: number; private from: number; private turn = new Spring(1, 210, 1); springs = [this.turn]; private off = 0
  hull = [panel(460, 220)]; tops: Blob_[]
  constructor(today = new Date()) { super(); this.now = (today.getDay() + 6) % 7; this.day = this.from = this.now; this.days = Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - this.now + i)); this.tops = [new Blob_(this.cx(this.day), 62, 60, 84, 28, 1, 999, 300, 0.76)] }
  private cx(i: number) { return 48 + i * (364 / 6) }
  private pick(i: number) { if (i === this.day) return; if (this.turn.x > 0.5) { this.from = this.day; this.turn.x = 0 } this.day = i; this.turn.to = 1 }
  mount() {
    const name = (i: number) => this.days[i].toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })
    this.slider({ label: 'Day', min: 0, max: 6, step: 1, at: () => [230, 62, 460, 104], now: () => this.day, say: () => `${name(this.day)}. ${PLANS[this.day].map((p) => p.join(' ')).join(', ') || 'Nothing planned'}`, to: (v) => { this.pick(Math.round(v)); this.tops[0].x.to = this.cx(this.day) },
      grab: (x) => { const b = this.tops[0]; b.down(); this.off = Math.abs(x - b.x.x) < 32 ? x - b.x.x : 0; if (!this.off) this.hold(x) }, drag: (x) => this.hold(x), drop: () => { this.tops[0].up(); this.tops[0].x.to = this.cx(this.day) } })
  }
  private hold(x: number) { const b = this.tops[0], at = soft(x - this.off, 48, 412, 12); if (Math.abs(b.x.x - at) < 20) b.x.set(at); else b.x.to = at; this.pick(clamp(Math.round((x - this.off - 48) / (364 / 6)), 0, 6)) }
  paint(c: Ctx) {
    this.days.forEach((d, i) => { const x = this.cx(i), near = 1 - clamp(Math.abs(this.tops[0].x.x - x) / 40, 0, 1); text(c, 'MTWTFSS'[i], x, 43, 15, 500, SOFT, 'center'); c.globalAlpha = 1 - ramp(0.5, 0.85, near); text(c, String(d.getDate()), x, 78, 25, i === this.now ? 700 : 500, INK, 'center'); c.globalAlpha = 1 })
    const t = this.turn.x, d = Math.sign(this.day - this.from) || 1, list = (i: number, s: number) => { const p = PLANS[i]; if (!p.length) text(c, 'Nothing planned', 28 + s, 152, 20, 500); p.forEach(([h, n], k) => { text(c, h, 28 + s, 152 + k * 34, 20, 500, SOFT); text(c, n, 96 + s * 1.25, 152 + k * 34, 20, 500) }) }
    const turn = (i: number, a: number) => { c.save(); c.globalAlpha *= Math.max(0, Math.cos(a)); c.translate(0, 162 + Math.sin(a) * 34); c.scale(1, Math.max(0.02, Math.cos(a))); c.translate(0, -162); list(i, 0); c.restore() }
    c.save(); c.beginPath(); c.rect(12, 112, 436, 108); c.clip(); const a = Math.PI / 2; if (t < 0.5) turn(this.from, -t * 2 * a * d); else turn(this.day, (1 - t) * 2 * a * d); c.restore()
  }
  /** The same dates a little larger, showing only through the drop. */
  over(c: Ctx) {
    const b = this.tops[0], p = b.press.x * 5, w = b.w.x + p * 2 - 6, h = b.h.x + p * 2 - 6; c.save(); c.beginPath(); c.roundRect(b.x.x - w / 2, b.y.x - h / 2, w, h, 26); c.clip()
    this.days.forEach((d, i) => { const x = this.cx(i), at = b.x.x + (x - b.x.x) * 1.25; if (Math.abs(at - b.x.x) > 60) return; text(c, 'MTWTFSS'[i], at, 42, 15, 600, INK, 'center'); text(c, String(d.getDate()), at, 82, 31, 600, INK, 'center') }); c.restore()
  }
}

const REPLIES = [['On my way', 132, 'See you soon'], ['Running late', 140, 'No rush'], ['Can’t tonight', 144, 'Another time, then']] as const
/** Pick a reply and it lets go of the message as a piece of its own. Take it back and the two are one again. */
export class Message extends Widget {
  id = 'message'; label = 'Message from Nora'; cols = 2; rows = 1; melt = 26
  private sent = -1; private last = 0; private s = new Spring(0, 120, 1); private t = 0; private typing = new Spring(0, 200, 1); private back = new Spring(0, 160, 1); springs = [this.s, this.typing, this.back]
  hull = [panel(460, 220), new Blob_(230, 172, 0, 0, 0, 0, 30, 130, 0.84)]; tops: Blob_[]
  constructor() { super(); let x = 12; this.tops = REPLIES.map(([, w]) => { const b = new Blob_(x + w / 2, 174, w, 68, 999, 0, 999, 210, 0.82); x += w + 10; return b }); this.home = this.tops.map((b) => b.box) }
  private home
  private send(i: number) { this.sent = this.last = i; this.t = 0; const [x, y, w, h] = this.home[i], [a, b] = this.hull; b.set(x, y, w, h, 34).to(460 - 124, 167, 248, 106, 46); b.gel.set(0); b.gel.to = 1; b.r.to = 48; a.to(150, 46, 300, 92, 44); this.s.to = 1; this.tops.forEach((t, k) => { if (k) { t.w.k = t.h.k = 900; t.to(this.home[k][0], y, 0, 0) } else t.to(74, 174, 148, 68) }) }
  private undo() { const [a, b] = this.hull, [x, y, w] = this.home[this.last]; this.sent = -1; this.typing.to = this.back.to = 0; a.to(230, 110, 460, 220, 48); b.to(x, y, w * 0.6, 30, 15); b.gel.to = 0; this.s.to = 0; this.tops.forEach((t, k) => { t.w.k = t.h.k = 210; t.to(...this.home[k]) }) }
  mount() { REPLIES.forEach(([label], i) => this.button(() => (this.sent < 0 ? `Reply: ${label}` : 'Unsend'), this.tops[i], () => { if (this.sent < 0) this.send(i); else this.undo(); this.said.textContent = this.sent < 0 ? 'Reply taken back' : `Sent: ${label}` }, { gone: () => this.sent >= 0 && i !== 0 })); this.voice() }
  tick(dt: number) {
    const b = this.hull[1]; if (this.sent < 0 && b.w.x > 0 && !b.w.awake) b.set(230, 172, 0, 0, 0)
    if (this.sent < 0 || this.back.to) return false; this.t += dt; if (this.t > 0.95) this.typing.to = 1; if (this.t > 2.7) { this.back.to = 1; this.touch(150, 46, 0.6); this.said.textContent = `Nora: ${REPLIES[this.sent][2]}` } return true
  }
  paint(c: Ctx) {
    const s = this.s.x, a = this.hull[0], right = a.x.x + a.w.x / 2 - 28; text(c, 'Nora', 28, lerp(48, 38, s), 17, 600); text(c, '6:42', right, lerp(48, 38, s), 17, 500, SOFT, 'right')
    // Three beads bob while she types, and settle into her answer.
    swap(c, this.typing.x, () => text(c, 'Still on for seven tonight?', 28, lerp(92, 66, s), lerp(27, 19, Math.min(1, s * 1.3)), 500), () => swap(c, this.back.x, () => {
      for (let i = 0; i < 3; i++) { const k = Math.max(0, Math.sin(this.t * 7.5 - i * 0.85)), x = 34 + i * 17, y = 60 - k * 5, r = 5 + k * 0.8, g = c.createRadialGradient(x - 1.6, y - 2.2, 0.4, x, y, r); g.addColorStop(0, '#8d94a3'); g.addColorStop(1, '#2b303c'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
    }, () => text(c, REPLIES[this.last][2], 28, 66, 19, 500)))
    const b = this.hull[1]; if (s > 0.02) { c.globalAlpha = this.sent < 0 ? ramp(0.6, 1, s) : ramp(0.3, 0.85, s); text(c, REPLIES[this.last][0], b.x.x, b.y.x + 9, 27, 600, INK, 'center'); c.globalAlpha = 1 }
  }
  over(c: Ctx) {
    const s = this.s.x
    REPLIES.forEach(([label], i) => { const b = this.tops[i], a = 1 - ramp(0, 0.4, s); if (a > 0.01) { c.globalAlpha = a; text(c, label, b.x.x, b.y.x + 6, 18, 600, INK, 'center') } if (i === 0 && s > 0.35) { c.globalAlpha = ramp(0.45, 1, s); text(c, 'Unsend', b.x.x, b.y.x + 6, 18, 600, INK, 'center') } }); c.globalAlpha = 1
  }
}
const MIX = (stops: [number, number, number, number][], v: number): [number, number, number] => { let i = 0; while (i < stops.length - 2 && v > stops[i + 1][0]) i++; const a = stops[i], b = stops[i + 1], t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)] }
const WARMTH: [number, number, number, number][] = [[10, 0.16, 0.48, 1], [16, 0.36, 0.8, 1], [18.5, 0.95, 0.94, 0.88], [21, 1, 0.68, 0.28], [25, 1, 0.47, 0.18], [30, 1, 0.24, 0.12]]
/** A ball rolls along a groove. Cold creeps in from the edge of the glass as frost; heat makes the air above it swim. */
export class Climate extends Widget {
  id = 'climate'; label = 'Temperature'; cols = 2; rows = 1
  private v = 21; private at = new Spring(21, 210, 0.82); private read = new Roll(2, 21); private half = new Spring(0, 220, 1); private lag = new Spring(21, 46, 0.62); private cold = new Spring(0, 30, 1); private hot = new Spring(0, 30, 1); private word = new Spring(1, 170, 1); private now = 'Comfortable'; private was = 'Comfortable'; private off = 0
  rolls = [this.read]; springs = [this.at, this.half, this.lag, this.cold, this.hot, this.word]; hull = [panel(460, 220)]; tops = [new Blob_(this.px(21), 164, 76, 76, 999, 0.9, 999, 300, 0.8)]
  private px(v: number) { return 62 + ((v - 10) / 20) * 336 }
  private put(v: number, hand = false) {
    v = clamp(Math.round(v * 2) / 2, 10, 30); if (v !== this.v) { this.v = v; if (hand) this.read.jump(Math.floor(v)); else this.read.set(Math.floor(v)); this.half.to = v % 1 ? 1 : 0; this.cold.to = ramp(17, 11, v); this.hot.to = ramp(24, 30, v) } if (!hand) this.at.to = v
    const w = v < 14 ? 'Cold' : v < 18 ? 'Cool' : v < 23.5 ? 'Comfortable' : v < 27 ? 'Warm' : 'Hot'; if (w !== this.now) { this.was = this.now; this.now = w; this.word.set(0); this.word.to = 1 }
  }
  mount() {
    this.slider({ label: 'Temperature', min: 10, max: 30, step: 0.5, at: () => [230, 164, 440, 92], now: () => this.v, say: () => `${this.v} degrees, ${this.now.toLowerCase()}`, to: (v) => this.put(v),
      grab: (x) => { const b = this.tops[0]; b.down(); this.off = Math.abs(x - b.x.x) < 42 ? x - b.x.x : 0; if (!this.off) this.hold(x) }, drag: (x) => this.hold(x), drop: () => { this.tops[0].up(); this.at.to = this.v } })
  }
  private hold(x: number) { const at = 10 + ((soft(x - this.off, 62, 398, 14) - 62) / 336) * 20; if (Math.abs(this.at.x - at) < 1.6) this.at.set(at); else this.at.to = at; this.put(at, true) }
  tick() { this.lag.to = this.at.x; const b = this.tops[0]; b.x.set(this.px(this.at.x)); b.hue = MIX(WARMTH, this.at.x); this.mood = [this.cold.x, this.hot.x]; this.lively = this.hot.x > 0.05; return false }
  paint(c: Ctx) {
    const x = this.px(this.at.x), e = this.read.draw(c, 26, 82, 58); c.globalAlpha = ramp(0.45, 1, this.half.x); text(c, '.5', e, 82, 58 * 0.62, 500); c.globalAlpha = 1; text(c, '°', e + 33 * this.half.x, 82, 58, 500)
    text(c, 'Living room', 432, 48, 17, 500, INK, 'right'); swap(c, this.word.x, () => text(c, this.was, 432, 74, 17, 500, SOFT, 'right'), () => text(c, this.now, 432, 74, 17, 500, SOFT, 'right'))
    // Marks stand up as the ball goes by.
    for (let i = 0; i <= 40; i++) { const m = 62 + i * 8.4, near = Math.exp(-(((m - x) / 30) ** 2)), big = i % 10 === 0; c.fillStyle = `rgb(16 18 24 / ${0.3 + 0.55 * near})`; c.beginPath(); c.roundRect(m - 0.9, 116 - (big ? 9 : 5) - near * 9, 1.8, (big ? 9 : 5) + near * 4, 0.9); c.fill() }
    // The groove, cut into the glass, with its warmth behind the ball.
    const g = c.createLinearGradient(0, 144, 0, 184); g.addColorStop(0, 'rgb(20 50 110 / .34)'); g.addColorStop(0.35, 'rgb(20 50 110 / .13)'); g.addColorStop(1, 'rgb(255 255 255 / .34)'); c.beginPath(); c.roundRect(28, 144, 404, 40, 20); c.fillStyle = g; c.fill()
    const h = c.createLinearGradient(34, 0, Math.max(60, x), 0), rgb = (v: number, a = 1) => `rgb(${MIX(WARMTH, v).map((n) => Math.round(n * 255)).join(' ')} / ${a})`; for (let i = 0; i <= 4; i++) h.addColorStop(i / 4, rgb(10 + ((this.at.x - 10) * i) / 4, 0.95)); c.beginPath(); c.roundRect(34, 150, Math.max(28, x - 34), 28, 14); c.fillStyle = h; c.fill()
    const sh = c.createLinearGradient(0, 150, 0, 178); sh.addColorStop(0, 'rgb(255 255 255 / .5)'); sh.addColorStop(0.3, 'rgb(255 255 255 / 0)'); sh.addColorStop(1, 'rgb(0 0 0 / .1)'); c.fillStyle = sh; c.fill()
  }
  /** A grip of three lines on the ball. It rolls with your hand and rights itself after, like a ball with a weight in it. */
  over(c: Ctx) {
    const b = this.tops[0], r = 32 + b.press.x * 5, roll = (this.at.x - this.lag.x) * 0.44; c.lineCap = 'round'
    for (let i = 0; i < 9; i++) { const a = ((((roll + Math.floor(i / 3) * ((2 * Math.PI) / 3) + ((i % 3) - 1) * 0.3) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, k = Math.cos(a); if (k < 0.12) continue; const x = b.x.x + Math.sin(a) * r; c.beginPath(); c.moveTo(x, 164 - 8 * k); c.lineTo(x, 164 + 8 * k); c.strokeStyle = `rgb(16 18 24 / ${0.62 * k})`; c.lineWidth = 2.6 * k; c.stroke() }
  }
}

/** The torch from the Dynamic Island: up and down for how bright, side to side for how wide. */
export class Torch extends Widget {
  id = 'torch'; label = 'Flashlight'; cols = 1; rows = 2
  private p = 0.7; private wide = 0.42; private on = true; private power = new Spring(0.7, 130, 0.9); private span = new Spring(0.42, 200, 0.85); private x0 = 0; private y0 = 0; private p0 = 0; private w0 = 0; private read = new Roll(3, 70); private lit = new Spring(1, 180, 1)
  rolls = [this.read]; springs = [this.power, this.span, this.lit]; hull = [Object.assign(panel(220, 460), { hue: [0.06, 0.068, 0.095] })]; tops = [new Blob_(110, 330, 92, 92)]
  constructor() { super(); this.hull[0].gel.set(1); this.hull[0].bevel = 34 }
  private set(p: number, w: number) { const was = this.on; this.p = clamp(p, 0, 1); this.wide = clamp(w, 0.16, 0.92); this.on = this.p > 0.02; this.power.to = this.on ? this.p : 0; this.span.to = this.wide; this.lit.to = this.on ? 1 : 0; if (this.on) this.read.set(this.p * 100); if (was !== this.on) this.touch(110, 330, 0.7) }
  mount() {
    this.slider({ label: 'Flashlight brightness and width', min: 0, max: 100, step: 10, upright: true, at: () => [110, 146, 220, 272], now: () => (this.on ? this.p * 100 : 0), firm: 0.35, say: () => (this.on ? `${Math.round(this.p * 100)} percent, ${this.wide < 0.35 ? 'narrow' : this.wide < 0.62 ? 'medium' : 'wide'} beam` : 'Off'), to: (v) => this.set(v / 100, this.wide),
      key: (k) => { const d = { ArrowLeft: -0.12, ArrowRight: 0.12 }[k]; if (!d) return false; this.set(this.on ? this.p : 0, this.wide + d); return true },
      grab: (x, y) => { this.x0 = x; this.y0 = y; this.p0 = this.on ? this.p : 0; this.w0 = this.wide }, drag: (x, y) => { this.set(this.p0 + (this.y0 - y) / 240, this.w0 + (x - this.x0) / 170); this.read.settle() } })
    this.button(() => 'Flashlight', this.tops[0], () => { this.on = !this.on; if (this.p < 0.05) this.p = 0.7; this.power.to = this.on ? this.p : 0; this.lit.to = this.on ? 1 : 0; if (this.on) this.read.set(this.p * 100) }, { on: () => this.on })
  }
  tick() { this.beam = [210 + 90 * this.power.x, 326, this.span.x, Math.max(0, this.power.x) * 1.05]; return false }
  paint(c: Ctx) { text(c, 'Flashlight', 110, 412, 17, 500, '#fff', 'center'); c.font = font(17); const w = this.read.width(c, 17), t = c.measureText('%').width; swap(c, 1 - this.lit.x, () => { const x = this.read.draw(c, 110 - (w + t) / 2, 435, 17, 'rgb(255 255 255 / .74)'); text(c, '%', x, 435, 17, 500, 'rgb(255 255 255 / .74)') }, () => text(c, 'Off', 110, 435, 17, 500, 'rgb(255 255 255 / .74)', 'center')) }
  over(c: Ctx) { const l = this.lit.x, s = 1 + 0.08 * this.tops[0].press.x; c.strokeStyle = `rgb(${lerp(255, 70, l)} ${lerp(255, 48, l)} ${lerp(255, 20, l)})`; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(110, 331, 14 * s, -Math.PI / 2 + 0.72, Math.PI * 1.5 - 0.72); c.moveTo(110, 312); c.lineTo(110, 327); c.stroke() }
}

type P3 = [x: number, y: number, z: number]
/** The face turns in space to look round, its frame closes into a coin, and the coin turns over to a tick. */
export class Face extends Widget {
  id = 'face'; label = 'Face ID'; cols = 1; rows = 1
  hull = [panel(220, 220)]; private mode: 'locked' | 'scan' | 'open' = 'locked'; private t = 0; private ex = new Spring(0, 50, 1); private ey = new Spring(0, 50, 1); private open = new Spring(0, 60, 1); springs = [this.ex, this.ey, this.open]
  look(x: number, y: number) { this.ex.to = x; this.ey.to = y }
  mount() { this.button(() => ({ locked: 'Unlock with Face ID', scan: 'Looking for your face', open: 'Lock' })[this.mode], this.hull[0], () => { if (this.mode === 'locked') { this.mode = 'scan'; this.t = 0; this.said.textContent = '' } else { this.mode = 'locked'; this.open.to = 0; this.said.textContent = 'Locked' } }); this.voice() }
  settle() { super.settle(); if (this.mode === 'scan') this.t = Math.max(this.t, 1.7) }
  tick(dt: number) { if (this.mode !== 'scan') return false; this.t += dt; if (this.t > 1.22 && !this.open.to) { this.open.to = 1; this.touch(110, 92, 0.9) } if (this.t > 1.75) { this.mode = 'open'; this.said.textContent = 'Unlocked'; this.tell() } return true }
  paint(c: Ctx) {
    const o = this.open.x, scan = this.mode === 'scan' ? this.t : 0, go = ramp(0, 0.3, scan) * (1 - ramp(0.8, 1.0, scan)), a = scan * 6.4, yaw = lerp(this.ex.x * 0.4, Math.sin(a) * 0.62, go), pitch = lerp(this.ey.x * 0.34, -Math.cos(a) * 0.42, go), shut = Math.max(ramp(0.05, 0.5, scan), this.mode === 'scan' ? 0 : this.mode === 'open' ? 1 : o)
    const flat = 1 - Math.max(ramp(0.9, 1.2, scan), this.mode === 'open' ? 1 : 0), spin = ramp(0.9, 1.55, scan) * Math.PI, front = this.mode === 'open' ? false : spin < Math.PI / 2, turn = front ? spin : spin - Math.PI
    const at = ([x, y, z]: P3, yw: number, pt: number): [number, number, number] => { const X = x * Math.cos(yw) + z * Math.sin(yw), Z = z * Math.cos(yw) - x * Math.sin(yw), Y = y * Math.cos(pt) + Z * Math.sin(pt), W = Z * Math.cos(pt) - y * Math.sin(pt), k = 260 / (260 - W); return [110 + X * k, 92 + Y * k, k] }
    // Strokes have a side as well as a face: the same line a little further back, paler.
    const line = (pts: P3[], yw: number, pt: number, alpha: number, w = 7.5) => { if (alpha < 0.01) return; c.lineCap = c.lineJoin = 'round'; for (const back of [1, 0]) { c.beginPath(); let k = 1; pts.forEach((p, i) => { const q = at([p[0], p[1], p[2] - back * 7], yw, pt); k = q[2]; if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]) }); c.globalAlpha = alpha * (back ? 0.22 : 1); c.strokeStyle = INK; c.lineWidth = w * k; c.stroke() } c.globalAlpha = 1 }
    const n = lerp(5.5, 2, shut), half = lerp(0.36, Math.PI / 4 + 0.02, shut), R = lerp(50, 47, shut)
    for (let q = 0; q < 4; q++) { const pts: P3[] = []; for (let i = 0; i <= 20; i++) { const th = Math.PI / 4 + (q * Math.PI) / 2 + lerp(-half, half, i / 20), r = R / (Math.abs(Math.cos(th)) ** n + Math.abs(Math.sin(th)) ** n) ** (1 / n); pts.push([Math.cos(th) * r, Math.sin(th) * r, 0]) } line(pts, yaw * 0.35 + turn, pitch * 0.35 * flat, 1) }
    const face = this.mode === 'scan' ? (front ? 1 : 0) : 1 - ramp(0, 0.5, o), blink = 1 - 0.85 * Math.max(0, 1 - Math.abs(scan - 0.55) / 0.09), arc: P3[] = []; for (let i = 0; i <= 14; i++) { const q = lerp(0.72, Math.PI - 0.72, i / 14); arc.push([Math.cos(q) * 22, 6 + Math.sin(q) * 17, 16 + Math.sin(q) * 5]) }
    line([[-18, -10 - 6 * blink, 16], [-18, -10 + 5 * blink, 16]], yaw + turn, pitch, face); line([[18, -10 - 6 * blink, 16], [18, -10 + 5 * blink, 16]], yaw + turn, pitch, face); line([[2, -13, 26], [2, 5, 32], [-5, 5, 27]], yaw + turn, pitch, face, 6.5); line(arc, yaw + turn, pitch, face, 6.5)
    const tick = this.mode === 'scan' && front ? 0 : ramp(0.05, 0.75, o); if (tick > 0.01) { const A: P3 = [-19, 1, 0], B: P3 = [-6, 15, 0], C: P3 = [20, -14, 0], m = 0.36, to = (p: P3, q: P3, t: number): P3 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), 0], pts = tick < m ? [A, to(A, B, tick / m)] : [A, B, to(B, C, (tick - m) / (1 - m))]; line(pts, turn * (this.mode === 'scan' ? 1 : 0) + this.ex.x * 0.18, this.ey.x * 0.14, 1, 8.5) }
    swap(c, o, () => text(c, 'Locked', 110, 190, 17, 500, INK, 'center'), () => text(c, 'Unlocked', 110, 190, 17, 500, INK, 'center'))
  }
}

const HOME = [110, 92] as const, PARK = [170, 170] as const, GREEN = [0.2, 0.82, 0.4] as const
/** The ring holds on when you pull it, then lets go. Bring it near and it jumps back into place. */
export class Charge extends Widget {
  id = 'charge'; label = 'Battery'; cols = 1; rows = 1
  hull = [panel(220, 220)]; tops = [new Blob_(110, 92, 146, 146, 999, 0, 999, 300, 0.62)]; private on = true; private pct = 64; private sweep = new Spring(1, 26, 1); private word = new Spring(1, 160, 1); springs = [this.sweep, this.word]; private x0 = 0; private y0 = 0; private drag = false; private pull = false
  constructor() { super(); this.tops[0].hole.set(53); this.tops[0].hue = GREEN }
  private join(on: boolean) { const b = this.tops[0]; this.on = on; this.word.to = on ? 1 : 0; if (on) { b.to(...HOME, 146, 146); b.hole.to = 53; this.sweep.set(0); this.sweep.to = 1; this.touch(...HOME, 1) } else { b.w.to = b.h.to = 62; b.hole.to = 15; this.sweep.to = 0 } this.said.textContent = on ? 'Charging' : 'On battery' }
  mount() {
    const b = this.tops[0], el = this.button(() => 'MagSafe charger', b, () => { if (this.drag) { this.drag = false; return } this.join(!this.on); if (!this.on) b.to(...PARK, 62, 62) }, { on: () => this.on }); el.style.touchAction = 'none'
    el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); [this.x0, this.y0] = this.point(e, this); this.pull = true; this.drag = false })
    el.addEventListener('pointermove', (e) => {
      if (!this.pull) return; const [x, y] = this.point(e, this), dx = x - this.x0, dy = y - this.y0, l = Math.hypot(dx, dy); if (l > 5) this.drag = true; if (!this.drag) return
      if (this.on) { if (l > 74) { this.join(false); b.up() } else { const g = 26 * (1 - Math.exp(-l / 60)) / Math.max(l, 1); b.x.to = HOME[0] + dx * g; b.y.to = HOME[1] + dy * g } }
      else { const X = clamp(x, 34, 186), Y = clamp(y, 34, 186); if (Math.hypot(x - HOME[0], y - HOME[1]) < 40) { this.join(true); this.x0 = x; this.y0 = y } else { b.x.to = X; b.y.to = Y } }
      this.wake()
    })
    const end = () => { if (!this.pull) return; this.pull = false; if (!this.drag) return; if (this.on) b.to(...HOME, 146, 146); else b.to(...PARK, 62, 62); this.changed(); setTimeout(() => (this.drag = false)) }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); this.voice()
  }
  paint(c: Ctx) { c.font = font(40); const w = c.measureText(String(this.pct)).width; text(c, String(this.pct), 102, 106, 40, 500, INK, 'center'); text(c, '%', 102 + w / 2 + 2, 106, 20, 500); swap(c, 1 - this.word.x, () => text(c, 'Charging', 110, 196, 17, 500, INK, 'center'), () => text(c, 'On battery', 28, 196, 17, 500, INK)) }
  /** The charge runs round inside the ring. */
  over(c: Ctx) { const b = this.tops[0], r = (b.w.x / 2 + b.hole.x) / 2, s = clamp(this.sweep.x, 0, 1); if (s < 0.01) return; c.lineCap = 'round'; c.beginPath(); c.arc(b.x.x, b.y.x, r, -Math.PI / 2, -Math.PI / 2 + s * (this.pct / 100) * 2 * Math.PI); c.globalAlpha = ramp(0, 0.2, s) * this.word.x; c.strokeStyle = 'rgb(38 201 92)'; c.lineWidth = 9; c.stroke(); c.strokeStyle = 'rgb(190 255 205 / .75)'; c.lineWidth = 2.5; c.beginPath(); c.arc(b.x.x, b.y.x, r + 1.5, -Math.PI / 2, -Math.PI / 2 + s * (this.pct / 100) * 2 * Math.PI); c.stroke(); c.globalAlpha = 1 }
}
export const all = (): Widget[] => [new Volume(), new Player(), new Connect(), new Face(), new Torch(), new Timer(), new Charge(), new Climate(), new Week(), new Message()]
