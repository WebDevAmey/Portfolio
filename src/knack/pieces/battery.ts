import { $, clamp, drag, lerp, Motion, Roll, rubber, smooth, Swap } from '../../lib/motion'
import { Btn, build, calm, f, icon, later, type Piece } from '../kit'
import { clock, NOW } from '../words'

const BASE = 80, HOME = 280, MAX = 310, SPAN = 340, TALL = 96, FLOOR = 150, SIZE = 30
/** What gets switched off, and how far the charge has to stretch before it goes. */
const users = [
  { name: 'Refresh', at: 105, art: '<path d="M13 8a5 5 0 1 1-1.500-3.600M13 2.500v2.700h-2.700"/>' },
  { name: '5G', at: 160, art: '<path d="M3 12.500v-2M6.300 12.500V8M9.700 12.500v-7M13 12.500v-10"/>' },
  { name: 'Brightness', at: 225, art: '<circle cx="8" cy="8" r="2.600"/><path d="M8 1.800v1.400M8 12.800v1.400M1.800 8h1.400M12.800 8h1.400M3.600 3.600l1 1M11.400 11.400l1 1M12.400 3.600l-1 1M4.600 11.400l-1 1"/>' },
  { name: 'Location', at: 295, art: '<path d="M8 14s4.500-4.200 4.500-7.500a4.500 4.500 0 0 0-9 0C3.500 9.800 8 14 8 14Z"/><circle cx="8" cy="6.500" r="1.500"/>' },
]
const list = (a: string[]) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`

/** The same charge, pulled out to the hour you need: longer, so thinner. */
export function battery(host: HTMLElement): Piece {
  const { el, W, tell } = build(host, 'bt', 560, 400, `
    <p class="lab"></p><p class="big"><span class="time"></span><span class="pm">PM</span></p>
    <div class="field"><i class="axis"></i>${[7, 8, 9, 10, 11].map((h) => `<span class="hour${h === 11 ? ' on' : ''}" style="left:${((h + 12) * 60 - NOW) / SPAN * 100}%">${h === 11 ? 'Home, 11' : h}</span>`).join('')}
      <svg class="house" width="34" height="36" viewBox="0 0 34 36" aria-hidden="true"><path class="side" d="M5.500 15v20h23V15L17 5Z"/><path class="roof" d="M1.500 17.500 17 3.500l15.500 14"/><rect class="pane" x="12" y="18" width="10" height="9" rx="1.500"/></svg>
      <div class="charge"><i class="ok"></i></div><b class="left">18%</b>
      ${users.map((u) => `<span class="user">${icon(u.art, 18)}</span><span class="uname">${u.name}</span>`).join('')}
      <button class="grip" type="button" role="slider" aria-label="Battery lasts until" aria-valuemin="${BASE}" aria-valuemax="${MAX}"><i></i></button></div>
    <div class="foot"><span class="hint"></span><button class="btn" type="button"></button></div>`)
  const m: Motion = new Motion(draw), L = later(m), px = W / SPAN, area = TALL * BASE * px
  const charge = $(el, '.charge'), green = $(el, '.ok'), left = $(el, '.left'), grip = $(el, '.grip'), house = el.querySelector<SVGElement>('.house')!, pane = el.querySelector<SVGElement>('.pane')!, hint = new Swap(m, $(el, '.hint')), lab = new Swap(m, $(el, '.lab')), btn = new Btn(m, $(el, '.btn'), 'Make it last')
  const time = new Roll(m, $(el, '.time'), [{ faces: '0123456789', hides: true }, { faces: '0123456789' }, ':', { faces: '0123456789' }, { faces: '0123456789' }], .26)
  const w = m.spring(BASE * px, .5, .22), wob = m.spring(0, .5, .62), ok = m.spring(0, .3, 0, true), lamp = m.spring(0, .4, 0, true), gripO = m.spring(1, .2, 0, true), hop = m.spring(0, .42, .5)
  const us = [...el.querySelectorAll<HTMLElement>('.user')].map((e, i) => ({ el: e, name: [...el.querySelectorAll<HTMLElement>('.uname')][i], off: m.spring(0, .5, .08), x: m.spring(0, .3, .3), tilt: m.spring(0, .5, .5), gone: false }))
  let mins = BASE, state: 'set' | 'run' | 'end' = 'set', t0 = 0, shown = -1, last = 0, from = 0

  const face = (min: number, up = true, now = false) => { const c = clock(min), key = c.h * 60 + c.q; if (key === shown) return; shown = key; time.set([Math.floor(c.h / 10), c.h % 10, Math.floor(c.q / 10), c.q % 10], up, now) }
  function aim(to: number, now = false) {
    const up = to >= mins; mins = clamp(Math.round(to / 5) * 5, BASE, MAX); face(mins, up, now)
    us.forEach((u, i) => { const gone = mins >= users[i].at; if (gone !== u.gone) { u.gone = gone; u.off.feel(gone ? .5 : .42, gone ? .14 : .1).set(+gone); u.tilt.kick(gone ? 9 : -9) } })
    ok.set(+(mins >= HOME)); lamp.set(+(mins >= HOME)); const off = users.filter((_, i) => us[i].gone).map((u) => u.name)
    hint.set(mins === BASE ? 'Pull the end to when you get home.' : `${list(off) || 'Nothing'} ${off.length > 1 ? 'go' : 'goes'} off.`)
    btn.set('Make it last', mins === BASE); grip.setAttribute('aria-valuenow', String(mins)); grip.setAttribute('aria-valuetext', `${clock(mins).text}${off.length ? `, ${list(off)} off` : ''}`)
  }
  function go() {
    if (state === 'end') { L.clear(); state = 'set'; lab.set('Battery lasts until'); gripO.set(1); grip.inert = false; w.feel(.5, .22).set(BASE * px); wob.kick(-3); aim(BASE); tell('Start again.'); return }
    if (state !== 'set') return
    state = 'run'; lab.set('The time now'); t0 = m.t; gripO.set(0); grip.inert = true; btn.set('Running', true); wob.kick(4); hint.set('One evening, sped up.'); const ms = calm.matches ? 400 : 900 + mins * 7; m.keep(ms + 60)
    L.in(ms, () => { state = 'end'; face(Math.min(mins, HOME)); const home = mins >= HOME; if (home) hop.kick(9); hint.set(home ? `Home at 11 with ${mins > HOME ? 2 : 1}% left.` : `Dead at ${clock(mins).text}, not home yet.`); btn.set('Start again', false); tell(hint.text) })
  }
  btn.el.onclick = go
  drag(grip, {
    start: () => { if (state !== 'set') return false; from = w.x; last = w.x },
    move: (dx) => {
      const raw = from + dx, lo = BASE * px, hi = MAX * px; let x = raw < lo ? lo + rubber(raw - lo, 26) : raw > hi ? hi + rubber(raw - hi, 26) : raw
      // The house pulls the end in when it gets close.
      const d = x - HOME * px; if (Math.abs(d) < 12) x -= d * (1 - Math.abs(d) / 12) * .85
      w.jump(x); wob.kick(clamp((x - last) * -.12, -2.200, 2.200)); last = x; aim(x / px)
    },
    end: () => { w.feel(.45, .34).set(mins * px) },
  })
  grip.addEventListener('keydown', (e) => { const by = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, Home: -999, End: 999 }[e.key]; if (!by || state !== 'set') return; e.preventDefault(); aim(mins + by); w.feel(.35, .1).set(mins * px) })

  function draw() {
    const run = state === 'run' ? clamp((m.t - t0) / (calm.matches ? 400 : 900 + mins * 7)) : state === 'end' ? 1 : 0, keep = mins >= HOME ? (mins > HOME ? 2 : 1) : 0, live = lerp(1, keep / 18, run * (state === 'set' ? 0 : 1))
    if (state === 'run') { const at = lerp(0, mins >= HOME ? HOME : mins, run); face(at) }
    const ww = Math.max(20, w.x), h = area / ww * (1 + clamp(wob.x, -.4, .4) * .5), end = mins >= HOME && state !== 'set' ? HOME * px : ww, cut = state === 'set' ? 0 : lerp(0, keep ? end - 14 : ww, run), y = FLOOR - h
    charge.style.width = `${f(Math.max(0, (state === 'set' ? ww : end) - cut))}px`; charge.style.height = `${f(h)}px`; charge.style.transform = `translate(${f(cut)}px,${f(y)}px)`; charge.style.opacity = f(keep || state === 'set' ? 1 : 1 - smooth((run - .97) / .03), 3); charge.style.borderRadius = `${f(Math.min(16, h * .36, Math.max(2, (end - cut) * .4)))}px`
    green.style.opacity = f(clamp(ok.x), 3)
    const s = Math.min(1, h / 46) * 1, room = (state === 'set' ? ww : end) - cut; left.textContent = `${Math.max(0, Math.round(18 * live))}%`
    const inside = smooth((room - 52) / 20), lx = lerp(cut - 4 - 40, cut + 12, inside); left.style.transform = `translate(${f(Math.max(12, lx))}px,${f(FLOOR - h / 2 - 16 - (1 - inside) * 26)}px) scale(${f(Math.max(.62, s), 3)})`; left.style.color = inside > .5 ? '#fff' : 'var(--ink)'
    us.forEach((u, i) => {
      const seat = (i + .5) / users.length * ww; u.x.set(seat); const k = u.off.x, slot = W * (i + .5) / users.length, xx = lerp(u.x.x, slot - $w(u) / 2, k), yy = lerp(y - SIZE / 2 - 2, 222, k) - Math.sin(Math.PI * clamp(k)) * 44 * (u.gone ? 1 : .5), lean = clamp((seat - u.x.x) * .5, -16, 16) * (1 - clamp(k)) + u.tilt.x * 10
      const fade = state === 'set' || u.gone ? 1 : 1 - smooth((cut - u.x.x + 10) / 20), o = lerp(1, .42, clamp(k))
      u.el.style.transform = `translate(${f(xx - SIZE / 2)}px,${f(yy - SIZE / 2)}px) rotate(${f(lean)}deg)`; u.el.style.opacity = f(o * fade, 3); u.name.style.opacity = f(smooth((k - .7) / .3), 3); u.name.style.transform = `translate(${f(slot - $w(u) / 2 + 17)}px,212px)`
    })
    house.style.transform = `translate(${f(HOME * px)}px,${f(FLOOR - 36 - Math.max(0, hop.x) * 8)}px)`; pane.style.fill = `color-mix(in oklab,#ffb21a ${f(clamp(lamp.x) * 100, 0)}%,#fff)`
    grip.style.transform = `translate(${f(ww - 22)}px,${f(FLOOR - Math.max(h, 44))}px)`; grip.style.height = `${f(Math.max(h, 44))}px`; (grip.firstElementChild as HTMLElement).style.height = `${f(Math.min(30, h * .5))}px`; grip.style.opacity = f(clamp(gripO.x), 3); (grip.firstElementChild as HTMLElement).style.bottom = `${f(h / 2 - Math.min(30, h * .5) / 2)}px`
    time.draw(); lab.draw(); hint.draw(); btn.draw()
  }
  /** Icon and name are centred together under the line. */
  const nameW = us.map((u) => u.name.offsetWidth); function $w(u: (typeof us)[number]) { return nameW[us.indexOf(u)] + 6 }
  us.forEach((u, i) => u.x.jump((i + .5) / users.length * BASE * px)); lab.set('Battery lasts until', 1, true); aim(BASE, true); draw()
  return { m }
}
