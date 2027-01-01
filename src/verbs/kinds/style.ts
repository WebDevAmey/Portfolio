import { clamp, lerp, Motion, type Spring } from '../../lib/motion'
import { calm, type Verb } from '../pill'

/** Three words that show what they do by having it done to them. */
export function style(host: HTMLElement): Verb {
  const m: Motion = new Motion(() => draw()), bar = document.createElement('div'); bar.className = 'pill white bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Text style'); host.append(bar)
  type Part = { b: HTMLButtonElement; on: boolean; press: Spring; ls: { el: HTMLElement; s: Spring }[]; line?: HTMLElement; cut: Spring; jolt: Spring }
  const off: (() => void)[] = []
  const parts: Part[] = ['Bold', 'Italic', 'Strike'].map((t, k) => {
    const b = document.createElement('button'), inner = document.createElement('span'); b.type = 'button'; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', 'false'); inner.setAttribute('aria-hidden', 'true'); b.append(inner); bar.append(b)
    const ls = [...t].map((c) => { const el = document.createElement('i'); el.textContent = c; inner.append(el); return { el, s: m.spring(0, k ? .4 : .46, k ? .34 : .38) } })
    const p: Part = { b, on: false, press: m.spring(1, .2), ls, cut: m.spring(0, .2), jolt: m.spring(0, .4, .55) }
    if (k === 2) { p.line = document.createElement('s'); inner.append(p.line) }
    const down = () => p.press.feel(.14).set(.95), up = () => p.press.feel(.34, .3).set(1)
    const click = () => {
      p.on = !p.on; b.setAttribute('aria-pressed', String(p.on)); const v = +p.on
      /* Bold swells from the middle out; italic topples like dominoes, and stands up from the far end. */
      if (k === 0) ls.forEach((l, i) => m.after(Math.abs(i - 1.5) * 22, () => l.s.set(v))); if (k === 1) ls.forEach((l, i) => m.after((p.on ? i : 5 - i) * 34, () => l.s.set(v)))
      if (k === 2) { p.cut.feel(p.on ? .2 : .26).set(v); if (p.on) m.after(50, () => p.jolt.kick(70)) }
    }
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up); b.addEventListener('click', click); off.push(() => b.removeEventListener('click', click))
    return p
  })
  function draw() {
    parts.forEach((p, k) => {
      p.b.style.transform = `scale(${p.press.x.toFixed(4)})`
      p.ls.forEach((l, i) => {
        const x = l.s.x
        if (k === 0) l.el.style.fontVariationSettings = `"wght" ${Math.round(lerp(500, 860, clamp(x, 0, 1.11)))}`
        if (k === 1) l.el.style.transform = `skewX(${(-13 * x).toFixed(2)}deg)`
        /* The cut parts the word: letters jump away from the blade in turn. */
        if (k === 2) l.el.style.transform = `translateY(${calm.matches ? 0 : (p.jolt.x * (i % 2 ? .55 : -.4)).toFixed(2)}px)`
      })
      if (p.line) p.line.style.transform = `translateY(${(p.jolt.x * .1).toFixed(2)}px) scaleX(${clamp(p.cut.x).toFixed(4)})`, p.line.style.transformOrigin = p.on ? 'left' : 'right', p.b.classList.toggle('struck', p.on)
    })
  }
  draw(); return { m, stop() { off.forEach((f) => f()); m.stop(); bar.remove() } }
}
