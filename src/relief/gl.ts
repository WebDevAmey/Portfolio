import { HEAD, SCENES, TAIL } from './shader'
export type Light = { night: number; bright: number; torch: number; x: number; y: number; ax: number; ay: number }
type Prog = { p: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }
/** One canvas under the whole panel. Each tile is drawn on its own, and only when something in it moved. */
export class Painter {
  private gl: WebGL2RenderingContext
  private progs: Record<string, Prog> = {}
  dpr = 1
  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
    if (!gl) throw Error('no webgl2')
    this.gl = gl; gl.enable(gl.SCISSOR_TEST)
    // Start every compile first, then collect them, so the browser can work on all of them at once.
    const jobs = Object.entries(SCENES).map(([id, s]) => {
      const make = (type: number, src: string) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); return sh }
      const p = gl.createProgram(), f = make(gl.FRAGMENT_SHADER, HEAD + `#define TOP (${s.top.toFixed(2)}+LEAP)\n` + s.u.map((n, i) => `#define ${n} u[${i}]\n`).join('') + s.src + TAIL)
      gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0,1);}')); gl.attachShader(p, f); gl.linkProgram(p)
      return { id, p, f }
    })
    for (const { id, p, f } of jobs) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(`${id}: ${gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p)}`)
      this.progs[id] = { p, at: Object.fromEntries(['C', 'HS', 'S', 'N', 'B', 'RISE', 'LEAP', 'PLATE', 'T', 'AIM', 'u'].map((n) => [n, gl.getUniformLocation(p, n)])) }
    }
  }
  size(w: number, h: number, dpr: number) { this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr) }
  /** x, y, w, h are CSS pixels from the canvas corner; `cell` is one grid unit. */
  draw(id: string, x: number, y: number, w: number, h: number, cell: number, rise: number, u: Float32Array, l: Light, leap = 0) {
    const { gl, dpr } = this, { p, at } = this.progs[id], H = this.canvas.height
    const x0 = Math.round(x * dpr), x1 = Math.round((x + w) * dpr), y0 = Math.round(H - (y + h) * dpr), y1 = Math.round(H - y * dpr)
    gl.viewport(0, 0, this.canvas.width, H); gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.useProgram(p)
    const cx = x + w / 2, cy = y + h / 2
    gl.uniform2f(at.C, cx * dpr, H - cy * dpr); gl.uniform2f(at.HS, w / cell / 2, h / cell / 2); gl.uniform1f(at.S, cell * dpr)
    gl.uniform1f(at.N, l.night); gl.uniform1f(at.B, l.bright); gl.uniform1f(at.RISE, rise); gl.uniform1f(at.LEAP, leap); gl.uniform1f(at.PLATE, id === 'floor' ? 0 : 1)
    gl.uniform4f(at.T, (l.x - cx) / cell, (cy - l.y) / cell, l.torch, 0); gl.uniform2f(at.AIM, l.ax, l.ay); if (at.u) gl.uniform1fv(at.u, u)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  /** The bare floor's colour, 0 to 255. */
  floor() { const px = new Uint8Array(4), { gl } = this; gl.readPixels(2, this.canvas.height - 3, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px }
  free() { this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
