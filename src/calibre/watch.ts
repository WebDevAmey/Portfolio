import { FRAG, VERT } from './shader'
import { light } from './time'

export type Finish = { id: string; name: string; dial: number[]; metal: number[]; glitter: number; card: string; chip: string }
export const FINISHES: Finish[] = [
  { id: 'malachite', name: 'Malachite and yellow gold', dial: [0.012, 0.16, 0.095], metal: [1, 0.7, 0.3], glitter: 0, card: '#0f211b', chip: '#0f5a40' },
  { id: 'bordeaux', name: 'Bordeaux and rose gold', dial: [0.27, 0.012, 0.035], metal: [1, 0.6, 0.42], glitter: 0, card: '#280d13', chip: '#7d1428' },
  { id: 'aventurine', name: 'Aventurine and white gold', dial: [0.01, 0.028, 0.14], metal: [0.9, 0.87, 0.82], glitter: 1, card: '#0f1526', chip: '#1c2f6e' },
  { id: 'tobacco', name: 'Tobacco and yellow gold', dial: [0.3, 0.12, 0.025], metal: [1, 0.72, 0.36], glitter: 0, card: '#231811', chip: '#8a5320' },
]

/** Everything the picture depends on. The component writes, the renderer reads. */
export type Pose = {
  time: number // hours, continuous
  sec: number; crown: number; pull: number; moon: number
  roll: number; num: [number, number]
  back: boolean; rotor: number; beat: number; grab: number
  lx: number; ly: number
  alarm: number; pin: number; arc: number; arcA: number; etch: number; spark: number; sweep: number
  dial: number[]; metal: number[]; glitter: number
}

function digits() {
  const c = document.createElement('canvas'); c.width = 31 * 64; c.height = 52
  const x = c.getContext('2d')!
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'
  x.font = "600 41px 'Mona Sans Variable', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'
  for (let i = 0; i < 31; i++) x.fillText(String(i + 1), i * 64 + 32, 28)
  return c
}
/** Text for the caseback, unrolled flat. It is set twice when short, so it always closes the circle. */
export function engraving(lines: string[]) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 58
  const x = c.getContext('2d')!
  x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 58); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'center'
  const seg = 2048 / lines.length
  lines.forEach((l, i) => {
    let size = 44
    do x.font = `600 ${size}px 'Mona Sans Variable', sans-serif`; while (x.measureText(l).width > seg - 90 && --size > 20)
    // the first line reads across the top
    const at = (i * seg + 1024) % 2048
    for (const d of [at, at - 2048, at + 2048]) x.fillText(l, d, 31)
    const dot = (at + seg / 2) % 2048
    for (const d of [dot, dot + 2048, dot - 2048]) { x.beginPath(); x.moveTo(d, 21); x.lineTo(d + 9, 30); x.lineTo(d, 39); x.lineTo(d - 9, 30); x.fill() }
  })
  return c
}

export function createWatch(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? 'shader'); return x }
  const prog = gl.createProgram()!
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  const at = new Map<string, WebGLUniformLocation | null>()
  const u = (n: string, ...v: number[]) => {
    if (!at.has(n)) at.set(n, gl.getUniformLocation(prog, n))
    const l = at.get(n)!
    if (v.length === 1) gl.uniform1f(l, v[0]); else if (v.length === 2) gl.uniform2f(l, v[0], v[1]); else gl.uniform3f(l, v[0], v[1], v[2])
  }
  const tex = (unit: number, name: string) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(prog, name), unit)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    return (src: HTMLCanvasElement) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D) }
  }
  const setDigits = tex(0, 'uDigits'), setText = tex(1, 'uText')
  setDigits(digits()); setText(engraving(['']))
  void document.fonts?.load("600 41px 'Mona Sans Variable'").then(() => setDigits(digits()))
  return {
    engrave: (lines: string[]) => setText(engraving(lines)),
    draw(p: Pose) {
      const size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1))
      if (canvas.width !== size) { canvas.width = canvas.height = size; gl.viewport(0, 0, size, size) }
      const l = light(p.time), T = Math.PI * 2
      u('uPx', 1.3 / size * 1.0); u('uHour', (p.time / 12) * T % T); u('uMin', (p.time % 1) * T); u('uSec', p.sec)
      u('uCrown', p.crown); u('uPull', p.pull); u('uMoon', p.moon); u('uRoll', p.roll); u('uNum', ...p.num)
      u('uBack', p.back ? 1 : 0); u('uRotor', p.rotor); u('uBeat', p.beat); u('uGrab', p.grab); u('uL', p.lx, p.ly)
      u('uDial', ...p.dial); u('uMetal', ...p.metal); u('uGlit', p.glitter); u('uNight', p.back ? l.night * 0.5 : l.night)
      u('uAlarm', (p.alarm / 12) * T % T); u('uPin', p.pin); u('uArc', p.arc); u('uArcA', p.arcA); u('uEtch', p.etch); u('uSpark', p.spark); u('uSweep', p.sweep)
      const lit = p.back ? l.rgb.map((c) => c * 0.5 + 0.5) : l.rgb
      u('uLight', ...lit)
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
