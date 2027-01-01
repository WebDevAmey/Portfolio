/** One WebGL context draws every button and hands each picture to that button's own canvas. If the browser takes the context away, everything is built again when it returns. */
export type Page = (c: CanvasRenderingContext2D) => void
export type Look = { frag: string; w: number; h: number; /** Moves the picture right, for things that only leave on that side. */ ox?: number; /** Printed colours. */ art: Page; /** Three separate stencils: red, green and blue. */ mask: [Page?, Page?, Page?]; /** Rendered objects. */ sprites: string[]; sharp?: number }
type M = { build(): void }
let gl: WebGL2RenderingContext | null | undefined; const all = new Set<M>(), again = new Set<() => void>()
const VERT = '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}'
const setup = (g: WebGL2RenderingContext) => { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true) }
const get = () => {
  if (gl === undefined) { const cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (gl) { setup(gl); cv.addEventListener('webglcontextlost', (e) => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { setup(gl!); all.forEach((m) => m.build()); again.forEach((f) => f()) }) } }
  return gl
}
const pics = new Map<string, Promise<HTMLImageElement>>()
export const pic = (n: string) => { let p = pics.get(n); if (!p) { const i = new Image(); i.src = `/slide/${n}.webp`; p = i.decode().then(() => i); p.catch(() => pics.delete(n)); pics.set(n, p) } return p }
export type Material = Awaited<ReturnType<typeof material>>
export async function material(look: Look, redraw: () => void) {
  const g = get(); if (!g) return null; const { w: W, h: H, sharp: S = 4 } = look
  const [imgs] = await Promise.all([Promise.all(look.sprites.map(pic)), document.fonts.load("650 27px 'Mona Sans Variable'")])
  const page = (f: (c: CanvasRenderingContext2D) => void) => { const k = document.createElement('canvas'); k.width = W * S; k.height = H * S; f(k.getContext('2d')!); return k }
  const frame = (c: CanvasRenderingContext2D) => { c.setTransform(S, 0, 0, S, (W * S) / 2, (H * S) / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = c.lineJoin = 'round' }
  const art = page((c) => { frame(c); look.art(c) }), mask = page((c) => { c.fillStyle = '#000'; c.fillRect(0, 0, W * S, H * S); c.globalCompositeOperation = 'lighter'; look.mask.forEach((f, i) => { if (!f) return; c.save(); frame(c); c.fillStyle = c.strokeStyle = ['#f00', '#0f0', '#00f'][i]; f(c); c.restore() }) })
  let p: WebGLProgram | null, u: Record<string, WebGLUniformLocation | null> = {}, tex: (WebGLTexture | null)[] = [], ok = false
  const m = {
    build() {
      ok = false; if (g.isContextLost()) return; const sh = (k: number, s: string) => { const x = g.createShader(k)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); return x }
      p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, look.frag)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return
      u = Object.fromEntries(['uD', 'time', 'Q', 'uArt', 'uMask', 'uA', 'uB', 'uC'].map((n) => [n, g.getUniformLocation(p!, n)]))
      tex = [art, mask, ...imgs].map((im) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t }); ok = true
    },
    get ok() { return ok && !g.isContextLost() },
    draw(to: HTMLCanvasElement, time: number, q: number[]) {
      if (!m.ok) return false; const d = Math.min(3, Math.max(2, devicePixelRatio)), w = Math.round(W * d), h = Math.round(H * d), cv = g.canvas as HTMLCanvasElement
      if (cv.width < w || cv.height < h) { cv.width = Math.max(cv.width, w); cv.height = Math.max(cv.height, h) } if (to.width !== w || to.height !== h) { to.width = w; to.height = h }
      g.viewport(0, 0, w, h); g.enable(g.SCISSOR_TEST); g.scissor(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(p); tex.forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t) }); ['uArt', 'uMask', 'uA', 'uB', 'uC'].forEach((n, i) => g.uniform1i(u[n], i)); g.activeTexture(g.TEXTURE0)
      g.uniform1f(u.uD, d); g.uniform1f(u.time, time); g.uniform1fv(u.Q, q); g.drawArrays(g.TRIANGLES, 0, 3); const c = to.getContext('2d')!; c.globalCompositeOperation = 'copy'; c.drawImage(cv, 0, cv.height - h, w, h, 0, 0, w, h); return true
    },
    free() { all.delete(m); again.delete(redraw); if (!g.isContextLost()) { tex.forEach((t) => g.deleteTexture(t)); g.deleteProgram(p) } ok = false },
  }
  m.build(); all.add(m); again.add(redraw); return m
}
/** For tests: take the context away and give it back. */
export const drop = () => { const x = get()?.getExtension('WEBGL_lose_context'); x?.loseContext(); setTimeout(() => x?.restoreContext(), 300) }
