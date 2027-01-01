import { bayer, rgb, type RGB } from '../blocks/kit'

export const TINT = { grey: rgb('#8b8b8e'), dim: rgb('#4c4c50'), paper: rgb('#dededf'), violet: rgb('#9382f4'), blue: rgb('#5bb1ee'), pink: rgb('#d46ca6'), amber: rgb('#e08a48'), green: rgb('#48c08a'), red: rgb('#ea574c') }
/** One colour per stage while it is on its way. Green once it has been watched. */
export const STAGE_TINT = [TINT.violet, TINT.blue, TINT.pink, TINT.amber]
/** Pixels are 2 by 2, solid, and either on or off. Shade comes only from how many are on. */
export const PX = 2
const B = Float32Array.from({ length: 64 }, (_, i) => bayer(i & 7, i >> 3))
export const threshold = (x: number, y: number) => B[(y & 7) * 8 + (x & 7)]

/** A small picture with brightness and colour per pixel, printed through an ordered dither. The glow layer fades slowly, which leaves the trails. */
export class Grain {
  w = 0; h = 0
  private lit = new Float32Array(0); private hue = new Uint8Array(0); private glow = new Float32Array(0); private tone = new Uint8Array(0)
  private out = document.createElement('canvas'); private g = this.out.getContext('2d')!; private img: ImageData | null = null
  size(cssW: number, cssH: number) {
    const w = Math.ceil(cssW / PX), h = Math.ceil(cssH / PX); if (w === this.w && h === this.h) return false
    this.w = w; this.h = h; const n = w * h; this.lit = new Float32Array(n); this.hue = new Uint8Array(n * 3); this.glow = new Float32Array(n); this.tone = new Uint8Array(n * 3)
    this.out.width = w; this.out.height = h; this.img = this.g.createImageData(w, h); return true
  }
  wipe(keep: number) { this.lit.fill(0); const { glow } = this; for (let i = 0; i < glow.length; i++) glow[i] = glow[i] < 0.02 ? 0 : glow[i] * keep }
  /** Brightest wins, so nothing washes out where things overlap. */
  dot(x: number, y: number, v: number, c: RGB) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (v <= this.lit[i]) return; this.lit[i] = v; const j = i * 3; this.hue[j] = c[0]; this.hue[j + 1] = c[1]; this.hue[j + 2] = c[2] }
  haze(x: number, y: number, v: number, c: RGB) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (v <= this.glow[i]) return; this.glow[i] = v; const j = i * 3; this.tone[j] = c[0]; this.tone[j + 1] = c[1]; this.tone[j + 2] = c[2] }
  print(to: CanvasRenderingContext2D) {
    const { w, h, lit, hue, glow, tone } = this, d = this.img!.data
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const t = B[(y & 7) * 8 + (x & 7)], on = lit[i] > t, from = on ? hue : tone, k = i * 4, j = i * 3
      if (on || glow[i] > t) { d[k] = from[j]; d[k + 1] = from[j + 1]; d[k + 2] = from[j + 2]; d[k + 3] = on ? 255 : 170 } else d[k + 3] = 0
    }
    this.g.putImageData(this.img!, 0, 0); to.imageSmoothingEnabled = false; to.drawImage(this.out, 0, 0, w * PX, h * PX)
  }
}
