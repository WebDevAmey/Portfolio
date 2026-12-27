import { COUNT, cut, RAYS, spread, whole, type Cell, type XY } from './cells'
import { BLUR, FLAT, FRAG, VERT } from './shaders'
import { SLAB, type Swarm } from './sim'
import { HALF_H, HALF_W, paint } from './wing'
export const ROOM = { w: 760, h: 620 }
/** half the wingspan of the big butterfly, in px */
const SPAN = 166
let shared: ReturnType<typeof build> | null = null
function build() {
  const wing = paint(), hw = SPAN * HALF_W, hh = SPAN * HALF_H
  const slabAt = spread(SLAB.w, SLAB.h, () => true, 11), markAt = spread(hw, hh, (x, y) => wing.solid(x / SPAN, y / SPAN), 5, true)
  const byX = (a: XY, b: XY) => a[0] - b[0]; slabAt.sort(byX); markAt.sort(byX) // left stays left
  // outline of a small butterfly: the furthest bit of wing along each ray, plus its neighbours'
  const reach = Array.from({ length: RAYS }, (_, k) => { const a = (k / RAYS) * Math.PI * 2; let r = 1.3; while (r > 0.05 && !wing.solid(Math.cos(a) * r, Math.sin(a) * r)) r -= 0.01; return r })
  const fly = reach.map((r, k): XY => { const a = (k / RAYS) * Math.PI * 2, R = Math.max(r, reach[(k + 1) % RAYS], reach[(k + RAYS - 1) % RAYS]) + 0.03; return [Math.cos(a) * R, Math.sin(a) * R] })
  // cells on the rim reach into empty air; pull them in to the last bit of wing, or they stretch when they lift
  const mark = cut(markAt, hw, hh); for (const { c, ring } of mark) {
    const keep = ring.map(([x, y]) => { let k = 1; while (k > 0.05 && !wing.solid((c[0] + x * k) / SPAN, (c[1] + y * k) / SPAN)) k -= 0.02; return k < 1 ? Math.min(1, k + 2.5 / Math.hypot(x, y)) : 1 })
    const reach = ring.map((p, i) => Math.hypot(...p) * keep[i])
    ring.forEach((p, i) => { const R = Math.hypot(...p), far = Math.max(...[-1, 0, 1].map((d) => reach[(i + d + RAYS) % RAYS])); if (far < R) ring[i] = [(p[0] / R) * far, (p[1] / R) * far] })
  }
  // cells run a little past the slab, so its rounded edge can bulge
  return { wing: wing.image, fly, slabAt, markAt, slab: [...cut(slabAt, SLAB.w + 8, SLAB.h + 8), whole(SLAB.w + 8, SLAB.h + 8)], mark: [...mark, whole(hw, hh)] }
}
export const parts = () => (shared ??= build())

export function scene(canvas: HTMLCanvasElement, label: string) {
  const g = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!g) return null
  const { wing, fly, slab, mark } = parts()
  const program = (v: string, f: string) => {
    const p = g.createProgram()!
    for (const [k, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]] as const) { const x = g.createShader(k)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); g.attachShader(p, x); g.deleteShader(x) }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.error(g.getProgramInfoLog(p)); return null }
    const at: Record<string, WebGLUniformLocation | null> = {}; return { p, u: (n: string) => (n in at ? at[n] : (at[n] = g.getUniformLocation(p, n))) }
  }
  const chip = program(VERT, FRAG), blur = program(FLAT, BLUR); if (!chip || !blur) return null
  const data: number[] = [], put = (s: Cell, m: Cell, k: number, flat: boolean) => data.push(...s.ring[k], ...m.ring[k], ...fly[k], flat ? 0 : 1)
  for (let i = 0; i <= COUNT; i++) for (let k = 0; k < RAYS; k++) { data.push(0, 0, 0, 0, 0, 0, 0); put(slab[i], mark[i], k, i === COUNT); put(slab[i], mark[i], (k + 1) % RAYS, i === COUNT) }
  const mesh = g.createVertexArray(); g.bindVertexArray(mesh); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW)
  for (const [i, n, off] of [[0, 2, 0], [1, 2, 8], [2, 2, 16], [3, 1, 24]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 28, off) }
  const sheet = g.createVertexArray(); g.bindVertexArray(sheet); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)

  const picture = (t: WebGLTexture, src: HTMLCanvasElement) => {
    g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); g.generateMipmap(g.TEXTURE_2D)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
  }
  const wingTex = g.createTexture()!, wordTex = g.createTexture()!; picture(wingTex, wing)
  const write = () => {
    const S = 5, k = document.createElement('canvas'); k.width = SLAB.w * 2 * S; k.height = SLAB.h * 2 * S
    const c = k.getContext('2d')!; c.scale(S, S); c.font = "650 27px 'Mona Sans Variable', system-ui, sans-serif"; c.letterSpacing = '-.4px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(label, SLAB.w, SLAB.h - 1); picture(wordTex, k)
  }
  write()
  // shadows are drawn small, then blurred
  const soft = [0, 1].map(() => ({ t: g.createTexture()!, f: g.createFramebuffer()! })); let dpr = 0, sw = 0, sh = 0
  const size = () => {
    const d = Math.min(5, Math.max(1.5, devicePixelRatio)); if (d === dpr) return; dpr = d
    canvas.width = Math.round(ROOM.w * d); canvas.height = Math.round(ROOM.h * d); sw = ROOM.w; sh = ROOM.h
    for (const { t, f } of soft) { g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, sw, sh, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0) }
  }
  let over = 0
  return {
    write,
    draw(s: Swarm, fade = 1) {
      size(); over += ((s.over ? 1 : 0) - over) * 0.14; if (Math.abs((s.over ? 1 : 0) - over) < 0.002) over = s.over ? 1 : 0
      const { u } = chip; g.useProgram(chip.p); g.bindVertexArray(mesh); g.enable(g.BLEND)
      g.uniform2f(u('uRoom'), ROOM.w / 2, ROOM.h / 2); g.uniform2f(u('uHalf'), HALF_W, HALF_H); g.uniform2f(u('uSpan'), SPAN, SPAN); g.uniform2f(u('uMouse'), s.sx, s.sy)
      g.uniform1f(u('uFold'), s.fold); g.uniform1f(u('uThud'), s.thud); g.uniform1f(u('uPress'), s.press); g.uniform1f(u('uGlint'), s.glint); g.uniform1f(u('uOver'), over); g.uniform1f(u('uFade'), fade)
      g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, wordTex); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, wingTex); g.uniform1i(u('uWing'), 0); g.uniform1i(u('uWord'), 1)
      const one = (i: number) => {
        const c = s.chips[i], [a, b] = [slab[i].c, mark[i].c]
        g.uniform2f(u('uSlabC'), a[0], a[1]); g.uniform2f(u('uMarkC'), b[0], b[1]); g.uniform4f(u('uAt'), c.x, c.y, c.z, c.a); g.uniform4f(u('uHow'), c.m, c.crack, c.flap, c.home); g.uniform1f(u('uGlow'), c.glow); g.drawArrays(g.TRIANGLES, i * RAYS * 3, RAYS * 3)
      }
      const intact = s.whole, glow = intact ? s.chips.reduce((n, c) => n + c.glow, 0) / COUNT : 0
      const order = s.chips.map((_, i) => i).sort((a, b) => (s.chips[a].mode === 'home' ? -1e3 : s.chips[a].z) - (s.chips[b].mode === 'home' ? -1e3 : s.chips[b].z))
      const all = (only?: (i: number) => boolean) => {
        if (intact) { g.uniform2f(u('uSlabC'), 0, 0); g.uniform2f(u('uMarkC'), 0, 0); g.uniform4f(u('uAt'), 0, 0, s.target ? 9 : 5, 0); g.uniform4f(u('uHow'), 0, 0, 0, s.target); g.uniform1f(u('uGlow'), glow); g.drawArrays(g.TRIANGLES, COUNT * RAYS * 3, RAYS * 3) }
        else for (const i of order) if (!only || only(i)) one(i)
      }
      g.uniform1i(u('uPass'), 0); g.bindFramebuffer(g.FRAMEBUFFER, soft[0].f); g.viewport(0, 0, sw, sh); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.blendEquation(g.MAX); g.blendFunc(g.ONE, g.ONE); all(); g.blendEquation(g.FUNC_ADD)
      g.useProgram(blur.p); g.bindVertexArray(sheet); g.disable(g.BLEND); g.uniform1i(blur.u('uTex'), 0)
      g.bindFramebuffer(g.FRAMEBUFFER, soft[1].f); g.bindTexture(g.TEXTURE_2D, soft[0].t); g.uniform2f(blur.u('uStep'), 0.95 / sw, 0); g.uniform1f(blur.u('uInk'), 0); g.drawArrays(g.TRIANGLES, 0, 3)
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height); g.clear(g.COLOR_BUFFER_BIT); g.bindTexture(g.TEXTURE_2D, soft[1].t); g.uniform2f(blur.u('uStep'), 0, 0.95 / sh); g.uniform1f(blur.u('uInk'), 0.36); g.drawArrays(g.TRIANGLES, 0, 3)
      g.useProgram(chip.p); g.bindVertexArray(mesh); g.bindTexture(g.TEXTURE_2D, wingTex); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
      g.uniform1i(u('uPass'), 1); all((i) => s.chips[i].m < 0.99); g.uniform1i(u('uPass'), 2); all()
    },
    free() { g.deleteProgram(chip.p); g.deleteProgram(blur.p); g.deleteTexture(wingTex); g.deleteTexture(wordTex); soft.forEach(({ t, f }) => { g.deleteTexture(t); g.deleteFramebuffer(f) }) },
  }
}
