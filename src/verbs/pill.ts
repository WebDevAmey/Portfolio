import { Motion, type Spring } from '../lib/motion'
import { Word, type Extra, type Glyph } from './word'

export const calm = matchMedia('(prefers-reduced-motion: reduce)')
export type Tone = 'ink' | 'white' | 'blue' | 'orange' | 'quiet'
/** One running button: its clock, and how to switch it off. */
export type Verb = { m: Motion; stop: () => void }

/** A button that is as wide as its word and gives a little under the finger. */
export class Pill {
  el = document.createElement('button'); word: Word; private said = document.createElement('span'); w: Spring; press: Spring; private ears: [EventTarget, string, EventListener][] = []; private wide = 0
  constructor(public m: Motion, host: HTMLElement, tone: Tone, text: string, private pad = 34, paint?: (ch: string, el: HTMLElement) => void, room?: Record<string, number>) {
    this.el.type = 'button'; this.el.className = `pill ${tone}`; this.said.className = 'sr'; this.said.setAttribute('role', 'status'); host.append(this.el, this.said)
    const w = document.createElement('span'); this.el.append(w); this.word = new Word(m, w, text, paint, room)
    this.wide = this.word.width + pad * 2; this.w = m.spring(this.wide, .44, .14); this.press = m.spring(1, .2); this.name(text)
    this.on('pointerdown', () => this.press.feel(.14).set(.96)); for (const t of ['pointerup', 'pointerleave', 'pointercancel']) this.on(t, () => this.press.feel(.34, .3).set(1))
  }
  on(type: string, run: (e: PointerEvent) => void, target: EventTarget = this.el) { target.addEventListener(type, run as EventListener); this.ears.push([target, type, run as EventListener]) }
  tone(t: Tone) { this.el.className = `pill ${t}` }
  name(t: string) { this.el.setAttribute('aria-label', t) }
  /** Results are read out; the button keeps a steady name. */
  tell(t: string) { this.said.textContent = t }
  say(text: string, o: { cross?: boolean; gap?: number; extra?: number; aria?: string } = {}) { this.word.set(text, o); this.w.set(this.word.width + this.pad * 2 + (o.extra ?? 0)); this.name(o.aria ?? text) }
  draw(extra?: (g: Glyph, i: number) => Extra | undefined, move = '') {
    this.el.style.width = `${this.w.x.toFixed(2)}px`; this.el.style.transform = `${move} scale(${this.press.x.toFixed(4)})`; this.word.draw(extra)
  }
  stop() { for (const [t, k, f] of this.ears) t.removeEventListener(k, f); this.el.remove(); this.said.remove() }
}

/** Runs only while the button is on screen. */
export function seen(el: HTMLElement, run: (on: boolean) => void) { const o = new IntersectionObserver(([e]) => run(e.isIntersecting), { threshold: .5 }); o.observe(el); return () => o.disconnect() }
/** A drawing on the button, measured from its middle. */
export function svg(host: HTMLElement, cls: string, body: string) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); s.innerHTML = body; host.append(s); return s }
