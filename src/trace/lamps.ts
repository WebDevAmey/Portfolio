import { BOXES, type Load } from './load'
import type { Trip } from './trip'
import { ashore, CITIES, place, YARD, type V } from './world'

/** Everything the board shows is one moment of the round. */
type Now = ReturnType<Trip['at']>
/** How much fits: the map with the scene under it, or the scene alone on low screens. */
export type Shape = { cols: number; map: boolean }
/** A box: when it leaves the truck for the ground, and when it goes from there into the warehouse. */
type Flight = { id: string; n: number; o0: number; o1: number; t0: number; t1: number }
export const ROWS = 106, STRIP = 26
const MAP = 66, TEXT = 70, SCENE = 80, PITCH = 3
/** Lamp colours: cream, the four stops as light, and grey for whatever is only there for context. */
const LAMPS = ['#fff3e2', '#c93a44', '#ff5a38', '#ff9a52', '#ffdcae', '#8f99a2'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))), GREY = 5, BACK = [22, 24, 27]
/** Letters five wide and seven high, a column at a time, lowest bit on top. */
const TYPE: Record<string, string> = { A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141221c', E: '7f49494941', F: '7f09090901', G: '3e4149497a', H: '7f0808087f', I: '00417f4100', J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f020c027f', N: '7f0408107f', O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946', S: '4649494931', T: '01017f0101', U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0708700807', Z: '6151494543', 0: '3e4141413e', 1: '00427f4000', 2: '4261514946', 3: '2141454b31', 4: '1814127f10', 5: '2745454539', 6: '3c4a494930', 7: '0171090503', 8: '3649494936', 9: '064949291e', '/': '2010080402' }
const hash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }, bump = (x: number) => Math.exp(-x * x), smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
/** How fast the road runs past the truck on the board, in dots for each bit of ground covered. */
const RUN = 900

export class Board {
  private ctx; private lit = new Float32Array(0); private goal = new Float32Array(0); private hue = new Uint8Array(0); private shown = new Float32Array(0); private tone = new Uint8Array(0); private cols = 84; private rows = ROWS; private full = true; private p = 6; private dots: Float32Array[] = []; private pic: ImageData | null = null
  private land: number[] = []; private road: { i: number; far: number; leg: number }[] = []; private trip: Trip | null = null; private s: Now | null = null; private raf = 0; private last = 0; private clock = 0; private touch: { x: number; y: number; t: number } | null = null
  /** Standing still: the truck is paused. Over: the round is done and the board may come to rest. */
  held = false; over = false; calm = false; /** What is aboard while the truck is being loaded, or null on the road. */ cargo: Load | null = {}; private flights: Flight[] = []; private aboard = new Map<string, number>(); private rest = 0
  constructor(private canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d')! }

  size({ cols, map }: Shape) {
    const dpr = Math.min(3, devicePixelRatio || 1), p = Math.max(3, Math.round(PITCH * dpr)), rows = map ? ROWS : STRIP; if (cols === this.cols && map === this.full && p === this.p && this.pic) return
    this.cols = cols; this.rows = rows; this.full = map; this.p = p; const n = cols * rows, c = this.canvas; c.width = cols * p; c.height = rows * p; c.style.width = `${(cols * p) / dpr}px`; c.style.height = `${(rows * p) / dpr}px`
    this.lit = new Float32Array(n); this.goal = new Float32Array(n); this.hue = new Uint8Array(n).fill(GREY); this.tone = new Uint8Array(n).fill(255); this.shown = new Float32Array(n).fill(-1); this.pic = this.ctx.createImageData(c.width, c.height)
    // One small round lamp in sixteen strengths: brighter ones are also a little bigger.
    this.dots = Array.from({ length: 17 }, (_, k) => { const r = p * (0.27 + 0.19 * Math.sqrt(k / 16)), a = new Float32Array(p * p); for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) a[y * p + x] = Math.max(0, Math.min(1, r - Math.hypot(x + 0.5 - p / 2, y + 0.5 - p / 2) + 0.5)); return a })
    const d = this.pic.data; for (let i = 0; i < d.length; i += 4) { d[i] = BACK[0]; d[i + 1] = BACK[1]; d[i + 2] = BACK[2]; d[i + 3] = 255 }
    this.land = []; if (map) for (let y = 0; y < MAP; y++) for (let x = 0; x < cols; x++) { const [lon, lat] = this.where(x, y); if (ashore(place(lon, lat))) this.land.push(y * cols + x) }
    if (this.trip) this.lay(this.trip); this.wake()
  }
  // The map on the board: two dots and a bit to a degree.
  private get left() { return (this.cols - 57) / 2 + 1 }
  private where(x: number, y: number) { return [(x - this.left) / 2.05 + 68, 36.6 - (y - 1) / 2.2] }
  private cell(p: V) { const lon = (Math.atan2(p[0], p[2]) * 180) / Math.PI, lat = (Math.asin(p[1]) * 180) / Math.PI; return [Math.round((lon - 68) * 2.05 + this.left), Math.round((36.6 - lat) * 2.2 + 1)] }
  lay(trip: Trip) {
    this.trip = trip; this.road = []; this.flights = trip.stays.flatMap((y) => y.boxes.map((b) => ({ id: b.id, n: y.n, o0: b.t0 - 0.38, o1: b.t0, t0: b.t0, t1: b.t1 }))); this.s ??= trip.at(0); if (!this.full) return; let was = -1
    trip.legs.forEach((g, leg) => g.way.line.forEach((q, k) => { const [x, y] = this.cell(q), i = y * this.cols + x; if (i !== was) this.road.push({ i: (was = i), far: g.sum + (g.way.len * k) / (g.way.line.length - 1), leg }) }))
  }
  /** Show the truck at the dock with these boxes in it. */
  stock(load: Load, trip: Trip) { this.cargo = load; this.over = false; if (this.trip !== trip) this.lay(trip); this.show({ ...trip.at(0), drawn: 1 }) }
  show(s: Now) { this.s = s; this.rest = 0; this.wake() }
  press(x: number, y: number) { this.touch = { x: (x / PITCH) | 0, y: (y / PITCH) | 0, t: 0 }; this.rest = 0; this.wake() }
  wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0 }
  private tick = (now: number) => {
    this.raf = 0; const dt = Math.min(0.034, Math.max(0.001, (now - this.last) / 1000)); this.last = now; const still = this.over && this.rest > 5; if (!this.held && !this.calm && !still) this.clock += dt; if (this.touch && (this.touch.t += dt) > 1.1) this.touch = null
    let shift = false; for (const f of this.flights) { const to = this.cargo?.[f.id] ? 1 : 0, a = this.aboard.get(f.id) ?? 0; if (a === to) continue; this.aboard.set(f.id, this.calm || Math.abs(to - a) < 0.01 ? to : a + (to - a) * (1 - Math.exp(-dt * 7))); shift = true }
    this.goal.fill(0); if (this.s && this.trip) this.compose(this.s, this.trip); const busy = this.paint(dt); this.rest += dt
    if (busy || shift || this.touch || (!this.calm && !this.held && this.rest < (this.over ? 5 : 0.3))) this.raf = requestAnimationFrame(this.tick)
  }

  private put(x: number, y: number, v: number, hue: number) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return; const i = y * this.cols + x; this.goal[i] = v; if (v > 0) this.hue[i] = hue }
  private write(text: string, x: number, y: number, hue: number) { for (const ch of text) { const g = TYPE[ch]; if (g) for (let c = 0; c < 5; c++) { const bits = parseInt(g.slice(c * 2, c * 2 + 2), 16); for (let r = 0; r < 7; r++) if (bits & (1 << r)) this.put(x + c, y + r, 1, hue) } x += ch === ' ' ? 4 : 6 } return x }
  private compose(s: Now, trip: Trip) {
    const { cols } = this, T = this.clock, next = s.n + 1, dock = this.cargo, tint = dock || s.n > 3 ? 0 : next, name = CITIES[dock ? YARD : trip.cities[s.n] ?? YARD].name.toUpperCase(), gone = s.gone, since = s.since
    const wave = (x: number, y: number, r: number, w: number, k: number, hue: number, y0: number, y1: number) => { for (let j = y0; j < y1; j++) for (let i = 0; i < cols; i++) { const v = k * bump((Math.hypot(i - x, j - y) - r) / w); if (v > 0.03) { const q = j * cols + i; if (this.goal[q] < 0.3 && v > this.goal[q]) this.hue[q] = hue; this.goal[q] = Math.min(1, this.goal[q] + v) } } }
    if (this.full) {
      // The country breathes a little, so the board never looks switched off.
      for (const i of this.land) { const x = i % cols, y = (i / cols) | 0; this.goal[i] = 0.21 + 0.07 * Math.sin(x * 0.45 + T * 1.1) * Math.sin(y * 0.38 - T * 0.8); this.hue[i] = GREY }
      const drawn = s.drawn * trip.len; for (const r of this.road) { if (r.far > drawn) continue; const done = r.far <= s.far; if (!done && this.goal[r.i] > 0.3) continue; const chase = !done && r.leg === s.n ? 0.3 * bump((((r.far - s.far) * 60 - T * 4) % 6 + 6) % 6 - 1) : 0; this.goal[r.i] = done ? 0.95 : 0.3 + chase; this.hue[r.i] = r.leg > 3 ? 0 : r.leg + 1 }
      const [tx, ty] = this.cell(s.p), u = (T / 1.7) % 1
      if (!this.over && !this.calm) wave(tx, ty, 2 + u * 11, 1.3, 0.55 * (1 - u) ** 1.4, tint, 0, MAP)
      trip.cities.forEach((c, n) => { if (trip.legs[n].sum + trip.legs[n].way.len > drawn + 1e-6) return; const [x, y] = this.cell(CITIES[c].p), on = gone > n ? 1 : n === s.n && !dock ? 0.62 + 0.38 * Math.sin(T * 5) : dock ? 0.9 : 0.6; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) this.put(x + i, y + j, i || j ? on : gone > n ? 1 : 0.04, n + 1) })
      if (since >= 0 && since < 1.5) { const [x, y] = this.cell(CITIES[trip.cities[gone - 1]].p); wave(x, y, since * 34, 2.2, 0.9 * (1 - since / 1.5), gone, 0, MAP) }
      for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) this.put(tx + i, ty + j, 1, 0)
      // Where to, in lights.
      const said = since >= 0 && since < 1.7 && gone < 5 ? 'DELIVERED' : this.over ? 'ALL DONE' : name, at = this.write(said, 3, TEXT, said === 'DELIVERED' ? gone : tint)
      if (dock) { const n = `${Object.keys(dock).length}/${BOXES.length}`; this.write(n, cols - n.length * 6 - 2, TEXT, tint) } else if (said === name) { if (s.stay) { const all = BOXES.filter((b) => b.stop === trip.route[s.n]).length, x = cols - 20; if (at < x) this.write(`${s.inside}/${all}`, x, TEXT, tint) } else for (let k = 0; k < 3; k++) { const x = cols - 21 + k * 6; if (x < at + 1) continue; const v = 0.2 + 0.8 * Math.max(0, Math.sin(T * 6 - k * 0.9)); for (let r = 0; r < 7; r++) this.put(x + 3 - Math.abs(r - 3), TEXT + r, v, tint) } }
      else if (at < cols - 13) for (const [i, j] of [[0, 3], [1, 4], [2, 5], [3, 4], [4, 3], [5, 2], [6, 1]]) { this.put(cols - 11 + i, TEXT + j, 1, said === 'DELIVERED' ? gone : 0); this.put(cols - 11 + i, TEXT + j - 1, 1, said === 'DELIVERED' ? gone : 0) }
    }
    this.scene(s, trip, this.full ? SCENE : 0, tint); if (since >= 0 && since < 1.2) wave(Math.round(cols / 2) - 29, (this.full ? SCENE : 0) + 14, since * 90, 5, 0.7 * (1 - since / 1.2), gone, this.full ? SCENE : 0, this.rows)
    const f = this.touch; if (f) wave(f.x, f.y, f.t * 46, 2.6, 0.85 * (1 - f.t / 1.1), tint, 0, this.rows)
  }
  /** The truck from the side, with the boxes that are really in it. Behind it the warehouse it has just backed up to. */
  private scene(s: Now, trip: Trip, top: number, tint: number) {
    const { cols } = this, T = this.clock, ground = top + 24, x0 = Math.round(cols / 2) - 5, g = trip.legs[s.n], roll = s.far * RUN, bay = x0 - 36, dock = this.cargo, stay = s.stay, open = dock ? 1 : stay ? smooth((s.t - stay.t0) / 0.3) * (1 - smooth((s.t - stay.t1 + 0.6) / 0.35)) : 0, box = (x: number, y: number, hue: number, v = 0.85) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) this.put(x + i, y + j, v, hue) }
    // A skyline far off, moving slower than the road.
    const drift = roll * 0.3; for (let x = 0; x < cols; x++) { const X = x + Math.floor(drift), k = Math.floor(X / 7), h = 3 + Math.floor(hash(k) * 10), in_ = X - k * 7; if (in_ < 6 && hash(k + 0.5) > 0.24) for (let y = 0; y < h; y++) this.put(x, ground - 1 - y, y % 2 && in_ % 2 && hash(k * 9 + y * 3 + in_) > 0.55 ? 0.34 : 0.1, GREY) }
    for (let x = 0; x < cols; x++) this.put(x, ground, (x + Math.floor(roll)) % 9 < 5 ? 0.6 : 0.16, GREY)
    const store = (x: number, hue: number, full: number) => { if (x > cols || x < -24) return; for (let i = 0; i < 24; i++) for (let y = ground - 15; y < ground; y++) this.put(x + i, y, 0, hue); for (let i = 0; i < 24; i++) { this.put(x + i, ground - 13, 0.9, hue); const saw = i % 8; for (let r = 0; r < 4; r++) if (saw <= r * 2 + 1 && saw >= r * 2) this.put(x + i, ground - 17 + r, 0.55, hue) } for (let y = ground - 13; y < ground; y++) { this.put(x, y, 0.55, hue); if (y < ground - 10) this.put(x + 23, y, 0.55, hue) } for (let k = 0; k < full; k++) box(x + 2 + (k % 5) * 4, ground - 4 - Math.floor(k / 5) * 4, hue, 0.9) }
    // The last warehouse slides away behind, the next one comes from ahead, passes behind the truck and stops at its tail.
    const past = (s.far - g.sum) * RUN, ahead = (g.sum + g.way.len - s.far) * RUN, count = (n: number) => BOXES.filter((b) => b.stop === trip.route[n]).length
    if (!s.stay && s.n > 0) store(bay - past, s.n, count(s.n - 1)); if (!s.stay && !s.n) store(bay - past, 0, 0); if (!dock) store(bay + ahead, tint, 0)
    // Now the truck, over everything.
    const y0 = ground - 19, hop = !this.calm && this.flights.some((f) => s.t > f.o0 + 0.36 && s.t < f.o0 + 0.46) ? -1 : s.going && !this.calm && hash(Math.floor(T * 9)) > 0.72 ? -1 : 0; for (let i = -1; i < 33; i++) for (let y = y0 - 1; y < ground; y++) this.put(x0 + i, y, 0, GREY)
    for (let i = 0; i < 23; i++) { this.put(x0 + i, y0 + hop, 0.9, tint); this.put(x0 + i, y0 + 15 + hop, 0.9, tint) } for (let y = 0; y < 16; y++) { if (y / 16 >= open) this.put(x0, y0 + y + hop, 0.9, tint); this.put(x0 + 22, y0 + y + hop, 0.9, tint) }
    for (let i = 24; i < 32; i++) for (let y = 5; y < 16; y++) if (i - 24 < 5 + (y - 4) * 0.55) this.put(x0 + i, y0 + y + hop, i > 26 && y > 6 && y < 11 ? 0.12 : 0.78, 0)
    if (s.going) for (let k = 0; k < 5; k++) { const u = (T * 1.4 + k / 5) % 1; this.put(x0 - 2 - u * 9, ground - 2 - u * 4 * hash(k), 0.4 * (1 - u), GREY) }
    for (const w of [4, 15, 27]) for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) { if ((i === -1 || i === 2) && (j === -1 || j === 2)) continue; const spoke = Math.floor(roll / 3) % 4, mid = i > -1 && i < 2 && j > -1 && j < 2, hub = mid && [0, 1, 3, 2][spoke] === j * 2 + i; this.put(x0 + w + i, ground - 3 + j, hub ? 0.1 : 0.7, 0) }
    // Each box keeps its own place aboard. The first drop sits nearest the doors.
    // They wait behind the truck, then go indoors one by one.
    const all = this.flights; if (dock) return all.forEach((f, k) => { const e = this.aboard.get(f.id) ?? 0, ax = x0 + 2 + Math.floor(k / 3) * 4, ay = y0 + 11 - (k % 3) * 4, bx = bay + 2 + (k % 5) * 4, by = ground - 4 - Math.floor(k / 5) * 4; box(bx + (ax - bx) * e, by + (ay - by) * e - Math.sin(Math.PI * e) * 5, f.n + 1, 0.95) }); let landed = 0; all.forEach((f, k) => {
      const ax = x0 + 2 + Math.floor(k / 3) * 4, ay = y0 + 11 - (k % 3) * 4 + hop, off = (s.t - f.o0) / (f.o1 - f.o0), u = (s.t - f.t0) / (f.t1 - f.t0); if (off <= 0) return box(ax, ay, f.n + 1)
      if (f.n !== s.n || !s.stay) return; const bx = bay + 2 + (landed % 5) * 4, by = ground - 4 - Math.floor(landed / 5) * 4, wx = x0 - 9 + (landed % 2) * 4, wy = ground - 4 - Math.floor(landed / 2) * 4; landed++; if (u >= 1) return box(bx, by, f.n + 1, 0.95)
      if (u <= 0) { const e = smooth(off); return box(ax + (wx - ax) * Math.min(1, e * 1.3), ay + (wy - ay) * Math.max(0, e * 1.6 - 0.6), f.n + 1, 1) }
      const e = smooth(u); box(wx + (bx - wx) * e, wy + (by - wy) * e - Math.sin(Math.PI * e) * 4, f.n + 1, 1)
    })
  }

  /** Every lamp warms up quickly and cools slowly, each at its own pace, so pictures dissolve into each other. */
  private paint(dt: number) {
    const { lit, goal, hue, shown, tone, p, cols } = this, d = this.pic!.data, W = cols * p; let moving = false, low = 1e9, high = -1
    for (let i = 0; i < lit.length; i++) {
      const to = goal[i], v = lit[i]; if (v !== to) { const pace = 0.55 + hash(i) * 0.9; lit[i] = this.calm || Math.abs(to - v) < 0.004 ? to : v + (to - v) * (1 - Math.exp(-dt * pace * (to > v ? 30 : 13))); moving = true }
      const now = lit[i]; if (Math.abs(now - shown[i]) < 0.006 && tone[i] === hue[i]) continue
      shown[i] = now; tone[i] = hue[i]; const c = LAMPS[hue[i]], g = LAMPS[GREY], k = Math.min(1, now), mix = Math.min(1, k * 6), a = this.dots[Math.round(k * 16)], x0 = (i % cols) * p, y0 = Math.floor(i / cols) * p, s = 0.055 + 0.945 * k; if (y0 < low) low = y0; if (y0 > high) high = y0
      const r = (g[0] + (c[0] - g[0]) * mix) * s + BACK[0] * (1 - s), gr = (g[1] + (c[1] - g[1]) * mix) * s + BACK[1] * (1 - s), b = (g[2] + (c[2] - g[2]) * mix) * s + BACK[2] * (1 - s)
      for (let y = 0; y < p; y++) { let o = ((y0 + y) * W + x0) * 4; for (let x = 0; x < p; x++, o += 4) { const q = a[y * p + x]; d[o] = BACK[0] + (r - BACK[0]) * q; d[o + 1] = BACK[1] + (gr - BACK[1]) * q; d[o + 2] = BACK[2] + (b - BACK[2]) * q } }
    }
    if (high >= 0) this.ctx.putImageData(this.pic!, 0, 0, 0, low, W, high - low + p); return moving
  }
}
