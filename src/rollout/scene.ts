import { blend, calm, clamp, mix, smooth, type RGB } from '../blocks/kit'
import { Grain, STAGE_TINT, threshold, TINT } from './grain'
import { CHECKS, LIMIT, STAGES, WATCH, type Release } from './release'

/** Twenty screens, five percent of visitors each, so every stage is a whole number of them. */
export const COLS = 4, ROWS = 5, SCREENS = COLS * ROWS, EACH = 100 / SCREENS
const CHECK_TINT = [TINT.violet, TINT.blue, TINT.pink]
type Screen = { x: number; y: number; tint: RGB; /** how much has arrived */ got: number; /** ring sent out when it is full */ ping: number; full: boolean; near: number; rank: number }
type Bit = { s: number; /** place on the parcel, -1 to 1 */ px: number; py: number; pz: number; face: number; mark: boolean; /** place on the screen */ sx: number; sy: number; wait: number; r: number; ox: number; oy: number; vx: number; vy: number }
const rand = (i: number) => { const s = Math.sin(i * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s) }
const ease = (t: number) => t * t * (3 - 2 * t)

/** What a page looks like, 0 to 1. `u` and `v` run across it. */
const page = (u: number, v: number) => (v < 0.2 ? 1 : v < 0.62 ? 0.95 - u * 0.62 : Math.floor(v * 9) % 2 && u < (v > 0.85 ? 0.5 : 0.86) ? 0.9 : 0.12)

/** The parcel on the left, the screens on the right, and the same particles in both. */
export class Scene {
  grain = new Grain(); screens: Screen[] = []; bits: Bit[] = []; hover = -1
  hand = { x: -99, y: 0, vx: 0, vy: 0 }
  private sw = 0; private sh = 0; private cx = 0; private cy = 0; private half = 0; private entry = 0
  private wind = 1; private spin = 0; private lean = { x: 0, y: 0 }; private hop = 0; private hopV = 0; private seal = 0; private queue: { at: number; s: number }[] = []; private old: { x: number; y: number; when: number }[] = []

  private build(w: number, h: number) {
    const was = this.screens.map((s) => s.got), small = w < 220, gx = small ? 4 : 6, gy = 6
    this.sw = small ? 15 : 24; this.sh = Math.floor((h - 14 - gy * (ROWS - 1)) / ROWS)
    const left = w - 2 - COLS * this.sw - gx * (COLS - 1), top = Math.round((h - ROWS * this.sh - gy * (ROWS - 1)) / 2)
    this.half = Math.min(29, left * 0.27); this.cx = left * 0.42; this.cy = h * (small ? 0.36 : 0.435); this.entry = left - 5
    this.screens = Array.from({ length: SCREENS }, (_, i) => { const got = was[i] ?? 0; return { x: left + Math.floor(i / ROWS) * (this.sw + gx), y: top + (i % ROWS) * (this.sh + gy), tint: STAGE_TINT[STAGES.findIndex((s) => (i + 1) * EACH <= s)], got, ping: 0, full: got === 1, near: 0, rank: rand(i + 40) } })
    // The page is dithered once, and every pixel that is on becomes the seat of one particle.
    const seats: [number, number][] = []; this.old = []
    for (let y = 1; y < this.sh - 1; y++) for (let x = 1; x < this.sw - 1; x++) if (page((x - 1) / (this.sw - 2), (y - 1) / (this.sh - 2)) > threshold(x, y)) seats.push([x, y])
    // The old page is the same picture, paler. Each pixel knows when to make way, from the top down.
    for (let y = 1; y < this.sh - 1; y++) for (let x = 1; x < this.sw - 1; x++) if (page((x - 1) / (this.sw - 2), (y - 1) / (this.sh - 2)) * 0.5 > threshold(x, y)) this.old.push({ x, y, when: (y + rand(x * 31 + y) * 6) / (this.sh + 5) / 1.1 })
    const n = seats.length * SCREENS, spots = Array.from({ length: n }, (_, i) => {
      // Spread evenly over the three faces that can be seen.
      const face = i % 3, k = Math.floor(i / 3) + 0.5, a = ((k * 0.7548776662) % 1) * 2 - 1, b = ((k * 0.5698402910) % 1) * 2 - 1
      const at = face === 0 ? [a, 1, b] : face === 1 ? [a, b, 1] : [1, b, a]
      const mark = face === 2 ? a > -0.72 && a < -0.1 && b < -0.3 && b > -0.75 : Math.abs(a) < 0.13 && (face === 0 || b > 0.35)
      return { px: at[0], py: at[1], pz: at[2], face, mark, order: -at[1] + rand(i) * 0.3 }
    }).sort((a, b) => a.order - b.order)
    // The top leaves first, so what is left of the parcel is what is still to ship.
    this.bits = spots.map((p, i) => { const s = Math.floor(i / seats.length), [x, y] = seats[(i * 7919) % seats.length]; return { ...p, s, sx: x, sy: y, wait: rand(i + 7) * 0.62, r: rand(i + 3), ox: 0, oy: 0, vx: 0, vy: 0 } })
    const taken = new Map<number, number>(); for (const b of this.bits) { const k = taken.get(b.s) ?? 0; taken.set(b.s, k + 1);[b.sx, b.sy] = seats[(k * 61 + b.s * 13) % seats.length] }
  }
  /** Which screen is under a point given in CSS pixels. */
  find(x: number, y: number) { x /= 2; y /= 2; return this.screens.findIndex((s) => x >= s.x - 3 && x < s.x + this.sw + 3 && y >= s.y - 3 && y < s.y + this.sh + 3) }
  onParcel(x: number, y: number) { return Math.hypot(x / 2 - this.cx, y / 2 - this.cy) < this.half * 1.6 }
  /** A knock on the parcel. */
  knock() { this.hopV -= 95; for (const b of this.bits) { b.vx += (b.r - 0.5) * 60; b.vy += (rand(b.r * 99) - 0.5) * 60 } }
  /** Every screen answers, in a wave from the first to the last. */
  cheer() { this.queue = this.screens.map((s, i) => ({ s: i, at: (s.x - this.screens[0].x + s.y * 0.5) / 190 })) }

  draw(g: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number, r: Release, awake: boolean) {
    const G = this.grain; if (G.size(w, h)) this.build(G.w, G.h)
    const still = calm(), { hand, screens, sw, sh, half, cx, cy } = this; let live = false
    G.wipe(still ? 0 : Math.exp(-dt * 7.5))
    this.wind += ((awake && !still ? 1 : 0) - this.wind) * (1 - Math.exp(-dt * 1.6)); if (this.wind > 0.02) live = true
    hand.vx *= Math.exp(-dt * 8); hand.vy *= Math.exp(-dt * 8)

    // The parcel turns a little, looks toward the pointer and hops when knocked.
    this.spin += dt * this.wind; const close = hand.x > 0 && hand.x < this.entry && !still, k = 1 - Math.exp(-dt * 6)
    this.lean.x += ((close ? clamp((hand.x - cx) / 60, -1, 1) : 0) - this.lean.x) * k; this.lean.y += ((close ? clamp((hand.y - cy) / 60, -1, 1) : 0) - this.lean.y) * k
    if (Math.abs(this.lean.x) + Math.abs(this.lean.y) > 0.01 && close) live = true
    this.hopV += (-this.hop * 210 - this.hopV * 13) * dt; this.hop += this.hopV * dt; if (Math.abs(this.hopV) > 0.3) live = true
    const yaw = Math.PI / 4 + Math.sin(this.spin * 0.55) * 0.3 - this.lean.x * 0.3, tilt = 0.56 + this.lean.y * 0.16, ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(tilt), sp = Math.sin(tilt), lift = this.hop + Math.sin(this.spin * 1.3) * 1.2 * this.wind
    const putX = (x: number, z: number) => cx + (x * ca - z * sa) * half, putY = (x: number, y: number, z: number) => cy + (-y * cp + (x * sa + z * ca) * sp) * half + lift
    const shade = [1, 0.36 + ca * 0.4, 0.16 + sa * 0.36]

    const line = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, v: number, c: RGB, gap = 1) => { const ax = putX(x0, z0), ay = putY(x0, y0, z0), bx = putX(x1, z1), by = putY(x1, y1, z1), n = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let i = 0; i <= n; i += gap) G.dot(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, v, c) }
    const box = (y: number, s: number, v: number, c: RGB, gap = 1) => { line(-s, y, -s, s, y, -s, v * 0.45, c, gap); line(-s, y, -s, -s, y, s, v * 0.45, c, gap); line(-s, y, s, s, y, s, v, c, gap); line(s, y, -s, s, y, s, v, c, gap) }
    // What stays behind when the parcel has gone.
    box(1, 1, 1, TINT.dim, 2); box(-1, 1, 1, TINT.dim, 2); for (const [x, z] of [[1, 1], [1, -1], [-1, 1]]) line(x, -1, z, x, 1, z, 1, TINT.dim, 2)
    for (let i = 0; i < half * 2.6; i++) for (let j = -2; j < 5; j++) { const x = (i / (half * 1.3) - 1) * 1.4; G.dot(cx + x * half, cy + half * 1.62 + j, 0.3 * (1 - x * x / 1.96) * (1 - Math.abs(j - 1) / 5) * (1 - r.share / 130), TINT.grey) }

    // Scanning: a bright frame passes down the parcel once for each check.
    const scanning = r.phase === 'scanning', nth = Math.min(CHECKS.length - 1, Math.floor(r.scan)), part = r.scan - nth, tone = CHECK_TINT[nth], plane = mix(1.3, -1.3, ease(clamp(part)))
    this.seal += ((r.scan > 0 && r.scan < 3 ? 1 : 0) - this.seal) * (1 - Math.exp(-dt * 3)); if (Math.abs(this.seal) > 0.01 && this.seal < 0.99) live = true
    if (scanning) {
      const v = Math.min(1, Math.min(part, 1 - part) * 9); box(plane, 1.3, v, tone); box(plane, 1.36, v * 0.6, tone)
      if (!still) for (let i = 0; i < 5; i++) box(plane + i * 0.05, 1.3 - i * 0.02, v * (0.4 - i * 0.07), tone)
      live = true
    }

    // Lanes from the parcel to each row of screens.
    const from = cx + half * 1.35, laneY = (row: number) => screens[row].y + sh / 2, lane = (x: number, row: number) => mix(cy, laneY(row), smooth(from, this.entry, x)), sending = r.phase === 'moving' || r.phase === 'back'
    for (let row = 0; row < ROWS; row++) for (let x = Math.ceil(from) + 4; x < screens[screens.length - 1].x; x += 3) if (!screens.some((s, i) => i % ROWS === row && x >= s.x - 1 && x <= s.x + sw)) G.dot(x, lane(x, row), 1, sending && !still && (x - t * 70 * (r.phase === 'back' ? -1 : 1)) % 24 < 6 && (x - t * 70) % 24 > -18 ? TINT.grey : TINT.dim)

    // Screens. The watch sweeps down the ones that have arrived and turns them green.
    const seen = r.phase === 'checking' ? clamp((r.watched / WATCH - 0.22) / 0.7) : 0, sweep = -3 + seen * (G.h + 6), sick = clamp((r.errors - 0.3) / (LIMIT - 0.3)) * (r.bug || r.phase === 'back' ? 0.75 : 0)
    if (seen > 0 && seen < 1) { const last = screens[Math.min(SCREENS - 1, Math.ceil(r.share / EACH) - 1)]; for (let x = screens[0].x - 3; x < last.x + sw + 3; x++) { G.dot(x, sweep, 1, TINT.green); if (!still) for (let j = 1; j < 7; j++) G.haze(x, sweep - j, 0.5 - j * 0.07, TINT.green) } live = true }
    this.queue = this.queue.filter((q) => { q.at -= dt; if (q.at <= 0) screens[q.s].ping = 1; return q.at > 0 }); if (this.queue.length) live = true
    const bad = screens.map((s, i) => s.got > 0.6 && (sick > s.rank * 0.9 + 0.04 || (sick > 0.12 && i === 0)))
    screens.forEach((s, i) => {
      const goal = clamp(r.share / EACH - i), rate = dt * (r.phase === 'back' ? 1.15 : 0.95); s.got = still ? goal : s.got + clamp(goal - s.got, -rate, rate); if (s.got !== goal) live = true
      if (s.got === 1 && !s.full) { s.full = true; s.ping = 1 } if (s.got < 0.9) s.full = false
      s.ping *= Math.exp(-dt * 3.4); if (s.ping > 0.02) live = true; else s.ping = 0
      s.near += ((this.hover === i ? 1 : 0) - s.near) * (1 - Math.exp(-dt * 14)); if (s.near > 0.02 && s.near < 0.98) live = true
      const c = bad[i] ? TINT.red : s.got > 0.02 ? ((i + 1) * EACH <= r.safe ? TINT.green : s.tint) : TINT.dim, edge = blend(c, TINT.paper, Math.max(s.ping, s.near * 0.7))
      for (let x = 0; x < sw; x++) { G.dot(s.x + x, s.y - 1, 1, edge); G.dot(s.x + x, s.y + sh, 1, edge) } for (let y = 0; y < sh; y++) { G.dot(s.x - 1, s.y + y, 1, edge); G.dot(s.x + sw, s.y + y, 1, edge) }
      if (s.got < 1) for (const o of this.old) if (o.when > s.got) G.dot(s.x + o.x, s.y + o.y, 1, TINT.dim)
      if (s.ping > 0.04 && !still) { const grow = (1 - s.ping) * 7 + 1; for (let x = -grow; x < sw + grow; x++) { G.haze(s.x + x, s.y - 1 - grow, s.ping * 0.8, c); G.haze(s.x + x, s.y + sh + grow, s.ping * 0.8, c) } for (let y = -grow; y < sh + grow; y++) { G.haze(s.x - 1 - grow, s.y + y, s.ping * 0.8, c); G.haze(s.x + sw + grow, s.y + y, s.ping * 0.8, c) } }
    })

    const sealed = CHECK_TINT.map((c) => blend(TINT.paper, c, this.seal * 0.75))
    // The particles: on the parcel, in the air, or part of a page.
    const push = Math.hypot(hand.vx, hand.vy), h2 = dt / 2
    for (const b of this.bits) {
      const s = screens[b.s], raw = clamp((s.got - b.wait) / 0.38), e = still ? (s.got > b.wait + 0.2 ? 1 : 0) : ease(raw), row = b.s % ROWS
      let x: number, y: number, v: number, c: RGB, air = false
      if (e === 0) {
        x = putX(b.px, b.pz); y = putY(b.px, b.py, b.pz); v = shade[b.face] * (b.mark ? 1.5 : 1); if (b.mark && b.face === 2) v = 1
        c = TINT.paper; const done = scanning ? (b.py > plane ? nth + 1 : nth) : Math.floor(r.scan), hot = scanning ? Math.max(0, 1 - Math.abs(b.py - plane) * 7) : 0
        if (done > 0 && this.seal > 0.01) c = sealed[Math.min(2, done - 1)]; if (hot) { v = Math.max(v, hot * 1.2); c = blend(c, [255, 255, 255], hot); if (!still) x += Math.sin(t * 40 + b.r * 30) * hot * 1.4 }
      } else {
        const tx = s.x + b.sx, ty = s.y + b.sy, hx = putX(b.px, b.pz), hy = putY(b.px, b.py, b.pz)
        c = bad[b.s] || (r.phase === 'back' && e < 1) ? TINT.red : (b.s + 1) * EACH <= r.safe || (seen > 0 && ty < sweep) ? TINT.green : s.tint
        if (e === 1) { x = tx; y = ty; v = 1; if (bad[b.s] && !still) { const tear = Math.sin(Math.floor(t * 14) * 12.9 + b.sy * 4.1 + b.s); x += tear > 0.72 ? 3 : tear < -0.8 ? -3 : 0; if (rand(b.r * 50 + Math.floor(t * 12)) > 0.86) v = 0 } }
        else {
          // Out of the parcel, into the lane, then along it to its own place on the page.
          x = mix(hx, tx, e); const join = smooth(hx, from + 8, x), land = smooth(tx - 16, tx, x), wide = Math.sin(e * Math.PI) * (b.r - 0.5) * 9 + Math.sin(e * 9 + b.r * 20) * 1.3
          y = mix(mix(hy, lane(x, row), join), ty, land) + wide * (1 - land); if (x < from) y -= Math.sin(clamp(e * 4) * Math.PI) * 7 * b.r
          v = 1; if (e < 0.16) c = blend(TINT.paper, c, smooth(0, 0.16, e)); air = true; live = true
        }
      }
      if (!still) {
        const dx = x + b.ox - hand.x, dy = y + b.oy - hand.y, d2 = dx * dx + dy * dy
        if (d2 < 220) { const f = (1 - d2 / 220) * (26 + push * 1.5), d = Math.sqrt(d2) + 0.5; b.vx += (dx / d * f + hand.vx * 0.12) * dt * 9; b.vy += (dy / d * f + hand.vy * 0.12) * dt * 9 }
        if (b.ox || b.oy || b.vx || b.vy) { for (let i = 0; i < 2; i++) { b.vx += (-b.ox * 170 - b.vx * 15) * h2; b.vy += (-b.oy * 170 - b.vy * 15) * h2; b.ox += b.vx * h2; b.oy += b.vy * h2 } if (Math.abs(b.ox) + Math.abs(b.oy) + Math.abs(b.vx) + Math.abs(b.vy) < 0.06) b.ox = b.oy = b.vx = b.vy = 0; else live = true }
      }
      x = Math.round(x + b.ox); y = Math.round(y + b.oy); G.dot(x, y, v, c); if (air) G.haze(x, y, 0.62, c)
    }
    G.print(g); return live
  }
}

/** Share of visitors as a dithered bar whose front edge dissolves. */
export function drawRail(G: Grain, g: CanvasRenderingContext2D, w: number, h: number, r: Release) {
  G.size(w, h); G.wipe(0); const top = Math.floor(G.h / 2) - 2, at = (r.share / 100) * G.w
  for (let x = 0; x < G.w; x++) {
    const p = (x / G.w) * 100, k = STAGES.findIndex((s) => p < s), c = r.phase === 'back' ? TINT.red : p < r.safe ? TINT.green : STAGE_TINT[k < 0 ? 3 : k], v = r.share === 0 ? 0 : clamp((at - x) / 16 + (r.share === 100 ? 1 : 0))
    for (let y = 0; y < 4; y++) { G.dot(x, top + y, v, c); G.dot(x, top + y, 0.22, TINT.dim) }
  }
  G.print(g)
}

/** Error rate over time. Thin at the bottom, solid along the top edge, red as it nears the limit. */
export class Trace {
  past: number[] = []; private due = 0; private G = new Grain()
  feed(dt: number, errors: number) { this.due += dt / 0.05; while (this.due >= 1) { this.due--; this.past.push(errors); if (this.past.length > 400) this.past.shift() } }
  draw(g: CanvasRenderingContext2D, w: number, h: number) {
    const G = this.G; G.size(w, h); G.wipe(0); const tall = (e: number) => clamp(e / 1.5) * (G.h - 1), limit = Math.round(G.h - 1 - tall(LIMIT))
    for (let x = 0; x < G.w; x++) {
      const e = this.past[this.past.length - (G.w - x)] ?? 0, y1 = G.h - 1 - Math.round(tall(e)), hot = clamp((e - 0.45) / 0.4), c = hot < 0.5 ? blend(TINT.green, TINT.amber, hot * 2) : blend(TINT.amber, TINT.red, hot * 2 - 1)
      for (let y = y1; y < G.h; y++) G.dot(x, y, y === y1 ? 1 : 0.62 * (1 - (y - y1) / (G.h - y1 + 6)), e ? c : TINT.dim); if (x % 4 < 2) G.dot(x, limit, 1, TINT.dim)
    }
    G.print(g)
  }
}
