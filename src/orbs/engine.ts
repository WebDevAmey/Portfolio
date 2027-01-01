import { ANIMALS, SIDE, Tube, tubeFrag, tubeVert, type Animal } from './animals'
import { beadFrag, BEADS, beadVert, count, type Bead } from './beads'
import { FACE, HEADS, sculpt, SHEETS, type Head } from './heads'
import { across, holoFrag, holoVert, leds } from './holo'
import { LAND } from './land'
import { cloudFrag, cloudVert, PLANETS, type Planet } from './planets'
import { BLOCKS, LEDS, Wall, wallFrag, type Tile } from './walls'

export type Kind = Planet | Animal | Bead | Head | Tile
/** How much wider the picture is than the loader, which leaves room for the glow. */
export const SPAN = 1.5
const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** A good moment to stand still on, for people who ask for less motion. */
const STILL: Partial<Record<Kind, number>> = { eclipse: 3.8, moon: 0.7, nova: 6.1, earth: 1.5, tiger: 2.5, panda: 1, think: 2.3, search: 0.9, write: 3.7, listen: 0.45, upload: 0.7, sync: 1.8, secure: 4.4, create: 5.4, load: 2.6, 'holo-owl': 0.05, 'holo-fox': 0.7, 'holo-frog': 0.05, 'holo-cat': 0.05, 'holo-tiger': 3.2, 'holo-parrot': 0.05, 'holo-lion': 0.05, 'holo-octopus': 3.25, 'holo-panda': 0.05, 'block-tiger': 3.1, 'block-panda': 1, 'led-tiger': 2.5, 'led-panda': 1 }

/** One loader. Set `kind` and it lets go of the old picture before it takes up the new one. */
export type Orb = { kind: Kind; hand: { x: number; y: number } | null; /** sends a ring through the beads from here */ tap(x: number, y: number): void; /** seconds to hold back before the next change */ wait: number; remove(): void }
type Live = Orb & { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tube: Tube; wall: Wall; shown: Kind; on: number; t: number; tx: number; ty: number; vx: number; vy: number; /** the finger as the beads feel it: x, y, strength */ feel: [number, number, number]; /** the last tap: x, y, age */ ring: [number, number, number]; px: number; sx: number; sy: number; seen: boolean; stale: boolean }

/** One WebGL context draws every loader and hands each its picture, because a browser only allows about sixteen of them. */
class Stage {
  private box = document.createElement('canvas'); private gl: WebGL2RenderingContext | null; private live = new Set<Live>(); private raf = 0; private moved = true; private last = 0
  private cloud!: Pass; private lamps!: Pass; private beads!: Pass; private holo!: Pass; private walls!: Pass; private wallTex!: WebGLTexture; private faces = new Map<Head, WebGLTexture>(); private lampTex!: WebGLTexture; private landTex!: WebGLTexture
  private eyes = new IntersectionObserver((all) => { for (const e of all) for (const o of this.live) if (o.el === e.target) o.seen = e.isIntersecting; this.wake() })
  private sizes = new ResizeObserver(() => { for (const o of this.live) this.fit(o); this.wake() })
  constructor() {
    this.box.width = this.box.height = 1
    this.gl = this.box.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' }); this.ready()
    this.box.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(this.raf); this.raf = 0 }); this.box.addEventListener('webglcontextrestored', () => { this.ready(); this.wake() })
    calm.addEventListener('change', () => { for (const o of this.live) o.stale = true; this.wake() })
  }
  private ready() {
    const gl = this.gl; if (!gl) return
    this.cloud = pass(gl, cloudVert, cloudFrag); this.lamps = pass(gl, tubeVert, tubeFrag); this.beads = pass(gl, beadVert, beadFrag); this.holo = pass(gl, holoVert, holoFrag); this.walls = pass(gl, tubeVert, wallFrag); this.faces.clear(); gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.SCISSOR_TEST)
    const tex = (w: number, h: number, inner: number, format: number, data: Uint8Array | null, wrap: number) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, gl.UNSIGNED_BYTE, data); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t }
    const bits = atob(LAND); this.landTex = tex(128, 64, gl.R8, gl.RED, Uint8Array.from({ length: 8192 }, (_, i) => (bits.charCodeAt(i >> 3) & (128 >> (i & 7)) ? 255 : 0)), gl.REPEAT)
    this.lampTex = tex(Tube.SIZE, Tube.SIZE, gl.RGBA8, gl.RGBA, null, gl.CLAMP_TO_EDGE); this.wallTex = tex(Tube.SIZE * 3, Tube.SIZE, gl.RGBA8, gl.RGBA, null, gl.CLAMP_TO_EDGE)
  }
  add(el: HTMLCanvasElement, kind: Kind, delay = 0): Orb {
    const o: Live = { el, ctx: el.getContext('2d')!, tube: new Tube(), wall: new Wall(), kind, shown: kind, on: 0, wait: delay, t: Math.random() * 0.6 + 0.4, tx: 0, ty: 0, vx: 0, vy: 0, feel: [0, 0, 0], ring: [0, 0, 9], tap: (x, y) => { o.ring = [x, y, 0] }, px: 0, sx: 0, sy: 0, seen: true, stale: true, hand: null, remove: () => { this.live.delete(o); this.moved = true; this.eyes.unobserve(el); this.sizes.unobserve(el) } }
    this.live.add(o); this.fit(o); this.eyes.observe(el); this.sizes.observe(el); this.wake(); return o
  }
  private fit(o: Live) { const px = Math.round(o.el.clientWidth * Math.min(devicePixelRatio || 1, 3)); if (px && px !== o.px) { o.px = o.el.width = o.el.height = px; o.stale = this.moved = true } }
  wake() { if (!this.raf && this.gl && !this.gl.isContextLost()) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame) } }
  private frame = (now: number) => { this.raf = 0; const dt = clamp((now - this.last) / 1000, 0, 0.05); this.last = now; if (this.step(dt)) this.raf = requestAnimationFrame(this.frame) }

  /** Moves everything on by `dt` seconds and draws it. Returns whether there is more to come. */
  step(dt: number) {
    let more = false; const drawn: Live[] = []; this.sheet()
    for (const o of this.live) {
      if (!o.seen || !o.px) continue
      const still = calm.matches, leaving = o.kind !== o.shown
      if (still) { if (leaving || o.on < 1) { o.shown = o.kind; o.on = 1; o.stale = true } if (!o.stale) continue; o.t = STILL[o.shown] ?? 1; for (let i = 0; i < 20; i++) this.light(o, 0.1); this.draw(o); drawn.push(o); o.stale = false; continue }
      more = true; const held = o.wait > 0; if (held) { o.wait -= dt; if (!o.on) continue }
      if (leaving && !held) { o.on -= dt / 0.45; if (o.on <= 0) { o.on = 0; o.shown = o.kind; o.t = 0.4; o.tube = new Tube(); o.wall = new Wall() } } else if (!leaving) o.on = Math.min(1, o.on + dt / 0.95)
      o.t += dt
      // The planet leans towards the pointer on a soft spring.
      const gx = o.hand ? clamp(o.hand.x, -1, 1) * 0.5 : 0, gy = o.hand ? clamp(o.hand.y, -1, 1) * 0.4 : 0; for (let n = 0; n < 2; n++) { const h = dt / 2; o.vx += ((gx - o.tx) * 42 - o.vx * 11) * h; o.vy += ((gy - o.ty) * 42 - o.vy * 11) * h; o.tx += o.vx * h; o.ty += o.vy * h }
      const f = o.feel, soft = 1 - Math.exp(-dt / 0.09); if (o.hand) { if (f[2] < 0.02) { f[0] = o.hand.x; f[1] = o.hand.y } f[0] += (o.hand.x - f[0]) * soft; f[1] += (o.hand.y - f[1]) * soft } f[2] += ((o.hand ? 1 : 0) - f[2]) * soft * 0.7; o.ring[2] += dt
      this.light(o, dt); this.draw(o); drawn.push(o)
    }
    // Copied out only once everything is drawn: the browser then takes one picture of the sheet instead of one per loader.
    for (const o of drawn) { o.ctx.clearRect(0, 0, o.px, o.px); o.ctx.drawImage(this.box, o.sx, o.sy, o.px, o.px, 0, 0, o.px, o.px) }
    return more
  }
  /** Heads are drawn and pressed the first time they are asked for. */
  private face(kind: Head) {
    const gl = this.gl!, had = this.faces.get(kind); if (had) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, had); return }
    const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); const d = sculpt(kind)
    for (let i = 0; i < FACE * FACE * 3; i++) { const a = d[i * 4 + 3] / 255; for (let n = 0; n < 3; n++) d[i * 4 + n] *= a } // so the empty space round a head never darkens its edge
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, FACE, FACE, SHEETS, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, f, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, w, gl.CLAMP_TO_EDGE)
    this.faces.set(kind, t)
  }
  /** Gives every loader its own place on one sheet, in rows, tallest first. */
  private sheet() {
    if (!this.moved) return; this.moved = false
    const all = [...this.live].sort((a, b) => b.px - a.px), wide = Math.max(1, all[0]?.px ?? 1, Math.min(4096, Math.ceil(Math.sqrt(all.reduce((n, o) => n + o.px * o.px, 0)) / 64) * 64 + (all[0]?.px ?? 0))); let x = 0, y = 0, row = 0
    for (const o of all) { if (x + o.px > wide) { x = 0; y += row; row = 0 } o.sx = x; o.sy = y; x += o.px; row = Math.max(row, o.px) }
    if (this.box.width !== wide || this.box.height !== Math.max(1, y + row)) { this.box.width = wide; this.box.height = Math.max(1, y + row) }
  }
  private light(o: Live, dt: number) { if (isTile(o.shown)) o.wall.step(o.shown, o.t, dt, o.on, o.hand ? { x: o.hand.x * SIDE / 2, y: o.hand.y * SIDE / 2 } : null, o.ring); if (isAnimal(o.shown)) o.tube.step(o.shown, o.t, dt, o.on, o.hand ? { x: o.hand.x * SIDE / 2, y: o.hand.y * SIDE / 2 } : null) }
  private draw(o: Live) {
    const gl = this.gl!, { px, shown } = o, disc = px / SPAN, up = this.box.height - o.sy - px; gl.viewport(o.sx, up, px, px); gl.scissor(o.sx, up, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    if (isAnimal(shown)) { const { id, at } = this.lamps; gl.useProgram(id); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, this.lampTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, Tube.SIZE, Tube.SIZE, gl.RGBA, gl.UNSIGNED_BYTE, o.tube.bytes); gl.uniform1f(at('uSpan'), SPAN); gl.uniform1f(at('uCell'), disc / SIDE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    else if (isTile(shown)) { const { id, at } = this.walls; gl.useProgram(id); gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, this.wallTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, Tube.SIZE * 3, Tube.SIZE, gl.RGBA, gl.UNSIGNED_BYTE, o.wall.bytes); gl.uniform1f(at('uSpan'), SPAN); gl.uniform1f(at('uCell'), disc / SIDE); gl.uniform1i(at('uLed'), shown.startsWith('led') ? 1 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    else if (isBead(shown)) {
      const { id, at } = this.beads, n = count(disc), f = o.feel, r = o.ring; gl.useProgram(id); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform1i(at('uKind'), BEADS.indexOf(shown)); gl.uniform1f(at('uN'), n); gl.uniform1f(at('uT'), o.t); gl.uniform1f(at('uOn'), o.on); gl.uniform1f(at('uDisc'), disc); gl.uniform1f(at('uSpan'), SPAN); gl.uniform3f(at('uHand'), f[0], -f[1], f[2]); gl.uniform3f(at('uTap'), r[0], -r[1], r[2])
      for (const halo of [1, 0]) { gl.uniform1f(at('uHalo'), halo); gl.drawArrays(gl.POINTS, 0, n) }
    } else if (isHead(shown)) {
      const { id, at } = this.holo, n = across(disc), r = o.ring; gl.useProgram(id); this.face(shown); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform1i(at('uKind'), HEADS.indexOf(shown)); gl.uniform1f(at('uT'), o.t); gl.uniform1f(at('uOn'), o.on); gl.uniform1f(at('uDisc'), disc); gl.uniform1f(at('uSpan'), SPAN); gl.uniform1f(at('uAcross'), n); gl.uniform2f(at('uTilt'), o.tx, o.ty); gl.uniform3f(at('uTap'), r[0], -r[1], r[2])
      // First the head as a solid shadow in the depth buffer only, so nothing behind shows between its LEDs.
      for (const p of [0, 1, 2]) { gl.depthMask(p === 0); gl.colorMask(p > 0, p > 0, p > 0, p > 0); gl.uniform1i(at('uPass'), p); gl.drawArrays(gl.POINTS, 0, leds(n)) } gl.depthMask(true); gl.disable(gl.DEPTH_TEST)
    } else {
      const { id, at } = this.cloud, n = Math.round(clamp(disc * disc * 0.105, 900, 9000)); gl.useProgram(id); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindTexture(gl.TEXTURE_2D, this.landTex)
      gl.uniform1i(at('uKind'), PLANETS.indexOf(shown as Planet)); gl.uniform1f(at('uN'), n); gl.uniform1f(at('uT'), o.t); gl.uniform1f(at('uOn'), o.on); gl.uniform1f(at('uDot'), Math.max(2, disc * 0.0094)); gl.uniform1f(at('uSpan'), SPAN); gl.uniform2f(at('uTilt'), o.tx, o.ty); gl.drawArrays(gl.POINTS, 0, n)
    }
  }
}
type Pass = { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }
function pass(gl: WebGL2RenderingContext, vert: string, frag: string): Pass {
  const id = gl.createProgram()!; for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(id, s) }
  gl.linkProgram(id); const known = new Map<string, WebGLUniformLocation | null>(); return { id, at: (n) => { if (!known.has(n)) known.set(n, gl.getUniformLocation(id, n)); return known.get(n)! } }
}
export const isAnimal = (k: Kind): k is Animal => (ANIMALS as readonly string[]).includes(k)
export const isBead = (k: Kind): k is Bead => (BEADS as readonly string[]).includes(k)
export const isHead = (k: Kind): k is Head => (HEADS as readonly string[]).includes(k)
export const isTile = (k: Kind): k is Tile => (BLOCKS as readonly string[]).includes(k) || (LEDS as readonly string[]).includes(k)
let stage: Stage | null = null
export const theStage = () => (stage ??= new Stage())
if (import.meta.env.DEV) Object.assign(window, { orbs: theStage })
