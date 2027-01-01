// Draws a scene of soft things on whatever page it sits on. One canvas, no libraries.
import { cross, dot, norm, pick, type Q, type V3, NONE } from './maths'
import { pill, STRIDE, Tube, type Mesh } from './shapes'
import { BUBBLE, FS, LINE, PAGE_FS, PAGE_VS, PLAIN, SKIES, SUNS, TILES, VS, WAX } from './shaders'

export type Look = { m?: number; c?: V3; fur?: number; seed?: number; more?: [number, number, number, number]; s?: V3 | number }
type Shape = { vao: WebGLVertexArrayObject; vbo: WebGLBuffer; rows: WebGLBuffer; data: Float32Array; n: number; furry: number; size: number; live?: Tube }
const ROW = 20, MOST = 480, W = 4.1 // numbers per copy; half the width the shadow maps cover
const PILL = pill()
/** `page` is the colour of the page, in linear light, for reflections. `shade` is the colour of a shadow on it. */
export type View = { wide: number; high: number; mid: V3; tilt: number; page: V3; shade: V3; sea?: boolean }
type M4 = Float32Array

function ortho(d: V3, mid: V3, w: number, h: number, z: number): M4 {
  const r = norm(cross([0.02, 1, 0.01], d)), u = cross(d, r)
  const m = new Float32Array(16)
  ;[r, u, d].forEach((a, i) => { const k = [1 / w, 1 / h, -1 / z][i]; for (let j = 0; j < 3; j++) m[j * 4 + i] = a[j] * k; m[12 + i] = -dot(a, mid) * k })
  m[15] = 1; return m
}
export class Stage {
  canvas = document.createElement('canvas')
  gl: WebGL2RenderingContext
  dents = new Float32Array(32); bumps = new Float32Array(32); rings = new Float32Array(48)
  tones = new Float32Array(12); scribble: [number, number, number, number] = [0, 0.1, 3, 0.36]; ghost: [number, number] = [0, 0]; time = 0; chop = 0; private turn = 0; private first = true
  private shapes = new Map<object, Shape>(); private main: WebGLProgram; private page: WebGLProgram
  private at = new Map<string, WebGLUniformLocation | null>()
  private depth: WebGLTexture; private depthTo: WebGLFramebuffer; private soft: WebGLTexture; private softTo: WebGLFramebuffer; private noise: WebGLTexture
  private quad: WebGLVertexArrayObject; private tile = [1024, 620]
  private lights: Float32Array; private dirs: Float32Array; private vp: M4 = new Float32Array(16); private eye: V3 = [0, 0, 0]
  private dentCount = 0; private ringCount = 0
  constructor(public view: View) {
    const gl = this.canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('no webgl2')
    this.gl = gl
    this.main = this.program(VS, FS); this.page = this.program(PAGE_VS, PAGE_FS)
    // the light: a soft sun over your left shoulder, and the sky from five sides
    const sun = norm([-0.58, -0.44, 0.92]), r = norm(cross([0, 1, 0], sun)), u = cross(sun, r), dirs: V3[] = []
    for (let i = 0; i < SUNS; i++) { const a = i * 2.4, k = 0.13 * Math.sqrt((i + 0.5) / SUNS) * (i ? 1 : 0.2); dirs.push(norm([0, 1, 2].map((j) => sun[j] + (r[j] * Math.cos(a) + u[j] * Math.sin(a)) * k) as V3)) }
    for (let i = 0; i < SKIES; i++) { const q = Math.sqrt(((i + 0.5) / SKIES) * 0.86), a = i * 2.4 + 0.8; dirs.push([q * Math.cos(a), q * Math.sin(a), Math.sqrt(1 - q * q)]) }
    this.dirs = new Float32Array(dirs.flat()); this.lights = new Float32Array(dirs.length * 16)
    dirs.forEach((d, i) => this.lights.set(ortho(d, [view.mid[0], 0.1, 0.6], W + 0.3, 2.35, 7), i * 16))
    const small = gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096; if (small) this.tile = [680, 412]
    this.depth = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.tile[0] * TILES, this.tile[1] * TILES)
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    this.depthTo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthTo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0); gl.drawBuffers([gl.NONE])
    this.soft = gl.createTexture()!; this.softTo = gl.createFramebuffer()!
    this.noise = this.cloud()
    this.quad = gl.createVertexArray()!; gl.bindVertexArray(this.quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null)
    this.look()
  }
  private program(vs: string, fs: string) {
    const gl = this.gl, p = gl.createProgram()!, made = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t as number)!; gl.shaderSource(h, s as string); gl.compileShader(h); gl.attachShader(p, h); return h })
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(made.map((h) => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(p))
    return p
  }
  private u(p: WebGLProgram, name: string) { const k = (p === this.main ? 'm' : 'p') + name; if (!this.at.has(k)) this.at.set(k, this.gl.getUniformLocation(p, name)); return this.at.get(k)! }
  /** A cube of noise that repeats: soft lumps, strands, streaks, grain. */
  private cloud() {
    const N = 48, C = 12, out = new Uint8Array(N ** 3 * 4), pts = Array.from({ length: C ** 3 }, (_, i) => [pick(i * 3 + 1), pick(i * 3 + 2), pick(i * 3 + 3)]), wrap = (x: number, m: number) => ((x % m) + m) % m
    const value = (x: number, y: number, z: number, c: number, s: number) => { const g = (a: number, b: number, d: number) => pick(wrap(a, c) + wrap(b, c) * c + wrap(d, c) * c * c + s), i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = (t: number) => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), w = e(z - k); let t = 0; for (let q = 0; q < 8; q++) t += g(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)) * (q & 1 ? u : 1 - u) * (q & 2 ? v : 1 - v) * (q & 4 ? w : 1 - w); return t }
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = (z * N * N + y * N + x) * 4, a = (x / N) * C, b = (y / N) * C, c = (z / N) * C, i = Math.floor(a), j = Math.floor(b), k = Math.floor(c); let best = 9
      for (let q = 0; q < 27; q++) { const e = i + (q % 3) - 1, f = j + (Math.floor(q / 3) % 3) - 1, g = k + Math.floor(q / 9) - 1, p = pts[wrap(e, C) + wrap(f, C) * C + wrap(g, C) * C * C]; const d = (e + p[0] - a) ** 2 + (f + p[1] - b) ** 2 + (g + p[2] - c) ** 2; if (d < best) best = d }
      out[o] = 255 * (0.65 * value(x / N * 6, y / N * 6, z / N * 6, 6, 9) + 0.35 * value(a, b, c, 12, 77)); out[o + 1] = 255 * Math.max(0, 1 - best * 1.25); out[o + 2] = 255 * value((x / N) * 24, (y / N) * 24, (z / N) * 4, 24, 5); out[o + 3] = 255 * pick(x + y * N + z * N * N)
    }
    const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    return t
  }
  private look() {
    const { wide, high, mid, tilt } = this.view, D = 17, s = Math.sin(tilt), c = Math.cos(tilt), back: V3 = [0, -c, s], up: V3 = [0, s, c]; this.eye = [mid[0] + back[0] * D, mid[1] + back[1] * D, mid[2] + back[2] * D]
    const e = this.eye, near = D - 6, far = D + 7, X = (2 * D) / wide, Y = (2 * D) / high, m = this.vp, rows = [[1, 0, 0], up, back]
    // clip = projection * view, written out
    for (let j = 0; j < 3; j++) { m[j * 4] = rows[0][j] * X; m[j * 4 + 1] = rows[1][j] * Y; m[j * 4 + 2] = (rows[2][j] * -(far + near)) / (far - near); m[j * 4 + 3] = -rows[2][j] }
    const t = rows.map((r) => -dot(r as V3, e)); m[12] = t[0] * X; m[13] = t[1] * Y; m[14] = (t[2] * -(far + near)) / (far - near) - (2 * far * near) / (far - near); m[15] = -t[2]
  }
  /** Where a point in the scene lands on the element, 0 to 1. */
  place(p: V3): [number, number] { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [0.5 + (0.5 * (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12])) / w, 0.5 - (0.5 * (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13])) / w] }
  size(w: number, h: number) {
    if (this.canvas.width === w && this.canvas.height === h) return
    const gl = this.gl; this.canvas.width = w; this.canvas.height = h
    gl.bindTexture(gl.TEXTURE_2D, this.soft); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, Math.ceil(w / 5), Math.ceil(h / 5), 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.softTo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.soft, 0)
  }
  private shape(key: Mesh | Tube): Shape {
    let s = this.shapes.get(key); if (s) return s
    const gl = this.gl, mesh = key instanceof Tube ? key.mesh : key, vao = gl.createVertexArray()!, vbo = gl.createBuffer()!, rows = gl.createBuffer()!
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, mesh.v, key instanceof Tube ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW)
    let o = 0; [3, 3, 2, 3, 4].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o); o += n * 4 })
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.i, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, rows); gl.bufferData(gl.ARRAY_BUFFER, ROW * 4 * MOST, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, ROW * 4, i * 16); gl.vertexAttribDivisor(5 + i, 1) }
    gl.bindVertexArray(null)
    s = { vao, vbo, rows, data: new Float32Array(ROW * MOST), n: 0, furry: 0, size: mesh.i.length, live: key instanceof Tube ? key : undefined }; this.shapes.set(key, s); return s
  }
  begin() { for (const s of this.shapes.values()) { s.n = 0; s.furry = 0 } this.dents.fill(0); this.bumps.fill(0); this.rings.fill(0); this.dentCount = 0; this.ringCount = 0 }
  put(key: Mesh | Tube, p: V3 = [0, 0, 0], q: Q = NONE, l: Look = {}) {
    const s = this.shape(key); if (s.n >= MOST) return
    const z = l.s ?? 1, k: V3 = typeof z === 'number' ? [z, z, z] : z
    if (l.fur || l.m === WAX || l.m === BUBBLE) s.furry = 1
    s.data.set([...q, ...p, l.fur ?? 0, ...k, l.m ?? PLAIN, ...(l.c ?? [1, 1, 1]), l.seed ?? 0, ...(l.more ?? [0, 0, 0, 0])], s.n++ * ROW)
  }
  /** A line through points, thinner or thicker towards its end. */
  line(p: V3[], thick: number, c: V3, thin = thick) {
    const s = this.shape(PILL), last = p.length - 1
    for (let i = 0; i < last && s.n < MOST; i++) s.data.set([...p[i], thick + ((thin - thick) * i) / last, ...p[i + 1], 0, 1, 1, 1, LINE, ...c, 0, thick + ((thin - thick) * (i + 1)) / last, 0, 0, 0], s.n++ * ROW)
  }
  /** A ring on the water: `age` in seconds. With `hard` below 0, `age` is how wide the thing standing there is. */
  ring(x: number, y: number, age: number, hard: number) { if (this.ringCount < 12) this.rings.set([x, y, age, hard], this.ringCount++ * 4) }
  dent(x: number, y: number, r: number, deep: number) { if (this.dentCount < 8 && deep > 0) this.dents.set([x, y, r, deep], this.dentCount++ * 4) }
  /** `whole` redraws every light. Otherwise the soft ones take turns, half of them each time: they change slowly and nobody can tell. */
  draw(shells = 10, whole = false) {
    const gl = this.gl, m = this.main, { width: w, height: h } = this.canvas, all = [...this.shapes.values()].filter((s) => s.n)
    for (const s of all) { gl.bindBuffer(gl.ARRAY_BUFFER, s.rows); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data, 0, s.n * ROW); if (s.live) { gl.bindBuffer(gl.ARRAY_BUFFER, s.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.live.mesh.v) } }
    const every = (fur = false) => { for (const s of all) if (!fur || s.furry) { gl.bindVertexArray(s.vao); gl.drawElementsInstanced(gl.TRIANGLES, s.size, gl.UNSIGNED_INT, 0, s.n) } }
    for (const p of [this.page, m]) {
      gl.useProgram(p); gl.uniformMatrix4fv(this.u(p, 'uLights[0]'), false, this.lights); gl.uniform3fv(this.u(p, 'uDir[0]'), this.dirs); gl.uniform1i(this.u(p, 'uShadows'), 0); gl.uniform2f(this.u(p, 'uScreen'), w, h); gl.uniform3fv(this.u(p, 'uEye'), this.eye); gl.uniform1f(this.u(p, 'uShell'), 0)
    }
    gl.uniform1i(this.u(m, 'uNoise'), 1); gl.uniform4fv(this.u(m, 'uDents[0]'), this.dents); gl.uniform3fv(this.u(m, 'uTones[0]'), this.tones); gl.uniform4fv(this.u(m, 'uBumps[0]'), this.bumps); gl.uniform4fv(this.u(m, 'uDraw'), this.scribble); gl.uniform2fv(this.u(m, 'uGhost'), this.ghost); gl.uniform3fv(this.u(m, 'uPage'), this.view.page)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, this.noise); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null)
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
    // what each light can see
    const [tw, th] = this.tile; gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthTo); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 2); gl.uniform1i(this.u(m, 'uCasting'), 1); gl.uniform1f(this.u(m, 'uShell'), 0.35)
    this.turn ^= 1; const every_light = whole || this.first; this.first = false
    for (let i = 0; i < SUNS + SKIES; i++) { if (!every_light && i >= SUNS && i % 2 !== this.turn) continue; const box = [(i % TILES) * tw, Math.floor(i / TILES) * th, tw, th] as const; gl.viewport(...box); gl.scissor(...box); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(this.u(m, 'uVP'), false, this.lights.subarray(i * 16, i * 16 + 16)); every() }
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.POLYGON_OFFSET_FILL); gl.uniform1i(this.u(m, 'uCasting'), 0); gl.bindTexture(gl.TEXTURE_2D, this.depth)
    // the page's soft light, small, then the picture
    const [cx] = this.view.mid, floor = (first: boolean) => { gl.useProgram(this.page); gl.uniformMatrix4fv(this.u(this.page, 'uVP'), false, this.vp); gl.uniform4f(this.u(this.page, 'uArea'), cx - W - 1.5, -3.6, cx + W + 1.5, 5); gl.uniform1i(this.u(this.page, 'uSoft'), 2); gl.uniform1i(this.u(this.page, 'uFirst'), first ? 1 : 0); gl.uniform4fv(this.u(this.page, 'uRings[0]'), this.rings); gl.uniform3fv(this.u(this.page, 'uShade'), this.view.shade); gl.uniform1f(this.u(this.page, 'uSea'), this.view.sea ? 0.25 + this.chop : 0); gl.uniform1f(this.u(this.page, 'uTime'), this.time); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.softTo); gl.viewport(0, 0, Math.ceil(w / 5), Math.ceil(h / 5)); gl.clearColor(1, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); floor(true)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.soft); gl.activeTexture(gl.TEXTURE0)
    gl.enable(gl.DEPTH_TEST); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(m); gl.uniformMatrix4fv(this.u(m, 'uVP'), false, this.vp); gl.uniform1f(this.u(m, 'uShell'), 0); every(); floor(false)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(m)
    for (let k = 1; k <= shells; k++) { gl.uniform1f(this.u(m, 'uShell'), k / shells); every(true) }
    gl.bindVertexArray(null)
  }
  destroy() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.remove() }
}
