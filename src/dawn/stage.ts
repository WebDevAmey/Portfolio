import * as S from './shaders'
import { ARM, clamp, ease, FLASH, HALL, type World } from './world'

type Src = { vs: string; fs: string }
type Prog = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }
const SPARKS = 7200, FALLING = 2200, LEVELS = 6
/** Which texture unit holds what. */
const UNIT = { uN: 0, uSky: 1, uHaze: 2, uGrain: 3, uAges: 4, uTex: 5, uBloom: 6 }

function dice(a: number) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
/** The light the front of the bar gives off, by progress. */
const GLOW: [number, number[]][] = [[0, [1.6, 1.4, 1.2]], [0.06, [1.7, 1.0, 0.5]], [0.2, [1.3, 0.7, 0.4]], [0.35, [0.7, 0.75, 1.1]], [0.5, [0.8, 0.75, 0.9]], [0.62, [1.6, 1.0, 0.5]], [0.74, [1.3, 0.45, 0.16]], [0.86, [0.4, 0.4, 0.5]], [1, [0.35, 0.5, 0.75]]]
function glow(s: number) { let i = 0; while (i < GLOW.length - 2 && s > GLOW[i + 1][0]) i++; const [a, x] = GLOW[i], [b, y] = GLOW[i + 1], t = clamp((s - a) / (b - a)); return x.map((v, j) => v + (y[j] - v) * t) }

export type Stage = NonNullable<ReturnType<typeof createStage>>
export function createStage(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' })!
  if (!gl) return null
  const deep = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
  const make = (src: Src) => {
    const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, src.vs], [gl.FRAGMENT_SHADER, src.fs]].map(([type, text]) => {
      const s = gl.createShader(type as number)!; gl.shaderSource(s, text as string); gl.compileShader(s); gl.attachShader(p, s); return s
    })
    gl.linkProgram(p)
    return { p, shaders }
  }
  const { down, up, film, wall, spark, fall, body, flare, sky, haze, grain, ages } = S
  // start them all before asking about any, so the browser can compile them side by side
  const raw = Object.entries({ down, up, film, wall, spark, fall, body, flare, sky, haze, grain, ages }).map(([name, src]) => [name, make(src)] as const)
  const prog = Object.fromEntries(raw.map(([name, { p, shaders }]) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(`${name}: ${shaders.map((s) => gl.getShaderInfoLog(s)).join('')}${gl.getProgramInfoLog(p)}`)
    const seen = new Map<string, WebGLUniformLocation | null>(), u = (n: string) => { if (!seen.has(n)) seen.set(n, gl.getUniformLocation(p, n)); return seen.get(n)! }
    gl.useProgram(p); for (const [n, i] of Object.entries(UNIT)) gl.uniform1i(u(n), i)
    return [name, { p, u }]
  })) as Record<'down' | 'up' | 'film' | 'wall' | 'spark' | 'fall' | 'body' | 'flare' | 'sky' | 'haze' | 'grain' | 'ages', Prog>

  const random = dice(29), noise = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, noise)
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, 64, 64, 64, 0, gl.RED, gl.FLOAT, Float32Array.from({ length: 64 ** 3 }, random))
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

  const empty = gl.createVertexArray(), vao = gl.createVertexArray()
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: SPARKS * 4 }, random), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1)

  const target = (w: number, h: number, unit: number, kind: 'light' | 'plain' = 'light', mips = false): Target => {
    const tex = gl.createTexture(), fbo = gl.createFramebuffer(), half = kind === 'light' && deep; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h))
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, half ? gl.RGBA16F : gl.RGBA8, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { tex, fbo, w, h }
  }
  const show = (unit: number, t: Target) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex) }
  let kept: Target[] = [], scene: Target, chain: Target[] = [], vx = 5, vy = 3, px = 0.01, n = 0

  return {
    /** Size on the page, how many css pixels one unit takes, and the sharpness. Paints the still textures. */
    size(w: number, h: number, unit: number, dpr: number) {
      const W = Math.round(w * dpr), Hh = Math.round(h * dpr)
      if (scene && W === scene.w && Hh === scene.h) return
      canvas.width = W; canvas.height = Hh; vx = w / 2 / unit; vy = h / 2 / unit; px = 0.75 / (unit * dpr)
      for (const t of kept) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo) }
      gl.disable(gl.BLEND); gl.bindVertexArray(empty)
      const paint = (g: Prog, t: Target, hw: number, hh: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h); gl.useProgram(g.p)
        gl.uniform4f(g.u('uView'), hw, hh, px, 0); gl.uniform2f(g.u('uSharp'), dpr, unit); gl.drawArrays(gl.TRIANGLES, 0, 3); return t
      }
      const slotW = ARM + HALL, across = 2 * slotW * unit * dpr
      const agesT = paint(prog.ages, target(across, across * HALL / slotW, UNIT.uAges, 'light', true), slotW, HALL)
      show(UNIT.uAges, agesT); gl.generateMipmap(gl.TEXTURE_2D)
      const skyT = paint(prog.sky, target(W, Hh, UNIT.uSky), vx, vy), hazeT = paint(prog.haze, target(W / 2, Hh / 2, UNIT.uHaze), vx, vy), grainT = paint(prog.grain, target(W, Hh, UNIT.uGrain, 'plain'), vx, vy)
      scene = target(W, Hh, UNIT.uTex); chain = Array.from({ length: LEVELS }, (_, i) => target(W / 2 ** (i + 1), Hh / 2 ** (i + 1), UNIT.uTex))
      kept = [agesT, skyT, hazeT, grainT, scene, ...chain]
      show(UNIT.uAges, agesT); show(UNIT.uSky, skyT); show(UNIT.uHaze, hazeT); show(UNIT.uGrain, grainT)
    },
    draw(w: World) {
      if (!scene) return
      const [x, y, z, s] = w.turn, far = vx + 0.05 * vy * vy, line = w.still ? -1e3 : -far - 1 + w.sweep * (2 * far + 6)
      const after = w.still ? 9 : Math.max(0, w.bang - FLASH), rise = after > 0 ? 1 - Math.exp(-after * 26) : 0
      const use = (g: Prog) => {
        const { u } = g; gl.useProgram(g.p)
        gl.uniform4f(u('uView'), vx, vy, px, w.t % 3600); gl.uniform4f(u('uHead'), w.px, w.radius * (w.still ? 1 : ease(after * 3)), w.disc, w.s)
        gl.uniform4f(u('uLight'), line, w.glint, 0, w.still ? w.sweep : 0)
        gl.uniform4f(u('uBang'), after, ease(w.bang / FLASH), rise * (Math.exp(-after * 4) * 3.2 + Math.exp(-after * 1.1) * 0.2), w.still ? 0 : 1)
        gl.uniform3fv(u('uGlow'), glow(w.s))
        // the turn, transposed: from the screen to the ground of the planet
        gl.uniformMatrix3fv(u('uTurn'), false, [1 - 2 * (y * y + z * z), 2 * (x * y - s * z), 2 * (x * z + s * y), 2 * (x * y + s * z), 1 - 2 * (x * x + z * z), 2 * (y * z - s * x), 2 * (x * z - s * y), 2 * (y * z + s * x), 1 - 2 * (x * x + y * y)])
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo); gl.viewport(0, 0, scene.w, scene.h); gl.disable(gl.BLEND)
      use(prog.wall); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      if (w.s > 0) { use(prog.fall); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, FALLING) }
      if (after > 0) { use(prog.body); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      if (!w.still && after > 0 && after < 4.2) { use(prog.spark); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, SPARKS) }
      gl.bindVertexArray(empty)
      if (!w.still && after < 1.6) { use(prog.flare); gl.uniform1f(prog.flare.u('uKind'), 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      if (w.glint > 0.001) { use(prog.flare); gl.uniform1f(prog.flare.u('uKind'), 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      // bloom: shrink step by step, then add the steps back up
      const pass = (g: Prog, from: Target, to: Target | null, a: number, b: number, c: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null); gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height)
        gl.useProgram(g.p); show(UNIT.uTex, from); gl.uniform3f(g.u('uTexel'), a, b, c); gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.disable(gl.BLEND)
      for (let i = 0; i < LEVELS; i++) { const from = i ? chain[i - 1] : scene; pass(prog.down, from, chain[i], 1 / from.w, 1 / from.h, i ? 0 : 1) }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      for (let i = LEVELS - 1; i > 0; i--) pass(prog.up, chain[i], chain[i - 1], 1 / chain[i].w, 1 / chain[i].h, 0.85)
      gl.disable(gl.BLEND); show(UNIT.uBloom, chain[0]); n = (n + 1) % 64
      pass(prog.film, scene, null, 0.24, w.still ? 0 : n * 7.3, 0)
    },
  }
}
/** Pixels per unit, so the slot sits well in the page. */
export const unitFor = (w: number, h: number) => Math.max(12, Math.min((w * (w < 640 ? 0.86 : 0.64)) / (2 * (ARM + HALL)), h / 5, 190))
