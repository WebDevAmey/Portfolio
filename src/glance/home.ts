import { blend, calm, Card, clamp, dot, ease, type G, H, hash, type Hue, line, mix, noise, pill, rgb, Spring, TAU, tone, W } from './kit'

// ── Wind: a field of barley. Swipe to send a gust through it. ──
export class Wind extends Card {
  private s = Array.from({ length: 56 }, (_, i) => ({ x: -4 + i * 7.05, long: 58 + hash(i) * 40, a: 0.2, v: 0, lit: 0 })); private gusts: { x: number; d: number; f: number }[] = []; private next = 1; private speed = 18; private px = -99; private push = 0; private show = 18; private beat = 0
  constructor() { super('Wind', [92, 224, 230]); this.grab.style.touchAction = 'pan-y'; this.grab.setAttribute('role', 'button'); this.hand({ down: (x) => { this.px = x }, move: (x, _, dx, __, dt) => { this.px = x; this.push = clamp(dx / dt / 420, -2.4, 2.4) }, up: (vx) => { this.px = -99; this.push = 0; if (Math.abs(vx) > 60) this.gust(Math.sign(vx), clamp(Math.abs(vx) / 500, 0.35, 1.5), true) } }); this.brush((x, _, dx) => { for (const s of this.s) s.v += dx * 0.09 * Math.exp(-(((s.x - x) / 26) ** 2)) }); this.keys((d) => this.gust(d < 0 ? -1 : 1, 0.9, true)) }
  private gust(d: number, f: number, loud = false) { this.gusts.push({ x: d > 0 ? -60 : W + 60, d, f }); if (this.gusts.length > 5) this.gusts.shift(); if (loud) { noise(500, 0.7, 0.7, 0.05 * f); noise(900, 0.8, 0.9, 0.03 * f, 0.12) } }
  step(dt: number) {
    if (!calm.matches && !this.held && (this.next -= dt) < 0) { this.gust(1, 0.35 + Math.random() * 0.4); this.next = 2.2 + Math.random() * 2 }
    for (const q of this.gusts) q.x += q.d * dt * (190 + q.f * 130); this.gusts = this.gusts.filter((q) => q.x > -90 && q.x < W + 90); let top = 0
    for (const s of this.s) { let to = 0.17 + (calm.matches ? 0 : Math.sin(this.t * 1.7 + s.x * 0.021) * 0.05 + Math.sin(this.t * 3.9 + s.x * 0.07) * 0.02); for (const q of this.gusts) to += q.d * q.f * 0.85 * Math.exp(-(((s.x - q.x) / 58) ** 2)); if (this.px > -50) { const d = (s.x - this.px) / 30; to += (this.push * 0.6 + d * 0.9) * Math.exp(-d * d) } s.v += ((clamp(to, -1.25, 1.25) - s.a) * 95 - s.v * 8.5) * dt; s.a += s.v * dt; s.lit += (clamp(Math.abs(s.a - 0.17) * 1.5, 0, 1) - s.lit) * dt * 9 }
    for (const q of this.gusts) if (q.x > 0 && q.x < W) top = Math.max(top, q.f); this.speed += (17 + Math.sin(this.t * 0.4) * 2 + top * 24 + Math.abs(this.push) * 9 - this.speed) * dt * 3; if ((this.beat += dt) > 0.4) { this.beat = 0; this.show = Math.round(this.speed) } this.push *= Math.exp(-dt * 5)
  }
  draw(g: G) {
    for (const back of [true, false]) for (const s of this.s) { const L = back ? s.long * 0.82 + 24 : s.long * 0.92, a = s.a * (back ? 0.8 : 1), x = s.x + (back ? 3.5 : 0), y0 = H + 6, tx = x + Math.sin(a) * L, ty = y0 - Math.cos(a) * L, cx = x + Math.sin(a) * L * 0.12, cy = y0 - L * 0.58, l = back ? 0.17 : 0.4 + 0.6 * s.lit, at = (t: number): [number, number] => [(1 - t) ** 2 * x + 2 * t * (1 - t) * cx + t * t * tx, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * ty]
      line(g, [0, 0.2, 0.4, 0.55, 0.7].map(at), 1.5, this.c(l * 0.55)); line(g, [0.72, 0.8, 0.9, 1].map(at), back ? 3 : 4, back ? this.c(l) : rgb(blend(this.hue, [235, 255, 255], s.lit * 0.75), l)) }
    this.say(String(this.show), 'km/h', this.show > 30 ? 'Strong gust' : this.show > 22 ? 'Breezy' : 'Light breeze'); this.grab.setAttribute('aria-label', `Wind, ${this.show} km/h. Press for a gust`)
  }
}

// ── Toast: a glass toaster. Push the lever; it browns and pops. ──
const CRUMB: Hue[] = [[255, 226, 172], [246, 186, 104], [214, 126, 52], [128, 62, 24]]
const SHADES = ['Barely', 'Light', 'Golden', 'Medium', 'Dark', 'Burnt']
export class Toast extends Card {
  private pos = new Spring(1, 260, 0.42); private heat = new Spring(1, 14, 1); private brown = 0.2; private shade = 3; private on = true; private rest = 0; private steam = 9; private mode: 'lever' | 'shade' | '' = ''; private y0 = 0; private mine = false; private pick = new Spring(3, 320, 0.7)
  constructor() {
    super('Toaster', [255, 158, 74]); this.hand({ down: (x, y) => { this.mode = x < 118 && y > 120 ? 'shade' : 'lever'; this.y0 = y - this.pos.x * 52; if (this.mode === 'shade') this.choose(x) }, move: (x, y) => { if (this.mode === 'shade') this.choose(x); else if (!this.on || y - this.y0 < 40) { if (this.on) this.pop(); this.pos.x = this.pos.to = clamp((y - this.y0) / 52, -0.08, 1.05); this.pos.v = 0 } }, up: (_, __, moved) => { if (this.mode === 'lever') { if (!moved) { if (this.on) this.pop(); else this.start() } else if (!this.on) { if (this.pos.x > 0.62) this.start(); else this.pos.to = 0 } } this.mode = '' } })
    this.keys((d) => { if (d) this.choose(26 + (this.shade + d) * 16); else if (this.on) this.pop(); else this.start() })
  }
  private choose(x: number) { const n = clamp(Math.round((x - 26) / 16), 0, 5); if (n !== this.shade) { this.shade = n; this.pick.to = n; tone(700 + n * 60, 700 + n * 60, 0.03, 0.04); if (this.on && this.brown > this.goal) this.pop() } }
  private get goal() { return (this.shade + 1) / 6 }
  private start() { this.mine = this.idle < 1; this.on = true; this.brown = Math.min(this.brown, 0.999); if (this.brown >= this.goal - 0.02 || this.rest > 0) this.brown = 0; this.pos.to = 1; this.pos.v += 3; this.heat.to = 1; this.rest = 0; if (this.mine) { tone(180, 110, 0.08, 0.16); noise(1400, 2, 0.04, 0.09) } }
  private pop() { this.on = false; this.heat.to = 0; this.pos.to = 0; this.pos.v = -13; this.steam = this.brown > 0.1 ? 0 : 9; this.rest = 0.01; if (this.mine || this.idle < 1) { tone(320, 520, 0.07, 0.12); noise(2200, 1.5, 0.05, 0.1); tone(1320, 1320, 0.5, 0.04, 0.05) } }
  step(dt: number) { if (this.mode !== 'lever' || this.on) this.pos.step(dt); this.heat.step(dt); this.pick.step(dt); if (this.on) { this.brown += dt * 0.075 * this.heat.x; if (this.brown >= this.goal) this.pop() } else if (this.rest && !this.held) { this.rest += dt; if (this.rest > 4.5 && this.alone) { this.mine = false; this.start() } } this.steam += dt }
  draw(g: G) {
    const X = 190, p = this.pos.x, w = 78, y = 62 + p * 40, h = this.heat.x, b = clamp(this.brown, 0, 1) * 3, i = Math.min(2, Math.floor(b)), crumb = blend(CRUMB[i], CRUMB[i + 1], b - i)
    pill(g, X - 64, 96, 128, 92, this.c(0.13), 20); pill(g, X - 64, 184, 22, 9, this.c(0.13), 4); pill(g, X + 42, 184, 22, 9, this.c(0.13), 4) // body
    for (let k = 0; k < 5; k++) pill(g, X - 54, 108 + k * 16, 108, 3, rgb(blend([120, 52, 20], [255, 170, 90], h), 0.35 + 0.65 * h)) // coils
    g.save(); g.translate(X, y); const s = 1 + clamp(-this.pos.v, -6, 6) * 0.006; g.scale(1 / s, s)
    const loaf = (r: number) => { g.beginPath(); const a = w / 2 - r; g.moveTo(-a + 5, 80 - r); g.lineTo(a - 5, 80 - r); g.quadraticCurveTo(a - 1, 80 - r, a - 1, 73 - r); g.lineTo(a - 3, 34); g.bezierCurveTo(a + 9 - r * 0.3, 26, a + 5, r, a - 16, r); g.lineTo(-a + 16, r); g.bezierCurveTo(-a - 5, r, -a - 9 + r * 0.3, 26, -a + 3, 34); g.lineTo(-a + 1, 73 - r); g.quadraticCurveTo(-a + 1, 80 - r, -a + 5, 80 - r); g.closePath() }
    loaf(0); g.fillStyle = rgb(blend(crumb, [120, 58, 20], 0.55)); g.fill(); loaf(4.5); g.fillStyle = rgb(crumb); g.fill(); for (let k = 0; k < 15; k++) dot(g, (hash(k) - 0.5) * 52, 14 + hash(k + 40) * 54, 0.9 + hash(k + 80) * 1.3, rgb(blend(crumb, [110, 52, 18], 0.4), 0.8)); g.restore()
    for (let k = 0; k < 5; k++) pill(g, X - 54, 108 + k * 16, 108, 3, rgb([255, 190, 110], 0.26 * h)); pill(g, X - 48, 94, 96, 4, this.c(0.42)) // glow through the glass, and the slot
    pill(g, 276, 104, 4, 72, this.c(0.22)); pill(g, 262, 102 + p * 54, 32, 14, this.c(1)) // lever
    if (this.steam < 2) for (const k of [-1, 0, 1]) { const t = this.steam - Math.abs(k) * 0.12; if (t <= 0) continue; const pts: [number, number][] = []; for (let n = 0; n <= 10; n++) pts.push([X + k * 20 + Math.sin(n * 0.7 + t * 5 + k) * 3.5, 56 - t * 14 - n * 2.2]); line(g, pts, 2, this.c(0.55 * ease(t * 5) * (1 - ease((t - 0.7) / 0.9)))) }
    for (let k = 0; k < 6; k++) { const near = clamp(1 - Math.abs(this.pick.x - k), 0, 1), q = (k / 5) * 2.999, m = Math.floor(q); dot(g, 26 + k * 16, 180, 4.2 + near * 1.6, rgb(blend(CRUMB[m], CRUMB[m + 1], q - m), 1)); if (near > 0.02) { g.strokeStyle = this.c(near); g.lineWidth = 1.5; g.beginPath(); g.arc(26 + k * 16, 180, 8.6, 0, TAU); g.stroke() } }
    const left = Math.max(0, Math.ceil((this.goal - this.brown) * 240)); this.say(this.on ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Ready', this.on ? 'left' : '', SHADES[this.shade]); this.range(1, 6, this.shade + 1)
  }
}

// ── House plant: leaves on springs. Tap to water; pull a leaf. ──
export class Plant extends Card {
  private l = [[-1.28, 84, 0.95], [-0.86, 90, 0.98], [-0.4, 78, 0.86], [0.02, 78, 0.96], [0.44, 96, 1.05], [0.88, 90, 0.95], [1.3, 92, 1]].map(([a, long, size], i) => ({ a, long, size, x: 0, v: 0, i })); private dry = 0.35; private wet = new Spring(0.65, 20, 1); private drops: { x: number; y: number; v: number }[] = []; private pour = 0; private pull = -1; private px = 0; private py = 0; private loud = false; private flip = 0
  constructor() {
    super('House plant', [122, 224, 126]); this.grab.style.touchAction = 'pan-y'; this.grab.setAttribute('role', 'button'); this.hand({ down: (x, y) => { this.px = x; this.py = y; let best = 36; this.pull = -1; for (const l of this.l) { const [a, b] = this.tip(l), d = Math.hypot(a - x, b - y); if (d < best) { best = d; this.pull = l.i } } }, move: (x, y) => { this.px = x; this.py = y }, up: (_, __, moved) => { if (!moved) { this.loud = true; this.water() } else if (this.pull >= 0) noise(1800, 1.2, 0.12, 0.03); this.pull = -1 } })
    this.brush((x, y, dx) => { for (const l of this.l) { const [a, b] = this.tip(l); l.v += dx * 0.13 * Math.exp(-(((a - x) ** 2 + (b - y) ** 2) / 900)) } }); this.keys(() => { this.loud = true; this.water() })
  }
  private water() { this.pour = 1.1 }
  private bend(l: Plant['l'][0]) { return l.a + Math.sign(l.a || 0.6) * this.sag * (1.05 - Math.abs(l.a) * 0.28) + l.x }
  private get sag() { return ease((1 - this.wet.x - 0.25) / 0.7) }
  private tip(l: Plant['l'][0]): [number, number] { const a = this.bend(l); return [190 + Math.sin(a) * l.long, 148 - Math.cos(a) * l.long * 0.98] }
  step(dt: number) {
    if (!calm.matches) this.dry = Math.min(0.92, this.dry + dt * 0.03); if (this.dry > 0.9 && this.alone && !this.pour) { this.loud = false; this.water() }
    if (this.pour > 0) { this.pour -= dt; if ((this.flip += dt) > 0.05) { this.flip = 0; this.drops.push({ x: 190 + (Math.random() - 0.5) * 44, y: -6, v: 120 }) } this.dry = Math.max(0, this.dry - dt * 0.95); if (this.pour <= 0) this.pour = 0 }
    for (const d of this.drops) { d.v += 620 * dt; d.y += d.v * dt; if (d.y > 146) { d.y = 999; if (this.loud) tone(620 + Math.random() * 500, 900 + Math.random() * 400, 0.05, 0.025); for (const l of this.l) l.v += (Math.random() - 0.5) * 0.5 } } this.drops = this.drops.filter((d) => d.y < 900)
    this.wet.to = 1 - this.dry; this.wet.step(dt)
    for (const l of this.l) { let to = calm.matches ? 0 : Math.sin(this.t * 1.1 + l.i * 1.7) * 0.022; if (this.pull === l.i) { const base = this.bend(l) - l.x; to = clamp(Math.atan2(this.px - 190, 148 - this.py) - base, -0.9, 0.9); l.v += ((to - l.x) * 420 - l.v * 30) * dt } else l.v += ((to - l.x) * 74 - l.v * 3.4) * dt; l.x += l.v * dt }
  }
  draw(g: G) {
    for (const l of [...this.l].sort((a, b) => Math.abs(b.a) - Math.abs(a.a))) { const a = this.bend(l), [x, y] = this.tip(l), light = l.i % 2 ? 0.92 : 0.6, stem = l.a * 0.45; g.strokeStyle = this.c(light * 0.7); g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(190 + l.a * 9, 148); g.quadraticCurveTo(190 + Math.sin(stem) * l.long * 0.62, 148 - Math.cos(stem) * l.long * (0.62 - this.sag * 0.05), x, y); g.stroke()
      g.save(); g.translate(x, y); g.rotate(a + Math.sign(l.a || 0.6) * (0.35 + this.sag * 0.5) + l.v * 0.03); const s = l.size * (1.02 - this.sag * 0.1); g.scale(s * (1 - this.sag * 0.16), s); g.beginPath(); g.moveTo(0, 5); g.bezierCurveTo(-9, 13, -20, 6, -18, -7); g.bezierCurveTo(-16, -20, -5, -27, 0, -35); g.bezierCurveTo(5, -27, 16, -20, 18, -7); g.bezierCurveTo(20, 6, 9, 13, 0, 5); g.fillStyle = rgb(blend(blend([20, 60, 34], this.hue, light), [214, 190, 90], this.sag * 0.55)); g.fill(); g.strokeStyle = 'rgb(0 0 0/.38)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 4); g.lineTo(0, -27); for (const q of [-4, -13]) { g.moveTo(0, q + 4); g.lineTo(-9, q - 3); g.moveTo(0, q + 4); g.lineTo(9, q - 3) } g.stroke(); g.restore() }
    for (const d of this.drops) pill(g, d.x - 1.3, d.y - 7, 2.6, 9, 'rgb(150 214 255)')
    const pot = () => { g.beginPath(); g.moveTo(156, 146); g.lineTo(224, 146); g.lineTo(217, 187); g.quadraticCurveTo(216, 193, 210, 193); g.lineTo(170, 193); g.quadraticCurveTo(164, 193, 163, 187); g.closePath() }; pot(); g.fillStyle = '#0d1f12'; g.fill(); g.save(); pot(); g.clip(); const y = 193 - this.wet.x * 40; g.fillStyle = 'rgb(96 184 246/.85)'; g.beginPath(); g.moveTo(150, 200); for (let x = 150; x <= 230; x += 5) g.lineTo(x, y + (calm.matches ? 0 : Math.sin(x * 0.12 + this.t * 3) * (0.8 + this.pour * 2))); g.lineTo(230, 200); g.fill(); g.restore(); pill(g, 151, 142, 78, 8, this.c(1), 4)
    const d = Math.max(0, Math.ceil((0.9 - this.dry) * 6)); this.say(d ? String(d) : 'Today', d ? (d === 1 ? 'day to water' : 'days to water') : 'water me', this.pour ? 'Watering' : this.sag > 0.45 ? 'Thirsty' : 'Happy'); this.grab.setAttribute('aria-label', `House plant, ${d ? `water in ${d} ${d === 1 ? 'day' : 'days'}` : 'needs water today'}. Press to water`)
  }
}

// ── Blinds: pull the rail up or down, slide sideways to tilt. ──
export class Blinds extends Card {
  private n = 11; private lift = new Spring(0.36, 130, 0.72); private tilt = Array.from({ length: 11 }, () => new Spring(0.55, 150, 0.5)); private sway = Array.from({ length: 11 }, () => new Spring(0, 170, 0.3)); private axis = ''; private r0 = 0; private t0 = 0; private x0 = 0; private y0 = 0; private aim = 0.55; private last = 0
  constructor() {
    super('Blinds', [255, 200, 122]); this.hand({ down: (x, y) => { this.x0 = x; this.y0 = y; this.r0 = this.lift.x; this.t0 = this.aim; this.axis = '' }, move: (x, y, _, dy) => { if (!this.axis) this.axis = Math.abs(x - this.x0) > Math.abs(y - this.y0) ? 'x' : 'y'; if (this.axis === 'y') { const r = this.r0 - (y - this.y0) / 122; this.lift.x = this.lift.to = r < 0 ? r * 0.25 : r > 1 ? 1 + (r - 1) * 0.25 : r; this.lift.v = 0; this.sway.forEach((s, i) => { s.v += dy * 1.5 * (i / this.n) }); this.click(this.lift.x * 14) } else { this.aim = clamp(this.t0 + (x - this.x0) / 170, 0, 1); this.click(this.aim * 14) } }, up: (_, vy) => { if (this.axis === 'y') { this.lift.to = clamp(this.lift.x - vy * 0.0011, 0, 1); this.lift.v = -vy / 122 } } }); this.keys((d) => { if (d) this.lift.to = clamp(this.lift.to + d * 0.1, 0, 1); else this.aim = this.aim > 0.3 ? 0 : 0.85 })
  }
  private click(v: number) { const n = Math.round(v); if (n !== this.last) { this.last = n; noise(3200, 5, 0.015, 0.03) } }
  step(dt: number) { if (this.alone) this.aim = 0.5 + Math.sin(this.t * 0.55) * 0.3; if (!this.held || this.axis !== 'y') this.lift.step(dt); this.tilt.forEach((s, i) => { s.to = i ? mix(this.aim, this.tilt[i - 1].x, 0.86) : this.aim; s.step(dt) }); for (const s of this.sway) s.step(dt) }
  draw(g: G) {
    const X = 22, Y = 62, w = W - 44, h = 122, r = this.lift.x, rail = Y + mix(h, 11 * 3.4 + 2, clamp(r, -0.1, 1.08)); g.save(); g.beginPath(); g.roundRect(X, Y, w, h, 12); g.clip()
    const s = g.createLinearGradient(0, Y, 0, Y + h); s.addColorStop(0, '#ff9d5c'); s.addColorStop(0.55, '#ffc87a'); s.addColorStop(1, '#ffe9bd'); g.fillStyle = s; g.fillRect(X, Y, w, h); dot(g, 262, Y + 74, 25, '#fff6df'); g.fillStyle = '#e2804a'; g.beginPath(); g.moveTo(X, Y + h); g.lineTo(X, Y + 97); g.bezierCurveTo(100, Y + 78, 150, Y + 112, 220, Y + 101); g.bezierCurveTo(280, Y + 92, 320, Y + 98, W - 22, Y + 88); g.lineTo(W - 22, Y + h); g.fill()
    const span = rail - Y, pitch = span / this.n; for (let i = 0; i < this.n; i++) { const t = clamp(this.tilt[i].x, 0, 1.1), y = Y + pitch * (i + 0.5) + this.sway[i].x * 1.2, k = Math.max(2.2, mix(pitch * 1.04, 2.2, t)); g.fillStyle = '#050302'; g.fillRect(X, y - k / 2, w, k); g.fillStyle = `rgb(255 196 128/${0.32 * (1 - t * 0.5)})`; g.fillRect(X, y - k / 2, w, 0.9) }
    g.fillStyle = '#050302'; for (const x of [88, W - 88]) g.fillRect(x - 0.8, Y, 1.6, span); g.restore(); pill(g, X, rail - 3 + this.sway[this.n - 1].x, w, 7, this.c(1), 3.5); pill(g, 178, rail + 8 + this.sway[this.n - 1].x * 1.6, 24, 4, this.c(0.55))
    const v = Math.round(100 * clamp(r + (1 - r) * this.aim * 0.8, 0, 1)); this.say(`${v}%`, 'light', 'Living room'); this.range(0, 100, v)
  }
}
