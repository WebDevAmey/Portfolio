import { clamp, mix, smooth, type RGB } from '../blocks/kit'
import { threshold, type Grain } from '../rollout/grain'
import { Board, WIDE } from './play'

/** A block is 8 by 8 grains, one of them a gap. */
export const TILE = 8
/** Seconds: a full row lighting up, coming apart from the middle outwards, how uneven that is, the rows above waiting, and the plate at the end. */
const LIGHT = 0.14, PART = 0.22, UNEVEN = 0.12, HANG = 0.16, PRESS = 0.9
/** Grains in a block that is made again from dust. */
const AGAIN = 49
export type Look = { body: number[]; hue: RGB[]; glow: RGB[]; /** a full row, just before it goes */ light: RGB[] }

/** A layer as fine as the screen. The dots are as big as the others but can stand between two places, so slow things glide and do not tick. */
export class Fine {
  private w = 0; private h = 0; private s = 1; private px = new Uint32Array(0); private out = document.createElement('canvas'); private g = this.out.getContext('2d')!; private img: ImageData | null = null; private used = false
  size(w: number, h: number, s: number) { if (w * s === this.w && h * s === this.h) return; this.s = s; this.w = this.out.width = w * s; this.h = this.out.height = h * s; this.img = this.g.createImageData(this.w, this.h); this.px = new Uint32Array(this.img.data.buffer) }
  /** a is how solid it is, big is its size, both 0 to 1. The most solid one wins. */
  dot(x: number, y: number, r: number, g: number, b: number, a = 1, big = 1) {
    if (a <= 0.02) return; const { s, w, h, px } = this, n = Math.max(1, Math.round(s * big)), o = (s - n) / 2, x0 = Math.round(x * s + o), y0 = Math.round(y * s + o), al = a >= 1 ? 255 : (a * 255) | 0, c = ((al << 24) | (b << 16) | (g << 8) | r) >>> 0
    if (y0 >= h || y0 + n <= 0) return; this.used = true
    for (let j = Math.max(0, y0), ye = Math.min(h, y0 + n); j < ye; j++) for (let i = Math.max(0, x0) + j * w, xe = Math.min(w, x0 + n) + j * w; i < xe; i++) if (al >= px[i] >>> 24) px[i] = c
  }
  print(to: CanvasRenderingContext2D, w: number, h: number) { if (!this.used) return; this.g.putImageData(this.img!, 0, 0); to.imageSmoothingEnabled = false; to.drawImage(this.out, 0, 0, w, h); this.px.fill(0); this.used = false }
}

/** Loose sparks from pouring and from clearing one kind. */
export class Bits {
  list: { x: number; y: number; vx: number; vy: number; life: number; rate: number; c: RGB }[] = []
  add(x: number, y: number, vx: number, vy: number, c: RGB, rate = 1.3) { if (this.list.length < 9000) this.list.push({ x, y, vx, vy, life: 1, rate, c }) }
  draw(F: Fine, dt: number, t: number, hand: { x: number; y: number }) {
    const drag = Math.exp(-dt * 2.2)
    this.list = this.list.filter((b) => {
      b.vx = b.vx * drag + Math.sin(b.y * 0.09 + t * 2) * 26 * dt; b.vy = b.vy * drag - 9 * dt
      const dx = b.x - hand.x, dy = b.y - hand.y, d = Math.hypot(dx, dy); if (hand.x > 0 && d < 16 && d > 0.1) { b.vx += (dx / d) * 380 * dt; b.vy += (dy / d) * 380 * dt }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt * b.rate; if (b.life <= 0) return false
      F.dot(b.x, b.y, b.c[0], b.c[1], b.c[2], Math.min(1, b.life * 1.8), 0.45 + b.life * 0.7); return true
    }); return this.list.length > 0
  }
}

/** How quickly the springs pull, in five groups: into a block, with a block, into the summary, under the plate, and trailing behind a falling piece. A spread in each group makes the grains flow, not march. */
const W4 = [[9, 1.1], [46, 1.4], [6, 0.7], [28, 0], [18, 1]].map(([a, d]) => Array.from({ length: 8 }, (_, q) => a + q * d))
const SAND = 0, BLOCK = 1, FREE = 2, KEPT = 3, BASE = 4, GONE = 5, CLASSES = 8
/** The heap as a game. Every grain in the box is one particle for the whole of it: it leaves the sand, takes a place in a block, falls with its piece, and then drifts off or settles into the summary. Nothing else is drawn. */
export class Game {
  rows: number; done = 0; private n: number; private cols: number; private X: number[]; private base: number; private top: number; private layers: number
  private x: Float32Array; private y: Float32Array; private vx: Float32Array; private vy: Float32Array; /** what it is doing */ private st: Uint8Array; private kind: Uint8Array; /** colour it had, colour it is turning into, and how far along */ private was: Uint8Array; private tint: Uint8Array; /** seen in the sand, seen in the block: the rest are the holes */ private seen: Uint8Array; private shown: Uint8Array; private form: Float32Array
  private tile: Uint16Array; private si: Uint8Array; private sj: Uint8Array; private rim: Uint8Array; private luck: Float32Array; private life: Float32Array; /** its place in the summary, or -1 */ private sx: Int16Array; private sl: Int16Array
  private TX: Float32Array; private TY: Float32Array; private E = new Float32Array(CLASSES * 5)

  constructor(cell: Uint8Array, private w: number, private h: number, private long: number, keep: number, body: number[]) {
    const rules: number[] = [], loose: number[] = []; this.top = h; for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) { const i = y * w + x; if (cell[i]) { (cell[i] === 1 ? rules : loose).push(i); this.top = y } }
    const cols = this.cols = Math.max(8, Math.round(w / TILE)); this.X = Array.from({ length: cols + 1 }, (_, i) => Math.round((i * w) / cols)); const { X } = this
    this.base = h - Math.ceil(rules.length / w); const rows = this.rows = clamp(Math.round(loose.length / (w * TILE)), 1, Math.floor(this.base / TILE))
    const extra = (rows + 24) * WIDE, total = rows * cols + extra, n = this.n = rules.length + loose.length + extra * AGAIN, f = () => new Float32Array(n), u = () => new Uint8Array(n)
    this.x = f(); this.y = f(); this.vx = f(); this.vy = f(); this.form = f(); this.luck = f(); this.life = f().fill(1); this.st = u(); this.kind = u(); this.was = u(); this.tint = u(); this.seen = u(); this.shown = u(); this.si = u(); this.sj = u(); this.rim = u(); this.tile = new Uint16Array(n); this.sx = new Int16Array(n).fill(-1); this.sl = new Int16Array(n)
    this.TX = new Float32Array(total); this.TY = new Float32Array(total); this.ends = new Float32Array(total).fill(Infinity); this.mid = Float32Array.from({ length: total }, (_, t) => (t % cols) / cols); this.pull = new Uint8Array(total); let at = 0
    const put = (i: number) => { const y = (i / w) | 0; this.x[at] = i % w; this.y[at] = y; this.was[at] = this.kind[at] = cell[i]; this.luck[at] = Math.random(); this.rim[at] = y < 2 || !cell[i - w] || !cell[i - w - w] ? 1 : 0; return at++ }
    const byX = (p: number, q: number) => (p % w) - (q % w)
    // The instructions stay at the bottom and only level out.
    for (let a = 0; a < rules.length; a += w) { const line = rules.slice(a, a + w).sort(byX), per = w / line.length; line.forEach((i, q) => { const m = put(i); this.sx[m] = Math.floor(q * per); this.sl[m] = a / w }) }
    // Sorted by height, then by column: every block gets its share, and no grain travels further than it must.
    // Colours bleed into the layers above and below, as they do in stirred sand.
    const first = at, bleed = () => (Math.random() + Math.random() + Math.random() - 1.5) * w * TILE * 1.1
    for (let r = 0; r < rows; r++) {
      const slab = loose.slice(Math.floor((r * loose.length) / rows), Math.floor(((r + 1) * loose.length) / rows)).sort(byX), per = slab.length / cols
      slab.forEach((i, j) => { const c = Math.min(cols - 1, Math.floor(j / per)), s = Math.floor(j - c * per), col = Math.min(6, Math.floor((s * 7) / per)), m = put(i); this.tile[m] = r * cols + c; this.si[m] = Math.min(col, X[c + 1] - X[c] - 2); this.sj[m] = (s - Math.ceil((col * per) / 7) + 49) % 7
        this.tint[m] = cell[loose[clamp(Math.round((r * loose.length) / rows + j + bleed()), 0, loose.length - 1)]]; this.seen[m] = threshold(i % w, (i / w) | 0) < body[cell[i] - 1] || this.rim[m] ? 1 : 0
        // The same holes as in the sand, but they belong to the block and travel with it.
        this.shown[m] = threshold(X[c] + this.si[m], (rows - r) * TILE + this.sj[m]) < body[this.tint[m] - 1] ? 1 : 0 })
    }
    // About one grain in eight is kept, and each has its own place in the summary.
    const height = new Uint8Array(w); keep = Math.min(keep, loose.length); this.layers = keep / w
    for (let q = 0; q < keep; q++) { const m = first + Math.floor(((q + 0.5) * loose.length) / keep), x0 = clamp(X[this.tile[m] % cols] + this.si[m], 0, w - 1); let best = x0; for (let d = 1; d < 40; d++) for (const x of [x0 - d, x0 + d]) if (x >= 0 && x < w && height[x] < height[best]) best = x; this.sx[m] = best; this.sl[m] = height[best]++ }

    this.begin(first + loose.length, loose.map((i) => cell[i]), body)
  }

  /** When each block comes apart, where it stands from 0 to 1, and which springs its grains are on. */
  private ends: Float32Array; private mid: Float32Array; private pull: Uint8Array

  /** The rules, seconds played, and for every block the row it stands in, how fast it moves there and when it may. */
  board!: Board; private clock = 0; private wx = 0; private spare = 0; private pool: number[] = []; private free: number[] = []; private seat!: Int16Array; private vr!: Float32Array; private vv!: Float32Array; private wait!: Float32Array; private rise = 0; private kept = 0
  /** Nothing flies about when less motion is asked for. */ quiet = false
  private begin(at: number, tints: number[], body: number[]) {
    const { rows, cols, X } = this, T = this.ends.length, wx = this.wx = Math.floor((cols - WIDE) / 2); this.spare = rows * cols; this.wait = new Float32Array(T); this.vv = new Float32Array(T); this.seat = Int16Array.from({ length: T }, (_, t) => (t / cols) | 0); this.vr = Float32Array.from(this.seat)
    for (let r = 0; r < rows; r++) for (let c = 0; c < WIDE; c++) this.pool.push(r * cols + wx + c)
    // Blocks for when the first sand has run out. They sleep until they are needed.
    for (let t = this.spare, i = at; t < T; t++) { this.free.push(t); for (let k = 0; k < AGAIN; k++, i++) { this.tile[i] = t; this.st[i] = GONE; this.luck[i] = Math.random(); this.si[i] = k % 7; this.sj[i] = (k / 7) | 0; this.kind[i] = this.was[i] = this.tint[i] = tints[(Math.random() * tints.length) | 0]; this.seen[i] = this.shown[i] = threshold(this.si[i] + (t % 5) * 3, this.sj[i]) < body[this.tint[i] - 1] ? 1 : 0; this.form[i] = 1 } }
    this.more = (t) => { const from = at + (t - this.spare) * AGAIN; for (let i = from; i < from + AGAIN; i++) { this.st[i] = BLOCK; this.life[i] = 1; this.vx[i] = this.vy[i] = 0; this.x[i] = X[wx] + Math.random() * WIDE * TILE; this.y[i] = -TILE * 4 - Math.random() * 20 } }
    const roof = Math.floor((this.base - this.layers * this.plump()) / TILE); this.board = new Board(Math.max(rows + 1, roof), rows, () => [0, 1, 2, 3].map(() => this.supply()))
  }
  private more: (t: number) => void = () => {}
  private plump() { return clamp(12 / this.layers, 1, 2) }
  private supply() {
    if (this.pool.length) return this.pool.shift()!
    let q = this.free.findIndex((t) => this.ends[t] === Infinity || this.clock > this.ends[t] + 1.7); if (q < 0) q = 0; const t = this.free.splice(q, 1)[0]; this.free.push(t); this.ends[t] = Infinity; this.wait[t] = 0; this.vv[t] = 0; this.more(t); return t
  }
  /** Where the well stands, as a share of the width. */
  get well() { return [this.X[this.wx] / this.w, this.X[this.wx + WIDE] / this.w] }
  /** The heap hides the grid behind it. The well does not. */
  hides(x: number, y: number) { return y > this.h - (this.rows - this.done) * TILE - 12 && !(x > this.X[this.wx] && x < this.X[this.wx + WIDE] && y < this.base) }
  private rest() { const at = this.clock + LIGHT + 0.1, b = this.board; for (const t of [...this.pool, ...b.next.tiles, ...(b.piece?.tiles ?? []), ...b.cells.flat()]) if (t >= 0) this.ends[t] = Math.min(this.ends[t], at) }

  /** Where every block wants to be while it is played. */
  private lead(dt: number, reading: boolean, press: number, F: Fine, bits: Bits, look: Look, ghost: RGB, boom: (x: number, y: number, power: number) => void) {
    const b = this.board, { TX, TY, X, wx, cols, base, w, wait, seat, vr, vv, ends, pull, mid } = this, plump = mix(this.plump(), 1, smooth(0.5, 0.92, press)); if (!reading) this.clock += dt; const now = this.clock
    this.rise += (this.kept / w - this.rise) * (1 - Math.exp(-dt * 4)); const floor = base - this.rise * plump
    for (const e of reading ? [] : b.step(dt)) {
      if (e.type === 'land') {
        const p = e.piece, xs = p.cells.map((c) => c[0] + p.x), a = Math.min(...xs), z = Math.max(...xs), low = Math.min(...p.cells.map((c) => c[1])) + p.y, hit = p.drop ? 62 : 40; p.cells.forEach(([c, r], i) => { const t = p.tiles[i]; seat[t] = p.y + r; vr[t] = p.y + r; vv[t] = 0; TX[t] = X[wx + p.x + c]; TY[t] = floor - (p.y + r + 1) * TILE + 1 })
        // A dropped piece is already down, so its grains must be there before the row can burst.
        if (p.drop) for (let i = 0; i < this.n; i++) if (this.st[i] === BLOCK) { const t = this.tile[i]; if (!p.tiles.includes(t)) continue; const near = 0.8 + this.luck[i] * 0.18; this.y[i] += (TY[t] + this.sj[i] - this.y[i]) * near; this.x[i] += (TX[t] + this.si[i] - this.x[i]) * near; this.vx[i] = this.vy[i] = 0 }
        if (!this.quiet) for (let i = 0; i < this.n; i++) if (this.st[i] === BLOCK) { const t = this.tile[i], c = (TX[t] - X[wx]) / TILE, far = Math.max(a - c, c - z, 0), mine = p.tiles.includes(t); if (far < 3 && vr[t] <= low + 1.5 && pull[t]) { this.vy[i] += hit * (1 - far / 3); if (mine && this.sj[i] === 6 && this.luck[i] < 0.35) { const s = Math.random() < 0.5 ? -1 : 1; bits.add(this.x[i], this.y[i], s * (12 + Math.random() * 28), -8 - Math.random() * 22, look.hue[this.tint[i] - 1], 0.9 + Math.random() * 0.5) } } }
      } else if (e.type === 'rows') {
        const at = now + LIGHT; for (const t of e.tiles) ends[t] = at; for (const id of e.walls) for (let c = 0; c < cols; c++) if (c < wx || c >= wx + WIDE) ends[id * cols + c] = at
        this.done += e.walls.length; boom(w / 2, floor - (vr[e.tiles[0]] + 0.5) * TILE, 0.5 + e.tiles.length / 40)
      } else if (e.type === 'full') { for (const t of e.tiles) ends[t] = now + LIGHT; boom(w / 2, floor - TILE * 6, 0.7) }
      else this.rest()
    }
    const seatAt = (t: number, r: number) => { if (seat[t] !== r) { if (now > wait[t]) wait[t] = now + HANG; seat[t] = r } }
    b.walls.forEach((id, r) => { if (id >= 0) for (let c = 0; c < cols; c++) if (c < wx || c >= wx + WIDE) seatAt(id * cols + c, r) })
    b.cells.forEach((q, r) => q.forEach((t, c) => { if (t >= 0) { seatAt(t, r); TX[t] = X[wx + c]; mid[t] = (wx + c) / cols } }))
    const up = (r: number) => floor - (r + 1) * TILE + 1, a = 18, ease = Math.exp(-a * dt)
    const place = (t: number) => { if (now > wait[t]) { const d = vr[t] - seat[t], j = vv[t] + a * d; vr[t] = seat[t] + (d + j * dt) * ease; vv[t] = (vv[t] - j * a * dt) * ease } TY[t] = up(vr[t]); pull[t] = now > 0.35 ? 1 : 0 }
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < cols; c++) if (c < wx || c >= wx + WIDE) { TX[r * cols + c] = X[c]; place(r * cols + c) }
    for (const q of b.cells) for (const t of q) if (t >= 0) place(t)
    // The sand of the well waits above the box. So does the next piece, right where it will come in.
    this.pool.forEach((t, i) => { TX[t] = X[wx] + (i % WIDE) * TILE; TY[t] = -TILE * (3 + ((i / WIDE) | 0)); pull[t] = 0 })
    const q = b.next, low = Math.min(...q.cells.map((c) => c[1]))
    q.cells.forEach(([c, r], i) => { const t = q.tiles[i]; TX[t] = X[wx + q.x + c]; TY[t] = Math.min(up(b.tall + 2 + r - low), -TILE * (1.5 + r - low)); pull[t] = 4; mid[t] = 0.5 })
    const p = b.piece; if (p) {
      const rest = p.drop || b.done ? p.y : b.rest(), v = clamp((p.y - rest) / 2) * 0.95; p.cells.forEach(([c, r], i) => { const t = p.tiles[i], gx = X[wx + p.x + c], gy = up(rest + r); TX[t] = gx; TY[t] = up(p.y + r); mid[t] = (wx + p.x + c) / cols; pull[t] = 2; vr[t] = p.y + r
        if (v > 0) for (let q = 0; q < 7; q += 2) { F.dot(gx + q, gy, ghost[0], ghost[1], ghost[2], v); F.dot(gx + q, gy + 6, ghost[0], ghost[1], ghost[2], v); if (q) { F.dot(gx, gy + q, ghost[0], ghost[1], ghost[2], v); F.dot(gx + 6, gy + q, ghost[0], ghost[1], ghost[2], v) } } })
    }
    // Two quiet lines where the well goes on above the heap.
    const line = smooth(0, 0.6, now) * (1 - press) * (b.done ? 0 : 0.5); if (line > 0) for (const c of [wx, wx + WIDE]) for (let y = 1; y < floor; y += 3) F.dot(X[c] - 1, y, ghost[0], ghost[1], ghost[2], line)
    return { floor, plump }
  }

  /** u is 0 to 1 while it is read. s is seconds since the first piece, below 0 until then. Returns where the line and the plate are. */
  draw(G: Grain, F: Fine, bits: Bits, u: number, s: number, dt: number, t: number, look: Look, ghost: RGB, boom: (x: number, y: number, power: number) => void) {
    const { h, n, base, TX, TY, E, x, y, vx, vy, st, form, luck, life, tile, si, sj, ends, mid, pull } = this, reading = s < 0
    const scan = mix(this.top - 6, h + 6, smooth(0, 0.84, u)), press = clamp((s - (this.long - PRESS)) / PRESS)
    const { floor, plump } = this.lead(dt, reading, press, F, bits, look, ghost, boom), now = reading ? -1 : this.clock

    // One exact spring step per speed, shared by all grains of that speed: blocks forming, blocks moving, grains settling.
    for (let g = 0; g < 5; g++) for (let q = 0; q < CLASSES; q++) E[g * CLASSES + q] = Math.exp(-W4[g][q] * dt)
    const solid = this.plump() > 1.6, drag = Math.exp(-dt * 1.5)
    for (let i = 0; i < n; i++) {
      const q = (luck[i] * CLASSES) | 0; let state = st[i]
      if (state === GONE) continue
      if (state === SAND) { if (reading && y[i] > scan + (luck[i] - 0.5) * 7) { const k = this.was[i] - 1; G.dot(x[i], y[i], this.rim[i] ? 1 : look.body[k], this.rim[i] ? look.glow[k] : look.hue[k]); continue } state = st[i] = this.kind[i] === 1 ? BASE : BLOCK }
      const T = tile[i]
      if (state === BLOCK && now >= ends[T] + Math.abs(mid[T] - 0.5) * 2 * PART + luck[i] * UNEVEN) {
        if (this.sx[i] >= 0) { state = st[i] = KEPT; this.was[i] = this.tint[i]; this.kind[i] = 5; this.kept++; form[i] = 0; if (this.quiet) { vx[i] = vy[i] = 0; continue } vy[i] -= 10 + luck[i] * 26; vx[i] += (Math.random() - 0.5) * 24 }
        else if (this.quiet) { state = st[i] = FREE; vx[i] = vy[i] = 0 } else { state = st[i] = FREE; const a = Math.random() * 6.283, v = 4 + Math.random() * 24; vx[i] = vx[i] * 0.3 + Math.cos(a) * v; vy[i] = vy[i] * 0.3 + Math.sin(a) * v * 0.6 - 10 - Math.random() * 46 }
      }
      let tx = 0, ty = 0, g = 0
      if (state === BLOCK) { tx = TX[T] + si[i]; ty = TY[T] + sj[i]; g = pull[T] === 2 ? (luck[i] > 0.94 ? 4 : 1) : pull[T] }
      else if (state === KEPT) { tx = this.sx[i]; ty = base - 1 - Math.round(this.sl[i] * plump + luck[i] * (plump - 1) * 1.7); g = press > 0.3 ? 3 : 2 }
      else if (state === BASE) { tx = this.sx[i]; ty = h - 1 - this.sl[i]; g = 0 }
      if (this.quiet && state !== FREE && !(state === BLOCK && pull[T] === 2)) { x[i] = tx; y[i] = ty; vx[i] = vy[i] = 0 }
      if (state === FREE) {
        life[i] -= dt * (this.quiet ? 2.5 : 0.85 + luck[i] * 0.7); if (life[i] <= 0) { st[i] = GONE; continue }
        if (!this.quiet) vx[i] = vx[i] * drag + Math.sin(y[i] * 0.07 + t * 1.8 + luck[i]) * 24 * dt; if (!this.quiet) vy[i] = vy[i] * drag - 7 * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt
      } else {
        const a = W4[g][q], e = E[g * CLASSES + q], dx = x[i] - tx, jx = vx[i] + a * dx, dy = y[i] - ty, jy = vy[i] + a * dy
        x[i] = tx + (dx + jx * dt) * e; vx[i] = (vx[i] - jx * a * dt) * e; y[i] = ty + (dy + jy * dt) * e; vy[i] = (vy[i] - jy * a * dt) * e
      }
      if (form[i] < 1) form[i] = Math.min(1, form[i] + dt * 1.7)
      // Colour and holes ease over, each grain in its own time, so nothing ever flips at once.
      const turn = smooth(luck[i] * 0.45, luck[i] * 0.45 + 0.55, form[i]), own = this.was[i] - 1
      if (state === BASE) { G.dot(Math.round(x[i]), Math.round(y[i]), look.body[0], look.hue[0]); continue }
      let from = look.hue[own], into = from, k = turn, a = 1, big = 1
      if (state === KEPT) { const top = this.sl[i] >= this.layers - 1.2, end = top || threshold(this.sx[i], base - 1 - this.sl[i]) < look.body[4] ? 1 : 0; into = top && press > luck[i] ? look.glow[4] : look.hue[4]; a = mix(mix(this.shown[i], solid ? 1 : end, turn), end, smooth(0.6, 1, press)) }
      else {
        const hue = look.hue[this.tint[i] - 1], light = look.light[this.tint[i] - 1]
        if (state === FREE) { from = hue; into = light; k = smooth(0.7, 1, life[i]) * 0.6; a = this.shown[i] * smooth(0, 0.5, life[i]); big = 0.4 + 0.6 * smooth(0, 0.8, life[i]) }
        else { const on = smooth(0, 1, (now - ends[T] + LIGHT) / LIGHT * 1.6 - Math.abs(mid[T] - 0.5) - luck[i] * 0.2); a = mix(this.seen[i], this.shown[i], turn); if (on > 0) { from = hue; into = light; k = on * 0.6 } else into = hue }
      }
      F.dot(x[i], y[i], mix(from[0], into[0], k), mix(from[1], into[1], k), mix(from[2], into[2], k), a, big)
    }
    return { scan: reading ? scan : -99, plate: press > 0 ? mix(-8, floor - 1, smooth(0, 0.56, press)) : -9 }
  }
  /** What is left, as sand, exactly where it lies. */
  cells() { const out = new Uint8Array(this.w * this.h); for (let i = 0; i < this.n; i++) if (this.sx[i] >= 0) out[((this.kind[i] === 1 ? this.h : this.base) - 1 - this.sl[i]) * this.w + this.sx[i]] = this.kind[i] === 1 ? 1 : 5; return out }
}
