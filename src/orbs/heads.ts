/** The animals of the hologram set, drawn as smooth shapes and pressed into relief, so they can be shown with any number of LEDs. Everything is in a square from -1 to 1, y down. */
export const HEADS = ['holo-owl', 'holo-fox', 'holo-frog', 'holo-cat', 'holo-tiger', 'holo-parrot', 'holo-lion', 'holo-octopus', 'holo-panda'] as const
export type Head = (typeof HEADS)[number]
export const FACE = 96, SHEETS = 4

/** 0 is the face, 1 the face it changes into, 2 the back of the head. */
type Side = 0 | 1 | 2
type Pen = { oval(x: number, y: number, rx: number, ry: number, c: string, turn?: number): void; pair(x: number, y: number, rx: number, ry: number, c: string, turn?: number): void; shape(c: string, ...p: number[]): void; both(c: string, ...p: number[]): void; line(c: string, w: number, ...p: number[]): void }
type Bump = [x: number, y: number, r: number, high: number]
type Art = { draw(p: Pen, s: Side): void; /** where the face comes forward or sinks in; x is mirrored unless it is 0 */ bumps: Bump[] }

const INK = '#2b1546', WHITE = '#f4f3ff'
const eyes = (p: Pen, x: number, y: number, r: number, c: string) => { p.pair(x, y, r, r, c); p.pair(x - 0.02, y, r * 0.52, r * 0.6, INK); p.pair(x + r * 0.2, y - r * 0.32, r * 0.2, r * 0.2, WHITE) }
const shut = (p: Pen, x: number, y: number, r: number, c: string) => { p.both(c, x - r, y - r * 0.05, x, y + r * 0.75, x + r, y - r * 0.05, x, y + r * 0.2) }

const ART: Record<Head, Art> = {
  'holo-owl': {
    draw(p, s) {
      p.both('#5a27d8', 0.22, -0.52, 0.56, -0.86, 0.7, -0.3); p.oval(0, 0.06, 0.74, 0.74, '#7a3cff')
      for (let y = 0; y < 4; y++) for (let x = -3; x <= 3; x++) { const u = x * 0.2 + (y % 2) * 0.1, v = 0.4 + y * 0.11; if (Math.hypot(u, v - 0.06) < 0.64) p.oval(u, v, 0.06, 0.042, '#21c8ff') }
      if (s === 2) { for (let y = 0; y < 5; y++) for (let x = -3; x <= 3; x++) { const u = x * 0.2 + (y % 2) * 0.1, v = -0.4 + y * 0.17; if (Math.hypot(u, v - 0.06) < 0.62) p.oval(u, v, 0.06, 0.05, '#b48cff') } return }
      p.pair(0.31, -0.08, 0.37, 0.37, '#ff8a1c'); p.shape('#7a3cff', -0.1, -0.5, 0.1, -0.5, 0, -0.12)
      if (s === 0) eyes(p, 0.31, -0.08, 0.27, '#ffe23d'); else shut(p, 0.31, -0.1, 0.24, '#ffe23d')
      p.shape('#fff3d8', -0.1, 0.08, 0.1, 0.08, 0, 0.34)
    }, bumps: [[0.31, -0.08, 0.3, 0.16], [0, 0.16, 0.14, 0.34]],
  },
  'holo-fox': {
    draw(p, s) {
      const [fur, cheek, ear] = s === 1 ? [WHITE, '#35c9ff', '#2f63ff'] : ['#ff7a1a', '#fff6ec', '#ff2f57']
      p.both(fur, 0.14, -0.36, 0.56, -0.86, 0.74, -0.1); if (s !== 2) p.both(ear, 0.32, -0.42, 0.54, -0.7, 0.62, -0.26)
      p.shape(fur, -0.78, -0.12, -0.5, -0.44, 0, -0.42, 0.5, -0.44, 0.78, -0.12, 0.5, 0.36, 0.14, 0.78, -0.14, 0.78, -0.5, 0.36); if (s === 2) return
      p.both(cheek, 0.8, 0, 0.5, 0.06, 0.2, 0.3, 0.1, 0.74, 0.16, 0.8, 0.52, 0.4)
      p.both(INK, 0.18, 0.06, 0.34, -0.12, 0.54, -0.1, 0.4, 0.08); p.pair(0.38, -0.06, 0.05, 0.05, WHITE); p.oval(0, 0.7, 0.13, 0.1, INK)
    }, bumps: [[0, 0.56, 0.3, 0.5], [0, 0.2, 0.26, 0.16], [0.36, -0.04, 0.15, -0.1]],
  },
  'holo-frog': {
    draw(p, s) {
      const [skin, pale, eye, mouth] = s === 1 ? ['#ff2b93', '#ffc93a', '#ffe95a', '#7b1cff'] : ['#22d35e', '#c7f53c', WHITE, '#0c6a4a']
      p.pair(0.42, -0.46, 0.3, 0.3, skin); p.oval(0, 0.14, 0.82, 0.62, skin); if (s === 2) return
      p.oval(0, 0.5, 0.6, 0.27, pale); p.shape(mouth, -0.7, 0.14, -0.36, 0.28, 0, 0.32, 0.36, 0.28, 0.7, 0.14, 0.4, 0.37, 0, 0.42, -0.4, 0.37)
      eyes(p, 0.42, -0.48, 0.23, eye); p.pair(0.09, 0.02, 0.035, 0.03, mouth)
    }, bumps: [[0.42, -0.48, 0.24, 0.3], [0, 0.3, 0.5, 0.1]],
  },
  'holo-cat': {
    draw(p, s) {
      const [fur, ear, eye, nose, hair] = s === 1 ? ['#1fc4ff', '#ffe23d', WHITE, '#ffe23d', '#8a4bff'] : ['#8a37ff', '#ff3d9e', '#ffd91f', '#ff5aa8', '#57d8ff']
      p.both(fur, 0.12, -0.42, 0.62, -0.88, 0.74, -0.06); if (s !== 2) p.both(ear, 0.34, -0.44, 0.58, -0.72, 0.62, -0.28)
      p.oval(0, 0.1, 0.76, 0.64, fur); if (s === 2) return
      p.pair(0.34, -0.02, 0.22, 0.2, eye); p.pair(0.34, -0.02, 0.07, 0.19, INK); p.pair(0.4, -0.1, 0.035, 0.035, WHITE)
      p.shape(nose, -0.09, 0.22, 0.09, 0.22, 0, 0.33); for (const e of [-1, 1]) { p.line(INK, 0.045, 0, 0.32, e * 0.09, 0.52, e * 0.22, 0.36); p.line(hair, 0.045, e * 0.34, 0.3, e * 0.74, 0.22); p.line(hair, 0.045, e * 0.34, 0.41, e * 0.7, 0.45) }
    }, bumps: [[0, 0.32, 0.28, 0.26], [0.34, -0.02, 0.2, 0.05]],
  },
  'holo-tiger': {
    draw(p, s) {
      const fur = s === 1 ? '#f4f3ff' : '#ff8412', pale = s === 1 ? '#bfe6ff' : '#fff6ea', band = s === 1 ? '#3b3bd6' : INK
      p.pair(0.52, -0.52, 0.23, 0.23, fur); if (s !== 2) p.pair(0.53, -0.52, 0.12, 0.12, pale); p.oval(0, 0.08, 0.8, 0.74, fur)
      p.shape(band, -0.07, -0.68, 0.07, -0.68, 0.035, -0.3, -0.035, -0.3); p.both(band, 0.16, -0.62, 0.28, -0.58, 0.14, -0.3); for (const y of [-0.14, 0.12, 0.36]) p.both(band, 0.84, y - 0.07, 0.84, y + 0.07, 0.54, y + 0.02)
      if (s === 2) { for (const y of [-0.1, 0.14, 0.38]) p.oval(0, y, 0.3, 0.045, band); return }
      p.pair(0.33, -0.12, 0.19, 0.13, pale); p.pair(0.21, 0.34, 0.27, 0.22, pale); p.oval(0, 0.62, 0.26, 0.17, pale)
      eyes(p, 0.32, -0.05, 0.14, s === 1 ? '#25c9ff' : '#ffe11f'); p.shape('#ff3d6e', -0.13, 0.12, 0.13, 0.12, 0, 0.29); for (const e of [-1, 1]) p.line(INK, 0.05, 0, 0.28, e * 0.1, 0.54, e * 0.27, 0.35)
    }, bumps: [[0, 0.3, 0.32, 0.34], [0, 0, 0.16, 0.12]],
  },
  'holo-parrot': {
    draw(p, s) {
      const [top, low, beak, patch] = s === 1 ? ['#1c6dff', '#ffc21f', '#ff7a1f', WHITE] : ['#ff2a3f', '#1c8dff', '#ffce1f', WHITE]
      p.shape(top, -0.12, -0.6, -0.16, -0.9, 0.02, -0.74, 0.14, -0.92, 0.16, -0.6); p.oval(0, 0.04, 0.72, 0.78, top); p.shape(low, -0.7, 0.3, -0.3, 0.52, 0, 0.44, 0.3, 0.52, 0.7, 0.3, 0.42, 0.72, 0, 0.84, -0.42, 0.72); if (s === 2) return
      p.pair(0.4, -0.04, 0.27, 0.33, patch); eyes(p, 0.4, -0.1, 0.15, beak); p.both('#ff9dac', 0.28, 0.14, 0.52, 0.12, 0.4, 0.18)
      p.shape(beak, -0.2, -0.16, 0, -0.26, 0.2, -0.16, 0.2, 0.16, 0, 0.56, -0.2, 0.16); p.shape(INK, -0.1, 0.4, 0.1, 0.4, 0, 0.6)
    }, bumps: [[0, 0.06, 0.26, 0.62]],
  },
  'holo-lion': {
    draw(p, s) {
      const [a, b, face] = s === 1 ? ['#ff2f7a', '#8a37ff', '#ffb01f'] : ['#ff4a1f', '#c3163f', '#ffc928']
      for (let i = 0; i < 16; i++) { const g = (i / 16) * Math.PI * 2; p.oval(Math.cos(g) * 0.62, Math.sin(g) * 0.62, 0.28, 0.12, i % 2 ? a : b, g) } p.oval(0, 0, 0.62, 0.62, b); if (s === 2) { for (let i = 0; i < 10; i++) { const g = (i / 10) * Math.PI * 2; p.oval(Math.cos(g) * 0.32, Math.sin(g) * 0.32, 0.2, 0.08, a, g) } return }
      p.pair(0.36, -0.38, 0.14, 0.14, face); p.oval(0, 0.03, 0.5, 0.52, face); p.pair(0.14, 0.28, 0.18, 0.15, '#fff6ea'); p.oval(0, 0.43, 0.13, 0.1, '#fff6ea')
      p.pair(0.21, -0.06, 0.085, 0.1, INK); p.pair(0.235, -0.1, 0.035, 0.035, WHITE); p.shape('#ff2f57', -0.12, 0.1, 0.12, 0.1, 0, 0.24); for (const e of [-1, 1]) p.line(INK, 0.045, 0, 0.22, e * 0.08, 0.44, e * 0.2, 0.28)
    }, bumps: [[0, 0.04, 0.42, 0.2], [0, 0.26, 0.24, 0.3]],
  },
  'holo-octopus': {
    draw(p, s) {
      const [skin, spot] = s === 1 ? ['#19b9ff', '#d7f4ff'] : ['#ff2f92', '#ffc0dc']
      for (let i = -2; i <= 2; i++) { const x = i * 0.29; p.line(skin, 0.19, x * 0.8, 0.2, x * 1.05, 0.5, x * 1.18, 0.74); if (s !== 2) for (let k = 0; k < 3; k++) p.oval(x * (1.04 + k * 0.06), 0.46 + k * 0.13, 0.04, 0.04, spot) }
      p.oval(0, -0.18, 0.66, 0.64, skin); p.pair(0.34, -0.58, 0.07, 0.05, spot, 0.5); p.oval(0.02, -0.66, 0.08, 0.05, spot); if (s === 2) return
      eyes(p, 0.28, -0.1, 0.22, WHITE); p.line(INK, 0.05, -0.1, 0.2, 0, 0.26, 0.1, 0.2)
    }, bumps: [[0.28, -0.1, 0.22, 0.16], [0, -0.35, 0.5, 0.2]],
  },
  'holo-panda': {
    draw(p, s) {
      const ear = s === 1 ? '#ff4fa0' : '#2a62ff'; p.pair(0.54, -0.54, 0.25, 0.25, ear); p.oval(0, 0.08, 0.8, 0.72, WHITE); if (s === 2) return
      p.pair(0.33, 0, 0.23, 0.27, s === 1 ? '#7a2cff' : '#33206a', -0.5)
      if (s === 1) { for (const e of [-1, 1]) p.line(WHITE, 0.07, e * 0.21, 0.05, e * 0.32, -0.13, e * 0.43, 0.05); p.pair(0.54, 0.3, 0.12, 0.08, '#ff8fc4') } else { p.pair(0.31, -0.02, 0.09, 0.09, '#5fd9ff'); p.pair(0.34, -0.05, 0.035, 0.035, WHITE) }
      p.oval(0, 0.27, 0.12, 0.08, INK); for (const e of [-1, 1]) p.line(INK, 0.05, 0, 0.32, e * 0.08, 0.54, e * 0.21, 0.38)
    }, bumps: [[0, 0.34, 0.3, 0.24], [0.33, 0, 0.2, -0.05]],
  },
}

function pen(g: CanvasRenderingContext2D): Pen {
  // Corners are rounded off through the middles of the sides, so a few points make a soft shape.
  const shape = (c: string, ...p: number[]) => { const n = p.length / 2, at = (i: number) => [p[(i % n) * 2], p[(i % n) * 2 + 1]] as const, mid = (i: number) => { const a = at(i), b = at(i + 1); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const }; g.fillStyle = c; g.beginPath(); g.moveTo(...mid(0)); for (let i = 1; i <= n; i++) { const a = mid(i - 1), q = at(i), b = mid(i); for (const [from, to] of [[a, q], [q, b]] as const) { const k = from === a ? 0.62 : 0.38; g.lineTo(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k); if (from === a) g.quadraticCurveTo(q[0], q[1], q[0] + (b[0] - q[0]) * 0.38, q[1] + (b[1] - q[1]) * 0.38) } } g.closePath(); g.fill() }
  const oval = (x: number, y: number, rx: number, ry: number, c: string, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); g.fill() }
  return {
    shape, oval, pair: (x, y, rx, ry, c, turn = 0) => { oval(x, y, rx, ry, c, turn); oval(-x, y, rx, ry, c, -turn) }, both: (c, ...p) => { shape(c, ...p); shape(c, ...p.map((v, i) => (i % 2 ? v : -v))) },
    line: (c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else g.lineTo(p[2], p[3]); g.stroke() },
  }
}

/** Four square pictures, one after another: the face, the other face, the back, and the relief. Red in the relief is how far a point stands out. */
export function sculpt(kind: Head): Uint8Array {
  const S = FACE, art = ART[kind], out = new Uint8Array(S * S * 4 * SHEETS), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true })!
  const inside = new Float32Array(S * S)
  for (const s of [0, 1, 2] as const) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S); g.setTransform(S / 2, 0, 0, S / 2, S / 2, S / 2); art.draw(pen(g), s); const d = g.getImageData(0, 0, S, S).data; out.set(d, s * S * S * 4); for (let i = 0; i < S * S; i++) inside[i] = Math.max(inside[i], d[i * 4 + 3] / 255) }
  // How deep inside the outline each point is, by blurring it; that rounds the head off towards its edge.
  const blur = (src: Float32Array, r: number) => { let a = src; for (let pass = 0; pass < 2; pass++) for (const step of [1, S]) { const b = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let n = 0; for (let k = -r; k <= r; k++) { const q = (step === 1 ? x : y) + k; if (q >= 0 && q < S) n += a[step === 1 ? y * S + q : q * S + x] } b[y * S + x] = n / (r * 2 + 1) } a = b } return a }
  const wide = blur(inside, 15), thin = blur(inside, 5), high = new Float32Array(S * S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, u = ((x + 0.5) / S) * 2 - 1, v = ((y + 0.5) / S) * 2 - 1, round = (n: number) => Math.sqrt(Math.min(1, Math.max(0, n * 2 - 0.92))); let h = round(wide[i]) * 0.36 + round(thin[i]) * 0.14
    for (const [bx, by, r, up] of art.bumps) for (const e of bx ? [-1, 1] : [1]) { const q = Math.hypot(u - bx * e, v - by) / r; h += up * Math.exp(-q * q * 1.1) * inside[i] } high[i] = h
  }
  const soft = blur(high, 1); for (let i = 0; i < S * S; i++) { const j = (S * S * 3 + i) * 4; out[j] = Math.min(255, Math.max(0, soft[i] * 200)); out[j + 3] = 255 } return out
}
