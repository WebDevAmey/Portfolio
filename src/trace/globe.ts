import { Ground } from './ground'
import { by } from './load'
import type { Moment, Trip } from './trip'
import { add, along, CITIES, cross, dot, ease, gapOf, north, place, ROADS, times, unit, YARD, type V } from './world'

const INK = '#16181b', RUST = '#b9391e', SOFT = '#6a7178', HUES = ['#571a1c', '#a8371f', '#de8049', '#f0cba6'], TEXT = ['#fff', '#fff', '#2a0f05', '#2a0f05'], FONT = "'Mona Sans Variable',system-ui,sans-serif"
const WHOLE = place(74, 20), SEAS: [string, V][] = [['Arabian Sea', place(66.5, 15.5)], ['Bay of Bengal', place(88.2, 14.2)]]
/** Who holds the camera: the truck, the whole route, or the person looking. */
export type Hold = 'follow' | 'route' | 'free'
type Pin = { up: number; v: number; hit: number; lift: number }

export class Globe {
  t = 0; rate = 1; paused = true; calm = false; hold: Hold = 'follow'; trip: Trip | null = null; times: string[] = []
  ontick: (s: Moment) => void = () => {}; onend = () => {}; onhold: (h: Hold) => void = () => {}
  private ctx; private ground; private W = 0; private H = 0; private D = 1; private raf = 0; private last = 0; private clock = 0
  // The camera: what it looks at, how big the Earth is (as a logarithm), and how fast both are changing.
  private c: V = WHOLE; private cv: V = [0, 0, 0]; private z = 0; private zv = 0; private set_ = false
  private pins: Pin[] = []; private wind_: { from: number; to: number; k: number; sec: number; end?: () => void } | null = null; private hand: { x: number; y: number; at: number; vx: number; vy: number } | null = null; private slide: [number, number] | null = null; private size = 1; private quiet = 0; private side: number[] = []; private roads = ROADS.map((r) => r.line.filter((_, i) => i % 3 === 0 || i === r.line.length - 1))
  constructor(private top: HTMLCanvasElement, base: HTMLCanvasElement) { this.ctx = top.getContext('2d')!; this.ground = new Ground(base, () => this.wake()); this.base = base }
  private base
  measure(W: number, H: number) { if (!W || !H) return; this.D = Math.min(2, devicePixelRatio || 1); this.W = W; this.H = H; for (const c of [this.top, this.base]) { c.width = Math.round(W * this.D); c.height = Math.round(H * this.D) } if (!this.set_) this.reset(); this.draw(); this.wake() }
  /** Back to the whole Earth. */
  reset() { this.c = WHOLE; this.cv = [0, 0, 0]; this.z = Math.log(Math.min(this.W, this.H) * 0.4); this.zv = 0; this.set_ = this.W > 0 }
  load(trip: Trip) {
    this.trip = trip; this.t = 0; this.paused = true; this.wind_ = null; this.hold = 'follow'; this.pins = trip.cities.map(() => ({ up: 0, v: 0, hit: 0, lift: 0 })); this.reset()
    // Names sit to the right of their pin, unless another stop is close on that side.
    this.side = trip.cities.map((a) => { const A = CITIES[a]; return trip.cities.some((b) => { const B = CITIES[b], x = B.lon - A.lon; return b !== a && x > 0 && x < 7 && Math.abs(B.lat - A.lat) < 2.6 }) ? -1 : 1 }); this.wake()
  }
  /** Go to another moment, passing through everything on the way. */
  wind(to: number, sec: number) { return new Promise<void>((end) => { this.wind_?.end?.(); this.slide = null; if (this.calm) { this.t = to; this.wind_ = null; this.tell(); this.wake(); return end() } this.wind_ = { from: this.t, to, k: 0, sec, end }; this.wake() }) }
  seek(t: number) { this.wind_?.end?.(); this.wind_ = null; this.t = t; this.tell(); this.wake() }
  look(h: Hold) { this.hold = h; this.slide = null; this.onhold(h); this.wake() }
  press(x: number, y: number, at: number) { this.hand = { x, y, at, vx: 0, vy: 0 }; this.slide = null }
  drag(x: number, y: number, at: number) {
    const h = this.hand; if (!h) return; const dx = x - h.x, dy = y - h.y; if (this.hold !== 'free') { if (Math.hypot(dx, dy) < 5) return; this.hold = 'free'; this.onhold('free'); h.x = x; h.y = y; h.at = at; return }
    const dt = Math.max(4, at - h.at) / 1000; h.vx += (dx / dt - h.vx) * 0.4; h.vy += (dy / dt - h.vy) * 0.4; h.x = x; h.y = y; h.at = at; this.push(dx, dy); this.wake()
  }
  drop(at: number) { const h = this.hand; this.hand = null; if (h && this.hold === 'free' && at - h.at < 70 && !this.calm) this.slide = [h.vx, h.vy]; this.wake() }
  private push(dx: number, dy: number) { const r = Math.exp(this.z), { e, n } = this.axes(); this.c = unit(add(add(this.c, e, -dx / r), n, dy / r)); if (Math.abs(this.c[1]) > 0.94) this.c = unit([this.c[0], Math.sign(this.c[1]) * 0.94, this.c[2]]); this.cv = [0, 0, 0] }
  wake() { this.quiet = 0; if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.ground.stop() }
  private tell() { if (this.trip) this.ontick(this.trip.at(this.t)) }

  private tick = (now: number) => {
    this.raf = 0; const dt = Math.min(0.034, Math.max(0.001, (now - this.last) / 1000)); this.last = now; const trip = this.trip; let busy = false; if (!this.paused) this.clock += dt
    if (this.wind_) { const w = this.wind_; w.k = Math.min(1, w.k + dt / w.sec); this.t = w.from + (w.to - w.from) * ease(0, 1, w.k); if (w.k >= 1) { this.wind_ = null; w.end?.() } this.tell(); busy = true } else if (trip && !this.paused && this.t < trip.end) { this.t = Math.min(trip.end, this.t + dt * this.rate); this.tell(); busy = true; if (this.t >= trip.end) this.onend() }
    if (this.slide) { const [x, y] = this.slide; this.push(x * dt, y * dt); const k = Math.exp(-dt * 4.2); this.slide = Math.hypot(x, y) < 14 ? null : [x * k, y * k]; busy = true }
    busy = this.steer(dt) || busy; busy = this.stand(dt) || busy; this.draw(); if (busy) this.quiet = 0; else this.quiet += dt; if (this.quiet < 0.2) this.raf = requestAnimationFrame(this.tick)
  }
  /** Where the camera wants to be. */
  private want(): [V, number, number] {
    const trip = this.trip, { W, H } = this, small = Math.min(W, H), whole = Math.log(small * 0.4); if (!trip) return [WHOLE, whole, 3]; const s = trip.at(this.t), lead = this.t < 1.1, map = this.hold === 'route' || this.calm || this.t >= trip.end || this.t < Trip_LEAD - 0.4
    if (lead && this.hold !== 'route') return [WHOLE, whole, 2.6]
    if (map) { const [c, r] = this.fit(trip); return [c, r, this.t < Trip_LEAD ? 2.7 : 3.2] }
    // Look a little ahead, so the road to come has more room than the road behind.
    const g = trip.legs[s.n], speed = s.going ? (along(g.way, 0), (g.way.len * 1.5 * 4 * s.done * (1 - s.done)) / (g.t1 - g.t0)) : 0, ahead = Math.min(g.way.len, g.way.len * s.done + speed * 0.62), near = s.stay ? 1 : ease(0.09, 0.02, g.way.len * (1 - s.done)) * (s.n < 4 ? 1 : 0)
    return [s.stay ? s.p : along(g.way, ahead).p, Math.log(Math.min(4700, 2300 + W * 3) * (1 + 0.42 * near)), 3.4]
  }
  private fit(trip: Trip): [V, number] {
    const all = trip.legs.flatMap((g) => g.way.line.filter((_, i) => i % 12 === 0)); let c = unit(all.reduce((a, p) => add(a, p), [0, 0, 0] as V)), r = 1000
    for (let k = 0; k < 3; k++) { const { e, n } = axes(c), x = all.map((p) => dot(p, e)), y = all.map((p) => dot(p, n)), a = Math.min(...x), b = Math.max(...x), d = Math.min(...y), f = Math.max(...y); c = unit(add(add(c, e, (a + b) / 2), n, (d + f) / 2)); r = Math.min((this.W - (this.W < 520 ? 120 : 210)) / (b - a), (this.H - 150) / (f - d)) } const { n } = axes(c); return [unit(add(c, n, 12 / r)), Math.log(r)]
  }
  /** The camera is on a spring that never overshoots, whatever it is asked to look at next. */
  private steer(dt: number) {
    if (this.hold === 'free' || !this.set_) return false; const [c, z, w] = this.want(); if (this.calm) { const far = gapOf(c, this.c) + Math.abs(z - this.z); this.c = c; this.z = z; return far > 1e-5 }
    const n = Math.ceil(dt / 0.008), h = dt / n; for (let i = 0; i < n; i++) { this.cv = add(this.cv, add(times(add(c, this.c, -1), w * w), this.cv, -2 * w), h); this.c = unit(add(this.c, this.cv, h)); this.zv += (w * w * (z - this.z) - 2 * w * this.zv) * h; this.z += this.zv * h }
    return gapOf(c, this.c) * Math.exp(this.z) > 0.15 || Math.abs(z - this.z) > 2e-4 || Math.hypot(...this.cv) > 1e-5
  }
  /** Pins drop onto the map as the route reaches them, give a little for each box, and lift to let the truck in. */
  private stand(dt: number) {
    const trip = this.trip; if (!trip) return false; const s = trip.at(this.t); let busy = false
    this.pins.forEach((p, n) => {
      const g = trip.legs[n], to = s.drawn * trip.len >= g.sum + g.way.len - 1e-4 && this.t > 1.5 ? 1 : 0, lift = s.n === n && (s.stay || g.way.len * (1 - s.done) < 0.016) ? 1 : 0; let hit = 0; if (s.n === n && s.stay) for (const b of s.stay.boxes) { const d = this.t - b.t1; if (d > 0 && d < 0.4) hit += Math.exp(-d * 9) * Math.sin(d * 26) }
      p.hit = hit; if (this.calm) { p.up = to; p.lift = lift; return } p.v += (300 * (to - p.up) - 21 * p.v) * dt; p.up += p.v * dt; p.lift += (lift - p.lift) * (1 - Math.exp(-dt * 8)); if (Math.abs(to - p.up) + Math.abs(p.v) > 0.004 || Math.abs(lift - p.lift) > 0.004) busy = true
    })
    const size = s.lead ? ease(Trip_LEAD - 1.4, Trip_LEAD - 0.5, this.t) : 1; if (Math.abs(size - this.size) > 1e-3) { this.size = size; busy = true } return busy
  }
  private axes() { return axes(this.c) }

  private draw() {
    const { ctx: g, W, H, D } = this; if (!W) return; const r = Math.exp(this.z), { e, n } = this.axes(), c = this.c, X = W / 2, Y = H / 2; this.ground.draw(W, H, D, X, Y, r, e, n, c)
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'; const at = (p: V): [number, number, number] => [X + r * dot(p, e), Y - r * dot(p, n), dot(p, c)], trip = this.trip
    const path = (line: V[]) => { g.beginPath(); let on = false; for (const p of line) { const [x, y, z] = at(p); if (z < 0.05) { on = false; continue } on ? g.lineTo(x, y) : g.moveTo(x, y); on = true } }
    const near = ease(700, 1500, r); if (near > 0) { g.globalAlpha = near; for (const [w, col] of [[4.2, '#d9dbd6'], [2.6, '#ffffff']] as const) { g.lineWidth = w * Math.min(1.5, r / 2600 + 0.45); g.strokeStyle = col; for (const l of this.roads) { path(l); g.stroke() } } g.globalAlpha = 1 }
    if (near > 0) { g.fillStyle = '#8fa3ad'; g.globalAlpha = near * 0.95; g.font = `italic 480 12px ${FONT}`; space(g, 1.6); g.textAlign = 'center'; for (const [name, p] of SEAS) { const [x, y, z] = at(p); if (z > 0.3) g.fillText(name, x, y) } space(g, 0); g.globalAlpha = 1 }
    if (!trip) return; const s = trip.at(this.t), drawn = s.drawn * trip.len, thick = 3.4 + 1.8 * ease(900, 3000, r), size = 0.74 + 0.26 * ease(900, 3200, r)
    // The route: the road ahead in ink, the road behind in rust, on a white edge so it reads over anything.
    const part = (a: number, b: number) => { const out: V[] = []; for (const l of trip.legs) { if (l.sum > b || l.sum + l.way.len < a) continue; const m = l.way.line.length - 1, i0 = Math.max(0, ((a - l.sum) / l.way.len) * m), i1 = Math.min(m, ((b - l.sum) / l.way.len) * m); out.push(along(l.way, (i0 / m) * l.way.len).p); for (let i = Math.floor(i0) + 1; i < i1; i++) out.push(l.way.line[i]); out.push(along(l.way, (i1 / m) * l.way.len).p) } return out }
    if (drawn > 0) {
      const back = part(0, Math.min(s.far, drawn)), front = part(s.far, drawn); g.strokeStyle = '#fff'; g.lineWidth = thick + 4; path(back); g.stroke(); path(front); g.stroke(); g.lineWidth = thick; g.strokeStyle = INK; path(front); g.stroke(); if (s.far > 0) { g.strokeStyle = RUST; path(back); g.stroke() }
      // Small arrows show which way the road runs. They stay where they are on the ground.
      const gap = 2 ** Math.round(Math.log2(46 / r)); g.strokeStyle = '#ffffffd9'; g.lineWidth = 1.5; g.beginPath(); for (const l of trip.legs) for (let d = gap / 2; d < l.way.len; d += gap) { const far = l.sum + d; if (far > drawn || Math.abs(far - s.far) * r < 26) continue; const q = along(l.way, d), [x, y, z] = at(q.p); if (z < 0.2 || x < -9 || y < -9 || x > W + 9 || y > H + 9) continue; const a = Math.atan2(-dot(q.dir, n), dot(q.dir, e)), k = thick * 0.34, co = Math.cos(a), si = Math.sin(a); g.moveTo(x - co * k + si * k, y - si * k - co * k); g.lineTo(x + co * k * 0.5, y + si * k * 0.5); g.lineTo(x - co * k - si * k, y - si * k + co * k) } g.stroke()
    }
    // Towns on the way
    trip.passes.forEach((p, i) => { const l = trip.legs[p.leg]; if (l.sum + l.way.len * p.part > drawn) return; const q = along(l.way, l.way.len * p.part), [x, y, z] = at(q.p); if (z < 0.2) return; const lean = (Math.atan(-dot(q.dir, n) / (dot(q.dir, e) || 1e-6)) * 180) / Math.PI, flat = Math.abs(lean) < 26, side = Math.abs(lean) > 64, past = i < s.passed, dot_ = 2.6 + thick * 0.22; g.beginPath(); g.arc(x, y, dot_, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = past ? RUST : INK; g.stroke(); const show = ease(1800, 2300, r); if (show > 0) { g.globalAlpha = show; this.name(CITIES[p.city].name, flat ? x : x + (side ? 12 : 9), flat ? y - 11 : side ? y + 4 : lean > 0 ? y - 6 : y + 15, past ? INK : SOFT, 12, 520, flat ? 'center' : 'left'); g.globalAlpha = 1 } })
    const home = at(CITIES[YARD].p); if (drawn > 0 && home[2] > 0.2) { g.fillStyle = INK; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(home[0] - 6, home[1] - 6, 12, 12, 3.5); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(home[0] - 2, home[1] - 1, 4, 4.5) }
    const [tx, ty, tz] = at(s.p), a = Math.atan2(-dot(s.dir, n), dot(s.dir, e)), order = this.pins.map((_, i) => i).sort((p, q) => CITIES[trip.cities[q]].lat - CITIES[trip.cities[p]].lat)
    // A ring spreads from the stop when everything is in.
    if (s.since >= 0 && s.since < 1.4 && !this.calm) { const [x, y] = at(CITIES[trip.cities[s.gone - 1]].p), k = s.since / 1.4; g.globalAlpha = (1 - k) ** 1.5 * 0.7; g.strokeStyle = HUES[Math.min(2, s.gone - 1)]; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 10 + 70 * (1 - (1 - k) ** 3), 0, 7); g.stroke(); g.globalAlpha = 1 }
    if (tz > 0.2 && this.size > 0.01) { const beat = this.calm ? 0.4 : (this.clock / 1.9) % 1; if (!s.stay && this.t < trip.end) { g.fillStyle = RUST; g.globalAlpha = 0.2 * (1 - beat) * this.size; g.beginPath(); g.arc(tx, ty, (18 + 26 * beat) * size, 0, 7); g.fill(); g.globalAlpha = 1 } truck(g, tx, ty, a, size * this.size, !!s.stay || this.paused) }
    // The home name steps aside for the truck.
    if (drawn > 0 && home[2] > 0.2) this.name(CITIES[YARD].name, home[0] - 12 - 18 * size * this.size * ease(52, 14, Math.hypot(tx - home[0], ty - home[1])), home[1] + 4, INK, 13, 640, 'right')
    for (const i of order) this.pin(g, i, at, s, size)
    if (s.stay) { const [x, y] = at(CITIES[trip.cities[s.n]].p); for (const b of s.stay.boxes) { const u = (this.t - b.t0) / (b.t1 - b.t0); if (u <= 0 || u >= 1) continue; const q = u * u * (3 - 2 * u), bx = tx - Math.cos(a) * 20 * size, by_ = ty - Math.sin(a) * 20 * size, ex = x, ey = y - (31 + 24) * size, px = bx + (ex - bx) * q, py = by_ + (ey - by_) * q - Math.sin(Math.PI * u) * 34, w = 11 * (1 - 0.45 * q); g.save(); g.translate(px, py); g.rotate(a * (1 - q)); g.shadowColor = '#16181b40'; g.shadowBlur = 5 * D; g.shadowOffsetY = 3 * D; g.fillStyle = HUES[trip.route.indexOf(by(b.id).stop)]; g.beginPath(); g.roundRect(-w / 2, -w / 2, w, w, 2); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#ffffff66'; g.fillRect(-w / 2, -1, w, 2); g.restore() } }
    this.scale(g, r)
  }
  private name(text: string, x: number, y: number, col: string, px: number, weight: number, align: CanvasTextAlign = 'left') { const g = this.ctx; g.font = `${weight} ${px}px ${FONT}`; g.textAlign = align; g.lineWidth = 3.5; g.strokeStyle = '#fffffff0'; g.strokeText(text, x, y); g.fillStyle = col; g.fillText(text, x, y) }
  private pin(g: CanvasRenderingContext2D, i: number, at: (p: V) => [number, number, number], s: Moment, size: number) {
    const p = this.pins[i], trip = this.trip!; if (p.up < 0.01) return; const [x, y, z] = at(CITIES[trip.cities[i]].p); if (z < 0.2) return; const next = s.n === i, done = s.gone > i, k = size * (next ? 1.08 : 0.94) * Math.min(1, 0.4 + p.up * 0.6), R = 13 * k, air = (1 - Math.min(1, p.up)) * -46 - p.lift * 24 * size, tip = y + air
    g.globalAlpha = Math.min(1, p.up * 2); g.fillStyle = '#16181b'; g.globalAlpha *= 0.16; g.beginPath(); g.ellipse(x, y + 1, 7 * k * (1 + air / 90), 2.8 * k, 0, 0, 7); g.fill(); g.globalAlpha = Math.min(1, p.up * 2)
    if (p.lift > 0.05) { g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = HUES[i]; g.stroke() }
    g.save(); g.translate(x, tip); g.scale(1 + p.hit * 0.1, 1 - p.hit * 0.1); const cy = -31 * k + R; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-3 * k, -8 * k, -R, cy + R * 0.85, -R, cy); g.arc(0, cy, R, Math.PI, 0); g.bezierCurveTo(R, cy + R * 0.85, 3 * k, -8 * k, 0, 0); g.closePath(); g.shadowColor = '#16181b38'; g.shadowBlur = 8 * this.D; g.shadowOffsetY = 3 * this.D; g.fillStyle = HUES[i]; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 1.4; g.strokeStyle = '#ffffffb3'; g.stroke()
    if (done) { g.strokeStyle = TEXT[i]; g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(-4.6 * k, cy + 0.3 * k); g.lineTo(-1.3 * k, cy + 3.6 * k); g.lineTo(4.9 * k, cy - 3.4 * k); g.stroke() } else { if (s.stay && next) { const f = s.stay.boxes, u = Math.max(0, Math.min(1, (this.t - f[0].t0) / (f.at(-1)!.t1 - f[0].t0))); g.lineCap = 'round'; g.lineWidth = 2.6 * k; g.strokeStyle = '#ffffff40'; g.beginPath(); g.arc(0, cy, R + 4 * k, 0, 7); g.stroke(); if (u > 0) { g.strokeStyle = HUES[i]; g.beginPath(); g.arc(0, cy, R + 4 * k, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.stroke() } } g.fillStyle = TEXT[i]; g.font = `700 ${12.5 * k}px ${FONT}`; g.textAlign = 'center'; g.fillText(String(i + 1), 0, cy + 4.5 * k) } g.restore()
    const wide = CITIES[trip.cities[i]].name.length * 8.5 + R + 6, side = this.side[i] > 0 ? (x + wide > this.W ? -1 : 1) : x < wide ? 1 : -1, lx = x + side * (R + 6), two = next && this.times[i]; this.name(CITIES[trip.cities[i]].name, lx, tip + cy + (two ? -1 : 4.5), INK, 14, 640, side > 0 ? 'left' : 'right'); if (two) this.name(s.stay ? (done ? 'Delivered' : `${s.inside} of ${s.stay.boxes.length} in`) : this.times[i], lx, tip + cy + 14, SOFT, 12, 500, side > 0 ? 'left' : 'right'); g.globalAlpha = 1
  }
  /** How far things are apart. */
  private scale(g: CanvasRenderingContext2D, r: number) { const show = ease(700, 1300, r); if (!show) return; const km = [1000, 500, 200, 100, 50].find((k) => (k / 6371) * r < 96) ?? 50, w = (km / 6371) * r, x = this.W - 18 - w, y = this.H - 34; g.globalAlpha = show; for (const [lw, col] of [[4.5, '#ffffffcc'], [1.5, SOFT]] as const) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y - 5); g.stroke() } this.name(`${km} km`, x + w / 2, y - 6, SOFT, 11, 540, 'center'); g.globalAlpha = 1 }
}
const Trip_LEAD = 4.6
const axes = (c: V) => { const n = north(c); return { n, e: cross(n, c) } }
const space = (g: CanvasRenderingContext2D, px: number) => { (g as unknown as { letterSpacing: string }).letterSpacing = `${px}px` }

/** The truck from above, nose to the right: cab with its windscreen and mirrors, ribbed roof, rust stripe, and lights at the back that come on when it stands. */
function truck(g: CanvasRenderingContext2D, x: number, y: number, a: number, k: number, brake: boolean) {
  const box = (X: number, Y: number, w: number, h: number, r: number | number[], c: string) => { g.fillStyle = c; g.beginPath(); g.roundRect(X, Y, w, h, r); g.fill() }
  // The shadow always falls the same way on the page.
  g.save(); g.translate(x + 1.5 * k, y + 4 * k); g.rotate(a); g.scale(k, k); g.filter = `blur(${2.5 * k}px)`; box(-24, -8.5, 49, 17, 4, '#16181b52'); g.filter = 'none'; g.restore()
  g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k)
  for (const X of [-17, -11, 14]) for (const Y of [-9.4, 7.4]) box(X, Y, 5, 2, 0.8, '#2a2d31')
  box(-25, -8.8, 35, 17.6, 1.8, '#c9cdcf'); box(-24.4, -8.2, 33.8, 16.4, 1.4, '#fdfdfc'); box(-24.4, 4, 33.8, 4.2, [0, 0, 1.4, 1.4], '#edefef'); g.strokeStyle = '#d8dbdc'; g.lineWidth = 0.7; g.beginPath(); for (let i = 1; i < 9; i++) { g.moveTo(-24.4 + i * 3.75, -8); g.lineTo(-24.4 + i * 3.75, 8) } g.stroke(); box(-24.4, -1.7, 33.8, 3.4, 0, '#b9391e')
  box(10, -6, 1.6, 12, 0, '#9aa0a4'); box(11.4, -8.1, 13, 16.2, [2, 5, 5, 2], '#c9cdcf'); box(11.9, -7.6, 12, 15.2, [1.6, 4.6, 4.6, 1.6], '#ffffff'); box(18.6, -6.6, 3.6, 13.2, [1, 2.6, 2.6, 1], '#2c343b'); box(19.3, -5.6, 0.9, 7, 0.4, '#7e8e99'); box(12.8, -5.2, 4.2, 10.4, 1.2, '#eef0f0'); box(19, -10.2, 1.8, 2.2, 0.8, '#2a2d31'); box(19, 8, 1.8, 2.2, 0.8, '#2a2d31'); box(23, -6.6, 1.2, 2.6, 0.6, '#ffe9b0'); box(23, 4, 1.2, 2.6, 0.6, '#ffe9b0')
  for (const Y of [-8, 5]) { if (brake) { g.globalAlpha = 0.35; box(-29, Y - 1.4, 5, 5.8, 2.6, '#ff3b1f'); g.globalAlpha = 1 } box(-25.6, Y, 1.4, 3, 0.6, brake ? '#ff3b1f' : '#a33222') }
  g.restore()
}
