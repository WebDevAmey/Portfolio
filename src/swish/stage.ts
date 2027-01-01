import * as S from './shader'
import { ARM, BALL, clamp, COLS, HOOP, ROWS, SPEED, spread, type World } from './world'
const UNI = ['uView', 'uWave', 'uT', 'uBall', 'uHoop', 'uTip', 'uMoon', 'uGlow', 'uSide', 'uTurn', 'uSquash', 'uRip', 'uLip', 'uLamp', 'uFill'] as const
export type Look = { t: number; dots: [number, number][] }
export function createStage(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!ctx) return null
  const gl = ctx, build = (src: { vs: string; fs: string }) => {
    const p = gl.createProgram(), sh = [src.vs, src.fs].map((t, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!; gl.shaderSource(s, t); gl.compileShader(s); gl.attachShader(p, s); return s }); gl.linkProgram(p); return { p, sh, u: {} as Record<(typeof UNI)[number], WebGLUniformLocation | null> }
  }
  const prog = { wall: build(S.wall), line: build(S.line), rim: build(S.rim), ball: build(S.ball) }
  for (const [k, g] of Object.entries(prog)) { if (!gl.getProgramParameter(g.p, gl.LINK_STATUS)) { if (gl.isContextLost()) return null; throw Error(k + ': ' + g.sh.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(g.p)) } for (const n of UNI) g.u[n] = gl.getUniformLocation(g.p, n) }
  const empty = gl.createVertexArray(), vao = gl.createVertexArray(), buf = gl.createBuffer(), MAX = 900, data = new Float32Array(MAX * 8), rip = new Float32Array(16); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  const from = (first: number) => { for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, first * 32 + i * 16); gl.vertexAttribDivisor(i, 1) } }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); let vx = 5, vy = 4, mid = 1, px = 0.01
  return {
    size(w: number, h: number, unit: number, dpr: number, m: number) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); vx = w / 2 / unit; vy = h / 2 / unit; mid = m; px = 0.75 / (unit * dpr) },
    draw(w: World, l: Look) {
      let n = 0; const add = (ax: number, ay: number, bx: number, by: number, r: number, a: number, kind: number, shade: number) => { if (n < MAX) data.set([ax, ay, bx, by, r, a, kind, shade], n++ * 8) }
      const N = w.net, cords = (fn: (a: number, b: number) => void) => { for (let j = 1; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const k = (j * COLS + i) * 3; for (const q of j % 2 ? [i, (i + 1) % COLS] : [(i + COLS - 1) % COLS, i]) fn(((j - 1) * COLS + q) * 3, k) } }, sx = (k: number) => N[k], sy = (k: number) => N[k + 1] - N[k + 2] * 0.27
      const tie = (a: number, b: number, f: (k: number) => number) => f(a) + (f(b) - f(a)) * (a < COLS * 3 ? 0.13 : 0) // cords start just under the rim
      cords((a, b) => add(sx(a) + 0.28, sy(a) - 0.42, sx(b) + 0.28, sy(b) - 0.42, 0.036, 0.13, 1, 0)); const shade = n
      cords((a, b) => { if (N[a + 2] + N[b + 2] <= 0) add(tie(a, b, sx), tie(a, b, sy), sx(b), sy(b), 0.0165, 1, 0, 0) }); const back = n
      cords((a, b) => { if (N[a + 2] + N[b + 2] > 0) add(tie(a, b, sx), tie(a, b, sy), sx(b), sy(b), 0.0175, 1, 0, 1) }); const front = n
      const sure = clamp((Math.hypot(...w.pull) - 0.35) / 0.3, 0, 1) // a tiny pull shows no arc yet
      l.dots.forEach(([x, y], i) => { const k = 1 - i / (l.dots.length + 3); add(x, y, x, y, 0.017 + 0.02 * k, sure * (0.25 + 0.6 * k) * Math.min(1, (i + 0.4) / 2), 3, w.glow) }); const dots = n
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8)
      const e = w.turning, on = w.night ? 1 : 0, ox = w.source, go = clamp((e - 0.05) / 0.95, 0, 1), far = Math.hypot(Math.max(vx - ARM, 0), vy + Math.abs(mid)) + 0.3
      const R = e >= 1 ? 1e4 : 0.3 + far * spread(go), run = clamp(go / 0.5, 0, 1), end = ox - 2 * ox * run * run * (3 - 2 * run), lit = Math.min(1, e * 3), hx = w.hoop + w.kick[0], hy = HOOP + w.kick[1]; rip.fill(0)
      const m = clamp((e - 0.42) / 0.5, 0, 1), lamp = (on ? m * m * (3 - 2 * m) : 1) * (1 + 0.22 * w.glow) // the bars warm up once night has reached them
      const lip = e >= 1 ? 0 : Math.min(1, go * 7) * (1 - go) ** 0.6, f = Math.min(1, e / 0.17), fill = e >= 1 ? 2 : -1.25 + 2.5 * f * f * (3 - 2 * f) // the ball fills first
      w.ripples.forEach((r, i) => rip.set([r.x, r.y, r.t * SPEED, r.a * Math.min(1, r.t * 12) * Math.exp(-r.t * 3.2)], i * 4))
      const set = (g: (typeof prog)[keyof typeof prog]) => { gl.useProgram(g.p); const u = g.u; gl.uniform4f(u.uView, vx, vy, mid, px); gl.uniform4f(u.uWave, ox, end, R, on); gl.uniform1f(u.uLip, lip); gl.uniform1f(u.uLamp, lamp); gl.uniform2f(u.uFill, fill, on); gl.uniform4fv(u.uRip, rip); gl.uniform1f(u.uSquash, w.squash); gl.uniform1f(u.uT, l.t); gl.uniform4f(u.uBall, w.p[0], w.p[1], w.z, BALL); gl.uniform4f(u.uHoop, hx, hy, 0, 0); gl.uniform4f(u.uTip, w.tip[0], w.tip[1], w.home, 0); gl.uniform1f(u.uMoon, on ? lit : 1 - lit); gl.uniform1f(u.uGlow, w.glow); gl.uniformMatrix3fv(u.uTurn, false, w.turn) }
      const lines = (a: number, b: number) => { if (b <= a) return; set(prog.line); gl.bindVertexArray(vao); from(a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b - a) }, quad = (g: typeof prog.wall, side = 0) => { set(g); gl.uniform1f(g.u.uSide, side); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      gl.viewport(0, 0, canvas.width, canvas.height); set(prog.wall); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3)
      lines(0, shade); lines(shade, back); quad(prog.rim, -1); lines(front, dots)
      quad(prog.ball); lines(back, front); quad(prog.rim, 1)
    },
  }
}
