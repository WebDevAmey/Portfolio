import { COUNT, RAYS, type Cell } from '../morpho/cells'
import { parts } from '../morpho/scene'
import { HALF_H, HALF_W } from '../morpho/wing'
import { BLUR, DUST_F, DUST_V, FLAT, FRAG, VERT } from './shaders'
import { axes, clamp, SLAB, type Flight, type V3 } from './sim'
/** half the wingspan of the big butterfly, in px */
const SPAN = 166
/** sharpness is capped for speed; the film camera raises it */
export const MAX_DPR = { v: 2 }
export function scene(canvas: HTMLCanvasElement, label: string) {
  const g = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!g) return null
  const { wing, fly, slab, mark } = parts()
  const program = (v: string, f: string) => {
    const p = g.createProgram()!
    for (const [k, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]] as const) { const x = g.createShader(k)!; g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); g.attachShader(p, x); g.deleteShader(x) }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.error(g.getProgramInfoLog(p)); return null }
    const at: Record<string, WebGLUniformLocation | null> = {}; return { p, u: (n: string) => (n in at ? at[n] : (at[n] = g.getUniformLocation(p, n))) }
  }
  const chip = program(VERT, FRAG), blur = program(FLAT, BLUR), specks = program(DUST_V, DUST_F); if (!chip || !blur || !specks) return null
  const data: number[] = [], put = (s: Cell, m: Cell, k: number, flat: boolean) => data.push(...s.ring[k], ...m.ring[k], ...fly[k], flat ? 0 : 1)
  for (let i = 0; i <= COUNT; i++) for (let k = 0; k < RAYS; k++) { data.push(0, 0, 0, 0, 0, 0, 0); put(slab[i], mark[i], k, i === COUNT); put(slab[i], mark[i], (k + 1) % RAYS, i === COUNT) }
  const mesh = g.createVertexArray(); g.bindVertexArray(mesh); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW)
  for (const [i, n, off] of [[0, 2, 0], [1, 2, 8], [2, 2, 16], [3, 1, 24]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 28, off) }
  const sheet = g.createVertexArray(); g.bindVertexArray(sheet); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)

  const cloud = g.createVertexArray(), bits = g.createBuffer(), room = new Float32Array(170 * 5); g.bindVertexArray(cloud); g.bindBuffer(g.ARRAY_BUFFER, bits); g.bufferData(g.ARRAY_BUFFER, room, g.DYNAMIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 20, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 1, g.FLOAT, false, 20, 16)

  const picture = (t: WebGLTexture, src: HTMLCanvasElement) => {
    g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); g.generateMipmap(g.TEXTURE_2D)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
  }
  const wingTex = g.createTexture()!, wordTex = g.createTexture()!; picture(wingTex, wing)
  const write = (label: string) => {
    const S = 5, k = document.createElement('canvas'); k.width = SLAB.w * 2 * S; k.height = SLAB.h * 2 * S
    const c = k.getContext('2d')!; c.scale(S, S); c.font = "650 27px 'Mona Sans Variable', system-ui, sans-serif"; c.letterSpacing = '-.4px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(label, SLAB.w, SLAB.h - 1); picture(wordTex, k)
  }
  write(label)
  // shadows are drawn small, then blurred
  const soft = [0, 1].map(() => ({ t: g.createTexture()!, f: g.createFramebuffer()! })); let dpr = 0, W = 0, H = 0, sw = 0, sh = 0
  const size = (w: number, h: number) => {
    const d = Math.min(MAX_DPR.v, Math.max(1.5, devicePixelRatio)); if (d === dpr && w === W && h === H) return; dpr = d; W = w; H = h
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); sw = Math.round(w); sh = Math.round(h)
    for (const { t, f } of soft) { g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, sw, sh, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0) }
  }
  let over = 0
  return {
    write,
    /** w, h: the canvas in px. ox, oy: the middle of the button, measured from the middle of the canvas. */
    draw(s: Flight, w: number, h: number, ox = 0, oy = 0, fade = 1) {
      size(w, h); const cam = [s.cam.x - ox / s.cam.zoom, s.cam.y - oy / s.cam.zoom, s.cam.zoom, s.cam.roll]; over += ((s.over ? 1 : 0) - over) * 0.14; if (Math.abs((s.over ? 1 : 0) - over) < 0.002) over = s.over ? 1 : 0
      const { u } = chip; g.useProgram(chip.p); g.bindVertexArray(mesh); g.enable(g.BLEND)
      g.uniform2f(u('uRoom'), w / 2, h / 2); g.uniform4f(u('uCam'), cam[0], cam[1], cam[2], cam[3]); g.uniform1f(u('uCharge'), s.charge); g.uniform2f(u('uHalf'), HALF_W, HALF_H); g.uniform2f(u('uSpan'), SPAN, SPAN); g.uniform2f(u('uMouse'), s.sx, s.sy)
      g.uniform1f(u('uFold'), s.fold); g.uniform1f(u('uThud'), s.thud); g.uniform1f(u('uPress'), s.press); g.uniform1f(u('uGlint'), s.glint); g.uniform1f(u('uOver'), over); g.uniform1f(u('uFade'), fade)
      g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, wordTex); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, wingTex); g.uniform1i(u('uWing'), 0); g.uniform1i(u('uWord'), 1)
      const place = (p: V3, f: V3, u3: V3, focus: number, haze = 0, size = 1) => { g.uniform1f(u('uScale'), size); const m = axes(f, u3); g.uniform3f(u('uAt'), p[0], p[1], p[2]); g.uniformMatrix3fv(u('uAxes'), false, m.flat()); g.uniform1f(u('uBlur'), clamp((p[2] - focus) / 1500, 0, 0.3)); g.uniform1f(u('uHaze'), haze) }
      const one = (i: number) => {
        const c = s.chips[i], [a, b] = [slab[i].c, mark[i].c]; place(c.p, c.f, c.u, c.m < 0.5 ? 900 : s.target === 3 ? 340 : 250, c.mode === 'orbit' ? clamp((200 - c.p[2]) / 150) * 0.62 * clamp((s.t - c.since - 1.1) / 0.8) : 0, c.s)
        g.uniform2f(u('uSlabC'), a[0], a[1]); g.uniform2f(u('uMarkC'), b[0], b[1]); g.uniform4f(u('uHow'), c.m, c.crack, c.flap, c.home); g.uniform1f(u('uGlow'), c.glow); g.drawArrays(g.TRIANGLES, i * RAYS * 3, RAYS * 3)
      }
      const intact = s.intact, kind = s.chips[0].home, glow = intact ? s.chips.reduce((n, c) => n + c.glow, 0) / COUNT : 0
      const order = s.chips.map((_, i) => i).sort((a, b) => (s.chips[a].mode === 'home' ? -1e3 : s.chips[a].p[2]) - (s.chips[b].mode === 'home' ? -1e3 : s.chips[b].p[2]))
      const all = (only?: (i: number) => boolean) => {
        if (intact) { place(s.body.p, s.body.f, s.body.u, 330, 0, s.body.s); g.uniform2f(u('uSlabC'), 0, 0); g.uniform2f(u('uMarkC'), 0, 0); g.uniform4f(u('uHow'), 0, 0, 0, kind); g.uniform1f(u('uGlow'), glow); g.drawArrays(g.TRIANGLES, COUNT * RAYS * 3, RAYS * 3) }
        else for (const i of order) if (!only || only(i)) one(i)
      }
      g.uniform1i(u('uPass'), 0); g.bindFramebuffer(g.FRAMEBUFFER, soft[0].f); g.viewport(0, 0, sw, sh); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.blendEquation(g.MAX); g.blendFunc(g.ONE, g.ONE); all(); g.blendEquation(g.FUNC_ADD)
      g.useProgram(blur.p); g.bindVertexArray(sheet); g.disable(g.BLEND); g.uniform1i(blur.u('uTex'), 0)
      g.bindFramebuffer(g.FRAMEBUFFER, soft[1].f); g.bindTexture(g.TEXTURE_2D, soft[0].t); g.uniform2f(blur.u('uStep'), 0.95 / sw, 0); g.uniform1f(blur.u('uInk'), 0); g.drawArrays(g.TRIANGLES, 0, 3)
      g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, canvas.width, canvas.height); g.clear(g.COLOR_BUFFER_BIT); g.bindTexture(g.TEXTURE_2D, soft[1].t); g.uniform2f(blur.u('uStep'), 0, 0.95 / sh); g.uniform1f(blur.u('uInk'), 0.36 * (s.garden.alive ? 1 - s.garden.plants[0].grow : 1)) /* no page behind it in the garden */; g.drawArrays(g.TRIANGLES, 0, 3)
      g.useProgram(chip.p); g.bindVertexArray(mesh); g.bindTexture(g.TEXTURE_2D, wingTex); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
      g.uniform1i(u('uPass'), 1); all((i) => s.chips[i].m < 0.99); g.uniform1i(u('uPass'), 2); all()
      if (s.dust.length) {
        s.dust.forEach((d, i) => room.set([...d.p, d.size, 1 - d.age / d.life + (d.gold ? 2 : 0)], i * 5)); g.useProgram(specks.p); g.bindVertexArray(cloud); g.bindBuffer(g.ARRAY_BUFFER, bits); g.bufferSubData(g.ARRAY_BUFFER, 0, room)
        g.uniform2f(specks.u('uRoom'), w / 2, h / 2); g.uniform4f(specks.u('uCam'), cam[0], cam[1], cam[2], cam[3]); g.uniform1f(specks.u('uDpr'), dpr); g.uniform1f(specks.u('uFade'), fade); g.drawArrays(g.POINTS, 0, s.dust.length)
      }
    },
    free() { g.deleteProgram(chip.p); g.deleteProgram(blur.p); g.deleteProgram(specks.p); g.deleteTexture(wingTex); g.deleteTexture(wordTex); soft.forEach(({ t, f }) => { g.deleteTexture(t); g.deleteFramebuffer(f) }) },
  }
}
