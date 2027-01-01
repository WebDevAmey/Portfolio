import { $, clamp, drag, lerp, Motion, rubber, smooth } from '../../lib/motion'
import { build, calm, f, icon, later, type Piece } from '../kit'

const LIFE = 5000, SAY = 'Cake’s at 6. Don’t tell June!', H = 430, BAR = 54
const ink = [23, 24, 26], blue = [31, 99, 235], mix = (a: number[], b: number[], t: number) => `rgb(${a.map((x, i) => Math.round(lerp(x, b[i], t))).join(' ')})`

/** A sent message is still tied to you. The thread gets thinner for five seconds, then it snaps. */
export function unsend(host: HTMLElement): Piece {
  const { el, W, tell } = build(host, 'un', 460, H, `
    <div class="who"><img src="/dutch/june.webp" alt="" width="36" height="36"/><b>June</b><span class="note" aria-hidden="true"></span></div>
    <p class="msg them">what are we doing saturday?</p><p class="msg me old">nothing much, why?</p>
    <p class="msg them reply">wait. what cake</p><p class="seen" aria-hidden="true">Delivered</p>
    <div class="bar"><span class="ghost">Message</span></div>
    <svg class="thread" aria-hidden="true"><path/><path/></svg>
    <button class="bubble" type="button" aria-label="Your message. Pull it down to take it back.">${SAY}</button>
    <button class="go" type="button">${icon('<path d="M8 13V3.500M3.800 7.500 8 3.300l4.200 4.200"/>', 18)}<b></b></button>`)
  const m: Motion = new Motion(draw), L = later(m), bubble = $(el, '.bubble'), go = $(el, '.go'), arrow = go.querySelector('svg')!, num = $(go, 'b'), ghost = $(el, '.ghost'), note = $(el, '.note'), seen = $(el, '.seen'), reply = $(el, '.reply'), old = $(el, '.old'), [line, rest] = [...el.querySelectorAll<SVGPathElement>('.thread path')]
  const bw = bubble.offsetWidth, bh = bubble.offsetHeight, home = { x: 4, y: H - BAR / 2 - bh / 2 }, slot = { x: W - bw, y: old.offsetTop + old.offsetHeight + 8 }, hand = { x: W - BAR / 2, y: H - BAR / 2 }
  const px = m.spring(home.x, .5, .1), py = m.spring(home.y, .5, .16), p = m.spring(0, .3, 0, true), wob = m.spring(0, .5, .72), thr = m.spring(0, .2, 0, true), snap = m.spring(0, .34, .2), reel = m.spring(0, .3, .2), noteO = m.spring(0, .24, 0, true), seenO = m.spring(0, .24, 0, true), repO = m.spring(0, .4, .12), tilt = m.spring(0, .4, .4), again = m.spring(0, .3, 0, true)
  let state: 'draft' | 'out' | 'gone' = 'draft', left = LIFE, last = 0, held = false, sx = 0, sy = 0, tick = 9

  function send() {
    L.clear(); noteO.set(0); state = 'out'; left = LIFE; last = m.t; tick = 9; m.keep(LIFE + 60000); p.set(1); px.feel(.5, .1).set(slot.x); py.feel(.5, .16).set(slot.y); thr.jump(1); snap.jump(0); reel.set(1); wob.kick(26); noteO.set(0); bubble.inert = false; tell('Sent. You have five seconds to pull it back.')
  }
  /** Wound back in: June never sees it. */
  function back() {
    state = 'draft'; held = false; m.keep(0); p.set(0); px.feel(.46, .1).set(home.x); py.feel(.46, .2).set(home.y); tilt.set(0); reel.set(0); wob.kick(10); L.in(300, () => thr.feel(.15).set(0)); note.textContent = 'saw nothing'; noteO.set(1); L.in(3200, () => noteO.set(0)); go.setAttribute('aria-label', 'Send'); bubble.inert = true; tell('Taken back. June saw nothing.')
  }
  function broke() {
    state = 'gone'; held = false; m.keep(0); snap.jump(0); snap.set(1); py.kick(-340); reel.set(0); again.set(1); bubble.inert = true; go.setAttribute('aria-label', 'Try again'); L.in(260, () => { thr.feel(.3).set(0); seenO.set(1) }); L.in(700, () => { note.textContent = 'is typing…'; noteO.set(1) }); L.in(1750, () => { noteO.set(0); repO.set(1); tell('Delivered. June wrote: wait. what cake') })
  }
  function fresh() { L.clear(); state = 'draft'; seenO.set(0); repO.set(0); again.set(0); noteO.set(0); p.set(0); px.feel(.46, .08).set(home.x); py.feel(.46, .12).set(home.y); thr.jump(0); go.setAttribute('aria-label', 'Send'); tell('Draft ready.') }
  go.onclick = () => state === 'draft' ? send() : state === 'out' ? back() : fresh()
  drag(bubble, {
    start: () => { if (state !== 'out') return false; held = true; sx = px.x; sy = py.x; m.wake() },
    move: (dx, dy) => { const x = sx + (dx > 0 ? rubber(dx, 30) : dx * .6), y = sy + (dy < 0 ? rubber(dy, 40) : dy); px.jump(x); py.jump(y); tilt.feel(.3, .2).set(clamp(dx * .03, -5, 5)); if (dy > 92) back() },
    end: (_vx, vy, tapped) => { if (!held) return; held = false; if (tapped || vy > 700) back(); else { px.feel(.4, .3).set(slot.x); py.feel(.4, .42).set(slot.y); tilt.set(0); wob.kick(18) } },
  })
  bubble.inert = true; go.setAttribute('aria-label', 'Send')

  function draw() {
    const dt = m.t - last; last = m.t
    // While you hold it, time waits.
    if (state === 'out' && !held) { left -= dt; if (left <= 0) broke() }
    const k = 1 - clamp(left / LIFE), tight = smooth((k - .62) / .38), n = Math.ceil(left / 1000); if (state === 'out' && n !== tick) { tick = n; num.textContent = String(n); go.setAttribute('aria-label', `Take it back, ${n} seconds left`) }
    const q = clamp(p.x), hum = state === 'out' && !held && !calm.matches ? Math.sin(m.t * .09) * tight * 1.6 : 0
    bubble.style.transform = `translate(${f(px.x + hum * .25)}px,${f(py.x)}px) rotate(${f(tilt.x)}deg)`; bubble.style.backgroundColor = `rgb(${blue.join(' ')}/${f(smooth(q * 2.2), 3)})`; bubble.style.color = q > .5 ? mix(ink, [255, 255, 255], smooth((q - .3) / .4)) : mix(ink, [255, 255, 255], smooth((q - .2) / .5))
    ghost.style.opacity = f(smooth((q - .6) / .4), 3)
    const A = { x: hand.x, y: hand.y - 15 * clamp(reel.x) }, B = { x: px.x + bw - 26 + hum, y: py.x + bh - 2 }, dx = B.x - A.x, dy = B.y - A.y, thick = lerp(3.4, 1.5, k), sag = lerp(30, 0, smooth(k * 1.25)) + wob.x + hum * 3, red = state === 'gone' ? 1 : tight, col = mix(blue, [224, 58, 36], red)
    const mx = (A.x + B.x) / 2 - sag, my = (A.y + B.y) / 2, o = clamp(thr.x) * smooth((Math.hypot(dx, dy) - 20) / 30)
    if (state === 'gone') { const s = clamp(snap.x, 0, 1.15), a = lerp(.5, .06, s), b = lerp(.5, .05, s), curl = Math.sin(s * 9) * 14 * (1 - s * .7)
      line.setAttribute('d', `M${f(A.x)} ${f(A.y)}Q${f(A.x + dx * a * .5 - curl - 8 * s)} ${f(A.y + dy * a * .6)} ${f(A.x + dx * a + curl)} ${f(A.y + dy * a)}`); rest.setAttribute('d', `M${f(B.x)} ${f(B.y)}Q${f(B.x - dx * b * .5 + curl + 8 * s)} ${f(B.y - dy * b * .6)} ${f(B.x - dx * b - curl)} ${f(B.y - dy * b)}`) }
    else { line.setAttribute('d', `M${f(A.x)} ${f(A.y)}Q${f(mx)} ${f(my)} ${f(B.x)} ${f(B.y)}`); rest.setAttribute('d', 'M0 0') }
    for (const l of [line, rest]) { l.style.stroke = col; l.style.strokeWidth = f(thick); l.style.opacity = f(o, 3) }
    const r = clamp(reel.x); arrow.style.opacity = f(1 - r, 3); arrow.style.transform = `rotate(${f(-90 * clamp(again.x))}deg) scale(${f(lerp(1, .6, r), 3)})`; num.style.opacity = f(r, 3); num.style.transform = `scale(${f(lerp(.6, 1, r), 3)})`; go.style.backgroundColor = state === 'out' ? col : state === 'gone' ? mix([224, 58, 36], blue, clamp(again.x)) : `rgb(${blue.join(' ')})`
    note.style.opacity = f(clamp(noteO.x), 3); note.style.transform = `translateX(${f((1 - clamp(noteO.x)) * -6)}px)`; seen.style.opacity = f(clamp(seenO.x), 3); seen.style.top = `${f(slot.y + bh + 5)}px`
    reply.style.top = `${f(slot.y + bh + 34)}px`; reply.style.opacity = f(clamp(repO.x), 3); reply.style.transform = `translateY(${f((1 - repO.x) * 12)}px) scale(${f(lerp(.94, 1, clamp(repO.x, 0, 1.1)), 4)})`; reply.style.visibility = seen.style.visibility = ''
    for (const [e, v] of [[reply, repO.x], [seen, seenO.x], [note, noteO.x]] as const) e.style.visibility = v > .01 ? '' : 'hidden'
  }
  last = m.t; draw(); return { m }
}
