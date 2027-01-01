import { fs, vs } from './shader'
import type { World } from './world'
export type Look = { t: number; x: number; y: number }
export function createStage(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!ctx) return null
  const gl = ctx, p = gl.createProgram(), sh = [vs, fs].map((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s }); gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (gl.isContextLost()) return null; throw Error(sh.map((s) => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(p)) }
  gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); const u = Object.fromEntries(['uRes', 'uLook', 'uUnit', 'uT', 'uNight', 'uS', 'uWob', 'uPress', 'uFar'].map((n) => [n, gl.getUniformLocation(p, n)])); let unit = 1, far = 9
  return {
    size(w: number, h: number, un: number, dpr: number) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); unit = un * dpr; far = Math.hypot(w / 2 / un, h / 2 / un) * 1.15 + 0.6 },
    draw(w: World, l: Look) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uLook, l.x, l.y); gl.uniform1f(u.uUnit, unit); gl.uniform1f(u.uT, l.t); gl.uniform1f(u.uNight, w.night ? 1 : 0)
      gl.uniform1f(u.uS, w.s); gl.uniform1f(u.uWob, w.wob); gl.uniform1f(u.uPress, w.pressed); gl.uniform1f(u.uFar, far); gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
