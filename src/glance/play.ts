import { blend, calm, Card, clamp, dot, ease, type G, H, hash, line, mix, noise, pill, rgb, Spring, TAU, tone, W } from './kit'

// ── Guitar tuner: six strings to strum, six pegs to turn. ──
const OPEN = [82.41, 110, 146.83, 196, 246.94, 329.63], NAMES = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], SY = (i: number) => 74 + i * 20.5, PEG = 342
export class Guitar extends Card {
  private s = [-9, 3, 0, -5, 6, 0].map((cents, i) => ({ i, cents, turn: new Spring(cents, 300, 0.8), amp: 0, side: 1, pull: 0, at: 150, lit: 0 })); private now = 0; private peg = -1; private caught = -1; private next = 1; private queue: number[] = []; private gap = 0
  constructor() {
    super('Guitar tuner', [255, 124, 164]); this.hand({ down: (x, y) => { this.peg = -1; this.caught = -1; if (x > 318) { this.peg = clamp(Math.round((y - 74) / 20.5), 0, 5); this.now = this.peg; this.pluck(this.peg, 3, 200, true) } else for (const s of this.s) if (Math.abs(y - SY(s.i)) < 7) { this.caught = s.i; s.at = x } },
      move: (x, y, _, dy) => { if (this.peg >= 0) { const s = this.s[this.peg], was = Math.round(s.cents); s.cents = clamp(s.cents - dy * 0.22, -20, 20); if (Math.abs(s.cents) < 0.6) s.cents = 0; s.turn.to = s.cents; const n = Math.round(s.cents); if (n !== was) { if (n % 2 === 0) this.ring(s.i, 0.05, 0.35); if (n === 0) tone(1760, 1760, 0.5, 0.035) } return } for (const s of this.s) { const d = y - SY(s.i), was = d - dy; if (this.caught === s.i || d * was < 0) { s.pull = clamp(d, -8, 8); s.at = clamp(x, 20, 310); this.caught = s.i; if (Math.abs(d) > 8) { this.caught = -1; this.pluck(s.i, clamp(4 + Math.abs(dy) * 0.5, 4, 8), x, true, Math.sign(d)) } } } },
      up: (_, __, moved) => { if (this.caught >= 0) this.pluck(this.caught, moved ? Math.abs(this.s[this.caught].pull) + 1 : 5, this.s[this.caught].at, true); this.caught = this.peg = -1 } })
    this.keys((d) => { if (d) { const s = this.s[this.now]; s.cents = clamp(Math.round(s.cents) + d, -20, 20); s.turn.to = s.cents; this.pluck(this.now, 3, 200, true) } else { this.now = (this.now + 1) % 6; this.pluck(this.now, 5, 150, true) } })
  }
  private hz(i: number) { return OPEN[i] * 2 ** (this.s[i].cents / 1200) }
  private ring(i: number, v: number, l: number) { const f = this.hz(i); tone(f, f, l, v, 0, 'triangle'); tone(f * 2, f * 2, l * 0.6, v * 0.35); tone(f * 3, f * 3, l * 0.35, v * 0.16); noise(2400, 1, 0.02, v * 0.3) }
  private pluck(i: number, a: number, x: number, loud = false, side = 1) { const s = this.s[i]; s.amp = a; s.at = x; s.side = side; s.pull = 0; s.lit = 1; this.now = i; if (loud) this.ring(i, 0.03 + a * 0.012, 2.4 - i * 0.2) }
  step(dt: number) { for (const s of this.s) { s.amp *= Math.exp(-dt * (1.1 + s.i * 0.12)); s.lit += (0 - s.lit) * dt * 1.2; s.turn.step(dt) } if (this.alone && (this.next -= dt) < 0) { this.next = 4.2; this.queue = [0, 1, 2, 3, 4, 5] } if (this.queue.length && (this.gap -= dt) < 0) { this.gap = 0.085; if (this.alone) this.pluck(this.queue.shift()!, 4.5, 170); else this.queue = [] } }
  draw(g: G) {
    for (const x of [58, 128, 194, 256, 314]) pill(g, x, 64, 1.6, 124, this.c(x === 314 ? 0.5 : 0.17)); for (const x of [93, 225]) dot(g, x, 125.2, 4, this.c(0.2))
    for (const s of this.s) { const y = SY(s.i), thick = 3.6 - s.i * 0.46, on = clamp(s.lit * 1.3, 0, 1), col = (a: number) => rgb(blend(this.hue, [255, 236, 242], on * 0.8), a), x1 = PEG - 10
      if (s.pull) line(g, [[-6, y], [s.at, y + s.pull], [x1, y]], thick, col(1)); else if (s.amp > 0.15 && !calm.matches) {
        const f = (u: number) => Math.sin(Math.PI * u) * 0.85 + Math.sin(TAU * u) * 0.22, wave = (k: number) => { const p: [number, number][] = []; for (let n = 0; n <= 44; n++) p.push([mix(-6, x1, n / 44), y + f(n / 44) * s.amp * k]); return p }
        g.fillStyle = col(0.16); g.beginPath(); wave(1).forEach(([a, b], n) => (n ? g.lineTo(a, b) : g.moveTo(a, b))); wave(-1).reverse().forEach(([a, b]) => g.lineTo(a, b)); g.fill(); for (const [k, a] of [[0, 1], [0.7, 0.3], [1.5, 0.3]]) line(g, wave(Math.cos(this.t * (46 + s.i * 9) + k) * s.side), k ? 1 : thick * 0.85, col(k ? a : 0.55 + on * 0.45)) }
      else line(g, [[-6, y], [x1, y]], thick, col(0.5 + on * 0.5))
      const good = Math.abs(s.turn.x) < 1, near = this.now === s.i; g.save(); g.translate(PEG, y); g.rotate(s.turn.x * 0.16); dot(g, 0, 0, 7, good ? this.c(1) : this.c(near ? 0.5 : 0.28)); pill(g, -1.3, -4.6, 2.6, 9.2, good ? '#000' : this.c(1)); g.restore()
      if (!good) { const d = s.turn.x > 0 ? -1 : 1; line(g, [[PEG + 13, y + d * 2], [PEG + 16, y - d * 2], [PEG + 19, y + d * 2]], 1.6, this.c(near ? 1 : 0.5)) } }
    const s = this.s[this.now], c = Math.round(s.cents); this.say(NAMES[this.now], c ? `${Math.abs(c)} ${Math.abs(c) === 1 ? 'cent' : 'cents'} ${c < 0 ? 'flat' : 'sharp'}` : 'in tune', this.s.every((q) => Math.round(q.cents) === 0) ? 'All in tune' : `${this.hz(this.now).toFixed(1)} Hz`); this.range(-20, 20, c)
  }
}

// ── Reps: a barbell that bends. Lift it to count one. ──
export class Reps extends Card {
  private y = 0; private v = 0; private e = 0; private ve = 0; private n = 7; private armed = true; private rest = 0; private grabY = 0; private fill = new Spring(7, 200, 0.6); private auto = 0; private sleep = 0
  constructor() { super('Bench press', [255, 100, 88]); this.hand({ down: (_, y) => { this.grabY = y + this.y * 56; if (this.rest) { this.rest = 0; this.n = 0; this.fill.to = 0 } }, move: (_, y) => { this.y = clamp((this.grabY - y) / 56, 0, 1.06) }, up: (_, vy) => { this.v = clamp(-vy / 56, -3, 4); this.auto = 0; this.sleep = 0.9 } }); this.keys((d) => { if (d >= 0) { this.v = 5.6; this.sleep = 1.4 } }) }
  private count() { if (!this.armed) return; this.armed = false; if (this.rest) return; this.n++; this.fill.to = this.n; if (this.idle < 1.5) { tone(420 + this.n * 28, 420 + this.n * 28, 0.16, 0.06); tone(840 + this.n * 56, 840 + this.n * 56, 0.2, 0.02) } if (this.n >= 12) this.rest = 45 }
  step(dt: number) {
    const was = this.y; if (this.held) this.v = 0; else if (this.alone && !this.rest && this.sleep <= 0) { this.auto += dt / 2.5; const p = this.auto % 1, up = p < 0.38 ? ease(p / 0.38) : p < 0.5 ? 1 : 1 - ease((p - 0.5) / 0.4); this.y = up; this.v = 0 } else { this.sleep -= dt; this.v -= 15 * dt; this.y += this.v * dt; if (this.y > 1.06) { this.y = 1.06; this.v = Math.min(0, this.v) } if (this.y < 0) { this.y = 0; if (this.v < -1.4 && this.idle < 2) { tone(78, 48, 0.16, 0.26 * clamp(-this.v / 6, 0.2, 1)); noise(700, 1, 0.07, 0.08) } this.v = this.v < -1 ? -this.v * 0.26 : 0 } if (!this.y) this.auto = 0 }
    if (this.y > 0.9) this.count(); if (this.y < 0.14) this.armed = true; const g = this.y > 0.02 ? 0.1 : 0; this.ve += ((this.y - g - this.e) * 330 - this.ve * 9) * dt; this.e += this.ve * dt; if (this.e < 0) { this.e = 0; this.ve = this.ve < -0.6 ? -this.ve * 0.3 : 0 } void was
    if (this.rest) { this.rest -= dt * 6; if (this.rest <= 0) { this.rest = 0; this.n = 0; this.fill.to = 0; this.auto = 0 } } this.fill.step(dt)
  }
  draw(g: G) {
    const Y = (v: number) => 140 - v * 52, at = (x: number) => { const d = clamp((Math.abs(x - 190) - 40) / 120, 0, 1.2); return mix(Y(this.y), Y(this.e), d ** 1.7) }
    for (let x = 60; x < 325; x += 9) dot(g, x, Y(0.95), 0.9, this.c(this.armed ? 0.4 : 0.9)); const p: [number, number][] = []; for (let x = 44; x <= 336; x += 6) p.push([x, at(x)]); line(g, p, 5, rgb(blend(this.hue, [255, 255, 255], 0.62)))
    for (const d of [-1, 1]) { const x = 190 + d * 112, y = at(x), slope = ((at(x + 4) - at(x - 4)) / 8) * 1.1; g.save(); g.translate(x, y); g.rotate(Math.atan(slope)); pill(g, -d * 9 - 3, -8, 6, 16, this.c(0.9), 2); pill(g, -5.5, -33, 11, 66, this.c(1), 4); pill(g, d * 13 - 5, -25, 10, 50, this.c(0.72), 4); pill(g, d * 25 - 4, -16, 8, 32, this.c(0.48), 3.5); g.restore(); pill(g, 190 + d * 38 - 10, Y(this.y) - 5, 20, 10, '#fff', 5) }
    for (let i = 0; i < 12; i++) { const w = (W - 44 - 11 * 5) / 12, x = 22 + i * (w + 5), f = clamp(this.fill.x - i, 0, 1); pill(g, x, 184, w, 5, this.c(0.24)); if (f > 0.02) pill(g, x, 184, w * f, 5, this.c(1)) }
    if (this.rest) this.say(`0:${String(Math.ceil(this.rest)).padStart(2, '0')}`, 'rest', 'Set 3 done'); else this.say(String(this.n), 'of 12 reps', '60 kg, set 3'); this.range(0, 12, this.n)
  }
}

// ── Metronome: slide the weight; higher is slower. ──
const PX = 190, PY = 206, slow = 138, fast = 58
const PACE: [number, string][] = [[60, 'Largo'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [168, 'Allegro'], [999, 'Presto']]
export class Metronome extends Card {
  private bpm = 92; private r = new Spring(0, 260, 0.6); private ph = 0; private a = 0; private amp = 1; private beat = 0; private lit = Array(41).fill(0) as number[]; private old: number[] = []; private loud = false; private on = true; private off = 0; private flash = [0, 0, 0, 0]; private trail = 0
  constructor() { super('Metronome', [180, 146, 255]); this.r.set(this.far(92)); this.hand({ down: (x, y) => { this.off = this.along(x, y) - this.r.x }, move: (x, y) => { this.loud = this.on = true; const was = this.bpm; this.bpm = clamp(Math.round(mix(40, 200, clamp((slow - (this.along(x, y) - this.off)) / (slow - fast), 0, 1))), 40, 200); this.r.to = this.far(this.bpm); if (was !== this.bpm && this.bpm % 4 === 0) noise(2600, 6, 0.014, 0.05); const a = clamp(Math.atan2(x - PX, PY - y), -0.55, 0.55); this.a += (a - this.a) * 0.5 }, up: (_, __, moved) => { if (!moved) { if (!this.loud) this.loud = true; else this.on = !this.on; tone(500, 500, 0.03, 0.05) } this.ph = Math.asin(clamp(this.a / 0.52, -1, 1)) } }); this.keys((d) => { if (d) { this.bpm = clamp(this.bpm + d * 2, 40, 200); this.r.to = this.far(this.bpm) } else { if (!this.loud) this.loud = true; else this.on = !this.on } }) }
  private far(b: number) { return mix(slow, fast, (b - 40) / 160) }
  private along(x: number, y: number) { return Math.sin(this.a) * (x - PX) + Math.cos(this.a) * (PY - y) }
  step(dt: number) {
    this.r.step(dt); this.amp += ((this.on && !calm.matches ? 1 : 0) - this.amp) * dt * 4; if (!this.held) { const was = this.a, dir = Math.cos(this.ph); this.ph += (Math.PI * this.bpm * dt) / 60; this.a = Math.sin(this.ph) * 0.52 * this.amp; if (was * this.a < 0 && this.on && this.amp > 0.5) { this.beat = (this.beat + 1) % 4; this.flash[this.beat] = 1; if (this.loud) { tone(this.beat ? 1250 : 1750, 900, 0.035, 0.15); noise(3000, 5, 0.02, 0.1) } } void dir }
    const n = clamp(Math.round((this.a / 0.6) * 20 + 20), 0, 40); this.lit[n] = 1; for (let i = 0; i < 41; i++) this.lit[i] *= Math.exp(-dt * 4.5); for (let i = 0; i < 4; i++) this.flash[i] *= Math.exp(-dt * 5); if ((this.trail += dt) > 0.014) { this.trail = 0; this.old.unshift(this.a); this.old.length = Math.min(this.old.length, 9) }
  }
  draw(g: G) {
    const at = (a: number, r: number): [number, number] => [PX + Math.sin(a) * r, PY - Math.cos(a) * r]; for (let i = 0; i < 41; i++) { const a = ((i - 20) / 20) * 0.6, big = i % 5 === 0; line(g, [at(a, 158), at(a, big ? 149 : 153)], 1.8, rgb(blend(this.hue, [255, 255, 255], this.lit[i] * 0.7), 0.28 + 0.72 * this.lit[i])) }
    this.old.forEach((a, i) => line(g, [at(a, 20), at(a, 141)], 2.6, this.c(0.17 * (1 - i / 9)))); line(g, [at(this.a, 0), at(this.a, 141)], 3, rgb(blend(this.hue, [255, 255, 255], 0.55)))
    const [x, y] = at(this.a, this.r.x); g.save(); g.translate(x, y); g.rotate(this.a); g.fillStyle = this.c(1); g.beginPath(); g.moveTo(-15, -9); g.quadraticCurveTo(-16, -13, -11, -13); g.lineTo(11, -13); g.quadraticCurveTo(16, -13, 15, -9); g.lineTo(11, 9); g.quadraticCurveTo(10, 13, 6, 13); g.lineTo(-6, 13); g.quadraticCurveTo(-10, 13, -11, 9); g.closePath(); g.fill(); pill(g, -6, -4, 12, 2, 'rgb(0 0 0/.4)'); pill(g, -5, 1, 10, 2, 'rgb(0 0 0/.4)'); g.restore(); dot(g, PX, PY - 2, 15, this.c(1)); dot(g, PX, PY - 2, 5, '#000')
    for (let i = 0; i < 4; i++) dot(g, 27 + i * 15, 181, 4 + this.flash[i] * 1.6, rgb(blend(this.hue, [255, 255, 255], this.flash[i] * 0.6), 0.3 + 0.7 * this.flash[i])); this.say(String(this.bpm), 'bpm', this.on ? PACE.find(([n]) => this.bpm < n)![1] : 'Stopped'); this.range(40, 200, this.bpm)
  }
}

// ── Tyre: work the pump until the wheel stands up. ──
export class Tyre extends Card {
  private p = 1.3; private show = new Spring(1.3, 120, 0.42); private h = new Spring(0, 240, 0.7); private mode = ''; private off = 0; private air: number[] = []; private spin = 0; private vs = 0.5; private auto = 0; private puff = 0; private ang = 0; private last = 0
  constructor() { super('Tyre pressure', [236, 224, 92]); this.hand({ down: (x, y) => { this.mode = x > 210 ? 'pump' : 'wheel'; this.off = y - this.h.x * 38; this.ang = Math.atan2(y - 122, x - 108) }, move: (x, y, _, __, dt) => { if (this.mode === 'pump') { const to = clamp((y - this.off) / 38, 0, 1); this.push(to - this.h.x, true); this.h.x = this.h.to = to; this.h.v = 0 } else { const a = Math.atan2(y - 122, x - 108); let d = a - this.ang; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.ang = a; this.spin += d; this.vs = clamp(d / dt, -22, 22) * 0.5 + this.vs * 0.5 } }, up: (_, __, moved) => { if (this.mode === 'pump') { if (!moved) this.stroke(true); else this.h.to = 0 } else if (!moved) this.vs += 7; this.mode = '' } }); this.keys((d) => { if (d >= 0) this.stroke(true); else { this.p = Math.max(0.6, this.p - 0.2); noise(5200, 1, 0.25, 0.06) } }) }
  private push(d: number, loud = false) { if (d <= 0) return; this.p = Math.min(3, this.p + d * 0.17); if (this.p >= 3 && this.puff <= 0) { this.puff = 1; this.p = 2.5; if (loud) noise(4800, 0.8, 0.5, 0.09) } this.last += d; if (this.last > 0.34) { this.last = 0; this.air.push(0); if (loud) noise(1100 + this.p * 300, 1.4, 0.09, 0.07) } }
  private going = 0
  private stroke(loud = false) { this.going = loud ? 2 : 1 }
  step(dt: number) {
    if (this.alone) { if ((this.auto += dt) > 1.05 && this.p < 2.38) { this.auto = 0; this.stroke() } } if (!calm.matches && !this.held) this.p = Math.max(0.6, this.p - dt * (this.p > 2.35 && this.alone ? 0.012 : 0.004)); if (this.alone && this.p >= 2.38 && this.auto > 9) this.p = 1.2
    if (this.going && this.mode !== 'pump') { const was = this.h.x, x = Math.min(1, was + dt * 4.2); this.push(x - was, this.going === 2); this.h.x = this.h.to = x; if (x >= 1) { this.going = 0; this.h.to = 0 } } else if (this.mode !== 'pump') this.h.step(dt)
    this.show.to = this.p; this.show.step(dt); this.air = this.air.map((a) => a + dt * 1.9).filter((a) => { if (a >= 1) this.show.v += 0.7; return a < 1 }); this.spin += this.vs * dt; this.vs *= Math.exp(-dt * (0.35 + clamp(2 - this.p, 0, 1.4) * 1.6)); this.puff -= dt * 1.6
  }
  draw(g: G) {
    const X = 108, R = 57, f = clamp((2.3 - this.show.x) / 1.7, -0.12, 1), floor = 181, Y = floor - R + f * 13, c = clamp(1 - f, 0, 1); pill(g, 30, floor + 1.5, W - 60, 2, this.c(0.25))
    g.fillStyle = rgb(blend([140, 118, 40], this.hue, c)); g.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU, low = Math.max(0, Math.sin(a)) ** 6, r = R + clamp(-f, 0, 0.12) * 14; g.lineTo(X + Math.cos(a) * (r + low * f * 26) + Math.sign(Math.cos(a)) * low * f * 5, Math.min(floor, Y + Math.sin(a) * (r + low * f * 2))) } g.arc(X, Y, R - 13, 0, TAU, true); g.fill()
    g.strokeStyle = this.c(0.95); g.lineWidth = 2; g.beginPath(); g.arc(X, Y, R - 17, 0, TAU); g.stroke(); for (let i = 0; i < 16; i++) { const a = this.spin + (i / 16) * TAU, b = a + (i % 2 ? 0.34 : -0.34); line(g, [[X + Math.cos(b) * 6, Y + Math.sin(b) * 6], [X + Math.cos(a) * (R - 18), Y + Math.sin(a) * (R - 18)]], 1, this.c(0.5)) } dot(g, X, Y, 6.5, this.c(1)); dot(g, X, Y, 2.4, '#000'); dot(g, X + Math.cos(this.spin) * (R - 21), Y + Math.sin(this.spin) * (R - 21), 2.6, '#fff')
    const P0 = [274, 172], P1 = [230, 196], P2 = [206, 128], P3 = [X + R - 15, Y + 8], hose = (t: number): [number, number] => { const u = 1 - t; return [0, 1].map((k) => u ** 3 * P0[k] + 3 * u * u * t * P1[k] + 3 * u * t * t * P2[k] + t ** 3 * P3[k]) as [number, number] }, pts: [number, number][] = []; for (let i = 0; i <= 40; i++) pts.push(hose(i / 40)); line(g, pts, 4, rgb([84, 80, 34])); for (const a of this.air) { const q: [number, number][] = []; for (let i = 0; i <= 6; i++) q.push(hose(clamp(a - 0.07 + i * 0.023, 0, 1))); line(g, q, 6.5 * Math.sin(Math.PI * clamp(a, 0.08, 0.92)) ** 0.4, this.c(1)) }
    const y = 66 + this.h.x * 38; pill(g, 287, y, 6, 116 - y + 50, rgb(blend(this.hue, [255, 255, 255], 0.6))); pill(g, 258, y - 5, 64, 11, this.c(1)); pill(g, 274, 112, 32, 68, rgb([62, 59, 25]), 7); pill(g, 274, 112 + 6 + this.h.x * 38, 32, 62 - this.h.x * 38, this.c(0.35 + this.h.x * 0.4), 6); pill(g, 270, 108, 40, 7, this.c(1), 3.5); pill(g, 262, 176, 56, 6, this.c(1), 3)
    if (this.puff > 0) for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45, r = 8 + (1 - this.puff) * 26; line(g, [[P3[0] + Math.cos(a) * r, P3[1] + Math.sin(a) * r], [P3[0] + Math.cos(a) * (r + 7), P3[1] + Math.sin(a) * (r + 7)]], 2, this.c(this.puff)) }
    this.say(this.show.x.toFixed(1), 'bar', this.p < 1.7 ? 'Too soft' : this.p < 2.25 ? 'Almost there' : this.p < 2.75 ? 'Ready to ride' : 'Too hard'); this.range(0.6, 3, this.p)
  }
}

// ── Lift: spin the floors, let go, and it comes to you. ──
const GAP = 46, CY = 122
export class Lift extends Card {
  private f = 4; private v = 0; private to = 11; private cam = 4; private vc = 0; private aim = 4; private look = 0; private doors = new Spring(0, 60, 1); private wait = 0; private last = 4; private loud = false
  constructor() { super('Lift', [116, 178, 255]); this.hand({ down: () => { this.vc = 0; this.aim = this.cam; this.look = 1 }, move: (_, __, ___, dy) => { this.aim += dy / GAP; this.cam = this.aim < 0 ? this.aim * 0.3 : this.aim > 24 ? 24 + (this.aim - 24) * 0.3 : this.aim; const n = Math.round(this.cam); if (n !== this.last) { this.last = n; noise(2600, 6, 0.014, 0.05) } }, up: (_, vy, moved) => { this.call(moved ? Math.round(this.cam + (vy / GAP) * 0.16) : Math.round(this.f) + 1); this.vc = moved ? vy / GAP : 0 } }); this.keys((d) => this.call((this.look ? this.to : Math.round(this.f)) + (d || 1))) }
  private call(n: number) { n = clamp(n, 0, 24); this.to = n; this.look = 1.1; this.loud = true; this.doors.to = 0; this.wait = 0; tone(980, 980, 0.05, 0.05) }
  step(dt: number) {
    this.doors.step(dt); const d = this.to - this.f, far = Math.abs(d); if (far > 0.0015 || Math.abs(this.v) > 0.01) { if (this.doors.x < 0.04) { const want = Math.sign(d) * Math.min(5.2, Math.sqrt(2 * 3.4 * far)), most = 4.6 * dt; this.v += clamp(want - this.v, -most * 1.6, most); this.f += this.v * dt; if (Math.abs(this.to - this.f) < 0.004 && Math.abs(this.v) < 0.25) { this.f = this.to; this.v = 0; this.doors.to = 1; this.wait = 0; if (this.loud) { tone(784, 784, 0.7, 0.07); tone(622, 622, 0.9, 0.07, 0.2) } } } }
    else { this.wait += dt; if (this.wait > 2.6) this.doors.to = 0; if (this.wait > 4.4 && this.alone) { let n = this.to; while (Math.abs(n - this.to) < 3) n = Math.floor(Math.random() * 25); this.to = n; this.loud = false; this.wait = 0; this.doors.to = 0 } }
    if (this.held) return; this.look -= dt; const goal = this.look > 0 ? this.to : this.f; this.vc += ((goal - this.cam) * (this.look > 0 ? 90 : 34) - this.vc * (this.look > 0 ? 17 : 11.6)) * dt; this.cam += this.vc * dt; if (this.look > -1.2 && this.look < 0) this.vc *= 1 - dt * 2
  }
  draw(g: G) {
    const Y = (n: number) => CY - (n - this.cam) * GAP, L = 152, R = 228, a = Math.floor(this.cam) - 3; pill(g, L - 6, -10, R - L + 12, H + 20, this.c(0.09), 0); for (const x of [L - 6, R + 4.4]) pill(g, x, -10, 1.6, H + 20, this.c(0.3), 0)
    g.textAlign = 'right'; g.textBaseline = 'middle'; for (let n = a; n < a + 7; n++) { if (n < 0 || n > 24) continue; const y = Y(n), near = clamp(1 - Math.abs(n - this.cam) * 0.62, 0, 1), here = this.to === n ? 1 : 0; pill(g, 22, y + 22, L - 34, 1.2, this.c(0.16)); pill(g, R + 12, y + 22, W - R - 34, 1.2, this.c(0.16)); g.font = `${500} ${15 + near * 5}px -apple-system, "SF Pro Display", system-ui`; g.fillStyle = here ? '#fff' : this.c(0.35 + near * 0.5); g.fillText(n ? String(n) : 'G', L - 20, y)
      for (let k = 0; k < 5; k++) { const lit = hash(n * 7 + k * 3.3) > 0.52, x = R + 22 + k * 22; pill(g, x, y - 9, 14, 21, lit ? this.c(0.3 + hash(n + k) * 0.45) : this.c(0.1), 3.5) } }
    const y = Y(this.f), w = R - L - 6, x = L + 3, o = this.doors.x; line(g, [[190, -10], [190, y - 20]], 1.6, this.c(0.7)); const q = Y(24 - this.f) ; pill(g, R - 5, q - 14, 5, 28, this.c(0.45), 2)
    pill(g, x, y - 21, w, 42, this.c(1), 8); pill(g, x + 5, y - 16, w - 10, 34, '#0b1b33', 4); if (o > 0.01) { g.save(); g.beginPath(); g.roundRect(x + 5, y - 16, w - 10, 34, 4); g.clip(); pill(g, x + 5, y - 16, w - 10, 34, `rgb(255 244 214/${o})`, 0); dot(g, 190, y - 4, 4.6, `rgb(11 27 51/${o})`); pill(g, 183, y + 3, 14, 20, `rgb(11 27 51/${o})`, 6); g.restore() } const half = (w - 10) / 2; g.save(); g.beginPath(); g.roundRect(x + 5, y - 16, w - 10, 34, 4); g.clip(); for (const d of [-1, 1]) pill(g, 190 + (d < 0 ? -half : 0) + d * o * (half - 3) + (d > 0 ? 0.8 : 0), y - 16, half - 0.8, 34, this.c(0.62), 1); g.restore()
    const top = g.createLinearGradient(0, 0, 0, 74); top.addColorStop(0, '#000'); top.addColorStop(0.62, 'rgb(0 0 0/.92)'); top.addColorStop(1, 'rgb(0 0 0/0)'); g.fillStyle = top; g.fillRect(0, 0, W, 74); const low = g.createLinearGradient(0, H - 26, 0, H); low.addColorStop(0, 'rgb(0 0 0/0)'); low.addColorStop(1, '#000'); g.fillStyle = low; g.fillRect(0, H - 26, W, 26)
    const name = (n: number) => (n ? `floor ${n}` : 'ground'), n = Math.round(this.f), going = Math.abs(this.to - this.f) > 0.02; this.say(n ? String(n) : 'G', going ? (this.to > this.f ? 'going up' : 'going down') : this.doors.to ? 'doors open' : 'waiting', this.held ? `Call to ${name(Math.round(clamp(this.cam, 0, 24)))}` : going ? `To ${name(this.to)}` : 'Arrived'); this.range(0, 24, n)
  }
}
