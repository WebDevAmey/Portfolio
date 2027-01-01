import type { Box, Layout, Size } from './layout'
import { R as BALL, HALF, type Game } from './game'
import { CATS, type Cat, type Item, dots } from './model'
/** 1280 small orbs on springs. Each kind of file has its own moving dither, so films scroll, music bounces and trash settles. */
const MAX = 1280, CELLS = 3600, TALL = 72, F = 9, TAU = Math.PI * 2
const VS = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 c;layout(location=2) in float o;uniform vec3 u;out vec4 vc;out vec3 vr;
void main(){float R=a.z,g=a.w,s=R*2.+3.+g*R*5.;gl_Position=vec4(a.x/u.x*2.-1.,1.-a.y/u.y*2.,0.,1.);gl_PointSize=min(s*u.z,250.);vc=c;vr=vec3(R,g,o);}`
const FS = `#version 300 es
precision highp float;in vec4 vc;in vec3 vr;uniform vec3 u;out vec4 f;
void main(){float R=vr.x,s=min((R*2.+3.+vr.y*R*5.)*u.z,250.)/u.z;vec2 v=(gl_PointCoord-.5)*s;float l=length(v),px=1./u.z,cov=clamp((R-l)/px+.5,0.,1.);
vec2 n=v/max(R,.01);float hi=exp(-dot(n+vec2(.34,.42),n+vec2(.34,.42))*7.),big=smoothstep(1.,2.6,R);
vec3 k=vc.rgb*mix(1.,1.06-.34*n.y-.16*dot(n,n),big)+big*hi*.62+big*.10*smoothstep(.55,1.,length(n))*smoothstep(0.,1.,n.y);
float hole=clamp((R*.56-l)/px+.5,0.,1.)*vc.a;k=mix(k,vc.rgb*1.12,vc.a*.7);cov*=1.-hole*.90;
float gl=vr.y*.42*exp(-max(l-R,0.)/(R*.85+.3))*(1.-cov)*smoothstep(s*.5,s*.28,l);f=vec4((k*cov+vc.rgb*gl)*vr.z,cov*vr.z);}`
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v), sm = (v: number) => { const x = cl(v); return x * x * (3 - 2 * x) }
const H = Float32Array.from({ length: MAX * 2 }, (_, i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s) }), h1 = (n: number) => H[((n % 2039) + 2039) % 2039]
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
/** How strong the dither is at a cell, 0 to 1. This is where each kind gets its character. */
const LIFE: Record<Cat, (x: number, y: number, t: number) => number> = {
  apps: (x, y, t) => { const k = h1(Math.floor(x / 4) * 7 + Math.floor(y / 4) * 13); return 0.42 + 0.5 * Math.sin(t * (0.7 + k) + k * TAU) },
  dev: (x, y, t) => { const k = h1(x * 31), f = (((y / 20 - t * (0.16 + 0.22 * k) + k * 5) % 1) + 1) % 1; return 0.12 + 0.95 * f * f },
  photos: (x, y, t) => 0.5 + 0.3 * Math.sin(x * 0.42 + y * 0.3 - t * 0.9) + 0.26 * Math.sin(x * 0.21 - y * 0.5 + t * 0.6),
  films: (x, y, t) => { const f = (((x + t * 2.6) % 7) + 7) % 7; return f < 1 ? 0.04 : y % 16 < 1 || y % 16 > 14 ? (Math.floor(f) % 2 ? 0.9 : 0.1) : 0.62 + 0.25 * Math.sin(y * 0.5 + t) },
  docs: (x, y, t) => { const k = Math.floor(y / 2), len = 0.45 + 0.55 * h1(k * 17 + 5), w = ((t * 0.18 + h1(k * 3)) % 1) * 1.6; return y % 2 ? 0.1 : ((x % 14) + 14) % 14 / 14 < Math.min(len, w) ? 0.92 : 0.18 },
  music: (x, y, t) => { const l = 0.46 + 0.26 * Math.sin(x * 1.1 + t * 3.1) + 0.24 * Math.sin(x * 0.53 - t * 2.3); return cl((l - (15 - (y % 16)) / 16) * 5 + 0.3) * 0.95 },
  system: (x, y, t) => 0.46 + 0.4 * Math.sin(Math.hypot(x - 8, (y % 16) - 7.5) * 0.85 - t * 1.1),
  cache: (x, y, t) => { const n = Math.floor(t * 3 + h1(x * 5 + y * 77) * 3); return h1(n * 13 + x * 57 + y * 131) },
  trash: (x, y, t) => 0.18 + ((y % 16) / 16) * 0.72 + 0.12 * Math.sin(x * 0.9 + t * 1.3 + y * 0.3),
}
export type Hooks = { edge(x: number, on: boolean): void; arrived(n: number): void; scan(p: number): void; tag(x: number, on: boolean): void; bat(x: number, y: number, w: number, h: number, lean: number, on: boolean): void }
type Mode = 'rest' | 'out' | 'gone' | 'back' | 'burst'
/** Five by seven dots a letter. */
const FONT: Record<string, string> = { 0: '01110 10001 10011 10101 11001 10001 01110', 1: '010 110 010 010 010 010 111', 2: '01110 10001 00001 00110 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100', '.': '0 0 0 0 0 0 1', '+': '000 000 010 111 010 000 000' }

export class Dots {
  x = new Float32Array(MAX); y = new Float32Array(MAX); vx = new Float32Array(MAX); vy = new Float32Array(MAX); tx = new Float32Array(MAX); ty = new Float32Array(MAX); nx = new Float32Array(MAX); ny = new Float32Array(MAX); wait = new Float32Array(MAX); r = new Float32Array(MAX); g = new Float32Array(MAX).fill(9)
  col = new Float32Array(MAX * 3); ring = new Float32Array(MAX); lit = new Float32Array(MAX).fill(0.5); far = new Float32Array(MAX); alpha = new Float32Array(MAX); fly = new Float32Array(MAX); sx = new Float32Array(MAX); sy = new Float32Array(MAX); mode: Mode[] = Array(MAX).fill('rest')
  own: (string | null)[] = Array(MAX).fill(null); cat: Cat[] = Array(MAX).fill('apps'); of = new Map<string, number[]>(); layout: Layout | null = null; picked = new Set<string>(); hot: Set<string> | null = null; box: Box | null = null; bx = new Float32Array(16); bv = new Float32Array(16); bo = 0; tint = '#fff'
  size: Size = { w: 720, h: 144, cols: 80, rows: 16 }; ox = 0; oy = 0; W = 1; Hh = 1; grid = 1; gridTo = 1; mx = -999; my = -999; near = 0; over = false; waves: { x: number; y: number; t: number; k: number }[] = []; scanAt = -1; btn = [0, 0]; e = 0; ev = 0; held: number | null = null; calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  raf = 0; then = 0; t = 0; seen = true; count = 0; gl: WebGL2RenderingContext | null; c2: CanvasRenderingContext2D | null = null; data = new Float32Array((MAX + CELLS + 64) * F); buf: WebGLBuffer | null = null; un: WebGLUniformLocation | null = null
  // The game: the edge of the block becomes a bat, and broken dots become empty space.
  game: Game | null = null; tall = false; heat = new Float32Array(CELLS * 2); mask = new Float32Array(CELLS * 2); want = new Float32Array(CELLS * 2); ink = [0.72, 0.77, 0.86]; inkTo = [0.72, 0.77, 0.86]; level = 0; levelTo = 0; deep = 0; morph = 0; home: number[] = [0, 0, 4, 160]; kick = 0; lean = 0; shake = 0; tagX = 0; tagT = 0; press = 0; pressing = false; glow = 0; glowW = 0
  constructor(public canvas: HTMLCanvasElement, public path: SVGPathElement, public hooks: Hooks) {
    const gl = (this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }))
    if (gl) {
      const p = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const h = gl.createShader(k)!; gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) }
      gl.linkProgram(p); gl.useProgram(p); this.un = gl.getUniformLocation(p, 'u'); this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW)
      for (const [i, n, o] of [[0, 4, 0], [1, 4, 4], [2, 1, 8]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, F * 4, o * 4) } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    } else this.c2 = canvas.getContext('2d')
  }
  resize(W: number, Hh: number, ox: number, oy: number, size: Size) { const d = Math.min(2, devicePixelRatio || 1); Object.assign(this, { W, Hh, ox, oy, size }); this.canvas.width = Math.round(W * d); this.canvas.height = Math.round(Hh * d); this.canvas.style.width = W + 'px'; this.canvas.style.height = Hh + 'px'; this.gl?.viewport(0, 0, this.canvas.width, this.canvas.height); if (this.layout) this.paint() }
  /** Gives each file its own dots, and takes back the dots of files that are gone for good. */
  sync(items: Item[]) {
    const ids = new Set(items.map((i) => i.id)); for (const [id, l] of this.of) if (!ids.has(id)) { l.forEach((i) => { this.own[i] = null; this.mode[i] = 'rest'; this.alpha[i] = 0 }); this.of.delete(id) }
    let k = 0; for (const i of items) if (!this.of.has(i.id)) { const l: number[] = [], c = hex(CATS[i.cat].color); for (let n = dots(i); n > 0 && k < MAX; k++) if (!this.own[k]) { this.own[k] = i.id; this.cat[k] = i.cat; this.mode[k] = 'rest'; this.alpha[k] = 0; this.r[k] = 0; this.x[k] = -1; this.fly[k] = 0; this.col.set(c, k * 3); l.push(k); n-- } this.of.set(i.id, l) }
  }
  arrange(l: Layout, picked: string[], quick: boolean) {
    const first = !this.layout, p = this.size.w / this.size.cols; this.layout = l; this.picked = new Set(picked); this.gridTo = l.edge || this.game ? 1 : 0.35; if (l.edge && this.morph > 0) { this.e = l.edge; this.ev = 0; this.home = this.rail(l.edge) }
    for (const [id, a] of l.at) this.of.get(id)?.forEach((i, k) => {
      const X = a[k * 2], Y = a[k * 2 + 1], d = Math.hypot(X - this.nx[i], Y - this.ny[i]); this.nx[i] = X; this.ny[i] = Y; this.g[i] = l.gap.get(id)!; if (this.x[i] === -1) { this.x[i] = this.tx[i] = X; this.y[i] = this.ty[i] = Y; this.vx[i] = this.vy[i] = 0; this.wait[i] = first ? 0 : 0.2 + H[i] * 0.3; this.far[i] = -(first ? X / this.size.w * 0.7 + H[i] * 0.15 : H[i] * 0.4) }
      else if (d > 0.5) this.wait[i] = quick ? H[i] * 0.05 : (X / this.size.w) * 0.14 + H[i] * 0.16
      if (this.calm) { this.x[i] = this.tx[i] = X; this.y[i] = this.ty[i] = Y; this.wait[i] = 0; this.far[i] = 0 } void p
    }); if (first || this.calm) this.e = l.edge; this.wake()
  }
  point(id: string | null, items: string[], color: string) { const b = id ? this.layout?.boxes.get(id) ?? null : null; this.hot = id ? new Set(items) : null; if (b && (this.bo < 0.03 || this.calm)) { this.bx.set(b); this.bv.fill(0) } if (b) { this.box = b; this.tint = color } else this.box = null; this.wake() }
  rail(x: number) { return [x, this.size.h / 2, 4, this.size.h + 16] }
  px(u: number, v: number): [number, number] { const p = this.size.w / this.size.cols; return this.tall ? [v * p, u * p] : [u * p, v * p] }
  /** Hands the tank to a game, or takes it back. Dots of files that were let go stay gone. */
  play(g: Game | null, gone: string[] = []) {
    if (g) { this.home = this.rail(this.e); this.morph = this.calm ? 1 : 0.001; this.tall = g.wall.cols * (this.size.w / this.size.cols) > this.size.w + 1; this.glow = 0 } else { for (const l of this.of) for (const i of l[1]) { const out = gone.includes(l[0]); if (out) { this.mode[i] = 'gone'; this.fly[i] = 1; this.alpha[i] = 0 } else if (this.mode[i] !== 'rest') { this.mode[i] = 'rest'; this.alpha[i] = 0; this.vx[i] = this.vy[i] = 0; this.x[i] = this.tx[i] = this.nx[i]; this.y[i] = this.ty[i] = this.ny[i] } } if (this.calm) this.morph = 0; this.tagT = 0 }
    this.game = g; this.wake()
  }
  /** Breaks dots off a file. They fly from the hit, slow down, and turn into empty space where they stop. */
  burst(id: string, ks: number[], u: number, v: number, du: number, dv: number, force: number) {
    const l = this.of.get(id); if (!l) return; const [hx, hy] = this.px(u, v), [ax, ay] = this.tall ? [dv, du] : [du, dv]
    for (const k of ks) { const i = l[k], dx = this.x[i] - hx, dy = this.y[i] - hy, d = Math.hypot(dx, dy) + 2, a = (H[i + 7] - 0.5) * 1.5, c = Math.cos(a), s = Math.sin(a), f = force * (0.45 + H[i + 11] * 0.9), X = (dx / d) * 0.75 + ax * 0.7, Y = (dy / d) * 0.75 + ay * 0.7; if (this.calm) { this.mode[i] = 'gone'; continue }
      this.mode[i] = 'burst'; this.fly[i] = 0; this.sx[i] = -1; this.wait[i] = d * 0.0016; this.vx[i] = (X * c - Y * s) * f; this.vy[i] = (X * s + Y * c) * f }
  }
  warm(x: number, y: number, k: number, reach = 1) { const p = this.size.w / this.size.cols, c = x / p - 0.5, r = y / p - 0.5; for (let a = Math.ceil(c - reach * 2); a <= c + reach * 2; a++) for (let b = Math.ceil(r - reach * 2); b <= r + reach * 2; b++) { if (a < 0 || b < 0 || a >= this.size.cols || b >= TALL) continue; const o = a * TALL + b, h = k * Math.exp(-((a - c) ** 2 + (b - r) ** 2) / (reach * reach)); if (h > this.heat[o]) this.heat[o] = h } }
  /** A file that stays blinks once when it is hit. */
  flash(id: string) { for (const i of this.of.get(id) ?? []) this.lit[i] = 1.7 }
  /** Writes a number in the empty dots, centred on a cell, as large as it fits. Nothing to write clears it. */
  print(text: string, color = '#b8c4db', level = 1, col = 0, row = 0, wide = 0) {
    this.want.fill(0); if (text) { const g = [...text].map((c) => FONT[c].split(' ')), w = g.reduce((a, c) => a + c[0].length + 1, -1), k = w * 2 <= wide && row * 2 > 20 ? 2 : 1; if (w <= wide) { this.inkTo = hex(color); this.levelTo = level; let x = Math.round(col - (w * k) / 2); const y = Math.round(row - 3.5 * k); for (const c of g) { c.forEach((l, j) => [...l].forEach((v, i) => { if (v === '1') for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const o = (x + i * k + a) * TALL + y + j * k + b; if (o >= 0 && o < this.want.length) this.want[o] = 1 } })); x += (c[0].length + 1) * k } } }
    this.wake()
  }
  /** The space that was just made stays lit for ten seconds. */
  fresh(w: number) { this.glow = w ? 1 : 0; this.glowW = w; this.wake() }
  ripple(x: number, y: number, k = 1) { if (!this.calm) this.waves.push({ x, y, t: 0, k }); this.wake() }
  /** Sends files out of the tank and into the button, or back again. Resolves when the last dot lands. */
  send(ids: string[], to: [number, number], back: boolean) {
    this.btn = to; const l = ids.flatMap((id) => this.of.get(id) ?? []); this.count = 0; if (this.calm) { l.forEach((i) => { this.mode[i] = back ? 'rest' : 'gone'; this.alpha[i] = 0; this.fly[i] = back ? 0 : 1 }); this.wake(); return new Promise<void>((r) => setTimeout(r, 120)) }
    const span = Math.min(0.95, 0.25 + l.length * 0.0028); l.sort((a, b) => (back ? this.nx[a] - this.nx[b] : this.x[b] - this.x[a])).forEach((i, k) => { this.wait[i] = (k / l.length) * span + H[i] * 0.1; this.mode[i] = back ? 'back' : 'out'; if (!back) { this.fly[i] = 0; this.sx[i] = this.x[i]; this.sy[i] = this.y[i] } else { this.fly[i] = 1; this.alpha[i] = 0 } }); this.wake(); return new Promise<void>((r) => setTimeout(r, (span + 0.86) * 1000))
  }
  scan() { return new Promise<void>((r) => { if (this.calm) return void setTimeout(r, 200); this.scanAt = 0; this.scanned = () => { r(); this.scanned = null }; this.wake() }) }
  scanned: (() => void) | null = null
  wake() { this.settle = 0; if (!this.raf && this.seen) { this.then = 0; this.raf = requestAnimationFrame(this.frame) } }
  show(on: boolean) { this.seen = on; if (on) this.wake(); else { cancelAnimationFrame(this.raf); this.raf = 0 } }
  frame = (now: number) => {
    let left = Math.min(0.05, (now - (this.then || now - 8)) / 1000); this.then = now; const total = left
    while (left > 1e-5) { const dt = Math.min(left, 1 / 120); left -= dt; this.step(dt) } this.t += this.calm ? 0 : total; this.looks(total); this.paint()
    this.raf = this.seen && !(this.calm && !this.game && !this.busy()) ? requestAnimationFrame(this.frame) : 0
  }
  settle = 0
  busy() { this.settle = this.box || this.bo > 0.01 ? 20 : this.settle + 1; return this.settle < 60 || this.scanAt >= 0 }
  step(dt: number) {
    const l = this.layout; if (!l) return
    if (this.game) { const g = this.game; g.step(dt); if (this.game === g) for (const b of g.balls) if (b.held <= 0) { const [x, y] = this.px(b.u, b.v); this.warm(x, y, 0.95, 1.15) } }
    const pace = this.game?.slow ?? 1; this.morph = this.game ? Math.min(1, this.morph + dt / 0.62) : Math.max(0, this.morph - dt / 0.5); this.deep += (this.size.h - this.deep) * Math.min(1, dt * 7); this.kick *= Math.exp(-dt * 13); this.shake *= Math.exp(-dt * 11); this.tagT -= dt; this.press += ((this.pressing ? 1 : 0) - this.press) * Math.min(1, dt * 16); if (this.glow > 0) this.glow = Math.max(0, this.glow - dt / 10)
    for (let i = 0; i < MAX; i++) {
      if (!this.own[i]) continue; const m = this.mode[i]
      if (this.wait[i] > 0) { this.wait[i] -= dt; if (m !== 'rest') continue; if (this.wait[i] > 0 && this.alpha[i] < 0.01) continue }
      else if (m === 'out') { this.fly[i] = Math.min(1, this.fly[i] + dt / 0.72); if (this.fly[i] >= 1) { this.mode[i] = 'gone'; this.hooks.arrived(++this.count) } }
      else if (m === 'back') { if (this.fly[i] === 1) this.hooks.arrived(++this.count); this.fly[i] = Math.max(0, this.fly[i] - dt / 0.72); if (this.fly[i] <= 0) { this.mode[i] = 'rest'; this.x[i] = this.tx[i]; this.y[i] = this.ty[i]; this.vx[i] = 0; this.vy[i] = 60 } }
      if (m === 'burst') {
        if (this.wait[i] > 0) continue; const q = dt * pace, u = (this.fly[i] = Math.min(1, this.fly[i] + q / (0.95 + H[i + 2] * 0.5))), p = this.size.w / this.size.cols
        if (u > 0.3 && this.sx[i] < 0) { const c = Math.max(0, Math.min(this.size.cols - 1, Math.round((this.x[i] + this.vx[i] * 0.1) / p - 0.5))), r = Math.max(0, Math.min(Math.round(this.size.h / p) - 1, Math.round((this.y[i] + this.vy[i] * 0.1) / p - 0.5))); this.sx[i] = (c + 0.5) * p; this.sy[i] = (r + 0.5) * p }
        const k = this.sx[i] < 0 ? 0 : 70 * sm((u - 0.3) * 2.5), c = 3.4 + k * 0.16; this.vx[i] += ((this.sx[i] - this.x[i]) * k - this.vx[i] * c) * q; this.vy[i] += ((this.sy[i] - this.y[i]) * k - this.vy[i] * c) * q; this.x[i] += this.vx[i] * q; this.y[i] += this.vy[i] * q
        if (this.y[i] < 0 || this.y[i] > this.size.h) { this.y[i] = Math.max(0, Math.min(this.size.h, this.y[i])); this.vy[i] *= -0.5 } if (this.x[i] < 0 || this.x[i] > this.size.w) { this.x[i] = Math.max(0, Math.min(this.size.w, this.x[i])); this.vx[i] *= -0.5 }
        if (u >= 1) { this.mode[i] = 'gone'; this.warm(this.x[i], this.y[i], 0.7, 0.55) } continue
      }
      if (m === 'out' || m === 'gone' || m === 'back') { if (m === 'back') { this.tx[i] = this.sx[i] = this.nx[i]; this.ty[i] = this.sy[i] = this.ny[i] } const u = this.fly[i], e = u * u * (2.6 - 1.6 * u), bx = this.btn[0] - this.ox, by = this.btn[1] - this.oy, cx = this.sx[i] + (H[i] - 0.5) * 120, cy = this.sy[i] - 46 - H[i + 9] * 50, w = 1 - e; this.x[i] = w * w * this.sx[i] + 2 * w * e * cx + e * e * (bx + (H[i + 3] - 0.5) * 60); this.y[i] = w * w * this.sy[i] + 2 * w * e * cy + e * e * by; continue }
      if (this.wait[i] <= 0 && (this.tx[i] !== this.nx[i] || this.ty[i] !== this.ny[i])) { const dx = this.nx[i] - this.tx[i], dy = this.ny[i] - this.ty[i], k = (H[i + 5] - 0.5) * 3.4; this.tx[i] = this.nx[i]; this.ty[i] = this.ny[i]; this.vx[i] -= dy * k; this.vy[i] += dx * k }
      const k = 95 + 110 * H[i + 1], c = 2 * Math.sqrt(k) * 0.84; this.vx[i] += ((this.tx[i] - this.x[i]) * k - this.vx[i] * c) * dt; this.vy[i] += ((this.ty[i] - this.y[i]) * k - this.vy[i] * c) * dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt
    }
    if (this.box) for (let j = 0; j < 16; j++) { this.bv[j] += ((this.box[j] - this.bx[j]) * 420 - this.bv[j] * 35) * dt; this.bx[j] += this.bv[j] * dt }
    const to = this.held ?? l.edge; if (this.held !== null) { this.e += (to - this.e) * Math.min(1, dt * 60); this.ev = 0 } else { this.ev += ((to - this.e) * 260 - this.ev * 24) * dt; this.e += this.ev * dt }
    for (const w of this.waves) w.t += dt; this.waves = this.waves.filter((w) => w.t < 1.1); this.near += ((this.over ? 1 : 0) - this.near) * Math.min(1, dt * 14); this.grid += (this.gridTo - this.grid) * Math.min(1, dt * 7)
    if (this.scanAt >= 0) { this.scanAt += dt / 1.9; this.hooks.scan(Math.min(1, this.scanAt)); if (this.scanAt >= 1.12) { this.scanAt = -1; this.scanned?.() } }
  }
  /** Size, colour and brightness. Pushes from the pointer and ripples only shift the picture, never the springs. */
  looks(dt: number) {
    const D = this.data, l = this.layout, p = this.size.w / this.size.cols, G = this.game, jx = this.shake * Math.sin(this.t * 91) * 2.4, jy = this.shake * Math.cos(this.t * 77) * 2.4, f = Math.min(1, dt * 11), t = this.t; let n = 0; if (!l) return
    const add = (x: number, y: number, r: number, glow: number, a: number, b: number, c: number, ring: number, al: number) => { const o = n++ * F; D[o] = x + this.ox + jx; D[o + 1] = y + this.oy + jy; D[o + 2] = r; D[o + 3] = glow; D[o + 4] = a; D[o + 5] = b; D[o + 6] = c; D[o + 7] = ring; D[o + 8] = al }
    const front = this.scanAt >= 0 ? this.scanAt * (this.size.w + 60) - 30 : -1e4
    const wave = (x: number, y: number) => { let s = 0; for (const w of this.waves) { const d = Math.hypot(x - w.x, y - w.y) - w.t * 520; if (d > 80 || d < -80) continue; s += Math.exp(-d * d / 700) * (1 - w.t / 1.1) * w.k } return s }
    const rows = Math.min(TALL, Math.max(this.size.rows, Math.ceil(this.deep / p)), Math.floor(CELLS / this.size.cols)), cool = Math.exp(-dt * (G ? 3.4 * G.slow + 0.4 : 4)), edge = l.edge
    this.level += (this.levelTo - this.level) * Math.min(1, dt * 9); for (let j = 0; j < 3; j++) this.ink[j] += (this.inkTo[j] - this.ink[j]) * Math.min(1, dt * 9)
    for (let c = 0; c < this.size.cols; c++) for (let r = 0; r < rows; r++) {
      const o = c * TALL + r, x = (c + 0.5) * p, y = (r + 0.5) * p, w = wave(x, y), sc = front > -1e4 ? Math.exp(-(((x - front) / 16) ** 2)) : 0, dith = 0.5 + 0.5 * Math.sin(x * 0.035 - y * 0.02 + t * 0.7) > BAYER[(c % 4) * 4 + (r % 4)] ? 1 : 0.55, show = r < 16 && !this.tall && rows <= 16 ? 1 : cl((this.deep - y + p) / 30)
      this.heat[o] *= cool; this.mask[o] += (this.want[o] - this.mask[o]) * Math.min(1, dt * (5 + 13 * h1(o * 7))); const h = this.heat[o], m = this.mask[o] * this.level, lit = this.glow > 0 && edge && x > edge && x < edge + this.glowW ? 0.34 * sm(this.glow * 1.4) * dith : 0, tint = cl(m * 1.6), s = 1 - cl(h + 0) * 0.5
      add(x, y, p * (0.095 + 0.12 * cl(w) + 0.1 * sc + 0.21 * h + 0.25 * m + 0.05 * lit), h * 0.35 + m * 0.25, (0.72 + (this.ink[0] - 0.72) * tint) * s + 1 - s, (0.77 + (this.ink[1] - 0.77) * tint) * s + (1 - s) * 0.97, (0.86 + (this.ink[2] - 0.86) * tint) * s + (1 - s) * 0.92, 0, Math.min(1, 0.26 * dith + 0.5 * cl(w) + 0.6 * sc + 0.75 * h + 0.8 * m + lit) * this.grid * show)
    }
    for (let i = 0; i < MAX; i++) {
      const id = this.own[i]; if (!id) continue; if (this.far[i] < 0) { this.far[i] += dt; if (this.far[i] < 0) continue } if (this.mode[i] === 'gone' || (this.mode[i] === 'back' && this.fly[i] >= 1)) { this.alpha[i] = 0; continue }
      const g = this.g[i], quiet = l.quiet.has(id), cat = this.cat[i], hot = this.hot ? this.hot.has(id) : null, pick = this.picked.has(id), cx = Math.round(this.nx[i] / g - 0.5), cy = Math.round(this.ny[i] / g - 0.5); let x = this.x[i], y = this.y[i]
      const v = LIFE[cat](cx, cy < 0 ? cy + 32 : cy, hot ? t * 1.9 : t), b = BAYER[(cx & 3) * 4 + (cy & 3)], on = sm((v - b + 0.22) / 0.44); let r = g * (0.2 + 0.25 * on) * (hot ? 1.06 : 1)
      if (pick) r = g * (0.31 + 0.1 * on); if (quiet) r = p * 0.13
      const lit = quiet ? 0.32 : hot === null ? 0.72 + 0.28 * on : hot ? 0.9 + 0.2 * on : 0.3; this.lit[i] += (lit - this.lit[i]) * f; this.ring[i] += ((pick && !quiet ? 1 : 0) - this.ring[i]) * f; this.r[i] += (r - this.r[i]) * Math.min(1, dt * 13); this.alpha[i] += (1 - this.alpha[i]) * Math.min(1, dt * 12)
      let R2 = this.r[i], L = this.lit[i], glow = (hot ? 0.75 : pick ? 0.6 : 0.34 * on) * (quiet ? 0 : 1) * L, white = 0, grey = 0; const w = wave(x, y); if (w > 0.01) { y -= w * 3.5; R2 *= 1 + 0.35 * w; white += 0.35 * w }
      if (this.near > 0.01 && this.mode[i] === 'rest' && !quiet) { const dx = x - this.mx, dy = y - this.my, d = Math.hypot(dx, dy); if (d < 40) { const q = (1 - d / 40) ** 2 * this.near; const z = 7 - 17 * this.press; x += (dx / (d + 0.5)) * q * Math.max(z, -d * 0.7); y += (dy / (d + 0.5)) * q * Math.max(z, -d * 0.7); R2 *= 1 + 0.28 * q; L += 0.25 * q } }
      if (front > -1e4) { const q = x - front, z = Math.exp(-((q / 15) ** 2)); y -= z * 7; white += z * 0.75; R2 *= 1 + 0.3 * z; if (q > 0) { grey = sm(q / 30) * 0.92; R2 = R2 * (1 - grey) + p * (0.14 + 0.28 * (h1(Math.floor(t * 14) * 7 + i * 31) > 0.62 ? 1 : 0)) * grey; L *= 1 - 0.45 * grey; glow *= 1 - grey } }
      const m = this.mode[i]; let fade = 1; if (m === 'burst') { if (this.wait[i] <= 0) { const u = this.fly[i]; R2 = g * (0.42 * (1 - sm(u * 1.05)) + 0.1); glow = 0.8 * (1 - u); L = 1.1 - 0.2 * u; white += 0.55 * Math.max(0, 1 - u * 7); this.ring[i] *= 0.8; const e = sm((u - 0.5) * 2); grey = e * 0.9; fade = 1 - 0.7 * e } } else if (m !== 'rest') { const u = this.fly[i]; R2 *= 1 + 0.35 * Math.sin(Math.min(1, u * 1.4) * Math.PI) - 0.25 * u; glow = 0.9; L = 1.05 }
      const o = i * 3, mix = (c: number) => { const a = (c + (0.62 - c) * grey) * L; return a + (1 - a) * cl(white) }; add(x, y, R2, glow, mix(this.col[o]), mix(this.col[o + 1]), mix(this.col[o + 2]), this.ring[i], this.alpha[i] * fade)
    }
    if (G) for (const b of G.balls) { const [x, y] = this.px(b.u, b.v), c = hex(b.tint ?? '#ffffff'), up = b.held > 0 ? sm((this.morph - 0.55) * 2.4) * (Number.isFinite(b.held) ? sm(1.5 - b.held * 1.4) : 1) : 1, beat = b.held > 0 ? 0.06 * Math.sin(t * 5) : 0; add(x, y, p * BALL * (up + beat * up), 0.85, 0.75 + c[0] * 0.25, 0.75 + c[1] * 0.25, 0.75 + c[2] * 0.25, 0, up) }
    { const q = this.morph, e = q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2, k = this.kick, long = HALF * 2 * p * (1 + 0.16 * k), v = this.batV * p, u = this.batU * p + 2 + 6 * k, to = this.tall ? [v, u, long, 5 - k] : [u, v, 5 - k, long], z = (j: number) => this.home[j] + (to[j] - this.home[j]) * e; if (G) { this.batU = G.batU; this.batV = G.bat.v; this.lean += (Math.max(-7, Math.min(7, G.bat.vel * 0.09)) - this.lean) * Math.min(1, dt * 14) } this.hooks.bat(z(0) + jx, z(1) + jy, z(2), z(3), this.lean * e * (this.tall ? 1 : -1), q > 0) }
    this.n = n; this.bo += ((this.box ? 1 : 0) - this.bo) * Math.min(1, dt * (this.box ? 16 : 10)); const B = this.bx; let s = ''; this.bend += ((l.edge || l.quiet.size === 0 ? 5 : 60) - this.bend) * Math.min(1, dt * 12)
    for (let j = 0; j < 8; j++) { const a = ((j + 7) % 8) * 2, b = j * 2, c = ((j + 1) % 8) * 2, X = B[b], Y = B[b + 1], q = Math.hypot(B[a] - X, B[a + 1] - Y), w = Math.hypot(B[c] - X, B[c + 1] - Y), k = Math.min(this.bend, q / 2, w / 2), P = (o: number, n: number) => `${(X + (n ? ((B[o] - X) * k) / n : 0) + this.ox).toFixed(1)} ${(Y + (n ? ((B[o + 1] - Y) * k) / n : 0) + this.oy).toFixed(1)}`; s += `${j ? 'L' : 'M'}${P(a, q)}Q${(X + this.ox).toFixed(1)} ${(Y + this.oy).toFixed(1)} ${P(c, w)}` } this.path.setAttribute('d', s + 'Z'); this.path.style.opacity = this.bo.toFixed(3); this.path.style.stroke = this.tint; this.path.style.color = this.tint
    this.hooks.edge(this.e, l.edge > 0 && this.morph <= 0); if (G) { this.hooks.tag(this.tagX, this.tagT > 0); return } const xs = B.filter((_, j) => j % 2 === 0); this.hooks.tag((Math.min(...xs) + Math.max(...xs)) / 2, this.box !== null)
  }
  n = 0; bend = 5; batU = 78; batV = 18
  paint() {
    const { gl, c2, data, n } = this
    if (gl) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(this.un, this.W, this.Hh, this.canvas.width / this.W); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * F); gl.drawArrays(gl.POINTS, 0, n) }
    else if (c2) { c2.setTransform(this.canvas.width / this.W, 0, 0, this.canvas.width / this.W, 0, 0); c2.clearRect(0, 0, this.W, this.Hh); for (let o = 0; o < n * F; o += F) { c2.globalAlpha = cl(data[o + 8]); c2.fillStyle = `rgb(${data[o + 4] * 255},${data[o + 5] * 255},${data[o + 6] * 255})`; c2.beginPath(); c2.arc(data[o], data[o + 1], data[o + 2], 0, TAU); c2.fill() } }
  }
  stop() { this.show(false) }
}
