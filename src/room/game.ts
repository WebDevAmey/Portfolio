import { dots, type Item } from './model'
/**
 * The rules for breaking files up with a ball. Pure sums, no drawing.
 * Everything is measured in dots: `u` runs from the wall to the bat, `v` runs across.
 * Files you keep are solid. Files you picked lose dots where they are hit, and let go of the rest once most are gone.
 */
export type File = { id: string; keep: boolean; n: number; left: number }
export type Wall = { cols: number; rows: number; files: File[]; /** Where each dot sits, u then v. */ at: Map<string, Int16Array>; /** Which file is in a cell, or -1. */ who: Int16Array; /** Which of its dots. */ nth: Int16Array; /** The first empty column. */ front: number }

export function build(kept: Item[], picks: Item[], cols: number, rows: number, thick = 0): Wall {
  const who = new Int16Array(cols * rows).fill(-1), nth = new Int16Array(cols * rows), at = new Map<string, Int16Array>(), files: File[] = []
  const add = (i: Item, keep: boolean, spot: (k: number) => [number, number]) => { const n = dots(i), a = new Int16Array(n * 2); for (let k = 0; k < n; k++) { const [u, v] = spot(k); a[k * 2] = u; a[k * 2 + 1] = v; who[u * rows + v] = files.length; nth[u * rows + v] = k } at.set(i.id, a); files.push({ id: i.id, keep, n, left: n }) }
  let q = 0; for (const i of kept) { const from = q; add(i, true, (k) => [Math.floor((from + k) / rows), (from + k) % rows]); q += dots(i) }
  let u = Math.ceil(q / rows) + (q ? 1 : 0)
  // Picked files are bricks: a few dots thick, stacked in layers with a gap between them.
  const total = picks.reduce((a, i) => a + dots(i), 0), w = thick || (total < 260 ? 3 : total < 520 ? 4 : 5)
  const bricks = picks.map((i) => { const n = dots(i), wide = Math.max(w, Math.ceil(n / rows)); return { i, wide, tall: Math.ceil(n / wide) } }).sort((a, b) => b.tall - a.tall), layers: (typeof bricks)[] = []
  for (const b of bricks) { const l = layers.find((l) => l.reduce((a, c) => a + c.tall + 1, 0) + b.tall <= rows); if (l) l.push(b); else layers.push([b]) }
  const need = layers.reduce((a, l) => a + Math.max(...l.map((b) => b.wide)) + 1, u); if (need > cols * 0.66 && w < 12) return build(kept, picks, cols, rows, w + 1)
  layers.forEach((l, n) => {
    if (n % 2) l.reverse(); const spare = rows - l.reduce((a, b) => a + b.tall, 0), wide = Math.max(...l.map((b) => b.wide)); let v = 0, given = 0
    l.forEach((b, j) => { const upto = Math.floor((spare * (j + 0.5)) / l.length); v += upto - given; given = upto; const v0 = v, u0 = u; add(b.i, false, (k) => [u0 + (k % b.wide), v0 + Math.floor(k / b.wide)]); v += b.tall }); u += wide + 1
  })
  return { cols, rows, files, at, who, nth, front: u }
}

export type Ball = { u: number; v: number; du: number; dv: number; held: number; lost: boolean; tint: string | null }
export type Hit = { file: File; dots: number[]; u: number; v: number }
export type Events = { keep(h: Hit): void; crack(h: Hit): void; go(h: Hit, last: boolean): void; bat(b: Ball, off: number): void; side(b: Ball): void; miss(): void; serve(): void; split(b: Ball): void; won(): void }
export const R = 0.66, HALF = 3.7, EDGE = 1.6

export class Game {
  balls: Ball[] = [{ u: 0, v: 0, du: -1, dv: 0, held: Infinity, lost: false, tint: null }]
  bat = { v: 0, vel: 0 }; aim: number | null = null; dir = 0; pace = 54; dry = 0; streak = 0; best = 0; misses = 0; clock = 0; slow = 1; ended = false; served = false; helped = false; blast: number; batU: number; queue: { f: File; t: number }[] = []
  constructor(public wall: Wall, public on: Partial<Events> = {}, public rnd = Math.random) { this.batU = wall.cols - EDGE; this.bat.v = wall.rows / 2; const n = this.picks.reduce((a, f) => a + f.n, 0); this.blast = n > 520 ? 2.9 : n > 260 ? 2.7 : 2.5; this.carry() }
  get picks() { return this.wall.files.filter((f) => !f.keep) }
  get done() { return this.picks.filter((f) => !f.left) }
  /** Dots broken off so far. */
  get broken() { return this.picks.reduce((a, f) => a + f.n - f.left, 0) }
  cell(u: number, v: number) { const { cols, rows, who } = this.wall, a = Math.floor(u), b = Math.floor(v); return a < 0 || b < 0 || a >= cols || b >= rows || who[a * rows + b] < 0 ? -1 : a * rows + b }
  carry() { for (const b of this.balls) if (b.held > 0) { b.u = this.batU - R - 0.35; b.v = this.bat.v } }
  serve() { const b = this.balls.find((b) => b.held > 0); if (!b || this.ended || this.queue.length) return false; b.held = 0; this.served = true; const a = Math.max(-0.5, Math.min(0.5, this.bat.vel * 0.012 + (this.rnd() - 0.5) * 0.5)); this.steer(b, a); this.on.serve?.(); return true }
  /** Sends a ball back at an angle from straight, leaning a little towards what is left, more so after a dry spell. */
  steer(b: Ball, a: number) {
    let best = 1e9, to = a; const { rows, who, files } = this.wall
    who.forEach((f, c) => { if (f < 0 || files[f].keep) return; const u = Math.floor(c / rows) + 0.5, v = (c % rows) + 0.5, g = Math.atan2(v - b.v, b.u - u), d = Math.abs(g - a); if (d < best) { best = d; to = g } })
    a += (to - a) * Math.min(1, 0.4 + this.dry * 0.15); a = Math.max(-1, Math.min(1, a)); b.du = -Math.cos(a); b.dv = Math.sin(a)
  }
  /** Lets the remaining files go one after another. */
  finish() { if (this.ended || this.queue.length) return; this.served = this.helped = true; this.picks.filter((f) => f.left).forEach((f, k) => this.queue.push({ f, t: 0.05 + k * 0.13 })) }
  middle(f: File): [number, number] { const a = this.wall.at.get(f.id)!; let u = 0, v = 0; for (let k = 0; k < a.length; k += 2) { u += a[k]; v += a[k + 1] } return [(u / a.length) * 2 + 0.5, (v / a.length) * 2 + 0.5] }
  take(f: File, k: number) { const a = this.wall.at.get(f.id)!, c = a[k * 2] * this.wall.rows + a[k * 2 + 1]; if (this.wall.who[c] < 0) return false; this.wall.who[c] = -1; f.left--; return true }
  release(f: File, u: number, v: number, from?: Ball) {
    const rest: number[] = []; for (let k = 0; k < f.n; k++) if (this.take(f, k)) rest.push(k)
    const last = this.picks.every((p) => !p.left); this.on.go?.({ file: f, dots: rest, u, v }, last)
    if (last) { this.ended = true; this.slow = 0.22; this.balls = this.balls.filter((b) => !b.held); this.on.won?.() }
    else if (from && f.n >= 25 && this.balls.length < 3) { const b: Ball = { u, v, du: Math.abs(from.du), dv: from.dv > 0 ? -0.45 : 0.45, held: 0, lost: false, tint: null }; this.trim(b); this.balls.push(b); this.on.split?.(b) }
  }
  strike(c: number, b: Ball) {
    const { rows, who, files, nth, at } = this.wall, f = files[who[c]], u = Math.floor(c / rows) + 0.5, v = (c % rows) + 0.5; this.streak++; this.best = Math.max(this.best, this.streak)
    if (f.keep) { this.on.keep?.({ file: f, dots: [nth[c]], u, v }); return }
    this.dry = 0; const hurt = new Map<File, number[]>()
    for (const p of this.picks) if (p.left) { const a = at.get(p.id)!; for (let k = 0; k < p.n; k++) if (Math.hypot(a[k * 2] + 0.5 - u, a[k * 2 + 1] + 0.5 - v) <= this.blast && this.take(p, k)) hurt.set(p, [...(hurt.get(p) ?? []), k]) }
    for (const [p, l] of hurt) { this.on.crack?.({ file: p, dots: l, u, v }); if (p.left <= Math.max(3, p.n * 0.45)) this.release(p, u, v, b) }
  }
  /** Keeps a ball from drifting straight across, which would take for ever to come back. */
  trim(b: Ball) { const l = Math.hypot(b.du, b.dv) || 1; b.du /= l; b.dv /= l; if (Math.abs(b.du) < 0.5) { b.du = b.du < 0 ? -0.5 : 0.5; b.dv = Math.sign(b.dv || 1) * 0.866 } }
  step(real: number) {
    this.slow += (1 - this.slow) * Math.min(1, real * (this.ended ? 1.1 : 6)); const dt = real * this.slow, { rows, cols } = this.wall
    if (this.served && !this.ended) this.clock += real
    const was = this.bat.v, lo = HALF, hi = rows - HALF; if (this.dir) { this.bat.v += this.dir * 52 * real; this.aim = null } else if (this.aim !== null) this.bat.v += (this.aim - this.bat.v) * Math.min(1, real * 42)
    this.bat.v = Math.max(lo, Math.min(hi, this.bat.v)); this.bat.vel += ((this.bat.v - was) / real - this.bat.vel) * Math.min(1, real * 24)
    for (const q of [...this.queue]) { q.t -= real; if (q.t <= 0) { this.queue.splice(this.queue.indexOf(q), 1); if (q.f.left) this.release(q.f, ...this.middle(q.f)) } }
    for (const b of [...this.balls]) {
      if (b.held > 0) { b.held -= real; if (b.held <= 0) { b.held = 1; this.serve() } continue }
      const n = Math.ceil((this.pace * dt) / 0.3), s = (this.pace * dt) / n
      for (let i = 0; i < n; i++) {
        const u = b.u, v = b.v; b.u += b.du * s; let c = -1
        for (const o of [0, -0.45, 0.45]) { c = this.cell(b.u + Math.sign(b.du) * R, b.v + o); if (c >= 0) break }
        if (c >= 0) { b.u = u; b.du *= -1; this.strike(c, b) }
        b.v += b.dv * s; c = -1; for (const o of [0, -0.45, 0.45]) { c = this.cell(b.u + o, b.v + Math.sign(b.dv) * R); if (c >= 0) break }
        if (c >= 0) { b.v = v; b.dv *= -1; this.strike(c, b) }
        if (b.v < R || b.v > rows - R) { b.v = Math.max(R, Math.min(rows - R, b.v)); b.dv = b.v < rows / 2 ? Math.abs(b.dv) : -Math.abs(b.dv); this.on.side?.(b) }
        if (b.u < R) { b.u = R; b.du = Math.abs(b.du) }
        const off = (b.v - this.bat.v) / (HALF + R * 0.8)
        if (b.du > 0 && b.u + R >= this.batU && u + R < this.batU + 0.7 && Math.abs(off) <= 1) { b.u = this.batU - R; this.steer(b, off * 0.86 + Math.max(-0.22, Math.min(0.22, this.bat.vel * 0.005))); this.dry++; this.pace = Math.min(78, this.pace * 1.03); this.on.bat?.(b, off) }
        if (b.u > cols + 3) { b.lost = true; break }
      }
      this.trim(b)
    }
    if (this.balls.some((b) => b.lost)) { this.balls = this.balls.filter((b) => !b.lost); if (!this.balls.length && !this.ended) { this.misses++; this.streak = 0; this.pace = Math.max(54, this.pace * 0.86); this.balls.push({ u: 0, v: 0, du: -1, dv: 0, held: 0.9, lost: false, tint: null }); this.on.miss?.() } }
    this.carry()
  }
}
