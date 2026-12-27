import { B, band, canvas, chocolate, DEEP, foil, K, sprite, type Bite } from './bake'
import { CELL, H, holds, nearest, snap, squares, W, whole, type Block, type Groove } from './share'

export const SW = 660, SH = 480, CX = SW / 2, CY = 212
export type Piece = Block & { id: number; name: string; x: number; y: number; r: number; vx: number; vy: number; vr: number; tx: number; ty: number; tr: number; pic: HTMLCanvasElement; bites: Bite[]; left: number; fade: number }
type Crumb = { x: number; y: number; vx: number; vy: number; r: number; a: number; va: number; floor: number; life: number; hue: number }
type Leaf = { x: number; y: number; s: number; a: number; f: number; k: number }
export const PEOPLE = ['You', 'Noor', 'Elias', 'June', 'Sam', 'Ada', 'Theo', 'Mina']
const near = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt), rnd = (a: number, b: number) => a + Math.random() * (b - a)
const mid = (b: Block) => [((b.c0 + b.c1) * CELL) / 2, ((b.r0 + b.r1) * CELL) / 2]
/** Room between the rows for names. More of it on a phone, where the bar is smaller than the words. */
let gap = 0.42
/** Where a piece rests once the bar is in several parts. */
const rest = (b: Block, spread: number) => { const [x, y] = mid(b); return [CX + (x - W / 2) * (1 + 0.17 * spread), CY + (y - H / 2) * (1 + (spread && gap))] }

/** The bar, its wrapper and its crumbs, drawn on one canvas. Units are the same at every size. */
export class Scene {
  pieces: Piece[] = []; strain: { p: Piece; g: Groove; kids: Piece[]; s: number; want: number; crack: number } | null = null
  hover: { p: Piece; g: Groove; a: number } | null = null; lit = [CX, -200]; aim = [CX, -200]; fold: [number, number]; pull: [number, number] | null = null; bare = false; lift = 0
  onSnap = () => {}; onSound = (_: 'crack' | 'snap' | 'bite' | 'foil' | 'leaf') => {}; onBare = () => {}; still = false
  private bar = chocolate(); private gold: HTMLCanvasElement; private silver: HTMLCanvasElement; private crumbs: Crumb[] = []; private leaves: Leaf[] = []; private shown = 0; private ctx: CanvasRenderingContext2D; private id = 1; private off = 0; private last = 0
  readonly fw = W + 26; readonly fh = H + 22
  constructor(private el: HTMLCanvasElement, place: string, date: string, total: string) {
    this.ctx = el.getContext('2d')!; this.size(); const { fw, fh } = this, [g, c] = canvas(fw * 2, fh * 2); c.drawImage(foil(fw, fh, false), 0, 0, fw * 2, fh * 2); c.scale(2, 2); band(c, fw, fh, place, date, total); this.gold = g; this.silver = foil(fw, fh, true); this.fold = [fw - 22, fh - 18]
    this.pieces = [this.make(whole, 'You')]
    for (let i = 0; i < 80; i++) this.leaves.push({ x: 14 + ((i * 0.7548777 + 0.09 * Math.sin(i * 5.3) + 1) % 1) * (W - 28), y: 14 + ((i * 0.5698403 + 0.09 * Math.cos(i * 3.1) + 1) % 1) * (H - 28), s: 2.4 + ((i * 37) % 10) * 0.42, a: i * 1.7, f: 0, k: (i * 53) % 7 })
  }
  size() { const d = Math.min(devicePixelRatio || 1, 4), w = this.el.clientWidth; gap = w < 520 ? 0.62 : 0.42; if (this.pieces.length > 1) this.settle(); this.el.width = Math.round(w * d); this.el.height = Math.round(((w * SH) / SW) * d); const s = this.el.width / SW; this.ctx.setTransform(s, 0, 0, s, 0, 0) }
  make(b: Block, name: string, bites: Bite[] = []): Piece { const [x, y] = rest(b, 0); return { ...b, id: this.id++, name, x, y, r: 0, vx: 0, vy: 0, vr: 0, tx: x, ty: y, tr: 0, pic: sprite(this.bar, b, bites), bites, left: 1, fade: 1 } }
  private settle() { const n = this.pieces.length; for (const p of this.pieces) { [p.tx, p.ty] = rest(p, n > 1 ? 1 : 0); p.tr = n > 1 ? (((p.c0 * 7 + p.r0 * 13) % 5) - 2) * 0.006 : 0 } }
  /** A point on the canvas in the bar's own units, for one piece. */
  on(p: Piece, x: number, y: number): [number, number] { const [mx, my] = mid(p), c = Math.cos(-p.r), s = Math.sin(-p.r), dx = x - p.x, dy = y - p.y; return [mx + dx * c - dy * s, my + dx * s + dy * c] }
  hit(x: number, y: number): Piece | null { for (const p of this.pieces) { const [a, b] = this.on(p, x, y); if (a > p.c0 * CELL - 6 && a < p.c1 * CELL + 6 && b > p.r0 * CELL - 6 && b < p.r1 * CELL + 10 && p.fade > 0.5) return p } return null }
  groove(x: number, y: number) { const p = this.hit(x, y); if (!p) return null; const g = nearest(p, ...this.on(p, x, y)); return g ? { p, g } : null }

  /** Start bending a piece along a groove. */
  bend(p: Piece, g: Groove, used: string[]) {
    const kids = snap(p, g).map((b, i) => this.make(b, i ? (PEOPLE.find((n) => !used.includes(n)) ?? `Guest ${used.length}`) : p.name)); this.strain = { p, g, kids, s: 0, want: 0, crack: 0 }; this.hover = null
  }
  break(push = 1) {
    const st = this.strain; if (!st) return; this.strain = null; const i = this.pieces.indexOf(st.p), [mx, my] = mid(st.p); this.pieces.splice(i, 1, ...st.kids)
    st.kids.forEach((k, j) => { const [x, y] = mid(k), d = j ? 1 : -1; k.x = st.p.x + x - mx + (st.g.up ? d * 5 : 0); k.y = st.p.y + y - my + (st.g.up ? 0 : d * 5); k.r = st.p.r + d * 0.035; k.vx = st.g.up ? d * 190 * push : 0; k.vy = st.g.up ? -40 : d * 190 * push; k.vr = d * 0.9 * push })
    const n = st.g.up ? st.p.r1 - st.p.r0 : st.p.c1 - st.p.c0; for (let q = 0; q < n * 7; q++) { const t = Math.random() * n * CELL, x = st.g.up ? st.g.at * CELL : st.p.c0 * CELL + t, y = st.g.up ? st.p.r0 * CELL + t : st.g.at * CELL; this.crumb(st.p.x + x - mx, st.p.y + y - my, st.p) }
    this.settle(); this.onSound('snap'); this.onSnap()
  }
  /** Slide everything back together and become an earlier arrangement. */
  async mend(to: { b: Block; name: string }[], wait: (ms: number) => Promise<unknown>) {
    this.strain = null; const homes = to.map((t) => this.make(t.b, t.name)), n = to.length
    for (const p of this.pieces) { const h = homes.find((h) => holds(h, p)); if (!h) continue; const [hx, hy] = rest(h, n > 1 ? 1 : 0), [a, b] = mid(h), [x, y] = mid(p); p.tx = hx + x - a; p.ty = hy + y - b; p.tr = 0; h.x = hx; h.y = hy }
    await wait(380); this.pieces = homes; this.settle(); this.onSnap()
  }
  bite(p: Piece, x: number, y: number) {
    const area = squares(p) * CELL * CELL, r = Math.sqrt(area) * 0.235 + 8, pts: [number, number][] = []; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) pts.push([p.c0 * CELL + ((i + 0.5) / 14) * (p.c1 - p.c0) * CELL, p.r0 * CELL + ((j + 0.5) / 14) * (p.r1 - p.r0) * CELL])
    const there = (q: [number, number]) => p.bites.every((b) => Math.hypot(b.x - q[0], b.y - q[1]) > b.r), rest = pts.filter(there); if (!rest.length) return
    // teeth land on what is left nearest to the hand
    const c = rest.reduce((a, b) => (Math.hypot(a[0] - x, a[1] - y) < Math.hypot(b[0] - x, b[1] - y) ? a : b)); p.bites = [...p.bites, { x: c[0], y: c[1], r, a: Math.random() * 6 }]
    p.left = pts.filter(there).length / pts.length; const [mx, my] = mid(p); for (let i = 0; i < 12; i++) this.crumb(p.x + c[0] - mx + rnd(-r, r) * 0.7, p.y + c[1] - my + rnd(-r, r) * 0.7, p)
    p.vx += (mx - c[0]) * 1.5; p.vy += 60; p.vr += rnd(-1.2, 1.2); this.onSound('bite'); if (p.left < 0.14) p.left = 0; else p.pic = sprite(this.bar, p, p.bites)
  }
  regrow(p: Piece) { p.bites = []; p.left = 1; p.pic = sprite(this.bar, p, []); p.fade = 0.01; p.y = p.ty + 26 }
  gild(n: number) { this.shown = n; this.off = this.last }
  hop(p: Piece) { p.vy -= 210; p.vr += rnd(-0.5, 0.5) }
  wrap() { this.pieces = [this.make(whole, 'You')]; this.bare = false; this.fold = [this.fw * -0.9, this.fh * -0.5]; this.lift = 1; this.pull = null; this.shown = 0; this.leaves.forEach((l) => (l.f = 0)) }
  private crumb(x: number, y: number, p: Piece) { if (this.still || this.crumbs.length > 150) return; this.crumbs.push({ x, y, vx: rnd(-95, 95), vy: rnd(-190, -20), r: rnd(1, 3.6), a: rnd(0, 6), va: rnd(-9, 9), floor: p.ty + ((p.r1 - p.r0) * CELL) / 2 + rnd(9, 22), life: rnd(1.1, 2), hue: Math.random() }) }

  /** One step. Returns false once nothing is moving. */
  frame(dt: number, now: number): boolean {
    let busy = false; this.last = now; const { ctx: c } = this, spring = (o: Piece, v: 'vx' | 'vy' | 'vr', x: 'x' | 'y' | 'r', t: number) => { for (let i = 0; i < 3; i++) { o[v] += ((t - o[x]) * 210 - o[v] * 19) * (dt / 3); o[x] += (o[v] * dt) / 3 } if (this.still) { o[x] = t; o[v] = 0 } if (Math.abs(t - o[x]) + Math.abs(o[v]) * 0.05 > (x === 'r' ? 0.0006 : 0.06)) busy = true; else { o[x] = t; o[v] = 0 } }
    for (const i of [0, 1]) { this.lit[i] = near(this.lit[i], this.aim[i], 9, dt); if (Math.abs(this.lit[i] - this.aim[i]) > 0.5) busy = true }
    c.save(); c.clearRect(0, 0, SW, SH)
    if (!this.bare || this.lift < 1 || this.pull) busy = true
    for (const p of this.pieces) {
      spring(p, 'vx', 'x', p.tx); spring(p, 'vy', 'y', p.ty); spring(p, 'vr', 'r', p.tr); const want = p.left ? 1 : 0; if (Math.abs(p.fade - want) > 0.01) { p.fade = near(p.fade, want, 11, dt); busy = true } else p.fade = want
      if (this.strain?.p === p || p.fade < 0.01) continue; this.draw(p, 1)
    }
    const st = this.strain
    if (st) {
      busy = true; st.s = near(st.s, st.want, 20, dt); const [mx, my] = mid(st.p), s = st.s, tremble = s > 0.35 && !this.still ? (Math.random() - 0.5) * (s - 0.35) * 1.6 : 0
      st.kids.forEach((k, j) => { const [x, y] = mid(k), d = j ? 1 : -1; k.x = st.p.x + x - mx + (st.g.up ? d * s * 4.5 : tremble); k.y = st.p.y + y - my + (st.g.up ? tremble : d * s * 4.5) - s * 3; k.r = st.p.r + (st.g.up ? d * s * 0.03 : d * s * 0.012); this.draw(k, 1) })
      if (Math.floor(s * 6) > st.crack) { st.crack = Math.floor(s * 6); this.onSound('crack') }
      if (st.want < 0.01 && s < 0.012) this.strain = null
    }
    const h = this.hover; if (h && !st) { h.a = near(h.a, 1, 14, dt); if (h.a < 0.98) busy = true; this.glow(h.p, h.g, h.a) }
    // gold leaf for the tip
    this.leaves.forEach((l, i) => { const on = i < this.shown, ready = now - this.off > i * 16; if (on ? l.f < 1 && ready : l.f > 0) { l.f = this.still ? +on : Math.max(0, Math.min(1, l.f + (on ? dt * 1.5 : -dt * 4))); busy = true; if (on && l.f === 1 && i % 6 === 0) this.onSound('leaf') } else if (on && l.f < 1) busy = true; if (l.f > 0) this.leaf(l) })
    // light follows the hand
    c.globalCompositeOperation = 'source-atop'; const g = c.createRadialGradient(this.lit[0], this.lit[1], 0, this.lit[0], this.lit[1], 210); g.addColorStop(0, 'rgb(255 214 170/.2)'); g.addColorStop(1, 'rgb(255 214 170/0)'); c.fillStyle = g; c.fillRect(0, 0, SW, SH); c.globalCompositeOperation = 'source-over'
    if (!this.bare) this.paper(dt)
    this.crumbs = this.crumbs.filter((q) => (q.life -= dt) > 0); if (this.crumbs.length) busy = true
    for (const q of this.crumbs) { q.vy += 1050 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; if (q.y > q.floor) { q.y = q.floor; q.vy *= -0.25; q.vx *= 0.5; q.va *= 0.3 } c.save(); c.globalAlpha = Math.min(1, q.life * 3); c.translate(q.x, q.y); c.rotate(q.a); c.fillStyle = q.hue > 0.5 ? '#3a1a0f' : '#7a4a31'; c.beginPath(); c.moveTo(-q.r, -q.r * 0.6); c.lineTo(q.r * 0.8, -q.r); c.lineTo(q.r, q.r * 0.7); c.lineTo(-q.r * 0.5, q.r); c.fill(); c.restore() }
    c.restore(); return busy
  }
  private draw(p: Piece, a: number) { const c = this.ctx, w = p.pic.width / K, h = p.pic.height / K, s = 0.86 + 0.14 * p.fade; c.save(); c.globalAlpha = a * p.fade; c.translate(p.x, p.y); c.rotate(p.r); c.scale(s, s); c.drawImage(p.pic, -w / 2, -h / 2, w, h); c.restore() }
  private glow(p: Piece, g: Groove, a: number) {
    const c = this.ctx, [mx, my] = mid(p), at = g.at * CELL, from = (g.up ? p.r0 : p.c0) * CELL + 5, to = from + (g.up ? p.r1 - p.r0 : p.c1 - p.c0) * CELL * a - 10; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.translate(-mx, -my); c.lineCap = 'round'
    for (const [w, s] of [[9, 'rgb(255 190 110/.16)'], [2, 'rgb(255 222 170/.95)']] as const) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); if (g.up) { c.moveTo(at, from); c.lineTo(at, to) } else { c.moveTo(from, at); c.lineTo(to, at) } c.stroke() } c.restore()
  }
  private leaf(l: Leaf) {
    const p = (this.strain ? [...this.strain.kids, ...this.pieces.filter((q) => q !== this.strain!.p)] : this.pieces).find((p) => l.x >= p.c0 * CELL && l.x < p.c1 * CELL && l.y >= p.r0 * CELL && l.y < p.r1 * CELL); if (!p || p.fade < 0.02 || p.bites.some((b) => Math.hypot(b.x - l.x, b.y - l.y) < b.r + 3)) return
    const c = this.ctx, [mx, my] = mid(p), e = 1 - (1 - l.f) ** 3, up = (1 - e) * (150 + l.k * 14), sway = Math.sin(l.f * 9 + l.a) * (1 - e) * 26; c.save(); c.globalAlpha = Math.min(1, l.f * 5) * p.fade; c.translate(p.x, p.y); c.rotate(p.r); c.translate(l.x - mx + sway, l.y - my - up); c.rotate(l.a + (1 - e) * 5); c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos((1 - e) * 8)))
    const x = p.x + l.x - mx, y = p.y + l.y - my, shine = 0.5 + 0.5 * Math.sin((this.lit[0] - x) * 0.02 + (this.lit[1] - y) * 0.016 + l.a * 3); c.fillStyle = shine > 0.72 ? '#fff0c2' : shine > 0.35 ? '#e9bd62' : '#b07a2a'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, r = l.s * (0.55 + (((l.k + 3) * (i + 2) * 17) % 10) * 0.075); c.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r) } c.fill(); c.restore()
  }
  /** The wrapper: a sheet folded over along the line halfway between its corner and the hand. */
  private paper(dt: number) {
    const { ctx: c, fw, fh } = this, idle: [number, number] = [fw - 20 - 7 * Math.sin(this.last / 620), fh - 16 - 5 * Math.sin(this.last / 620)], to = this.pull ?? (this.lift ? [fw - 1, fh - 1] : idle)
    if (this.still && !this.lift && this.pull && this.pull[0] < -fw) this.fold = [...this.pull]; const rate = this.pull && this.pull[0] < -fw ? 4.2 : this.lift ? 5 : 16; for (const i of [0, 1]) this.fold[i] = near(this.fold[i], to[i], rate, dt)
    if (this.lift && this.fold[0] > fw - 5) this.lift = 0
    const [qx, qy] = this.fold, nx = fw - qx, ny = fh - qy, n = Math.hypot(nx, ny) || 1, ux = nx / n, uy = ny / n, mx = (fw + qx) / 2, my = (fh + qy) / 2, far = 1600, ox = CX - fw / 2, oy = CY - fh / 2; if (qx < -fw * 1.02) { this.bare = true; this.pull = null; this.onBare(); return }
    const half = (d: number) => { c.beginPath(); c.moveTo(mx - uy * far, my + ux * far); c.lineTo(mx + uy * far, my - ux * far); c.lineTo(mx + uy * far + ux * far * d, my - ux * far + uy * far * d); c.lineTo(mx - uy * far + ux * far * d, my + ux * far + uy * far * d); c.closePath() }, gone = Math.max(0, Math.min(1, (-qx - fw * 0.45) / (fw * 0.55)))
    c.save(); c.globalAlpha = 1 - gone; c.translate(ox, oy); c.save(); half(-1); c.clip(); c.shadowColor = 'rgb(40 20 0/.4)'; c.shadowBlur = 16; c.shadowOffsetY = 10; c.drawImage(this.gold, 0, 0, fw, fh); c.restore()
    c.save(); half(1); c.clip(); const s = c.createLinearGradient(mx, my, mx + ux * 46, my + uy * 46); s.addColorStop(0, 'rgb(20 6 0/.55)'); s.addColorStop(1, 'rgb(20 6 0/0)'); c.fillStyle = s; c.fillRect(0, 0, fw, fh); c.restore()
    c.save(); half(-1); c.clip(); c.transform(1 - 2 * ux * ux, -2 * ux * uy, -2 * ux * uy, 1 - 2 * uy * uy, 2 * ux * (ux * mx + uy * my), 2 * uy * (ux * mx + uy * my)); c.shadowColor = 'rgb(30 12 0/.45)'; c.shadowBlur = 18; c.save(); half(1); c.clip(); c.drawImage(this.silver, 0, 0, fw, fh); const w = Math.min(120, n / 2), k = c.createLinearGradient(mx, my, mx + ux * w, my + uy * w); k.addColorStop(0, 'rgb(30 30 40/.55)'); k.addColorStop(0.16, 'rgb(255 255 255/.75)'); k.addColorStop(0.42, 'rgb(60 60 70/.12)'); k.addColorStop(1, 'rgb(60 60 70/.3)'); c.fillStyle = k; c.fillRect(0, 0, fw, fh); c.restore(); c.restore(); c.restore()
  }
  /** Is this point on the wrapper? In the wrapper's own units. */
  sheet(x: number, y: number): [number, number] { return [x - CX + this.fw / 2, y - CY + this.fh / 2] }
  foot(p: Piece) { return [p.tx, p.ty + ((p.r1 - p.r0) * CELL) / 2 + DEEP + 6, (p.c1 - p.c0) * CELL] }
}
export { B }
