import { blend, calm, clamp, mix, smooth, type RGB } from '../blocks/kit'
import { Grain, PX, threshold, TINT } from '../rollout/grain'
import { Bits, Fine, Game, TILE, type Look } from './blocks'
import { AUTO, KINDS, LOOSE, TIME, total, type Amounts, type Context, type Kind } from './context'

export const HUE: Record<Kind, RGB> = { rules: TINT.violet, files: TINT.blue, tools: TINT.pink, chat: TINT.amber, summary: TINT.green }
const TINTS = KINDS.map((k) => HUE[k]), LOOSE_IDS = LOOSE.map((k) => KINDS.indexOf(k) + 1), SUMMARY = KINDS.indexOf('summary') + 1
/** How tightly each kind is dithered, so the layers differ without colour too. */
const DENSE = [0.86, 0.74, 0.5, 0.66, 0.84]
/** Where each kind is poured in, from left to right. */
const SPOUT: Record<Kind, number> = { rules: 0.5, files: 0.5, tools: 0.74, chat: 0.26, summary: 0.5 }
const WHITE: RGB = [255, 255, 255], LIGHT = TINTS.map((c) => blend(c, WHITE, 0.72))
type Loose = { x: number; y: number; vx: number; vy: number; /** 0 is a spark that fades away */ k: number; life: number; c: RGB }
export type Layer = [Kind, number]

/** A context window as a box of sand. The box is exactly as big as the window, so the height of the sand is how full it is. */
export class Sand {
  grain = new Grain(); hand = { x: -99, y: 0, vx: 0, vy: 0 }; /** kind to bring forward, or null */ focus: Kind | null = null
  private w = 0; private h = 0; private cell = new Uint8Array(0); private have = [0, 0, 0, 0, 0, 0]; private air: Loose[] = []; private per = 1
  private bright = [1, 1, 1, 1, 1]; private plate = -9; private pressed = 0; private ping = 0; private wind = 1; private settled = false; private flip = false; /** the layers before the press, bottom first */ private kept: number[] = []; private back = 0

  private play: Game | null = null; private bits = new Bits(); private fine = new Fine(); private waves: { x: number; y: number; age: number; power: number }[] = []; private popped = 0
  /** Rows cleared, and how many there are. */
  get game(): Game | null { return this.play }
  get lines(): [number, number] { return this.game ? [this.game.done, this.game.rows] : [0, 0] }

  constructor(private start: Layer[]) {}

  private lay(w: number, h: number, size: number) {
    // Keeps the layers it had, stretched to the new box.
    const old: number[] = []; for (let y = this.h - 1; y >= 0; y--) for (let x = 0; x < this.w; x++) { const k = this.cell[y * this.w + x]; if (k) old.push(k) } for (const a of this.air) if (a.k) old.push(a.k)
    this.w = w; this.h = h; const per = size / (w * h), was = this.per; this.per = per; this.air = []; this.play = null
    const list: number[] = []
    if (old.length) { const n = Math.round((old.length * was) / per); for (let i = 0; i < n; i++) list.push(old[Math.floor((i * old.length) / n)]) } else for (const [k, tokens] of this.start) for (let i = Math.round(tokens / per); i > 0; i--) list.push(KINDS.indexOf(k) + 1)
    this.fill(list)
  }
  private fill(list: number[]) {
    const { w, h } = this; this.cell = new Uint8Array(w * h); this.have = [0, 0, 0, 0, 0, 0]
    const level = Math.floor(list.length / w), wave = (x: number, d: number) => calm() ? 0 : Math.sin(x * 0.045 + d * 1.7) * 1.8 + Math.sin(x * 0.11 + d) * 0.8
    // The order is waved, the shape is not, so nothing hangs in the air.
    const seats: [number, number][] = []; for (let i = 0; i < list.length; i++) { const x = i % w, up = Math.floor(i / w); seats.push([up + (up > 3 && up < level - 3 ? wave(x, up * 0.05) : 0), (h - 1 - up) * w + x]) }
    seats.sort((a, b) => a[0] - b[0]); seats.forEach(([, i], n) => { if (i >= 0) { this.cell[i] = list[n]; this.have[list[n]]++ } }); this.settled = false
  }
  private top(x: number) { const { w, h, cell } = this; let y = 0; while (y < h && !cell[y * w + x]) y++; return y }
  private find(ids: number[], tries = 24) {
    const { cell } = this, n = cell.length; let i = 0
    for (let t = 0; t < tries; t++) { i = (Math.random() * n) | 0; if (cell[i] && ids.includes(cell[i])) return i }
    for (let t = 0; t < n; t++) { const j = (i + t * 7919) % n; if (cell[j] && ids.includes(cell[j])) return j } return -1
  }
  /** Adds and removes grains until the box matches the numbers. */
  private match(c: Context, used: Amounts, dt: number) {
    const want0 = (v: number) => Math.round(v / this.per), { w, h, have, air, cell } = this, press = c.phase === 'pressing', rain = c.phase === 'restoring'
    // Undo rains the old layers back in the order they were in.
    if (rain) { const end = Math.floor(this.kept.length * clamp(c.t * 1.02)); for (; this.back < end; this.back++) { const k = this.kept[this.back]; air.push({ x: Math.random() * w, y: -Math.random() * 7, vx: (Math.random() - 0.5) * 6, vy: 95 + Math.random() * 40, k, life: 1, c: TINTS[k - 1] }); have[k]++ } }
    KINDS.forEach((kind, n) => {
      if (rain && n > 0 && this.back < this.kept.length && want0(used[kind]) > have[n + 1]) return
      const id = n + 1, want = Math.round(used[kind] / this.per); let gap = want - have[id]
      if (gap > 0 && press) for (; gap > 0; gap--) { const i = this.find([2, 3, 4]); if (i < 0) break; have[cell[i]]--; cell[i] = id; have[id]++ }
      else if (gap > 0) for (gap = Math.min(gap, 900); gap > 0; gap--) { const s = rain ? Math.random() : SPOUT[kind] + (Math.random() - 0.5) * 0.045 + Math.sin(performance.now() / 420) * 0.03; air.push({ x: s * w, y: -Math.random() * 7, vx: (Math.random() - 0.5) * (rain ? 6 : 26), vy: 95 + Math.random() * 40, k: id, life: 1, c: TINTS[n] }); have[id]++ }
      else if (gap < 0) {
        gap = press ? -gap : Math.min(-gap, Math.ceil(12 + -gap * dt * 7))
        for (; gap > 0; gap--) { const i = this.find([id]); if (i < 0) { const a = air.findIndex((q) => q.k === id); if (a >= 0) { air.splice(a, 1); have[id]-- } break } cell[i] = 0; have[id]--; const x = i % w, y = (i / w) | 0; this.settled = false; this.grain.haze(x, y, 0.8, TINTS[n]); if (Math.random() < 0.1 && air.length < 2600) air.push({ x, y: Math.min(y, h - 2), vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 70, k: 0, life: 1, c: TINTS[n] }) }
      }
    })
  }
  /** Sand: down, then to a side, then a little further, which keeps the hills low. */
  private fall() {
    const { w, h, cell } = this; let moved = false; this.flip = !this.flip
    for (let y = h - 2; y >= 0; y--) for (let n = 0; n < w; n++) {
      const x = this.flip ? n : w - 1 - n, i = y * w + x, k = cell[i]; if (!k) continue
      if (!cell[i + w]) { let j = i + w; if (y + 2 < h && !cell[j + w]) j += w; cell[i] = 0; cell[j] = k; moved = true; continue }
      const s = Math.random() < 0.5 ? 1 : -1
      for (const d of [s, -s]) { let to = -1; for (let q = 1; q <= 5; q++) { const nx = x + d * q; if (nx < 0 || nx >= w || cell[i + d * q]) break; if (!cell[i + d * q + w]) { to = i + d * q + w; break } } if (to >= 0) { cell[i] = 0; cell[to] = k; moved = true; break } }
    }
    this.settled = !moved
  }
  /** A grain that lands rolls to the lowest spot nearby, so a fast pour makes a hill and never a tower. */
  private land(a: Loose) {
    const { w, h, cell } = this, x = clamp(Math.round(a.x), 0, w - 1); let y = clamp(Math.round(a.y), 0, h - 1); while (y > 0 && cell[y * w + x]) y--
    let at = cell[y * w + x] ? -1 : y * w + x, low = at < 0 ? 0 : y + 3
    for (let n = 0; n < 4; n++) { const q = Math.round(x + (Math.random() + Math.random() + Math.random() - 1.5) * 62); if (q < 0 || q >= w) continue; const t = this.top(q) - 1; if (t > low) { low = t; at = t * w + q } }
    if (at < 0) at = this.gap(); if (at >= 0) { cell[at] = a.k; this.settled = false } else this.have[a.k]--
  }
  /** An empty place on top of the lowest column. */
  private gap() { let best = 0, at = -1; for (let x = 0; x < this.w; x++) { const t = this.top(x); if (t > best) { best = t; at = (t - 1) * this.w + x } } return at }
  /** The kind that goes turns into blocks. They come apart grain by grain, from the top down and from the middle out. */
  private pop(k: number, t: number) {
    const { w, cell } = this; if (!this.popped) { const i = cell.indexOf(k); if (i < 0) return; this.popped = Math.floor(i / w) + 1 }
    let n = 0, sx = 0, sy = 0
    for (let i = (this.popped - 1) * w; i < cell.length; i++) {
      if (cell[i] !== k) continue; const x = i % w, y = (i / w) | 0; if (t < this.leaves(x, y) + Math.random() * 0.05) continue
      cell[i] = 0; this.have[k]--; n++; sx += x; sy += y; if (Math.random() < 0.8) { const a = Math.random() * 6.283, s = 5 + Math.random() * 30; this.bits.add(x, y, Math.cos(a) * s, Math.sin(a) * s * 0.6 - 14 - Math.random() * 46, TINTS[k - 1], 0.65 + Math.random() * 0.5) }
    }
    if (n) { this.settled = false; if (n > 90 && !this.waves.some((q) => q.age < 0.25)) this.boom(sx / n, sy / n, 0.6) }
  }
  /** When a block of the kind that goes comes apart, 0 to 1 through the phase. */
  private leaves(x: number, y: number) { const top = this.popped - 1; return 0.34 + 0.36 * (((y / TILE) | 0) * TILE - top) / Math.max(TILE, this.h - top) + 0.12 * Math.abs((((x / TILE) | 0) * TILE) / this.w - 0.5) }
  private boom(x: number, y: number, power: number) { this.waves.push({ x, y, age: 0, power }); if (this.waves.length > 5) this.waves.shift() }
  /** Everything above the plate is pushed under it. */
  private squash(at: number) {
    const { w, h, cell } = this, up: number[] = [], edge = Math.max(0, Math.ceil(at)); for (let y = 0; y < Math.min(h, edge); y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (cell[i]) { up.push(cell[i]); cell[i] = 0 } }
    let x = (Math.random() * w) | 0; for (const k of up) { let y = -1; for (let t = 0; t < w; t++) { x = (x + 1) % w; const top = this.top(x); if (top > edge) { y = top - 1; break } } const i = y < 0 ? this.gap() : y * w + x; if (i >= 0) cell[i] = k }
    if (up.length) this.settled = false
  }
  /** The next undo is not of a press, so there are no old layers to follow. */
  forget() { this.kept = [] }
  /** Throws grains around a point into the air. */
  scoop(x: number, y: number, r: number, vx: number, vy: number, share: number) {
    const { w, h, cell, air } = this; for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(h, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(w, x + r); i++) {
      const d = Math.hypot(i - x, j - y), n = j * w + i, k = cell[n]; if (!k || d > r || air.length > 2600 || Math.random() > share * (1 - d / r / 1.4)) continue
      cell[n] = 0; this.settled = false; air.push({ x: i, y: j, vx: vx * (0.5 + Math.random() * 0.6) + (i - x) * 5, vy: vy * (0.5 + Math.random() * 0.6) - 20 - Math.random() * 40, k, life: 1, c: TINTS[k - 1] })
    }
  }

  draw(g: CanvasRenderingContext2D, cw: number, ch: number, dt: number, t: number, c: Context, awake: boolean) {
    const G = this.grain, F = this.fine; if (G.size(cw, ch) || !this.w) this.lay(G.w, G.h, c.size)
    const still = calm(), { w, h, hand, air, bright } = this; let live = false
    this.wind += ((awake && !still ? 1 : 0) - this.wind) * (1 - Math.exp(-dt * 1.6)); if (this.wind > 0.02) live = true
    F.size(w, h, Math.max(PX, Math.round(PX * (g.getTransform?.().a || 1)))); G.wipe(still ? 0 : Math.exp(-dt * 6))
    if (still && !c.hand) { this.play = null; this.bits.list = []; const want = KINDS.map((k) => Math.round(c.used[k] / this.per)); if (want.some((n, i) => n !== this.have[i + 1])) this.fill(want.flatMap((n, i) => Array<number>(n).fill(i + 1))) }
    else {
      if (c.phase === 'reading' && !this.game) { for (const a of this.air) if (a.k) this.land(a); this.air = []; this.kept = []; this.back = 0; for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) { const k = this.cell[y * w + x]; if (k > 1) this.kept.push(k) } this.play = new Game(this.cell, w, h, TIME.pressing, Math.round(c.to.summary / this.per), DENSE); this.game!.quiet = still }
      // The game is over: what is left is laid down as sand again.
      if (this.game && c.phase !== 'reading' && c.phase !== 'playing' && c.phase !== 'pressing') { this.cell = this.game.cells(); this.have = [0, 0, 0, 0, 0, 0]; for (const k of this.cell) if (k) this.have[k]++; this.play = null; this.settled = false; this.pressed = 1; this.ping = 1 }
      if (c.phase === 'clearing') this.pop(KINDS.indexOf(c.gone!) + 1, c.t); else { this.popped = 0; if (!this.game) this.match(c, c.used, dt) }
      const speed = Math.hypot(hand.vx, hand.vy); if (hand.x > 0 && speed > 60 && !this.game && c.phase !== 'clearing') this.scoop(hand.x, hand.y, 6, hand.vx * 0.45, hand.vy * 0.45, Math.min(0.4, speed / 700))
      hand.vx *= Math.exp(-dt * 10); hand.vy *= Math.exp(-dt * 10)
      // The plate rests above the box, meets the sand and stops where the summary ends.
      const full = total(c.used) / c.size * h
      if (this.game) live = true
      else if (c.phase === 'pressing') { this.pressed += (1 - this.pressed) * (1 - Math.exp(-dt * 9)); let high = h; if (c.t < 0.2) for (let x = 0; x < w; x += 3) high = Math.min(high, this.top(x)); const at = h - full - 1.5; this.plate = c.t < 0.2 ? mix(-6, Math.min(high - 2, at), smooth(0, 0.2, c.t)) : Math.max(this.plate, at); this.squash(this.plate); live = true }
      else if (this.pressed > 0.01) { this.plate += (-10 - this.plate) * (1 - Math.exp(-dt * 4.5)); this.pressed = this.plate < -7 ? 0 : this.pressed; live = true }
      for (let i = 0; i < 2 && !this.settled && !this.game; i++) this.fall(); if (!this.settled) live = true
      const next: Loose[] = []; for (const a of air) {
        a.vy += 250 * dt; let steps = Math.max(1, Math.ceil((Math.abs(a.vy) + Math.abs(a.vx)) * dt)), down = false; const dx = a.vx * dt / steps, dy = a.vy * dt / steps
        if (!a.k) { a.x += a.vx * dt; a.y += (a.vy - 125 * dt) * dt; a.vy -= 230 * dt; a.life -= dt * 1.5; if (a.life > 0 && a.y > -4) { next.push(a); G.haze(a.x, a.y, a.life, a.c) } continue }
        for (; steps > 0; steps--) { a.x += dx; a.y += dy; if (a.x < 0 || a.x > w - 1) { a.x = clamp(a.x, 0, w - 1); a.vx *= -0.4 } if (a.y >= h - 1 || (a.y >= 0 && this.cell[Math.round(a.y) * w + Math.round(a.x)])) { down = a.vy > 0; if (down) break } }
        if (down) { if (Math.random() < 0.05) this.bits.add(a.x, a.y - 1, (Math.random() - 0.5) * 60, -30 - Math.random() * 40, a.c, 2.6); this.land(a) } else { next.push(a); G.dot(a.x, a.y, 1, a.c); G.haze(a.x, a.y - 1, 0.55, a.c) }
      }
      this.air = next; if (next.length) live = true
    }
    this.ping *= Math.exp(-dt * 1.9); if (this.ping > 0.02) live = true

    // A quiet grid behind, and the line where it compacts by itself.
    const line = Math.round(h * (1 - AUTO)); for (const q of this.waves) q.age += dt; this.waves = this.waves.filter((q) => q.age < 1.2); if (this.waves.length) live = true
    for (let y = line + 9; y < h; y += 10) for (let x = 4; x < w; x += 10) {
      if (this.game ? this.game.hides(x, y) : this.cell[y * w + x]) continue
      let px = x, py = y, lift = 0; for (const q of this.waves) { const dx = x - q.x, dy = (y - q.y) * 1.4, d = Math.hypot(dx, dy) || 1, f = Math.exp(-(((d - q.age * 150) / 13) ** 2)) * q.power * (1 - q.age / 1.2); px += (dx / d) * f * 5; py += (dy / d) * f * 5; lift = Math.max(lift, f) }
      G.dot(Math.round(px), Math.round(py), 1, lift > 0.05 ? blend([46, 46, 49], TINT.paper, lift) : [46, 46, 49])
    }
    const near = clamp((total(c.used) / c.size - 0.7) / 0.2); for (let x = 0; x < w; x++) if (x % 6 < 3) G.dot(x, line, 1, near > 0 ? blend(TINT.dim, TINT.red, near) : TINT.dim)

    // Reading: a bright line goes down through the layers and takes their colour with it.
    const reading = c.phase === 'reading', scan = reading ? mix(h - total(c.used) / c.size * h - 8, h + 5, c.t * c.t * (3 - 2 * c.t)) : -99, gone = c.phase === 'pressing' ? 1 : 0
    KINDS.forEach((k, i) => { const main = c.phase === 'clearing' ? c.gone : this.game ? null : this.focus, to = main && main !== k ? 0.3 : 1; bright[i] += (to - bright[i]) * (still ? 1 : 1 - Math.exp(-dt * 13)); if (Math.abs(to - bright[i]) > 0.01) live = true })
    const pale = TINTS.map((c) => blend(c, TINT.paper, 0.72)), glow = TINTS.map((c) => blend(c, WHITE, 0.45)), dull = TINTS.map((c, i) => blend(TINT.dim, c, clamp((bright[i] - 0.3) / 0.7)))
    const game = this.game, going = c.phase === 'clearing' && !still ? KINDS.indexOf(c.gone!) + 1 : 0
    if (game) {
      game.board.auto = !c.hand
      const look: Look = { body: DENSE, hue: TINTS, glow, light: LIGHT }
      const at = game.draw(G, F, this.bits, reading ? c.t : 1, reading ? -1 : c.phase === 'playing' ? 0 : c.t * c.long, dt, t, look, [92, 92, 97], (x, y, n) => this.boom(x, y, n)); if (!reading) this.plate = at.plate
      const fade = 1 - smooth(0.72, 0.84, c.t); if (reading) for (let x = 0; x < w; x++) { F.dot(x, at.scan, 255, 255, 255, fade); for (let j = 1; j < 12; j++) G.haze(x, at.scan - j, (0.42 - j * 0.035) * fade, TINT.paper) }
    } else for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const k = this.cell[i]; if (!k) continue
      const n = k - 1, top = y === 0 || !this.cell[i - w], edge = top || (y > 1 && !this.cell[i - w - w]), can = LOOSE_IDS.includes(k)
      let v = DENSE[n] + 0.045 * this.wind * Math.sin(x * 0.05 + y * 0.09 - t * 1.6), hue = dull[n]
      if (reading && can && y < scan) { hue = pale[n]; v -= 0.12 } else if (gone && can && k !== SUMMARY) hue = pale[n]
      if (edge) v = 1; v *= mix(0.55, 1, bright[n]); if (edge && bright[n] > 0.9 && !gone) hue = glow[n]
      if (reading && Math.abs(y - scan) < 2 && can) { v = 1; hue = WHITE }
      if (this.ping > 0.05 && k === SUMMARY) { const d = Math.abs(x / w - 0.5) * 2 - (1 - this.ping) * 1.5; const f = Math.exp(-((d / 0.16) ** 2)) * Math.min(1, this.ping * 2); if (f > 0.05) { v = 1; hue = blend(hue, WHITE, f) } }
      if (this.pressed > 0.5 && gone && y - this.plate < 7) { v += 0.4 * (1 - (y - this.plate) / 7); if (y - this.plate < 3) hue = WHITE }
      if (k === going) { const gx = x % TILE, gy = y % TILE, form = smooth(0.02, 0.28, c.t); if (gx === 7 || gy === 7) v *= 1 - form; else { v = mix(v, DENSE[n], form); hue = blend(hue, TINTS[n], form) } const near = smooth(0, 1, (c.t - this.leaves(x, y) + 0.2) / 0.2); if (near > 0) hue = blend(hue, LIGHT[n], near * 0.6) }
      G.dot(x, y, v, hue)
    }
    if ((!still || game) && this.bits.draw(F, dt, t, hand)) live = true
    if (reading && !game) { live = true; for (let x = 0; x < w; x++) { G.dot(x, scan, 1, TINT.paper); if (!still) for (let j = 1; j < 9; j++) G.haze(x, scan - j, 0.5 - j * 0.055, TINT.paper) } }
    if (this.plate > -6 && !still) for (let x = 0; x < w; x++) { for (let j = 0; j < 3; j++) { const q = j ? TINT.paper : WHITE; F.dot(x, this.plate - j, q[0], q[1], q[2]) } for (let j = 3; j < 16; j++) if (threshold(x, 64 - j) < 0.55 - j * 0.034) F.dot(x, this.plate - j, TINT.grey[0], TINT.grey[1], TINT.grey[2], 0.99) }
    G.print(g); F.print(g, w * PX, h * PX); return live
  }
}

/** How full it has been, newest on the right. */
export class Past {
  list: number[] = []; private due = 0; private G = new Grain()
  feed(dt: number, v: number) { this.due += dt / 0.11; while (this.due >= 1) { this.due--; this.list.push(v); if (this.list.length > 300) this.list.shift() } }
  draw(g: CanvasRenderingContext2D, cw: number, ch: number) {
    const G = this.G; G.size(cw, ch); G.wipe(0); const line = Math.round((G.h - 1) * (1 - AUTO))
    for (let x = 0; x < G.w; x++) {
      const e = this.list[this.list.length - (G.w - x)] ?? this.list[0] ?? 0, y1 = Math.round((G.h - 1) * (1 - e)), c = blend(TINT.grey, TINT.red, clamp((e - 0.68) / 0.2))
      for (let y = y1; y < G.h; y++) G.dot(x, y, y === y1 ? 1 : 0.55 * (1 - (y - y1) / (G.h - y1 + 4)), c); if (x % 4 < 2) G.dot(x, line, 0.99, TINT.dim)
    }
    G.print(g)
  }
}
