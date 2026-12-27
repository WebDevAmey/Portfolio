import { H as BH, W as BW } from './shaders'
/** One WebGL context draws every button and hands each picture to that button's own canvas. */
export type Ink = (c: CanvasRenderingContext2D, layer: 'before' | 'after' | 'mark') => void
export type Pose = { t: number; h: number; m: [number, number]; time: number; /** Extra numbers for a picture that needs more than one. */ q?: number[] }
let gl: WebGL2RenderingContext | null | undefined
const get = () => { if (gl === undefined) { gl = document.createElement('canvas').getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (gl) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0) } } return gl }
const VERT = '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}'
export function material(frag: string, ink: Ink, W = BW, H = BH, S = 6) {
  const g = get(); if (!g) return null
  const sh = (k: number, s: string) => { const x = g.createShader(k)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); return x }
  const p = g.createProgram()!; g.attachShader(p, sh(g.VERTEX_SHADER, VERT)); g.attachShader(p, sh(g.FRAGMENT_SHADER, frag)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null
  const uq = g.getUniformLocation(p, 'Q'), u = Object.fromEntries(['uD', 't', 'h', 'm', 'time'].map((n) => [n, g.getUniformLocation(p, n)])), tex = g.createTexture()
  const write = () => {
    const k = document.createElement('canvas'), c = k.getContext('2d')!; k.width = W * S; k.height = H * S; c.fillStyle = '#000'; c.fillRect(0, 0, k.width, k.height); c.globalCompositeOperation = 'lighter'
    for (const [layer, col] of [['before', '#f00'], ['after', '#0f0'], ['mark', '#00f']] as const) { c.setTransform(S, 0, 0, S, (W * S) / 2, (H * S) / 2); c.fillStyle = c.strokeStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; ink(c, layer) }
    g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, k); g.generateMipmap(g.TEXTURE_2D)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
  }
  write()
  return { write, draw(to: HTMLCanvasElement, q: Pose) {
    const d = Math.min(6, Math.max(2, devicePixelRatio)), w = Math.round(W * d), h = Math.round(H * d), cv = g.canvas as HTMLCanvasElement
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } if (to.width !== w || to.height !== h) { to.width = w; to.height = h }
    g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(p); g.bindTexture(g.TEXTURE_2D, tex)
    g.uniform1f(u.uD, d); g.uniform1f(u.t, q.t); g.uniform1f(u.h, q.h); g.uniform2f(u.m, q.m[0], q.m[1]); g.uniform1f(u.time, q.time); if (uq && q.q) g.uniform1fv(uq, q.q); g.drawArrays(g.TRIANGLES, 0, 3)
    const c = to.getContext('2d')!; c.clearRect(0, 0, w, h); c.drawImage(cv, 0, 0)
  } }
}
