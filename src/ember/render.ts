import { FRAG, GLYPHS } from './shader'
export type Layout = { w: number; h: number; tube: [number, number, number, number]; key: [number, number, number]; big: [number, number, number]; small: [number, number, number]; etch: { t: string; x: number; y: number; size: number; align?: CanvasTextAlign }[]; ticks: [number, number] }
const etchRow = (x0: number, x1: number, y: number) => [0, 25, 50, 75, 100].map((n) => ({ t: String(n), x: x0 + ((x1 - x0) * n) / 100, y, size: 13, align: 'center' as const }))
/** Everything is measured from the block's top left, in units that scale with the screen. */
export const wide: Layout = { w: 680, h: 344, tube: [40, 640, 220, 42], key: [606, 88, 34], big: [44, 92, 96], small: [378, 121, 38], etch: [{ t: 'min left', x: 450, y: 140, size: 18 }, ...etchRow(58, 622, 312)], ticks: [276, 292] }
export const narrow: Layout = { w: 360, h: 400, tube: [24, 336, 262, 38], key: [306, 76, 30], big: [28, 76, 78], small: [28, 171, 32], etch: [{ t: 'min left', x: 90, y: 187, size: 16 }, ...etchRow(40, 320, 356)], ticks: [312, 328] }
const FONT = (size: number, w = 560) => `${w} ${size}px 'Mona Sans Variable', sans-serif`
/** The percent sign is wider than its cell, so it is drawn smaller there and enlarged again on the metal. */
export const PCT = 0.74
const VERT = '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}'
export function renderer(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!g) return null
  const p = g.createProgram()!
  for (const [k, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const) { const x = g.createShader(k)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) { console.error(g.getShaderInfoLog(x)); return null } g.attachShader(p, x) }
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null
  g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
  const at = new Map<string, WebGLUniformLocation | null>(), u = (n: string) => { if (!at.has(n)) at.set(n, g.getUniformLocation(p, n)); return at.get(n)! }
  const tex = [g.createTexture(), g.createTexture()]
  const upload = (i: number, k: HTMLCanvasElement) => {
    g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, tex[i]); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, k); g.generateMipmap(g.TEXTURE_2D)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
  }
  const paper = (w: number, h: number) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const c = k.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; return [k, c] as const }
  g.uniform1i(u('digits'), 0); g.uniform1i(u('etch'), 1)
  return {
    /** Redraws type. Call again once the font has loaded or the size changes. */
    type(l: Layout, scale: number) {
      const cap = 128, [k, c] = paper(cap * 11, Math.round(cap * 1.3))
      c.font = FONT(100, 600); const real = c.measureText('H').actualBoundingBoxAscent; c.font = FONT((100 * cap) / real, 600)
      c.textAlign = 'center'; for (let i = 0; i < 10; i++) c.fillText(String(i), (i + 0.5) * cap, cap * 1.15)
      const adv = (c.measureText('0').width / cap) * 1.02
      c.font = FONT((100 * cap * PCT) / real, 600); c.fillText('%', 10.5 * cap, cap * 1.15); upload(0, k)
      const [e, d] = paper(Math.round(l.w * scale), Math.round(l.h * scale)); d.scale(e.width / l.w, e.height / l.h)
      for (const t of l.etch) { d.font = FONT(t.size); d.textAlign = t.align ?? 'left'; d.fillText(t.t, t.x, t.y) }
      const a = l.tube[0] + 18, b = l.tube[1] - 18
      for (let i = 0; i <= 40; i++) { const big = i % 10 === 0; d.globalAlpha = big ? 1 : 0.55; d.fillRect(a + ((b - a) * i) / 40 - 0.55, l.ticks[0], 1.1, big ? 10 : 6) }
      upload(1, e); return adv
    },
    set(n: string, ...v: number[]) { (g as unknown as Record<string, (l: WebGLUniformLocation, ...v: number[]) => void>)[`uniform${v.length}f`](u(n), ...v) },
    glyphs(a: Float32Array, b: Float32Array) { g.uniform4fv(u('A'), a); g.uniform3fv(u('B'), b) },
    draw() { g.viewport(0, 0, canvas.width, canvas.height); g.drawArrays(g.TRIANGLES, 0, 3) },
    count: GLYPHS,
  }
}
