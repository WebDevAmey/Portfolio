import { BACK, COPY, GLASS, MAX, VERT } from './shader'
import type { Blob_, Fx, Ripple } from './kit'
export type Sheet = { x: number; y: number; w: number; h: number; id: string; hull: Blob_[]; tops: Blob_[]; melt: number; meltTops: number; fx: Fx; lamp: [number, number, number]; ripple: Ripple; show: number }
type Prog = { p: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }
/** One canvas behind the page: the backdrop, then every panel, then every control on top of its panel. */
export class Painter {
  private gl: WebGL2RenderingContext; private back: Prog; private copy: Prog; private glass: Prog
  private tex = new Map<string, WebGLTexture>(); private a: { f: WebGLFramebuffer; t: WebGLTexture }; private b: { f: WebGLFramebuffer; t: WebGLTexture }
  private W = 1; private H = 1; private data = new Float32Array(MAX * 12); private job: WebGLSync | null = null
  /** True while the graphics chip is still on the last picture; queueing another would make the glass trail the finger. */
  get busy() { const { gl } = this; if (!this.job) return false; if (gl.clientWaitSync(this.job, 0, 0) === gl.TIMEOUT_EXPIRED) return true; gl.deleteSync(this.job); this.job = null; return false }
  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: import.meta.env.DEV, powerPreference: 'high-performance' }); if (!gl) throw Error('no webgl2'); this.gl = gl
    const part = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(s) ?? 'shader'); return s }
    const make = (src: string, names: string): Prog => { const p = gl.createProgram(); gl.attachShader(p, part(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, part(gl.FRAGMENT_SHADER, src)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'link'); return { p, at: Object.fromEntries(names.split(' ').map((n) => [n, gl.getUniformLocation(p, n)])) } }
    this.back = make(BACK, 'RES T'); this.copy = make(COPY, 'RES SRC'); this.glass = make(GLASS, 'RES O S T TOP SHOW K G N RIP LVL JET DENT BEAM WET LAMP MOOD INKS SRC INK FINE')
    const buf = () => ({ f: gl.createFramebuffer()!, t: this.texture() }); this.a = buf(); this.b = buf()
    gl.useProgram(this.glass.p); gl.uniform1i(this.glass.at.SRC, 0); gl.uniform1i(this.glass.at.INK, 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }
  private texture() { const { gl } = this, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t }
  /** The backdrop is soft, so a sharp screen gets it at half size. */
  private half = 1
  size(w: number, h: number, dpr: number) {
    const { gl } = this; this.half = dpr > 1.4 ? 2 : 1; this.W = this.canvas.width = w; this.H = this.canvas.height = h
    for (const [{ f, t }, k] of [[this.a, this.half], [this.b, 1]] as const) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, Math.ceil(w / k), Math.ceil(h / k), 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0) }
    gl.bindTexture(gl.TEXTURE_2D, this.a.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }
  /** Uploads a widget's drawing: what lies in the glass above, what sits on its controls below. */
  ink(id: string, src: HTMLCanvasElement) { const { gl } = this; let t = this.tex.get(id); gl.activeTexture(gl.TEXTURE1); if (!t) this.tex.set(id, (t = this.texture())); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.activeTexture(gl.TEXTURE0) }
  /** `s` is canvas pixels per widget unit; sheets are placed in canvas pixels. */
  draw(sheets: Sheet[], s: number, time: number) {
    const { gl, W, H } = this, blit = (t: WebGLTexture) => { gl.useProgram(this.copy.p); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform2f(this.copy.at.RES, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.a.f); const bw = Math.ceil(W / this.half), bh = Math.ceil(H / this.half); gl.viewport(0, 0, bw, bh); gl.useProgram(this.back.p); gl.uniform2f(this.back.at.RES, bw, bh); gl.uniform1f(this.back.at.T, time); gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindTexture(gl.TEXTURE_2D, this.a.t); gl.generateMipmap(gl.TEXTURE_2D); gl.viewport(0, 0, W, H)
    for (const top of [0, 1]) {
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, top ? null : this.b.f); const src = top ? this.b.t : this.a.t; blit(src)
      const { p, at } = this.glass; gl.useProgram(p); gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.uniform2f(at.RES, W, H); gl.uniform1f(at.S, s); gl.uniform1f(at.T, time); gl.uniform1f(at.TOP, top); gl.uniform1f(at.FINE, this.half - 1)
      for (const w of sheets) {
        const list = top ? w.tops : w.hull; if (!list.length) continue
        // Only the part of the screen this glass and its shadow can reach.
        const g = list.filter((b) => b.w.x > 1), m = 46, l_ = Math.min(...g.map((b) => b.x.x - b.w.x / 2)) - m, r_ = Math.max(...g.map((b) => b.x.x + b.w.x / 2)) + m, t = Math.min(...g.map((b) => b.y.x - b.h.x / 2)) - m, u = Math.max(...g.map((b) => b.y.x + b.h.x / 2)) + m
        gl.scissor(Math.floor(w.x + l_ * s), Math.floor(H - w.y - u * s), Math.ceil((r_ - l_) * s) + 1, Math.ceil((u - t) * s) + 1)
        this.data.fill(0); list.forEach((b, i) => b.write(this.data, i * 12, !!top))
        gl.uniform2f(at.O, w.x, w.y); gl.uniform1f(at.SHOW, w.show); gl.uniform1f(at.K, top ? w.meltTops : w.melt); gl.uniform4fv(at.G, this.data); gl.uniform1i(at.N, list.length)
        const r = w.ripple, f = w.fx; gl.uniform4f(at.RIP, r.x, r.y, r.t, r.a); gl.uniform4fv(at.LVL, f.level); gl.uniform4fv(at.JET, f.jet); gl.uniform4fv(at.DENT, f.dent); gl.uniform4fv(at.BEAM, f.beam); gl.uniform3fv(at.WET, f.wet); gl.uniform2fv(at.MOOD, f.mood); gl.uniform3fv(at.LAMP, w.lamp); gl.uniform2f(at.INKS, w.w, w.h)
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.get(w.id)!); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
    }
    if (this.job) gl.deleteSync(this.job); this.job = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush()
  }
}
