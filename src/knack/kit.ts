import { Motion, type Spring, Swap } from '../lib/motion'

export type Piece = { m: Motion; stop?: () => void }
export const calm = matchMedia('(prefers-reduced-motion: reduce)')
export const f = (x: number, d = 2) => x.toFixed(d)
export const pct = (x: number) => Math.max(0, Math.min(1, x))
/** Builds the markup, as wide as `max` or as the space allows. */
export function build(host: HTMLElement, cls: string, max: number, h: number, html: string) {
  const el = document.createElement('div'), W = Math.min(max, host.clientWidth - 32); el.className = `piece ${cls}`; el.style.width = `${W}px`; el.style.height = `${h}px`; el.innerHTML = html
  const live = document.createElement('p'); live.className = 'sr'; live.setAttribute('role', 'status'); el.append(live); host.append(el)
  return { el, W, tell: (t: string) => { live.textContent = t } }
}
/** A button whose width follows its label. */
export class Btn {
  private label: Swap; private w: Spring
  constructor(m: Motion, public el: HTMLButtonElement, text: string, private pad = 32) { const s = document.createElement('span'); s.setAttribute('aria-hidden', 'true'); el.append(s); this.label = new Swap(m, s, text); this.w = m.spring(this.label.width + pad, .36, .08); this.name(text) }
  private name(t: string) { this.el.setAttribute('aria-label', t) }
  set(text: string, off = this.el.disabled) { this.el.disabled = off; if (text === this.label.text) return; this.label.set(text); this.w.set(this.label.width + this.pad); this.name(text) }
  /** For text that changes all the time: no sliding, just the new words. */
  now(text: string) { if (text === this.label.text) return; const live = this.live; if (live && this.label.text.slice(0, 5) === text.slice(0, 5)) { live.textContent = text; this.label.text = text } else { this.label.set(text) } this.w.set((this.live?.offsetWidth ?? 0) + this.pad); this.name(text) }
  private get live() { return this.el.firstElementChild?.lastElementChild as HTMLElement | null }
  draw() { this.label.draw(); this.el.style.width = `${f(this.w.x)}px` }
}
export const icon = (body: string, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`
/** Later things that can all be called off at once. */
export function later(m: Motion) { let off: (() => void)[] = []; return { in: (ms: number, run: () => void) => { off.push(m.after(ms, run)) }, clear: () => { off.forEach((x) => x()); off = [] } } }
