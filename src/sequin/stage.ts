import { ARM, HALL, type Cloth, type Knob } from './cloth'
import * as S from './shader'
type Look = { lx: number; ly: number; tx: number; ty: number; t: number }
type Mesh = { vao: WebGLVertexArrayObject; count: number }
const UNI = ['uView', 'uTilt', 'uShear', 'uHalf', 'uCast', 'uNight', 'uKnob', 'uTurn', 'uSink', 'uT', 'uR', 'uLight', 'uMap', 'uThread'] as const
const MAP = 2048

/** Lathe, tube and disc: every mesh here is one grid of points wrapped round. */
function grid(a: number, b: number, at: (u: number, v: number) => number[]) {
  const pts: number[] = [], idx: number[] = []
  for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) pts.push(...at(i / a, j / b))
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const p = i * (b + 1) + j, q = p + b + 1; idx.push(p, q, p + 1, p + 1, q, q + 1) }
  return { pts: new Float32Array(pts), idx: new Uint16Array(idx) }
}
export function createStage(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!ctx) return null
  const gl = ctx
  const build = (src: { vs: string; fs: string }) => {
    const p = gl.createProgram(), sh = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((t, i) => { const s = gl.createShader(t)!; gl.shaderSource(s, i ? src.fs : src.vs); gl.compileShader(s); gl.attachShader(p, s); return s })
    gl.linkProgram(p); return { p, sh, at: {} as Record<(typeof UNI)[number], WebGLUniformLocation | null> }
  }
  const prog = { sequin: build(S.sequin), shape: build(S.shape), flare: build(S.flare), floor: build(S.floor), cord: build(S.cord), knob: build(S.knob) }
  for (const [k, g] of Object.entries(prog)) {
    if (!gl.getProgramParameter(g.p, gl.LINK_STATUS)) { if (gl.isContextLost()) return null; throw Error(`${k}: ${g.sh.map((s) => gl.getShaderInfoLog(s)).join('')}${gl.getProgramInfoLog(g.p)}`) }
    for (const n of UNI) g.at[n] = gl.getUniformLocation(g.p, n)
  }
  const buffer = (data: AllowSharedBufferSource, type: number = gl.ARRAY_BUFFER) => { const b = gl.createBuffer()!; gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b }
  const mesh = (g: { pts: Float32Array<ArrayBuffer>; idx: Uint16Array<ArrayBuffer> }, sizes: number[]): Mesh => {
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao); buffer(g.pts); let off = 0; const all = sizes.reduce((a, b) => a + b, 0) * 4
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, all, off); off += n * 4 })
    buffer(g.idx, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { vao, count: g.idx.length }
  }
  const T = Math.PI * 2
  const disc = mesh(grid(1, 28, (u, v) => [u * Math.cos(v * T), u * Math.sin(v * T)]), [2]), square = mesh(grid(1, 1, (u, v) => [u * 2 - 1, v * 2 - 1]), [2])
  const planes = mesh((() => { const a = grid(1, 1, (u, v) => [u * 2 - 1, v * 2 - 1, 0]), b = grid(1, 1, (u, v) => [u * 2 - 1, v * 2 - 1, 1]); return { pts: new Float32Array([...a.pts, ...b.pts]), idx: new Uint16Array([...a.idx, ...[...b.idx].map((i) => i + 4)]) } })(), [3])
  // around the slot: straight, half circle, straight, half circle
  const len = 4 * ARM + T * HALL, round = (s: number) => {
    let d = s * len; if (d < 2 * ARM) return [ARM - d, HALL, 0, 1]; d -= 2 * ARM
    if (d < Math.PI * HALL) { const a = Math.PI / 2 + d / HALL; return [-ARM + Math.cos(a) * HALL, Math.sin(a) * HALL, Math.cos(a), Math.sin(a)] } d -= Math.PI * HALL
    if (d < 2 * ARM) return [-ARM + d, -HALL, 0, -1]; d -= 2 * ARM
    const a = -Math.PI / 2 + d / HALL; return [ARM + Math.cos(a) * HALL, Math.sin(a) * HALL, Math.cos(a), Math.sin(a)]
  }
  const turns = Math.round(len * 6) / 6
  const rope = mesh(grid(260, 14, (u, v) => { const [x, y, nx, ny] = round(u), a = v * T, c = Math.cos(a), s = Math.sin(a), R = 0.092; return [x + nx * c * R, y + ny * c * R, 0.05 + s * R, nx * c, ny * c, s, u * turns, a] }), [3, 3, 2])
  // the medal's outline, from the middle of one face round the edge to the middle of the other
  const edge: number[][] = [[0, .085], [.3, .085], [.6, .085], [.86, .085], [.885, .085], [.9, .1], [.93, .118], [.96, .112], [.985, .08], [1, .035]], full = [...edge, ...edge.map(([r, z]) => [r, -z]).reverse()]
  const medal = mesh(grid(full.length - 1, 96, (u, v) => {
    const i = Math.round(u * (full.length - 1)), [r, z] = full[i], a = full[Math.max(0, i - 1)], b = full[Math.min(full.length - 1, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = -(b[1] - a[1]) / h, nz = (b[0] - a[0]) / h, c = Math.cos(v * T), s = Math.sin(v * T)
    return [r * c, r * s, z, nr * c, nr * s, nz]
  }), [3, 3])
  const loop = mesh(grid(40, 10, (u, v) => { const a = u * T, b = v * T, r = 0.026, c = Math.cos(a), s = Math.sin(a), nx = c, ny = s; return [0.12 + c * 0.17 + nx * Math.cos(b) * r, s * 0.062 + ny * Math.cos(b) * r, Math.sin(b) * r, nx * Math.cos(b), ny * Math.cos(b), Math.sin(b)] }), [3, 3])

  const still = buffer(new Float32Array(1)), moving = buffer(new Float32Array(1)); let count = 0
  for (const m of [disc, square]) {
    gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, still)
    for (const [i, n, o] of [[1, 2, 0], [2, 4, 8]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(i, 1) }
    gl.bindBuffer(gl.ARRAY_BUFFER, moving); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1)
  }
  gl.bindVertexArray(null)
  const texture = (size: number) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t }
  const map = texture(MAP), none = texture(1), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
  let vx = 1, vy = 1
  return {
    /** `unit` is how many CSS pixels one unit of the scene takes. */
    size(w: number, h: number, unit: number, dpr: number) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); vx = (2 * unit) / w; vy = (2 * unit) / h },
    sew(c: Cloth) { count = c.n; const d = new Float32Array(count * 6); for (let i = 0; i < count; i++) { d[i * 6] = c.x[i]; d[i * 6 + 1] = c.y[i]; d.set(c.rnd.subarray(i * 4, i * 4 + 4), i * 6 + 2) } gl.bindBuffer(gl.ARRAY_BUFFER, still); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW) },
    draw(c: Cloth, k: Knob, l: Look) {
      gl.bindBuffer(gl.ARRAY_BUFFER, moving); gl.bufferData(gl.ARRAY_BUFFER, c.at as Float32Array<ArrayBuffer>, gl.DYNAMIC_DRAW)
      const hx = 1 / vx + 0.8, hy = 1 / vy + 0.8
      const use = (g: (typeof prog)[keyof typeof prog], cast: number) => {
        gl.useProgram(g.p); const a = g.at
        gl.uniform2f(a.uView, vx, vy); gl.uniform2f(a.uTilt, l.tx, l.ty); gl.uniform2f(a.uShear, l.lx / 7, l.ly / 7); gl.uniform2f(a.uHalf, hx, hy); gl.uniform1f(a.uCast, cast); gl.uniform1f(a.uNight, c.night)
        gl.uniform1f(a.uKnob, k.at); gl.uniform1f(a.uTurn, k.turn); gl.uniform1f(a.uSink, k.sink); gl.uniform1f(a.uT, l.t); gl.uniform1f(a.uR, c.r); gl.uniform3f(a.uLight, l.lx, l.ly, 5.5); gl.uniform1i(a.uMap, 0); return a
      }
      const put = (m: Mesh, n = 0) => { gl.bindVertexArray(m.vao); if (n) gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0, n); else gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0) }
      for (const cast of [1, 0]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, cast ? fb : null); gl.bindTexture(gl.TEXTURE_2D, cast ? none : map); gl.viewport(0, 0, cast ? MAP : canvas.width, cast ? MAP : canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        const a = use(prog.knob, cast); gl.uniform1f(a.uThread, 0); put(medal); gl.uniform1f(a.uThread, 1); put(loop)
        use(prog.cord, cast); put(rope); gl.colorMask(false, false, false, false); use(prog.shape, cast); put(disc, count); gl.colorMask(true, true, true, true)
        if (!cast) { gl.depthFunc(gl.EQUAL); use(prog.sequin, 0); put(disc, count); gl.depthFunc(gl.LEQUAL); use(prog.floor, 0); put(planes) }
      }
      use(prog.flare, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); put(square, count); gl.depthMask(true); gl.disable(gl.BLEND)
    },
  }
}
