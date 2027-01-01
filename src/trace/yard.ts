import { AXLES, BASE, by, CELL, COLS, HEAD, ROWS, STOPS, USUAL, weigh, type Box, type Load, type Route, type Spot } from './load'

/** Stage sizes, in squares. The truck stands on the road, the dock is the line under it. */
export const WIDE = 24, ROAD = 9.75, DOCK = 15.55, FLOOR = 1.16
const AXLE = 4.85, SQ = 1 / CELL
/** Where the n-th stop's pile starts along the dock. */
export const slot = (n: number, route: Route = USUAL) => route.slice(0, n).reduce((x, c) => x + STOPS[c].wide + 5 / 3, 0)
export const axleAt = (rear: boolean) => AXLE + (rear ? BASE * SQ : 0)

type Item = { box: Box; el: HTMLElement; where: 'dock' | 'truck' | 'hand'; spot: Spot; x: number; y: number; a: number; ox: number; oy: number; vx: number; vy: number; wait: number; fly: boolean; drop: boolean; tilt: number; vt: number; up: number; px: number }
export type Parts = { body: HTMLElement; front: HTMLElement; rear: HTMLElement; lid: HTMLElement; curtain: HTMLCanvasElement; shade: HTMLElement }

/** Everything that moves. Positions are kept as "where it belongs" plus an offset that springs away, so a box that has landed rides with the truck. */
export class Yard {
  u = 40; gap = 0; calm = false; items = new Map<string, Item>(); front = 0; rear = 0; vf = 0; vr = 0; closed = 0; route: Route = USUAL
  private raf = 0; private last = 0; private goF = 0; private goR = 0; cloth?: HTMLCanvasElement; private drawn = -1; private size = 0
  constructor(private p: Parts) {}

  add(id: string, el: HTMLElement) { const box = by(id); if (!this.items.has(id)) this.items.set(id, { box, el, where: 'dock', spot: box.dock, x: 0, y: 0, a: 0, ox: 0, oy: 0, vx: 0, vy: 0, wait: 0, fly: false, drop: false, tilt: 0, vt: 0, up: 0, px: 0 }); else this.items.get(id)!.el = el }
  scale(u: number, gap = this.gap) { const k = u / this.u; this.u = u; this.gap = gap; for (const i of this.items.values()) { i.ox *= k; i.oy *= k; i.x *= k; i.y *= k } this.size = 0; this.drawn = -1; this.wake() }

  /** Where a box belongs, as the middle of the box in stage pixels, and how far it leans. */
  private home(i: Item): [number, number, number] {
    const { u } = this, { box: b, spot: s } = i
    if (i.where === 'dock') return [(slot(this.route.indexOf(b.stop), this.route) + s.x + b.w / 2) * u, (DOCK - s.y - b.h / 2) * u + this.gap, 0]
    const lean = Math.atan((this.rear - this.front) / BASE), x = (HEAD * SQ + s.x + b.w / 2) * u, y = -(FLOOR * SQ + s.y + b.h / 2) * u, c = Math.cos(lean), n = Math.sin(lean)
    return [AXLE * u + x * c - y * n, (ROAD + this.front * SQ) * u + x * n + y * c, lean]
  }
  /** Put every box where the load says. Boxes travel from wherever they are now. */
  set(load: Load, held: string | null = null, order: string[] = [], gap = 0.09) {
    for (const i of this.items.values()) {
      const id = i.box.id; if (id === held) continue
      const s = load[id], where = s ? 'truck' : 'dock', to = s ?? i.box.dock; if (i.where === where && i.spot.x === to.x && i.spot.y === to.y) continue
      const drop = i.where === where && i.spot.x === to.x; i.where = where; i.spot = to; const [hx, hy] = this.home(i); i.ox = i.x - hx; i.oy = i.y - hy
      if (this.calm) { i.ox = i.oy = i.vx = i.vy = 0; i.fly = i.drop = false; continue }
      const n = order.indexOf(id); i.wait = n > 0 ? n * gap : 0; i.drop = (drop || Math.abs(i.ox) < this.u * 1.2) && i.oy <= 0; i.fly = !i.drop; if (i.wait || drop) i.vx = i.vy = 0
    }
    this.weight(); this.wake()
  }
  /** The order of the drops has changed: every pile slides along the dock to its new place. */
  shuffle(route: Route) {
    const was = new Map([...this.items.values()].map((i) => [i, this.home(i)] as const)); this.route = route
    for (const [i, [x, y]] of was) { if (i.where !== 'dock') continue; const [hx, hy] = this.home(i); if (x === hx && y === hy) continue; if (this.calm) continue; i.ox += x - hx; i.oy += y - hy; i.fly = true; i.drop = false }
    this.wake()
  }
  /** The same, with nothing seen to move. */
  snap(load: Load) { const was = this.calm; this.calm = true; this.set(load); for (const i of this.items.values()) { i.ox = i.oy = i.vx = i.vy = i.wait = 0; i.fly = i.drop = false } this.weight(); this.front = this.goF; this.rear = this.goR; this.vf = this.vr = 0; this.calm = was; this.wake() }
  private weight() {
    const load: Load = {}; for (const i of this.items.values()) if (i.where === 'truck' && !i.fly && !i.drop) load[i.box.id] = i.spot
    const w = weigh(load), f = AXLES.front, r = AXLES.rear; this.goF = ((w.front - f.empty) / (f.max - f.empty)) * 0.1; this.goR = ((w.rear - r.empty) / (r.max - r.empty)) * 0.15
  }
  grab(id: string) { const i = this.items.get(id)!; i.where = 'hand'; i.fly = i.drop = false; i.wait = 0; i.ox = i.oy = i.vx = i.vy = 0; i.px = i.x; this.weight(); this.wake() }
  hold(id: string, x: number, y: number) { const i = this.items.get(id)!; i.x = x; i.y = y; this.wake() }
  middle(id: string) { const i = this.items.get(id)!; return [i.x, i.y] as const }
  /** Speed in pixels a second when a box is let go, so it leaves the hand moving, but never so fast that it is lost. */
  fling(id: string, vx: number, vy: number) { const i = this.items.get(id)!, k = Math.min(1, 1800 / (Math.hypot(vx, vy) || 1)); i.vx = vx * k; i.vy = vy * k }
  /** Which column the middle of a held box is over, or null when it is not over the load space. */
  column(id: string) { const i = this.items.get(id)!, u = this.u, x = i.x / u - AXLE - HEAD * SQ - i.box.w / 2, top = ROAD - FLOOR * SQ - ROWS; return i.y / u > top - 1.6 && i.y / u < ROAD - FLOOR * SQ + 1.2 && x > -i.box.w * 0.7 && x < COLS - i.box.w * 0.3 ? x : null }
  still() { for (const i of this.items.values()) if (i.fly || i.drop || i.wait) return false; return true }

  wake() { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0 }
  private tick = (now: number) => {
    const dt = Math.min(0.032, (now - this.last) / 1000 || 0.008); this.last = now; const n = Math.max(1, Math.ceil(dt / 0.006)); let busy = false
    for (let k = 0; k < n; k++) busy = this.step(dt / n) || busy
    this.paint(); this.raf = busy ? requestAnimationFrame(this.tick) : 0
  }
  private step(h: number) {
    let busy = false; const u = this.u
    // Springs over each axle: a little under-damped, like a real truck that has just been loaded.
    const F = this.goF, R = this.goR
    if (this.calm) { this.front = this.goF; this.rear = this.goR; this.vf = this.vr = 0 } else {
      this.vf += (190 * (F - this.front) - 9 * this.vf) * h; this.vr += (170 * (R - this.rear) - 8.4 * this.vr) * h; this.front += this.vf * h; this.rear += this.vr * h
      if (Math.abs(this.vf) + Math.abs(this.vr) > 2e-4 || Math.abs(F - this.front) + Math.abs(R - this.rear) > 2e-4) busy = true
    }
    for (const i of this.items.values()) {
      if (i.where === 'hand') { const v = (i.x - i.px) / (h * u); i.px = i.x; const to = this.calm ? 0 : Math.max(-0.09, Math.min(0.09, v * 0.012)); i.vt += (320 * (to - i.tilt) - 28 * i.vt) * h; i.tilt += i.vt * h; i.up += (1 - i.up) * Math.min(1, h * 22); busy = true; continue }
      i.vt += (320 * -i.tilt - 28 * i.vt) * h; i.tilt += i.vt * h; if (Math.abs(i.tilt) + Math.abs(i.vt) > 1e-3) busy = true
      if (i.wait > 0) { i.wait -= h; if (i.wait < 0) i.wait = 0; busy = true; continue }
      if (i.drop) {
        i.vx += (900 * -i.ox - 60 * i.vx) * h; i.ox += i.vx * h; i.vy += 78 * u * h; i.oy += i.vy * h; busy = true
        if (i.oy >= 0) { const hit = i.vy; i.oy = 0; if (hit > 14 * u && !this.calm) i.vy = -hit * 0.16; else { i.vy = 0; i.drop = false } this.land(i, hit / u); if (!i.drop) { i.ox = i.vx = 0 } }
      } else if (i.fly) {
        i.vx += (150 * -i.ox - 24.5 * i.vx) * h; i.vy += (150 * -i.oy - 24.5 * i.vy) * h; i.ox += i.vx * h; i.oy += i.vy * h; busy = true
        if (Math.hypot(i.ox, i.oy) < 1.2 && Math.hypot(i.vx, i.vy) < 60) { i.ox = i.oy = i.vx = i.vy = 0; i.fly = false; this.land(i, 9) }
      }
      const want = i.fly && Math.hypot(i.ox, i.oy) > u * 1.4 ? 1 : 0; if (Math.abs(want - i.up) > 0.004) { i.up += (want - i.up) * Math.min(1, h * (want ? 16 : 13)); busy = true } else i.up = want
    }
    return busy
  }
  /** The knock the truck takes from a landing box, shared between the axles by where it lands. */
  private land(i: Item, hit: number) {
    if (i.where !== 'truck') return; this.weight(); if (this.calm) return
    const back = (HEAD + (i.spot.x + i.box.w / 2) * CELL) / BASE, j = (Math.sqrt(i.box.kg) * Math.min(hit, 30)) / 1700; this.vf += j * (1 - back); this.vr += j * back
  }
  private paint() {
    const { u, p } = this, lean = Math.atan((this.rear - this.front) / BASE), body = `translateY(${this.front * SQ * u}px) rotate(${lean}rad)`; p.body.style.transform = body; p.lid.style.transform = body
    p.shade.style.transform = `scaleY(${1 + (this.front + this.rear) * 1.2})`
    for (const i of this.items.values()) {
      if (i.where !== 'hand') { if (!i.wait) { const [x, y, a] = this.home(i); i.x = x + i.ox; i.y = y + i.oy; i.a = i.fly || i.drop ? a * Math.max(0, 1 - Math.hypot(i.ox, i.oy) / (u * 3)) : a } } else i.a = 0
      const s = i.el.style; s.transform = `translate3d(${i.x - (i.box.w * u) / 2}px,${i.y - (i.box.h * u) / 2}px,0) rotate(${i.a + i.tilt}rad) scale(${1 + i.up * 0.035})`
      const z = i.where === 'hand' ? '7' : i.up > 0.03 || i.wait ? '6' : '3'; if (s.zIndex !== z) s.zIndex = z; const l = i.up > 0.3 ? 'true' : 'false'; if (i.el.dataset.up !== l) i.el.dataset.up = l
    }
    this.drape()
  }
  /** The side curtain. Open, it is gathered behind the cab; as it is drawn the folds pull flat and the lettering becomes readable. */
  private drape() {
    const c = this.p.curtain, W = c.clientWidth, H = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (!W) return
    if (this.size !== W) { this.size = W; c.width = W * k; c.height = H * k; this.cloth = this.print(c.width, c.height); this.drawn = -1 }
    if (Math.abs(this.drawn - this.closed) < 1e-4) return; this.drawn = this.closed; const g = c.getContext('2d')!, w = c.width, h = c.height; g.clearRect(0, 0, w, h); if (this.closed < 0.002) return
    const N = 34, q = this.closed, edge = w * (0.052 + 0.948 * q), src = w / N, show = Math.min(1, q * 12), fold = 1 - q; let x = 0; g.globalAlpha = show
    for (let i = 0; i < N; i++) {
      const lag = Math.min(1, Math.max(0, q * 1.25 - 0.25 * (1 - i / N))), wd = (edge / N) * (1 + 0.24 * (lag - q)), last = i === N - 1, wide = last ? edge - x : wd
      g.drawImage(this.cloth!, i * src, 0, src, h, x, 0, wide + 1, h); const s = 0.1 + fold * 0.5, l = g.createLinearGradient(x, 0, x + wide, 0); l.addColorStop(0, `rgba(20,4,2,${s})`); l.addColorStop(0.42, `rgba(255,236,224,${0.05 + fold * 0.16})`); l.addColorStop(1, `rgba(20,4,2,${s * 0.8})`); g.fillStyle = l; g.fillRect(x, 0, wide + 0.5, h); x += wide
    }
    g.fillStyle = '#d5d8da'; g.fillRect(edge - 5 * k, 0, 5 * k, h); g.globalAlpha = 1
  }
  print(w: number, h: number) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.fillStyle = '#a8371f'; g.fillRect(0, 0, w, h)
    const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#ffffff1c'); l.addColorStop(0.5, '#ffffff00'); l.addColorStop(1, '#00000038'); g.fillStyle = l; g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff3ec'; g.textBaseline = 'middle'; g.font = `640 ${h * 0.34}px 'Mona Sans Variable',sans-serif`; try { (g as unknown as { fontStretch: string }).fontStretch = 'expanded'; (g as unknown as { letterSpacing: string }).letterSpacing = `${-h * 0.012}px` } catch { /* older canvas */ }
    g.textAlign = 'center'; g.fillText('Trace', w / 2, h * 0.49)
    // Buckles along the hem.
    for (let i = 0; i < 17; i++) { const x = ((i + 0.5) / 17) * w; g.fillStyle = '#00000040'; g.fillRect(x - w * 0.0016, h * 0.86, w * 0.0032, h * 0.14); g.fillStyle = '#e6e8ea'; g.fillRect(x - w * 0.0032, h * 0.92, w * 0.0064, h * 0.03) }
    return c
  }
}
