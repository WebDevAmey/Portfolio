import { AXLES, by, weigh, type Load } from './load'
import { OUTLINE } from './outline'
import * as glsl from './shaders'
import { DEPOT_TOP, sights, STRIDE, TOPS } from './sights'
import { apart, frame, inTruck, parked, SITES, OFF, Trip, type Frame, type Item, type Shot } from './trip'
import { add, CITIES, cross, dot, ease, gapOf, lerp, north, PICK, place, ROADS, S, times, turn, unit, YARD, type V } from './world'

type Q = [number, number, number, number]
/** What we see: which way the Earth faces, its radius on screen, and which point of it sits where. */
type View = { q: Q; r: number; f: [number, number]; w: V }
export type Phase = 'load' | 'run' | 'done'
type Disc = { x: number; y: number; r: number }
/** Where things go on the page: the loading screen, and the Earth in each of its views. */
export type Room = { load: { x: number; y: number; u: number } } & Record<Shot | 'done', Disc>
export type Pin = { x: number; y: number; on: boolean; past?: boolean }

const quat = (x: V, y: V, z: V): Q => { const [a, b, c, d, e, f, g, h, i] = [...x, ...y, ...z], t = a + e + i; let q: Q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(h - f) / s, (c - g) / s, (d - b) / s, s / 4] } else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (b + d) / s, (c + g) / s, (h - f) / s] } else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(b + d) / s, s / 4, (f + h) / s, (c - g) / s] } else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(c + g) / s, (f + h) / s, s / 4, (d - b) / s] } return q }
const rows = ([x, y, z, w]: Q): [V, V, V] => [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
const slerp = (a: Q, b: Q, t: number): Q => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d *= s; let p = 1 - t, q = t; if (d < 0.9995) { const o = Math.acos(d), n = Math.sin(o); p = Math.sin((1 - t) * o) / n; q = Math.sin(t * o) / n } const r = a.map((v, i) => v * p + b[i] * q * s) as Q, l = Math.hypot(...r); return r.map((v) => v / l) as Q }
const see = (m: [V, V, V], p: V): V => [dot(m[0], p), dot(m[1], p), dot(m[2], p)]
const by3 = (x: V, y: V, z: V) => new Float32Array([...x, ...y, ...z])
const columns = (m: [V, V, V]) => new Float32Array([m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]])
const rgb = (h: string): V => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V
const SHADES = ['#571a1c', '#a8371f', '#de8049', '#f0cba6'].map(rgb), HOMEWARD = rgb('#7b858d'), INK = rgb('#4d565e'), QUIET = rgb('#cfd4d6')
const SUN = unit([-0.32, 0.46, 0.84]), inOut = (t: number) => t * t * t * (t * (6 * t - 15) + 10), D = Math.PI / 180
/** The middle of the map, and how far the camera leans over in each view. */
const HEART = place(80, 21.5), LEAN: Record<Shot, number> = { earth: 6 * D, land: 24 * D, road: 60 * D, stop: 61 * D }
const facing = (w: V, lean: number): Q => { const n = north(w), z = add(times(w, Math.cos(lean)), n, -Math.sin(lean)), y = add(times(n, Math.cos(lean)), w, Math.sin(lean)); return quat(cross(y, z), y, z) }

/** The Earth. Owns the picture, the camera, and what a finger on it does. */
export class Planet {
  room: Room = { load: { x: 0, y: 0, u: 40 }, earth: { x: 0, y: 0, r: 1 }, land: { x: 0, y: 0, r: 1 }, road: { x: 0, y: 0, r: 1 }, stop: { x: 0, y: 0, r: 1 }, done: { x: 0, y: 0, r: 1 } }
  at: Phase = 'load'; trip: Trip | null = null; t = 0; paused = false; calm = false; ok = false;
  /** Stay on the whole country and never go closer: for browsers that can only draw it simply. */
  far = false; cargo: Load = {}; order: number[] = [0, 1, 2, 3]
  /** Stops first, in the order they are driven, then the yard, then the cities driven through on this leg. */
  onframe: (pins: Pin[], stage: { k: number; x: number; y: number; on: number }, pic: number) => void = () => {}; ontick: (s: ReturnType<Trip['at']>) => void = () => {}; onend: () => void = () => {}
  private gl: WebGL2RenderingContext | null; private W = 1; private H = 1; private D = 1; private raf = 0; private last = 0; private view!: View; private ticking = false; private more = false
  private q: Q = facing(HEART, 10 * D); private from: View | null = null; private near: boolean | null = null; private go = { t: 1, sec: 1, done: () => {} }
  private spin = [0, 0]; private sway = 1; private hand: null | { x: number; y: number; tail: [number, number, number][] } = null; private turnTo: { from: Q; to: Q; t: number } | null = null
  /** How far the picture has been pushed off the truck by a finger. It eases back when let go. */
  private push = { x: 0, y: 0, vx: 0, vy: 0 }; private rate = 1; private warp: null | { from: number; to: number; t: number; sec: number; done: () => void } = null
  private bob = { y: 0, v: 0, p: 0, w: 0, turn: 0, was: 0, speed: 0 }; private art: Record<string, WebGLProgram> = {}; private spots = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>(); private vao: Record<string, [WebGLVertexArrayObject, number]> = {}; private tex: Record<string, WebGLTexture> = {}; private map: { f: WebGLFramebuffer; t: WebGLTexture } | null = null; private legs: [number, number][] = []; private route: WebGLBuffer | null = null

  constructor(private canvas: HTMLCanvasElement) {
    this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); this.far = !this.gl; if (this.gl) try { this.build(this.gl); this.ok = true } catch (e) { console.error(e) }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false }); canvas.addEventListener('webglcontextrestored', () => { this.spots.clear(); this.tex = {}; this.map = null; this.route = null; this.build(this.gl!); this.ok = true; if (this.trip) this.lay(this.trip); this.dress(this.side); this.wake() })
  }

  /* The camera */
  private truck(t = this.t): Frame { return this.trip ? this.trip.at(t).truck : this.yard }
  private get yard() { return frame(CITIES[YARD].p, parked(CITIES[YARD].p, true)) }
  private pose(shot: Shot, deep: number, t: number, n: number): { r: number; lean: number; x: number; y: number; w: V } {
    const d = this.room[shot], trip = this.trip!; if (shot === 'land') return { ...d, lean: LEAN.land, w: HEART }
    // The whole Earth is never quite still: it drifts east while the route is being drawn.
    if (shot === 'earth') return { ...d, lean: LEAN.earth, w: place(lerp(98, 80, ease(-1.6, 3.7, t)), 21.5) }
    if (shot === 'road') return { x: d.x, y: d.y, r: Math.exp(lerp(Math.log(this.room.stop.r), Math.log(d.r), deep)), lean: LEAN.road, w: this.truck(t).c }
    const h = trip.halt(n); return { ...d, lean: LEAN.stop, w: unit(add(h.c, h.x, S * 5)) }
  }
  /** Where the camera is at a moment of the round. */
  private follow(t: number): View {
    const trip = this.trip!, { a, b, s } = this.calm || this.far ? { a: { shot: 'land' as Shot, deep: 0, n: 0 }, b: { shot: 'land' as Shot, deep: 0, n: 0 }, s: 0 } : trip.shot(t), p = this.pose(a.shot, a.deep, t, a.n), q = this.pose(b.shot, b.deep, t, b.n)
    const w = unit(add(times(p.w, 1 - s), q.w, s)); return { q: facing(w, lerp(p.lean, q.lean, s)), r: Math.exp(lerp(Math.log(p.r), Math.log(q.r), s)), f: [lerp(p.x, q.x, s), lerp(p.y, q.y, s)], w }
  }
  /** Side on and level with the road, exactly where the loading screen has the truck. */
  private low(): View { const f = this.truck(), c = this.room.load; return { q: quat(f.x, f.y, f.z), r: c.u / S, f: [c.x, c.y], w: f.c } }
  private free(): View { const c = this.room.done, v = see(rows(this.q), HEART); return { q: this.q, r: c.r, f: [c.x + v[0] * c.r, c.y - v[1] * c.r], w: HEART } }
  private target(): View { return this.at === 'load' || !this.trip ? this.low() : this.at === 'run' ? this.follow(this.warp ? this.warp.to : this.t) : this.free() }
  private now(): View {
    const to = this.target(); let v = to; if (this.from) {
      const a = this.from, t = inOut(this.go.t), q = slerp(a.q, to.q, t), r = Math.exp(lerp(Math.log(a.r), Math.log(to.r), t)), out = to.r <= a.r, wide = out ? to : a, w = out ? a.w : to.w, c = this.centre(wide), s = see(rows(wide.q), w), p: [number, number] = [c[0] + s[0] * wide.r, c[1] - s[1] * wide.r]
      this.near ??= Math.hypot(p[0] - wide.f[0], p[1] - wide.f[1]) < Math.min(this.W, 1100) * 0.75
      // Rising or diving, the place in the middle of the closer view stays in sight all the way.
      if (this.near) v = { q, r, w, f: out ? [lerp(a.f[0], p[0], t), lerp(a.f[1], p[1], t)] : [lerp(p[0], to.f[0], t), lerp(p[1], to.f[1], t)] }
      // Long hops across the map rise in the middle instead, so the ground never rushes past.
      else { const dip = Math.max(0, Math.log((gapOf(a.w, to.w) * Math.sqrt(a.r * to.r)) / (Math.min(this.W, 900) * 0.8))); v = { q, r: r * Math.exp(-dip * Math.sin(Math.PI * t) ** 2), w: unit(add(times(a.w, 1 - t), to.w, t)), f: [lerp(a.f[0], to.f[0], t), lerp(a.f[1], to.f[1], t)] } }
    }
    const p = this.push; if (!p.x && !p.y) return v; const c = this.centre(v), q = this.tilt(v.q, p.x / v.r, p.y / v.r), s = see(rows(q), v.w); return { ...v, q, f: [c[0] + s[0] * v.r, c[1] - s[1] * v.r] }
  }
  private centre(v: View): [number, number] { const p = see(rows(v.q), v.w); return [v.f[0] - p[0] * v.r, v.f[1] + p[1] * v.r] }
  private tilt(q: Q, ax: number, ay: number): Q { const m = rows(q), f = (v: V) => turn(turn(v, m[1], -ax), m[0], -ay); return quat(f(m[0]), f(m[1]), f(m[2])) }
  /** Far away, the truck and the buildings are drawn larger than life so they can still be seen. */
  private grow(r: number, by: number) { return Math.max(1, (this.room.stop.r / r) ** by) }
  /** Travel to another view. Can be called half way through another journey. */
  travel(to: Phase, sec: number) {
    this.go.done(); this.near = null; this.from = this.view ? { ...this.view } : null; this.push = { x: 0, y: 0, vx: 0, vy: 0 }; if (to === 'done') { this.q = facing(HEART, 28 * D); this.turnTo = null } this.at = to; this.sway = to === 'done' ? 0 : 1; this.spin = [0, 0]; this.hand = null
    if (this.calm || !this.from) { this.from = null; this.wake(); return Promise.resolve() } return new Promise<void>((done) => { this.go = { t: 0, sec, done: () => { this.go.done = () => {}; done() } }; this.wake() })
  }
  /** Turn the finished globe towards a city. */
  face(city: number) { const from = this.q, to = facing(CITIES[city].p, 30 * D); this.spin = [0, 0]; this.sway = 1; if (this.calm) this.q = to; else this.turnTo = { from, to, t: 0 }; this.wake() }
  play(trip: Trip) { this.trip = trip; this.t = 0; this.rate = 1; this.paused = false; this.warp = null; this.bob.was = 0; this.lay(trip) }
  /** Wind the round to a moment, driving everything on the way. */
  wind(to: number, sec: number) { this.warp?.done(); this.warp = null; if (this.calm) { this.t = to; this.wake(); return Promise.resolve() } return new Promise<void>((done) => { this.warp = { from: this.t, to, t: 0, sec, done }; this.wake() }) }
  /** Jump to the end of the round. */
  park() { this.warp?.done(); this.warp = null; if (this.trip) this.t = this.trip.end }
  /** Forget the round: the truck is back in the yard. */
  clear() { this.trip = null; this.t = 0; this.warp = null; this.bob = { y: 0, v: 0, p: 0, w: 0, turn: 0, was: 0, speed: 0 }; this.wake() }
  /** The same, with the camera going straight there. */
  leap(to: number, sec: number) { const w = this.wind(to, sec); void this.travel('run', sec); return w }

  /* A finger on the Earth */
  press(x: number, y: number, t: number) { if (this.at === 'load' || (this.from && this.go.t < 1) || !this.view) return false; const c = this.centre(this.view); if (Math.hypot(x - c[0], y - c[1]) > this.view.r) return false; this.turnTo = null; this.spin = [0, 0]; this.sway = 1; this.hand = { x, y, tail: [[t, x, y]] }; this.wake(); return true }
  drag(x: number, y: number, t: number) {
    const h = this.hand; if (!h) return; const dx = x - h.x, dy = y - h.y; h.x = x; h.y = y; h.tail.push([t, x, y]); if (h.tail.length > 5) h.tail.shift()
    if (this.at === 'done') this.q = this.tilt(this.q, dx / this.view.r, dy / this.view.r); else { this.push.x += dx; this.push.y += dy } this.wake()
  }
  drop(t: number) { const h = this.hand; if (!h) return; this.hand = null; const a = h.tail[0], b = h.tail.at(-1)!; if (t - b[0] < 50 && b[0] > a[0]) { const s = 1000 / (b[0] - a[0]), vx = (b[1] - a[1]) * s, vy = (b[2] - a[2]) * s; if (this.at === 'done') this.spin = this.calm ? [0, 0] : [vx / this.view.r, vy / this.view.r]; else { this.push.vx = vx; this.push.vy = vy } } this.wake() }

  /* Time */
  /** Ask for a frame. Asked from inside one, it only makes sure another follows, so there is never more than one on the way. */
  wake() { if (this.ticking) this.more = true; else if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) } }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.more = false }
  private tick = (now: number) => { const dt = Math.min(0.034, Math.max(0.001, (now - this.last) / 1000)); this.last = now; this.raf = 0; this.ticking = true; this.more = false; try { if (this.step(dt)) this.more = true; this.draw() } finally { this.ticking = false } if (this.more) this.raf = requestAnimationFrame(this.tick) }
  private step(dt: number) {
    let busy = !!this.hand; const calm = this.calm, p = this.push
    if (this.from) { this.go.t = Math.min(1, this.go.t + dt / this.go.sec); busy = true; if (this.go.t >= 1) { this.from = null; this.go.done() } }
    if (this.turnTo) { const k = this.turnTo; k.t = Math.min(1, k.t + dt / 0.9); this.q = slerp(k.from, k.to, inOut(k.t)); if (k.t >= 1) this.turnTo = null; busy = true }
    if (Math.hypot(...this.spin) > 0.004 && !this.hand) { this.q = this.tilt(this.q, this.spin[0] * dt, this.spin[1] * dt); this.spin = this.spin.map((v) => v * Math.exp(-dt * 2.4)); busy = true }
    if ((p.x || p.y || p.vx || p.vy) && !this.hand) { if (calm) p.x = p.y = p.vx = p.vy = 0; else { p.vx += (-22 * p.x - 9.4 * p.vx) * dt; p.vy += (-22 * p.y - 9.4 * p.vy) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (Math.hypot(p.x, p.y) < 0.2 && Math.hypot(p.vx, p.vy) < 2) p.x = p.y = p.vx = p.vy = 0 } busy = true }
    // Home again, the Earth sways once each way and comes to rest.
    if (this.at === 'done' && !this.from && !calm && this.sway < 1) { this.sway += dt / 22; this.q = this.tilt(this.q, dt * 0.1 * Math.cos(this.sway * Math.PI * 2) * Math.sin((Math.PI * Math.min(1, this.sway * 6)) / 2), 0); busy = true }
    // The round
    const trip = this.trip; if (trip && this.at !== 'load') {
      if (this.warp) { const w = this.warp; w.t = Math.min(1, w.t + dt / w.sec); this.t = lerp(w.from, w.to, inOut(w.t)); busy = true; if (w.t >= 1) { this.warp = null; w.done() } }
      else if (this.at === 'run') { if (!this.paused) { this.rate = Math.min(1, this.rate + dt * 3); this.t = Math.min(trip.end, this.t + dt * this.rate); busy = true } else if (this.rate > 0) { this.rate = calm ? 0 : Math.max(0, this.rate - dt * 4); this.t = Math.min(trip.end, this.t + dt * this.rate); busy = true } if (this.t >= trip.end) this.onend() }
      const s = trip.at(this.t), w = weigh(trip.aboard(this.t)), b = this.bob, goal = -((w.front - AXLES.front.empty) / 1500 + (w.rear - AXLES.rear.empty) / 4900) * 0.16, speed = (s.far - b.was) / dt / S; b.turn += ((s.far - b.was) / S / 1.21) * 0.5; b.was = s.far
      const shove = calm ? 0 : Math.max(-1, Math.min(1, ((speed - b.speed) / dt) * 0.0015)); b.speed += (speed - b.speed) * Math.min(1, dt * 14); b.v += (180 * (goal - b.y) - 9 * b.v) * dt; b.y += b.v * dt; b.w += (150 * (shove * 0.022 - b.p) - 9 * b.w) * dt; b.p += b.w * dt; if (Math.abs(b.v) + Math.abs(b.w) + Math.abs(goal - b.y) > 0.002) busy = true
      this.ontick(s)
    }
    return busy
  }

  /* The picture */
  size(W: number, H: number, room: Room) { this.room = room; this.W = W; this.H = H; this.D = Math.min(2, devicePixelRatio || 1); const w = Math.round(W * this.D), h = Math.round(H * this.D); if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h } this.wake() }
  private side: HTMLCanvasElement | null = null
  /** The truck's own pictures, the same ones the loading screen uses. */
  dress(cloth: HTMLCanvasElement | null) { this.side = cloth; const load = (n: string, src: string) => { const i = new Image(); i.onload = () => { this.pic(n, i); this.wake() }; i.src = src }; load('side', '/payload/body.webp'); load('wheel', '/payload/front.webp'); this.chart('world'); this.chart('india'); if (cloth) this.pic('cloth', cloth); this.wake() }
  private pic(n: string, src: TexImageSource) { const gl = this.gl; if (!gl) return; const t = (this.tex[n] ??= gl.createTexture()!); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8) }
  /** A picture that holds distances, read as numbers, so it must not be touched on the way in. */
  private chart(n: string) { const i = new Image(); i.onload = () => { const gl = this.gl; if (!gl) return; const t = (this.tex[n] ??= gl.createTexture()!); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, i); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, n === 'world' ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.wake() }; i.src = `/payload/${n}.webp` }
  private mesh(n: string, data: Float32Array, parts: number[]) { const gl = this.gl!, a = gl.createVertexArray()!, all = parts.reduce((x, y) => x + y, 0), buf = gl.createBuffer()!; gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); let o = 0; parts.forEach((c, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, c, gl.FLOAT, false, all * 4, o * 4); o += c }); this.vao[n] = [a, data.length / all]; gl.bindVertexArray(null); return buf }
  private build(gl: WebGL2RenderingContext) {
    const make = (n: string, v: string, f: string) => { const p = gl.createProgram()!; for (const [k, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(n + ' ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s) } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(n + ' ' + gl.getProgramInfoLog(p)); this.art[n] = p }
    make('ground', glsl.groundV, glsl.groundF); make('road', glsl.roadV, glsl.roadF); make('pad', glsl.padV, glsl.padF); make('town', glsl.townV, glsl.townF); make('truck', glsl.truckV, glsl.truckF); make('box', glsl.boxV, glsl.boxF)
    this.mesh('ground', new Float32Array([-1, -1, 3, -1, -1, 3]), [2]); this.mesh('pad', new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), [2]); if (STRIDE !== 16) throw new Error('stride'); this.mesh('town', sights(), [3, 3, 3, 3, 2, 2]); this.mesh('truck', truckMesh(), [3, 3, 3, 2, 1]); this.mesh('box', cube(), [3, 3, 2]); this.mesh('net', new Float32Array(ROADS.flatMap((r) => ribbon(r.line, 0, 1))), [3, 3, 2])
    const N = 2048, m = gl.createTexture()!, f = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, m); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, m, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.map = { f, t: m }
  }
  /** The route as one long ribbon, leg after leg. */
  private lay(trip: Trip) { const gl = this.gl; if (!gl || !this.art.road) return; const all: number[] = []; this.legs = trip.legs.map((g) => { const a = all.length / 8; for (const v of ribbon(g.way.line, g.sum, g.way.len)) all.push(v); return [a, all.length / 8 - a] }); if (this.route) { gl.deleteBuffer(this.route); gl.deleteVertexArray(this.vao.route[0]) } this.route = this.mesh('route', new Float32Array(all), [3, 3, 2]) }
  private u(p: WebGLProgram, n: string) { let m = this.spots.get(p); if (!m) this.spots.set(p, (m = new Map())); if (!m.has(n)) m.set(n, this.gl!.getUniformLocation(p, n)); return m.get(n)! }


  private draw() {
    const v = (this.view = this.now()), M = rows(v.q), C = this.centre(v), k = v.r / (this.room.load.u / S), T = inOut(this.go.t), dive = this.at === 'load', trip = this.trip, s = trip ? trip.at(this.t) : null
    // How much of the loading screen and how much of the Earth shows.
    const on = this.at === 'load' ? ease(0.7, 0.92, k) * (this.from ? ease(0.4, 0.9, T) : 1) : this.from && this.at === 'run' ? ease(0.74, 0.93, k) : 0, pic = this.at === 'load' ? 1 - ease(0.88, 0.995, k) : this.from ? 1 - ease(0.94, 1, k) : 1
    const big = this.grow(v.r, 0.42), size = big, drawn = s && trip ? s.drawn * trip.len : 0
    /** Each stop rises as the line reaches it. */
    const risen = trip ? trip.legs.map((g) => { const e = Math.max(0, Math.min(1, (drawn - g.sum - g.way.len + 0.03) / 0.07)); return e >= 1 ? 1 : 1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2 }) : []
    const open = ease(2500, 5200, v.r), stand = (city: number, site: V) => add(times(north(CITIES[city].p), 7 * (1 - open)), site, OFF * open)
    // Seen from straight above, everything tips its face towards us, as on a painted map.
    const lean = Math.max(0, 0.95 - Math.acos(Math.min(1, Math.max(0, see(M, HEART)[2])))), tc = Math.cos(lean), ts = Math.sin(lean), tip = (v: V, u: V): V => { if (!lean) return v; const n = north(u), a = dot(v, u), b = dot(v, n); return add(add(v, u, a * tc - b * ts - a), n, a * ts + b * tc - b) }
    // On the road each city shows its landmark. Close by, that makes way for streets and a warehouse.
    const near_ = v.r / Math.min(1, this.room.stop.r / 7600), arrive = this.calm || this.far ? 0 : ease(3900, 6000, near_), leave = 1 - ease(3100, 4500, near_), streets = this.calm || this.far ? (dive ? 1 : 0) : ease(4300, 7400, near_), high = (city: number) => lerp(TOPS[city], DEPOT_TOP, arrive)
    // A landmark ducks while the truck passes behind it, so the truck is never lost from view.
    const px = S * big * v.r, seen = see(M, (dive || !s ? this.yard : s.truck).c), behind = (city: number, site: V, label = 0) => { if (this.at !== 'run' || dive || !s || s.stay || this.calm) return 0; const b = see(M, add(CITIES[city].p, stand(city, site), S * big)), dx = Math.abs(seen[0] - b[0]) * v.r, dy = (seen[1] - b[1]) * v.r, H = TOPS[city] * px + label; return ease(-4 * px, 1 * px, dy) * (1 - ease(H - 2 * px, H + 5 * px, dy)) * (1 - ease(13 * px + label, 19 * px + label, dx)) }
    const spot = (city: number, site: V): Pin => { const c = CITIES[city].p, p = add(c, add(add(stand(city, site), c, high(city) * tc + 3.5 * ts), north(c), high(city) * ts), S * big), q = see(M, p); return { x: C[0] + q[0] * v.r, y: C[1] - q[1] * v.r, on: q[2] > 0.06 } }
    const here = see(M, (dive || !s ? this.yard : s.truck).c); this.onframe(trip ? [...trip.cities, YARD].map((c, i) => { const p = spot(c, trip.sites[i]); return { ...p, on: p.on && !dive && behind(c, trip.sites[i], 30) < 0.3 && (i > 3 ? s!.drawn > 0.02 : risen[i] > 0.6) && (this.at === 'done' || v.r > this.room.earth.r * 1.6 || this.calm) } }).concat(trip.passes.filter((p) => p.leg === s!.n).map((p) => { const q = see(M, CITIES[p.city].p), t = see(M, s!.truck.c), dx = Math.abs(q[0] - t[0]) * v.r, dy = (t[1] - q[1]) * v.r, body = 10 * S * big * v.r; return { x: C[0] + q[0] * v.r, y: C[1] - q[1] * v.r - 7, past: p.at <= s!.far, on: this.at === 'run' && !dive && !s!.lead && !s!.stay && q[2] > 0.2 && arrive < 0.4 && !(dx < body + 34 && dy > -body * 0.9 - 6 && dy < body * 0.6 + 26) } })) : [], { k, x: C[0] + here[0] * v.r - this.room.load.x, y: C[1] - here[1] * v.r - this.room.load.y, on: Math.min(1, on) }, pic)
    const gl = this.gl; if (!gl) { if (pic > 0) this.flat(M, C, v.r, s, drawn); return } if (!this.ok || pic <= 0) return
    const truck = s ? s.truck : this.truck(), LB: [V, V, V] = (() => { const z = SUN, x = unit(cross([0, 1, 0], z)); return [x, cross(z, x), z] })()
    const close = ease(1.5, 4, v.r / this.room.earth.r), E = Math.min(1.3, (Math.max(this.W, this.H) / 2 / v.r) * 1.15 + 0.012 + (1 - close) * 0.2), F = 2 * E + 0.05, mid: V = [(this.W / 2 - C[0]) / v.r, (C[1] - this.H / 2) / v.r, 0], far = Math.hypot(mid[0], mid[1]), K: V = far < 0.98 ? [mid[0], mid[1], Math.sqrt(1 - far * far)] : see(M, truck.c), focus = times(K, close)
    const common = (p: WebGLProgram, dark = false) => { gl.useProgram(p); const u = (n: string) => this.u(p, n); gl.uniformMatrix3fv(u('uV'), false, columns(M)); gl.uniform3f(u('uS'), C[0], C[1], v.r); gl.uniform2f(u('uW'), this.W, this.H); gl.uniform1i(u('uDark'), +dark); gl.uniformMatrix3fv(u('uLB'), false, columns(LB)); gl.uniform3fv(u('uK'), focus); gl.uniform1f(u('uE'), E); gl.uniform1f(u('uF'), F); gl.uniform1i(u('uMap'), 3); return u }
    const shut = s && !dive ? 1 - s.open : 1 - ease(0.16, 0.6, k), items: Item[] = s && !dive ? s.items : shut < 1 ? Object.entries(this.cargo).map(([id, p]) => { const b = by(id); return { ...truck, id, k: 1, on: 1, o: truck.c, c: inTruck(truck, 2.55 + p.x + b.w / 2, 2.9 + p.y + b.h / 2, 0) } }) : [], up = truck.c, set = (p: V, y: V, sag: number): V => add(add(up, tip(add(add(p, up, -1), y, sag), up)), up, 3.4 * ts * S * size), by9 = (f: Frame, a: number, b: number, c: number) => by3(tip(times(f.x, a), up), tip(times(f.y, b), up), tip(times(f.z, c), up))
    // The buildings on the round take the colour of their stop. The others wait at the roadside, smaller and plain.
    const wild = ease(1700, 3000, v.r), bigs: number[] = [], pops: number[] = [], depots: number[] = [], roads: number[] = [], gates: number[] = [], cols: V[] = [], sites: V[] = []
    for (let i = 0; i <= PICK; i++) { const n = i === YARD ? 4 : trip ? trip.cities.indexOf(i) : -1, mine = n >= 0; const still = (this.calm || this.far) && !!s?.stay && n === s.n, near = still ? 1 : arrive, away = still ? 0 : leave, up = i === YARD ? 1 : mine ? Math.max(0, risen[n]) : 0; depots.push(up * big * near * (1 - ease(26, 37, apart(CITIES[i].p, truck.c)))); roads.push(mine ? up * streets : 0); gates.push(i === YARD ? 1 : s && mine && n === s.n ? s.gate : 0); bigs.push(mine ? big * up * away * (1 - 0.82 * behind(i, trip ? trip.sites[n] : SITES[i])) : trip?.cities.some((c) => gapOf(CITIES[c].p, CITIES[i].p) < 34 * S) ? 0 : 0.62 * big * wild * leave); pops.push(mine && n < 4 ? s!.pop[n] : 0); cols.push(i === YARD ? INK : mine ? SHADES[n] : QUIET); sites.push(times(stand(i, mine && trip ? trip.sites[n] : SITES[i]), S)) }
    const scene = (dark: boolean) => {
      let u = common(this.art.town, dark); gl.uniform3fv(u('uSite'), sites.flat()); gl.uniform1fv(u('uBig'), bigs); gl.uniform1fv(u('uPop'), pops); gl.uniform1fv(u('uDepot'), depots); gl.uniform1fv(u('uStreet'), roads); gl.uniform1fv(u('uGate'), gates); gl.uniform3fv(u('uAcc'), cols.flat()); gl.uniform2f(u('uWild'), big * ease(900, 2300, v.r), this.grow(v.r, 0.1)); gl.uniform3f(u('uTip'), tc, ts, 3.5 * ts * S); this.show('town')
      if (!this.tex.side || !this.tex.wheel) return; const G = S * size
      for (const i of items) { const b = by(i.id), z = i.k * G, sag = s ? i.on * G * (this.bob.y + this.bob.p * (dot(add(i.c, truck.c, -1), truck.x) / S + 1.25)) : 0; u = common(this.art.box, dark); gl.uniformMatrix3fv(u('uM'), false, by9(i, (b.w - 0.08) * z, (b.h - 0.08) * z, 5.3 * z)); gl.uniform3fv(u('uO'), set(add(i.o, add(i.c, i.o, -1), size), i.y, sag)); gl.uniform3fv(u('uC'), SHADES[this.order.indexOf(b.stop)]); gl.uniform2f(u('uZ'), b.w, b.h); this.show('box') }
      u = common(this.art.truck, dark); gl.uniformMatrix3fv(u('uM'), false, by9(truck, G, G, G)); gl.uniform3fv(u('uO'), set(add(truck.c, add(inTruck(truck, 0, 0, 0), truck.c, -1), size), truck.y, 0)); gl.uniform3f(u('uBody'), s ? this.bob.y : 0, s ? this.bob.p : 0, 0); gl.uniform1f(u('uShut'), shut); gl.uniform1f(u('uRoll'), this.bob.turn); gl.uniform1i(u('uSide'), 0); gl.uniform1i(u('uWheel'), 1); gl.uniform1i(u('uCloth'), 2); this.show('truck')
    }
    ;['side', 'wheel', 'cloth', '', 'world', 'india'].forEach((n, i) => { if (i === 3) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[n] ?? null) }); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.map!.f); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); scene(true)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindTexture(gl.TEXTURE_2D, this.map!.t)
    let u = common(this.art.ground); gl.uniform1f(u('uD'), this.D); gl.uniform1f(u('uSky'), 1 - ease(2, 3.4, v.r / this.room.earth.r)); gl.uniform1i(u('uWorld'), 4); gl.uniform1i(u('uNear'), 5)
    { let at: V = truck.c, wide = 0, glow = 0, c: V = QUIET; if (s && trip && !dive && !this.calm && this.at === 'run') { if (s.landed >= 0 && s.landed < 1.5) { at = CITIES[trip.cities[s.gone - 1]].p; const q = 1 - (1 - s.landed / 1.5) ** 2; wide = 20 * S + q * (330 / v.r); glow = 1 - s.landed / 1.5; c = SHADES[s.gone - 1]; if (s.gone === 4) c = [c[0] * 0.84, c[1] * 0.7, c[2] * 0.54] } else if (s.going) { const q = ((s.t - trip.legs[0].t0) / 1.7) % 1; wide = 9 * S * big + q * (Math.min(95, this.W * 0.13) / v.r); glow = 0.75 * (1 - q) ** 1.3 * Math.min(1, q * 6) * (1 - arrive); c = s.n > 3 ? INK : SHADES[s.n] } } gl.uniform4f(u('uAt'), at[0], at[1], at[2], wide); gl.uniform4f(u('uGlow'), c[0], c[1], c[2], glow) }
    this.show('ground')
    // Everything flat lies on the ground in the order it is drawn: quiet roads, the route, then the squares.
    gl.disable(gl.DEPTH_TEST); const wide = S * 4.3 * this.grow(v.r, 0.25); u = common(this.art.road); gl.uniform1i(u('uFaint'), 1); gl.uniform1f(u('uHalf'), Math.max(wide * 0.26, 0.55 / v.r)); gl.uniform1f(u('uDrawn'), 9); gl.uniform1f(u('uDone'), 0); this.show('net')
    if (s && this.vao.route) { gl.uniform1i(u('uFaint'), 0); gl.uniform1f(u('uHalf'), wide); gl.uniform1f(u('uDrawn'), drawn); gl.uniform1f(u('uDone'), this.at === 'done' && !this.warp ? 99 : s.far); gl.bindVertexArray(this.vao.route[0]); for (const i of [...this.legs.keys()].map((i) => (i < 4 - s.n ? 4 - i : i - 4 + s.n))) { gl.uniform3fv(u('uC'), i > 3 ? HOMEWARD : SHADES[i]); gl.drawArrays(gl.TRIANGLES, ...this.legs[i]) } }
    u = common(this.art.pad); const pad = (city: number, site: V, west: boolean, c: V, z: number, open_ = open) => { if (z <= 0) return; const p = CITIES[city].p, n = north(p), e = cross(n, p); gl.uniform3fv(u('uO'), p); gl.uniform3fv(u('uX'), e); gl.uniform3fv(u('uZ'), times(n, -1)); gl.uniform1f(u('uR'), S * z); gl.uniform1f(u('uNear'), open_); gl.uniform2f(u('uB'), dot(site, e) * OFF, -dot(site, n) * OFF); gl.uniform2f(u('uT'), west ? 1 : -1, 0.2); gl.uniform3fv(u('uC'), c); this.show('pad') }
    // Small dots where the route runs through a city. They fill in once the truck has been there.
    if (trip && s) for (const p of trip.passes) if (drawn > p.at) pad(p.city, SITES[YARD], true, p.at <= s.far || this.at === 'done' ? (p.leg > 3 ? HOMEWARD : SHADES[p.leg]) : QUIET, 0.5 * big * (1 - arrive), 0)
    pad(YARD, trip ? trip.sites[4] : SITES[YARD], true, INK, big); if (trip) trip.cities.forEach((c, n) => pad(c, trip.sites[n], trip.west(n), SHADES[n], big * Math.max(0, risen[n])))
    gl.enable(gl.DEPTH_TEST); scene(false); gl.bindTexture(gl.TEXTURE_2D, null)
  }
  /** No 3D graphics in this browser: the same Earth as a plain drawing, so the round can still be followed. */
  private flat(M: ReturnType<typeof rows>, C: [number, number], r: number, s: ReturnType<Trip['at']> | null, drawn: number) {
    const x = this.canvas.getContext('2d'), D = this.D, ink = (c: V, a = 1) => `rgb(${c.map((n) => Math.round(n * 255)).join(' ')} / ${a})`; if (!x) return
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, this.W, this.H); x.lineCap = x.lineJoin = 'round'; const disc = (p: V, k: number, fill: string) => { const q = see(M, p); if (q[2] <= 0) return; x.fillStyle = fill; x.beginPath(); x.arc(C[0] + q[0] * r, C[1] - q[1] * r, k, 0, 7); x.fill() }
    x.fillStyle = '#d2d8dc'; x.beginPath(); x.arc(C[0], C[1], r, 0, 7); x.fill(); x.save(); x.clip()
    const trace = (line: V[]) => { x.beginPath(); let on = false; for (const p of line) { const q = see(M, p); if (q[2] < 0) { on = false; continue } const X = C[0] + q[0] * r, Y = C[1] - q[1] * r; if (on) x.lineTo(X, Y); else x.moveTo(X, Y); on = true } }
    trace(Array.from({ length: OUTLINE.length / 2 }, (_, i) => place(OUTLINE[i * 2], OUTLINE[i * 2 + 1]))); x.fillStyle = '#f1f1ec'; x.fill()
    this.trip?.legs.forEach((g, i) => { const cut = (to: number) => g.way.line.slice(0, Math.max(0, Math.ceil(((to - g.sum) / g.way.len) * g.way.line.length))), c = i > 3 ? HOMEWARD : SHADES[i]; for (const [to, w, col] of [[drawn, 7, '#fff'], [drawn, 4.5, ink(c, 0.4)], [Math.min(drawn, s?.far ?? 0), 4.5, ink(c)]] as const) { const l = cut(to); if (l.length < 2) continue; trace(l); x.lineWidth = w; x.strokeStyle = col; x.stroke() } })
    if (s) this.trip!.cities.forEach((c, i) => { disc(CITIES[c].p, 8, '#fff'); disc(CITIES[c].p, 5.5, ink(SHADES[i])) }); disc(CITIES[YARD].p, 6, ink(INK)); x.restore(); if (s) { disc(s.truck.c, 11, '#fff'); disc(s.truck.c, 7, '#a8371f') }
  }
  private show(n: string) { const gl = this.gl!, [a, c] = this.vao[n]; gl.bindVertexArray(a); gl.drawArrays(gl.TRIANGLES, 0, c) }
}

/** A line of points as triangles: each point, which way is sideways, how far along, and which edge. */
function ribbon(line: V[], start: number, len: number) {
  const n = line.length - 1, o: number[] = [], side = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n, i + 1)]; return unit(cross(add(b, a, -1), p)) })
  for (let i = 0; i < n; i++) for (const [k, e] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) o.push(...line[k], ...side[k], start + (len * k) / n, e)
  return o
}

/** A box with its corner at 0 and a 0–1 square on every face, middle at the origin. */
function cube() { const o: number[] = []; for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const n: V = [0, 0, 0], x: V = [0, 0, 0], y: V = [0, 0, 0]; n[a] = s; x[(a + 1) % 3] = 1; y[(a + 2) % 3] = 1; if (a === 0) { x.splice(0, 3, 0, 0, 1); y.splice(0, 3, 0, 1, 0) } for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = add(add(times(n, 0.5), x, u - 0.5), y, v - 0.5); o.push(...p, ...n, u, v) } } return new Float32Array(o) }

/** The truck in the round: its outline pulled out to full width, with the drawn sides laid on. */
function truckMesh() {
  const o: number[] = [], put = (p: V, n: V, c: V, u: number, v: number, k: number) => o.push(...p, ...n, ...c, u, v, k), W: V = rgb('#fbfcfc'), D = rgb('#33373b'), G = rgb('#46515a')
  const quad = (q: V[], c: V, k = 0, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const n = unit(cross(add(q[1], q[0], -1), add(q[3], q[0], -1))); for (const i of [0, 1, 2, 0, 2, 3]) put(q[i], n, c, uv[i][0], uv[i][1], k) }
  const at = (x: number, y: number) => [(x + 3.75) / 21.75, (9.5 - y) / 9], side = (x0: number, x1: number, y0: number, y1: number, z: number, k: number) => quad(z > 0 ? [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]] : [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]], W, k, z > 0 ? [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)] : [at(x1, y0), at(x0, y0), at(x0, y1), at(x1, y1)])
  const block = (x0: number, x1: number, y0: number, y1: number, z: number, c: V, k = 0) => { quad([[x0, y1, z], [x1, y1, z], [x1, y1, -z], [x0, y1, -z]], c, k); quad([[x0, y0, -z], [x0, y0, z], [x0, y1, z], [x0, y1, -z]], c, k); quad([[x1, y0, z], [x1, y0, -z], [x1, y1, -z], [x1, y1, z]], c, k); if (k === 9) { quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], c, k); quad([[x1, y0, -z], [x0, y0, -z], [x0, y1, -z], [x1, y1, -z]], c, k) } }
  // Cargo body: roof, headboard, back, floor and the far wall you see inside.
  block(2.35, 17.75, 2.66, 9.18, 3.08, W); quad([[2.45, 2.92, 3.05], [17.7, 2.92, 3.05], [17.7, 2.92, -2.9], [2.45, 2.92, -2.9]], rgb('#a9adb0')); quad([[2.5, 2.9, -2.95], [17.65, 2.9, -2.95], [17.65, 8.95, -2.95], [2.5, 8.95, -2.95]], W, 2, [at(2.6, 2.95), at(17.5, 2.95), at(17.5, 8.85), at(2.6, 8.85)]); block(1.9, 17.6, 1.9, 2.6, 2.4, D); for (let x = 3.6; x < 17; x += 1.9) quad([[x, 9.19, 2.9], [x + 0.16, 9.19, 2.9], [x + 0.16, 9.19, -2.9], [x, 9.19, -2.9]], rgb('#d3d8dc')); for (const z of [2.95, -3.02]) quad([[2.4, 9.2, z + 0.08], [17.7, 9.2, z + 0.08], [17.7, 9.2, z - 0.08], [2.4, 9.2, z - 0.08]], rgb('#cdd3d8'))
  quad([[17.77, 2.9, 0.02], [17.77, 2.9, -0.02], [17.77, 9, -0.02], [17.77, 9, 0.02]], rgb('#b9c0c5')); for (const z of [-2.7, 2.7]) quad([[17.78, 1.95, z + 0.35], [17.78, 1.95, z - 0.35], [17.78, 2.4, z - 0.35], [17.78, 2.4, z + 0.35]], rgb('#b3322c'))
  // Cab: the outline of the picture, from the bumper up over the roof fairing and down the back.
  const px = [[55, 780], [50, 700], [48, 560], [62, 500], [95, 312], [112, 298], [165, 274], [212, 240], [226, 204], [262, 160], [312, 125], [372, 98], [430, 86], [490, 64], [491, 236], [512, 246], [512, 780]].map(([x, y]) => [x / 96 - 3.75, 9.5 - y / 96]); px.slice(1).forEach(([x, y], i) => { const [a, b] = px[i]; quad([[a, b, -2.7], [a, b, 2.7], [x, y, 2.7], [x, y, -2.7]], i === 0 ? D : i === 3 ? G : W) })
  quad([[-3.27, 2.55, 1.6], [-3.27, 2.55, 2.4], [-3.27, 3, 2.4], [-3.27, 3, 1.6]].map((p) => p as V).reverse(), rgb('#fdf6e3')); quad([[-3.27, 2.55, -2.4], [-3.27, 2.55, -1.6], [-3.27, 3, -1.6], [-3.27, 3, -2.4]].map((p) => p as V).reverse(), rgb('#fdf6e3'))
  for (const z of [2.74, -2.74]) side(-3.75, 1.72, 0.5, 9.5, z, 1); for (const z of [3.1, -3.1]) side(1.72, 18, 0.5, 9.5, z, 1)
  for (const z of [2.92, -2.92]) for (const x of [0, 11.5]) quad(z > 0 ? [[x - 1.25, -0.04, z], [x + 1.25, -0.04, z], [x + 1.25, 2.46, z], [x - 1.25, 2.46, z]] : [[x + 1.25, -0.04, z], [x - 1.25, -0.04, z], [x - 1.25, 2.46, z], [x + 1.25, 2.46, z]], W, 3)
  for (const z of [3.14, -3.14]) quad(z > 0 ? [[2.45, 2.68, z], [17.7, 2.68, z], [17.7, 9, z], [2.45, 9, z]] : [[17.7, 2.68, z], [2.45, 2.68, z], [2.45, 9, z], [17.7, 9, z]], W, z > 0 ? 4 : 5, [[0, 1], [1, 1], [1, 0], [0, 0]])
  block(2.4, 17.7, 0.9, 9.1, 3, D, 9); block(-3, 1.6, 0.9, 7, 2.7, D, 9); for (const x of [0, 11.5]) block(x - 1, x + 1, 0, 1.4, 2.9, D, 9)
  return new Float32Array(o)
}
