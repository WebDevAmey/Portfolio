import { clamp, lerp, type Motion, type Spring } from '../lib/motion'

/** Which old letter becomes which new one. Letters keep their order; with `cross`, leftovers may trade places too. -1 means a new letter. */
export function match(from: string, to: string, cross = false): number[] {
  const a = [...from], b = [...to], n = a.length, k = b.length
  const best = Array.from({ length: n + 1 }, () => new Int16Array(k + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) best[i][j] = a[i] === b[j] && a[i] !== ' ' ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1])
  const out = b.map(() => -1), used = new Set<number>()
  for (let i = 0, j = 0; i < n && j < k;) if (a[i] === b[j] && a[i] !== ' ') { out[j] = i; used.add(i); i++; j++ } else if (best[i + 1][j] >= best[i][j + 1]) i++; else j++
  if (cross) b.forEach((c, j) => { if (out[j] >= 0 || c === ' ') return; const i = a.findIndex((d, i) => d === c && !used.has(i)); if (i >= 0) { out[j] = i; used.add(i) } })
  return out
}

/** Every letter is its own part. `home` is where it belongs, measured from the middle of the word. */
export type Glyph = { ch: string; el: HTMLElement; w: number; home: number; x: Spring; y: Spring; o: Spring; hop?: { at: number; up: number; ms: number } }
/** What a button adds to a letter for this frame. `sy` stretches it upward from the line it stands on. */
export type Extra = { x?: number; y?: number; r?: number; s?: number; sy?: number; o?: number; skew?: number }

export class Word {
  text = ''; width = 0; glyphs: Glyph[] = []; private gone: Glyph[] = []; private ruler: HTMLElement
  constructor(private m: Motion, private host: HTMLElement, text: string, private paint?: (ch: string, el: HTMLElement) => void, private room: Record<string, number> = {}) {
    host.classList.add('word'); host.setAttribute('aria-hidden', 'true')
    this.ruler = document.createElement('span'); this.ruler.className = 'ruler'; host.append(this.ruler); this.set(text, { now: true })
  }
  /** Real kerning: ask the browser where each letter of the whole word lands. */
  private measure(text: string) {
    this.ruler.textContent = text; const node = this.ruler.firstChild!, r = document.createRange(), k = this.ruler.offsetWidth / (this.ruler.getBoundingClientRect().width || 1)
    const at = [...text].map((_, i) => { r.setStart(node, i); r.setEnd(node, i + 1); const b = r.getBoundingClientRect(); return { l: b.left * k, w: b.width * k } })
    let more = 0; [...text].forEach((c, i) => { const r = this.room[c] ?? 0; at[i].l += more + r / 2; more += r })
    const l = at[0]?.l ?? 0, width = at.length ? at.at(-1)!.l + at.at(-1)!.w - l : 0
    this.ruler.textContent = ''
    return { width, at: at.map((a) => ({ w: a.w, x: a.l - l + a.w / 2 - width / 2 })) }
  }
  size(text: string) { return this.measure(text).width }
  set(text: string, { now = false, cross = false, gap = 16 } = {}) {
    if (text === this.text) return; const { width, at } = this.measure(text), old = this.glyphs, link = match(old.map((g) => g.ch).join(''), text, cross), kept = new Set(link)
    this.gone.push(...old.filter((g, i) => { if (kept.has(i)) return false; g.o.feel(.16).set(0); return true }))
    let fresh = 0
    this.glyphs = [...text].map((ch, j) => {
      const { x, w } = at[j], i = link[j]
      if (i >= 0) { const g = old[i]; g.home = x; g.w = w; g.x.set(x); g.y.set(0); return g }
      const el = document.createElement('span'); el.className = 'glyph'; el.textContent = ch; this.paint?.(ch, el); this.host.append(el)
      const g: Glyph = { ch, el, w, home: x, x: this.m.spring(x, .42, .12), y: this.m.spring(now ? 0 : 9, .42, .1), o: this.m.spring(+now, .28, 0, true) }
      if (!now) this.m.after(40 + fresh++ * gap, () => { g.y.set(0); g.o.set(1) })
      return g
    })
    this.text = text; this.width = width
  }
  hop(g: Glyph, up: number, ms: number) { g.hop = { at: this.m.t, up, ms }; this.m.keep(ms + 20) }
  /** Height of a hop at this moment, 0 on the ground. */
  air(g: Glyph) { if (!g.hop) return 0; const t = (this.m.t - g.hop.at) / g.hop.ms; if (t >= 1) { g.hop = undefined; return 0 } return g.hop.up * 4 * t * (1 - t) }
  draw(extra?: (g: Glyph, i: number) => Extra | undefined) {
    this.glyphs.forEach((g, i) => this.place(g, extra?.(g, i), false))
    for (const g of [...this.gone]) if (g.o.x < .01) { g.el.remove(); this.m.drop(g.x); this.m.drop(g.y); this.m.drop(g.o); this.gone.splice(this.gone.indexOf(g), 1) } else this.place(g, undefined, true)
  }
  private place(g: Glyph, e: Extra = {}, out: boolean) {
    const o = clamp(g.o.x), y = g.y.x + (out ? (o - 1) * 8 : 0) - this.air(g) + (e.y ?? 0), s = (e.s ?? 1) * lerp(.94, 1, o)
    g.el.style.transform = `translate(${(g.x.x + (e.x ?? 0) - g.w / 2).toFixed(2)}px,${y.toFixed(2)}px)${e.r ? ` rotate(${e.r.toFixed(3)}rad)` : ''}${e.skew ? ` skewX(${e.skew.toFixed(2)}deg)` : ''} scale(${s.toFixed(4)},${(s * (e.sy ?? 1)).toFixed(4)})`
    g.el.style.opacity = (o * (e.o ?? 1)).toFixed(3); g.el.style.filter = o < .98 ? `blur(${((1 - o) * 3).toFixed(2)}px)` : ''
  }
}
