import { $, clamp, drag, lerp, Motion, rubber, smooth, Swap } from '../../lib/motion'
import { Btn, build, calm, f, later, type Piece } from '../kit'

const H = 58, ALL = 148, HOLE = 15, PULL = 150, CARDS = 26
const mail = [
  ['Dealhive', 'Your cart misses you', '09:12'], ['Maya', 'Keys are under the blue pot', '08:40'], ['Dealhive', 'LAST CHANCE (again)', '08:02'], ['Dr Okafor', 'Thursday at 9 is confirmed', 'Tue'],
  ['Dealhive', 'We noticed you noticed us', 'Tue'], ['Dealhive', '48 hours only, for the 9th time', 'Mon'], ['Building', 'Boiler visit moved to Monday', 'Mon'],
]
/** Newsletters are threaded on one string: pull any of them and the rest have to come. */
export function string(host: HTMLElement): Piece {
  const { el, W, tell } = build(host, 'st', 560, mail.length * H + 64, `<div class="list">${mail.map(([who, what, at], i) => { const junk = who === 'Dealhive', tag = junk ? 'button' : 'div'; return `<${tag} class="mail${junk ? ' junk' : ''}"${junk ? ` type="button" aria-label="Dealhive, ${what}. Pull out to unsubscribe."` : ''} data-i="${i}">${junk ? '<i class="hole"></i>' : `<i class="hole none"></i>`}<b>${who}</b><span>${what}</span><time>${at}</time></${tag}>` }).join('')}</div>
    <svg class="rope" aria-hidden="true"><path/><path/></svg><div class="flock" aria-hidden="true">${Array.from({ length: CARDS }, (_, i) => `<div class="card"><i class="hole"></i><b>Dealhive</b><span>${['Still thinking?', 'Come back', '20% off, really', 'We miss you', 'Final final sale', 'Did you forget?'][i % 6]}</span></div>`).join('')}</div>
    <span class="count" aria-hidden="true"></span><div class="foot"><span class="hint"></span><button class="btn plain" type="button"></button></div>`)
  const m: Motion = new Motion(draw), L = later(m), hint = new Swap(m, $(el, '.hint')), btn = new Btn(m, $(el, '.btn'), 'Undo', 28), foot = $(el, '.foot'), count = $(el, '.count'), [rope, back] = [...el.querySelectorAll<SVGPathElement>('.rope path')]
  const rows = [...el.querySelectorAll<HTMLElement>('.mail')].map((e, i) => ({ el: e, i, junk: mail[i][0] === 'Dealhive', x: m.spring(0, .36, .16), y: m.spring(i * H, .4, .06), r: m.spring(0, .4, .3), up: m.spring(0, .22), z: 0 })), junk = rows.filter((r) => r.junk)
  const cards = [...el.querySelectorAll<HTMLElement>('.card')], ropeO = m.spring(0, .2, 0, true), btnO = m.spring(0, .24, 0, true), footY = m.spring(mail.length * H + 18, .5, .05), countO = m.spring(0, .2, 0, true)
  let chain: typeof junk = [], held = false, state: 'idle' | 'pull' | 'gone' = 'idle', t0 = -1e9, px = 0, py = 0

  const homeY = (i: number) => state === 'gone' ? rows.filter((r) => !r.junk && r.i < i).length * H : i * H
  function take(lead: (typeof junk)[number]) { chain = [lead, ...junk.filter((r) => r !== lead).sort((a, b) => Math.abs(a.i - lead.i) - Math.abs(b.i - lead.i))]; chain.forEach((r, k) => { r.z = 20 - k }); ropeO.set(1) }
  /** Each row waits until its bit of string is tight, then follows the one before it. */
  function tow() {
    chain.forEach((r, k) => {
      if (!k) return; const p = chain[k - 1], hy = homeY(r.i), dx = p.x.x, dy = p.y.x - hy, slack = Math.abs(homeY(p.i) - hy) + 44, d = Math.hypot(dx, dy) || 1, over = Math.max(0, d - slack)
      r.x.feel(.2 + k * .03, .12).set(dx / d * over); r.y.feel(.2 + k * .03, .1).set(hy + dy / d * over); r.up.set(+(over > 2)); r.r.set(clamp(over * .02, 0, 3))
    })
  }
  const moved = () => chain.filter((r) => Math.hypot(r.x.x, r.y.x - homeY(r.i)) > 10).length
  function rest() { for (const r of rows) { r.x.feel(.44, .16).set(0); r.y.feel(.44, .1).set(homeY(r.i)); r.r.set(0); r.up.set(0) } ropeO.feel(.3).set(0); countO.set(0); footY.set(rows.filter((r) => state !== 'gone' || !r.junk).length * H + 18) }
  function out() {
    state = 'gone'; held = false; t0 = m.t; m.keep(2600); ropeO.feel(.2).set(1); countO.set(1); hint.set('Pulling out the rest.'); junk.forEach((r) => { r.el.inert = true })
    chain.forEach((r, k) => { L.in(1 + k * 70, () => { r.x.feel(.7).set(W + 460); r.y.feel(.7).set(-40 - k * 10); r.r.set(-6) }) })
    L.in(360, () => { rows.filter((r) => !r.junk).forEach((r, k) => L.in(1 + k * 40, () => r.y.feel(.5, .08).set(homeY(r.i)))); footY.feel(.6, .05).set(3 * H + 18) })
    L.in(calm.matches ? 200 : 2080, () => { ropeO.feel(.3).set(0); countO.set(0); hint.set(`Unsubscribed. ${ALL} emails gone.`); btnO.set(1); btn.el.inert = false; tell(`Unsubscribed from Dealhive. ${ALL} emails removed.`) })
  }
  function undo() { L.clear(); state = 'idle'; t0 = -1e9; btnO.set(0); btn.el.inert = true; junk.forEach((r, k) => { r.el.inert = false; r.x.jump(W + 120); r.y.jump(homeY(r.i)); r.r.jump(0); L.in(80 + k * 60, () => { r.x.feel(.5, .08).set(0) }) }); rows.filter((r) => !r.junk).forEach((r) => r.y.feel(.5, .06).set(homeY(r.i))); ropeO.set(0); countO.set(0); footY.set(mail.length * H + 18); hint.set('Pull any Dealhive email out.'); tell('All emails are back.') }
  /** A press or a key does the whole pull by itself. */
  function auto(r: (typeof junk)[number]) { if (state !== 'idle') return; state = 'pull'; take(r); r.up.set(1); r.x.feel(.5, .05).set(PULL + 120); r.y.set(r.i * H - 24); L.in(calm.matches ? 1 : 420, out) }

  junk.forEach((r) => {
    let y0 = 0
    drag(r.el, {
      start: () => { if (state !== 'idle' || held) return false; r.up.set(.4); y0 = r.i * H },
      move: (dx, dy) => { if (!held) { held = true; take(r) } px = dx < 0 ? rubber(dx, 40) : dx; py = dy; r.x.jump(px); r.y.jump(y0 + py); r.up.set(1); r.r.feel(.3, .2).set(clamp(px * .012, -3, 3)); countO.set(+(moved() > 1)); hint.set(px > PULL ? 'Let go to unsubscribe.' : 'Keep pulling.') },
      end: (vx, _vy, tapped) => { if (tapped) { auto(r); return } held = false; if (px > PULL || vx > 900) out(); else { rest(); hint.set('Pull any Dealhive email out.') } },
    })
    r.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auto(r) } })
  })
  btn.el.onclick = undo; btn.el.inert = true

  const P = [[W * .3, mail.length * H + 190], [W * .36, 210], [W * .62, 60], [W + 330, 60]], bez = (u: number) => { const v = 1 - u, c = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u], d = [-3 * v * v, 3 * v * v - 6 * v * u, 6 * v * u - 3 * u * u, 3 * u * u], g = (k: number[], a: number) => P.reduce((s, p, i) => s + k[i] * p[a], 0); return { x: g(c, 0), y: g(c, 1), a: Math.atan2(g(d, 1), g(d, 0)) } }
  function draw() {
    if (held || state === 'pull') tow()
    for (const r of rows) { const u = clamp(r.up.x); r.el.style.transform = `translate(${f(r.x.x)}px,${f(r.y.x - u * 2)}px) rotate(${f(r.r.x)}deg) scale(${f(1 + u * .012, 4)})`; r.el.style.zIndex = r.x.x || u > .01 ? String(r.z) : ''; r.el.style.setProperty('--up', f(u, 3)); r.el.style.visibility = r.x.x > W + 440 ? 'hidden' : '' }
    const T = m.t - t0, on = T < 2400 && !calm.matches
    let n = held || state === 'pull' ? moved() : 0
    cards.forEach((c, i) => { const u = (T - 180 - i * 46) / 900, live = on && u > 0 && u < 1; c.style.visibility = live ? 'visible' : 'hidden'; if (!live) return; const e = u * u * .35 + u * .65, q = bez(e); c.style.transform = `translate(${f(q.x)}px,${f(q.y - 18)}px) rotate(${f(q.a * 57.3 * .55 + Math.sin(i * 2.1 + u * 7) * 5)}deg)`; c.style.opacity = f(smooth(u / .12), 3) })
    if (state === 'gone') n = Math.round(lerp(chain.length, ALL, smooth(T / 1900)))
    count.textContent = `${n} of ${ALL}`
    const lead = chain[0], co = clamp(countO.x); count.style.opacity = f(co, 3); count.style.transform = state === 'gone' ? `translate(${f(W / 2)}px,${f(footY.x + 36)}px) translate(-50%,0)` : lead ? `translate(${f(lead.x.x + W / 2)}px,${f(lead.y.x - 34)}px) translate(-50%,0) scale(${f(lerp(.94, 1, co), 3)})` : ''; count.style.visibility = state === 'gone' ? 'hidden' : ''
    // The string between the rows, slack until it is pulled.
    let d = ''; if (chain.length && ropeO.x > .01) chain.forEach((r, k) => { const x = r.x.x + HOLE + 1, y = r.y.x + H / 2; if (!k) { d = `M${f(x)} ${f(y)}`; return } const p = chain[k - 1], x0 = p.x.x + HOLE + 1, y0 = p.y.x + H / 2, far = Math.hypot(x - x0, y - y0), slack = Math.max(0, Math.abs(p.i - r.i) * H + 44 - far); d += `Q${f((x + x0) / 2 - slack * .5)} ${f((y + y0) / 2 + slack * .2)} ${f(x)} ${f(y)}` })
    rope.setAttribute('d', d || 'M0 0'); rope.style.opacity = f(clamp(ropeO.x) * (state === 'gone' ? 1 - smooth(T / 500) : 1), 3)
    if (on) { const a = clamp((T - 160) / 700), z = clamp((T - 1250) / 900); let s = ''; for (let i = 0; i <= 24; i++) { const q = bez(lerp(z, a, i / 24)); s += `${i ? 'L' : 'M'}${f(q.x + 16)} ${f(q.y)}` } back.setAttribute('d', s) } back.style.opacity = on ? '1' : '0'
    foot.style.transform = `translateY(${f(footY.x)}px)`; if (state === 'gone' && T < 2080 && !calm.matches) hintNow(`${n} of ${ALL} emails`); btn.el.style.opacity = f(clamp(btnO.x), 3); btn.el.style.visibility = btnO.x > .01 ? '' : 'hidden'; hint.draw(); btn.draw()
  }
  /** The running count changes too often to slide in each time. */
  function hintNow(t: string) { const s = $(el, '.hint').lastElementChild; if (s) s.textContent = t }
  hint.set('Pull any Dealhive email out.', 1, true); draw(); return { m }
}
