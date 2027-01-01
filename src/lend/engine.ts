import { $, clamp, drag, lerp, Motion, rubber, smooth, Swap } from '../lib/motion'
import { clock, inside, nearest, photos, roll, times, wall } from './roll'

type Phase = 'look' | 'trim' | 'mum' | 'face' | 'told'
const N = roll.length, SW = 353, SX = 20, UNIT = (SW - 2 * (N - 1)) / N, STEP = UNIT + 2, TH = 52, HOME = 6
/** Where the photo sits on the screen in each phase: width, height, top, corner. */
const BOX: Record<Phase, [number, number, number, number]> = { look: [393, 524, 116, 0], trim: [330, 440, 132, 22], mum: [393, 852, 0, 0], face: [393, 852, 0, 0], told: [237, 316, 118, 22] }
const LINE: Record<Phase, number> = { look: 672, trim: 624, mum: 795, face: 795, told: 456 }

export function setup(root: HTMLElement) {
  const phone = $(root, '.phone'), screen = $(root, '.screen'), view = $(root, '.view'), gapEl = $(root, '.gap'), bar = $(root, '.bar'), title = $(root, '.title'), strip = $(root, '.strip'), frame = $(root, '.frame'), slide = $(root, '.slide'), gl = $(root, '.grip.l'), gr = $(root, '.grip.r'), tag = $(root, '.tag'), tools = $(root, '.tools'), round = $(root, '.round'), heart = root.querySelector<SVGElement>('.heart')!, cross = root.querySelector<SVGElement>('.cross')!, pill = $(root, '.pill'), told = $(root, '.told'), note = $(root, '.note'), one = $<HTMLButtonElement>(root, '.say.one'), two = $<HTMLButtonElement>(root, '.say.two'), island = $(root, '.island'), calm = $(root, '.calm'), hoop = root.querySelector<SVGElement>('.hoop')!, face = root.querySelector<SVGElement>('.face')!, glyph = root.querySelector<SVGElement>('.glyph')!, yes = root.querySelector<SVGElement>('.yes')!, home = $(root, '.home'), chip = $(root, '.chip'), backB = $(root, '.back'), live = $(root, '[role=status]')
  const m = new Motion(draw)
  let phase: Phase = 'look', scale = 1, beside = true, off: (() => void)[] = [], held = false, tries = [0, 0], zooms = 0, miss = -1, over = 0, loved = new Set<number>(), lastTap = 0, tickT = 0, dragging = false, start = HOME, from = HOME
  const shots = [...root.querySelectorAll<HTMLElement>('.photo')].map((el) => ({ el, img: el.firstElementChild as HTMLElement })), thumbs = [...root.querySelectorAll<HTMLElement>('.thumb')].map((el) => ({ el, img: el.firstElementChild as HTMLElement, hop: m.spring(0, .42, .35), x: 0, w: UNIT }))
  const pos = m.spring(HOME, .42, .06), a = m.spring(HOME, .34, .1), b = m.spring(HOME + 1, .34, .1), trim = m.spring(0, .4, .05), even = m.spring(0, .42, .04), shut = m.spring(0, .5, .04), dots = m.spring(0, .5, .05), chrome = m.spring(1, .3, 0, true), report = m.spring(0, .5, .05), noted = m.spring(0, .55, .08), noteO = m.spring(0, .2, 0, true), use = m.spring(1, .26, 0, true), tagged = m.spring(0, .4, .22)
  const bw = m.spring(393, .52, .06), bh = m.spring(524, .52, .06), by = m.spring(116, .52, .06), br = m.spring(0, .4), sy = m.spring(LINE.look, .52, .05), zoom = m.spring(1, .4, .1), zx = m.spring(0, .4, .05), zy = m.spring(0, .4, .05)
  const iw = m.spring(122, .5, .16), ih = m.spring(36, .5, .16), said = m.spring(0, .24, 0, true), lock = m.spring(0, .34, .3), scan = m.spring(0, .26, 0, true), ok = m.spring(0, .36), dot = m.spring(0, .4, .3)
  const bump = m.spring(0, .4, .45), tilt = m.spring(0, .7, .35), dip = m.spring(0, .7, .25), out = m.spring(0, .46, .08), pw = m.spring(140, .4, .1), love = m.spring(0, .42, .5), swapI = m.spring(0, .28, 0, true), solo = m.spring(0, .42, .06)
  const place = new Swap(m, $(root, '.place')), when = new Swap(m, $(root, '.when')), word = new Swap(m, $(root, '.pill .word')), says = new Swap(m, $(root, '.says')), since = new Swap(m, $(root, '.since')), line = new Swap(m, $(root, '.line')), sayW = new Swap(m, $(root, '.two .word')), gapB = $(gapEl, 'b')
  const at = () => clamp(Math.round(pos.to), 0, N - 1), lo = () => Math.round(a.to), hi = () => Math.round(b.to), later = (ms: number, run: () => void) => { off.push(m.after(ms, run)) }, clear = () => { for (const f of off) f(); off = [] }

  /* ---------- words ---------- */
  function names() {
    const p = roll[at()], dir = pos.to >= from ? 1 : -1; from = pos.to
    if (phase === 'trim') { place.set(`${photos(hi() - lo())} for Mum`); when.set('Drag the ends to choose') }
    else if (phase === 'told') { place.set(miss < 0 ? 'She behaved' : at() === miss ? 'She nearly saw this' : p.place, dir); when.set(miss < 0 ? 'Not one swipe too far' : p.when, dir) }
    else { place.set(p.place, dir); when.set(p.when, dir) }
    view.setAttribute('aria-label', `Photo ${at() + 1} of ${N}: ${p.alt}. Use the arrow keys to move.`)
    gl.setAttribute('aria-valuenow', String(lo() + 1)); gl.setAttribute('aria-valuetext', roll[lo()].alt); gr.setAttribute('aria-valuenow', String(hi())); gr.setAttribute('aria-valuetext', roll[hi() - 1].alt)
    if (phase === 'look' || phase === 'trim') label(phase === 'look' ? 'Show someone' : `Hand over ${photos(hi() - lo())}`)
    round.setAttribute('aria-label', phase === 'look' ? 'Favourite' : 'Cancel'); phase === 'look' ? round.setAttribute('aria-pressed', String(loved.has(at()))) : round.removeAttribute('aria-pressed'); love.set(+(phase === 'look' && loved.has(at())))
  }
  function label(t: string, now = false) { if (word.text === t) return; word.set(t, 1, now); const n = $(root, '.pill .word').lastElementChild as HTMLElement; pill.setAttribute('aria-label', t); now ? pw.jump(n.offsetWidth + 44) : pw.set(n.offsetWidth + 44) }
  function reach() {
    const mine = phase === 'look' || phase === 'trim'; tools.inert = !mine; frame.inert = phase !== 'trim'; told.inert = phase !== 'told'; chip.inert = phase !== 'mum'; island.inert = phase !== 'mum'; island.tabIndex = phase === 'mum' ? 0 : -1; island.setAttribute('aria-label', 'Take the phone back')
    frame.style.pointerEvents = phase === 'trim' ? '' : 'none'; strip.style.pointerEvents = mine || phase === 'told' ? '' : 'none'; told.style.pointerEvents = phase === 'told' ? '' : 'none'; tools.style.pointerEvents = mine ? '' : 'none'; chip.style.pointerEvents = phase === 'mum' ? '' : 'none'
  }
  function pose(p: Phase) { phase = p; const [w, h, y, r] = BOX[p]; bw.set(w); bh.set(h); by.set(y); br.set(r); sy.set(LINE[p]); flat(); reach(); names() }
  const flat = () => { zoom.set(1); zx.set(0); zy.set(0) }

  /* ---------- the flow ---------- */
  function choose() { clear(); a.jump(at()); b.jump(at() + 1); start = at(); pose('trim'); trim.set(1); even.set(1); swapI.set(1); live.textContent = 'Choose which photos to show. One photo so far.'; if (document.activeElement === pill) return }
  function cancel() { clear(); trim.set(0); even.set(0); swapI.set(0); pose('look'); live.textContent = 'Cancelled.' }
  function lend() {
    clear(); tries = [0, 0]; zooms = 0; held = false; miss = -1; from = pos.to; pos.set(clamp(start, lo(), hi() - 1))
    // The rest of the roll folds in behind the two ends first, so you see it go.
    shut.set(1); chrome.set(0); use.set(0); trim.feel(.3).set(0); swapI.set(0); phase = 'mum'; reach()
    later(230, () => { pose('mum'); dots.set(1); tilt.kick(-34); dip.kick(260); out.set(1); say(`Only ${photos(hi() - lo())}`, 178); lock.jump(0); later(260, () => lock.set(1)); later(2100, quiet) })
    later(8200, hold); tickT = 0; count(); live.textContent = `Mum has your phone. She can see ${photos(hi() - lo())}.`; view.focus({ preventScroll: true })
  }
  function count() { since.set(tickT ? `For ${clock(tickT)}` : 'Just now', 1, true); later(1000, () => { if (phase === 'mum') { tickT++; count() } }) }
  function say(t: string, w: number) { says.set(t); said.set(1); iw.set(w); ih.set(37) }
  function quiet() { says.set(''); said.set(0); iw.set(122); ih.set(36) }
  /** A message that arrives now would be read by the wrong person, so it waits. */
  function hold() { if (held || phase !== 'mum') return; held = true; lock.set(1); say('1 message held', 196); dot.set(1); lock.kick(9); later(1900, quiet); live.textContent = 'A message arrived and is being held.' }
  function attempt(side: number) { tries[side]++; bump.kick(side ? -170 : 170); if (tries[0] + tries[1] === 1) later(1000, hold); live.textContent = `Nothing past this photo. ${wall(tries[0] + tries[1] - 1)}` }
  function take() {
    if (phase !== 'mum') return; clear(); held = true; phase = 'face'; reach(); flat(); pos.set(clamp(pos.to, lo(), hi() - 1)); over = 0
    out.set(0); tilt.kick(30); dip.kick(-200); says.set(''); said.set(0); dot.set(0); iw.set(124); ih.set(124); scan.set(1); ok.jump(0)
    later(620, () => ok.set(1)); later(1080, () => { scan.set(0); iw.set(122); ih.set(36); tell() }); live.textContent = 'You have your phone back.'
  }
  function tell() {
    miss = nearest(tries[0], tries[1], lo(), hi()); $(told, '.long').textContent = clock(Math.max(1, tickT)); $(told, '.tries').textContent = times(tries[0] + tries[1])
    solo.jump(0); one.style.visibility = ''; line.set('Did you tell your mum about the tattoo yet?', 1, true); sayW.set(miss >= 0 && roll[miss].id === 'tattoo' ? 'She nearly saw it' : 'Working on it', 1, true); note.querySelector('time')!.textContent = 'Held'; two.setAttribute('aria-label', sayW.text)
    pose('told'); chrome.set(1); dots.set(0); shut.set(0); even.set(1); later(240, () => report.set(1))
    // Then the photo she almost reached steps forward.
    if (miss >= 0) later(620, () => { thumbs[miss].hop.kick(16); tagged.set(1); later(260, () => { go(miss) }) })
    later(1250, () => { noted.jump(0); noted.set(1); noteO.set(1); live.textContent = `Mum had your phone for ${clock(Math.max(1, tickT))} and tried to see more: ${times(tries[0] + tries[1]).toLowerCase()}. June asks: did you tell your mum about the tattoo yet?`; two.focus({ preventScroll: true }) })
  }
  function answer(t: string) { line.set(`You: ${t}`); note.querySelector('time')!.textContent = 'Sent'; solo.set(1); sayW.set('Done'); two.setAttribute('aria-label', 'Done'); noted.kick(-.2); two.focus({ preventScroll: true }); live.textContent = `Sent to June: ${t}` }
  function done() { clear(); report.set(0); noteO.set(0); use.set(1); tagged.set(0); even.set(0); a.set(start); b.set(start + 1); pose('look'); go(start); pill.focus({ preventScroll: true }) }
  function go(i: number) { pos.set(clamp(i, 0, N - 1)); names() }
  function move(d: number) {
    if (phase === 'face') return; const [l, h] = phase === 'mum' || phase === 'trim' ? [lo(), hi() - 1] : [0, N - 1], to = at() + d; flat()
    if (to < l || to > h) { pos.kick(d * 3.4); if (phase === 'mum') { gapB.textContent = wall(tries[0] + tries[1]); attempt(+(d > 0)) } return } go(to)
  }

  /* ---------- hands ---------- */
  { // the big photo
    let p0 = 0, z0 = [0, 0]
    drag(view, {
      start: () => { if (phase === 'face') return false; p0 = pos.x; z0 = [zx.x, zy.x]; dragging = false },
      move: (dx, dy) => {
        dx /= scale; dy /= scale
        if (!dragging) { dragging = true; if (phase === 'mum') gapB.textContent = wall(tries[0] + tries[1]) }
        if (zoom.to > 1) { const X = bw.x * (zoom.x - 1) / 2, Y = bh.x * (zoom.x - 1) / 2, x = z0[0] + dx, y = z0[1] + dy, cx = clamp(x, -X, X), cy = clamp(y, -Y, Y); zx.jump(cx + rubber(x - cx, 60)); zy.jump(cy + rubber(y - cy, 60)); return }
        const span = bw.x + GAP(), [l, h] = phase === 'mum' || phase === 'trim' ? [lo(), hi() - 1] : [0, N - 1], q = p0 - dx / span, c = clamp(q, l, h); pos.jump(c + rubber((q - c) * span, 220) / span)
      },
      end: (vx, _vy, tapped) => {
        dragging = false; vx /= scale
        if (tapped) { const two_ = m.t - lastTap < 320 && performance.now() - tapAt < 320; lastTap = m.t; tapAt = performance.now(); if (two_ && phase !== 'trim') { tapAt = 0; const big = zoom.to === 1; big ? zoom.set(2.1) : flat(); if (big && phase === 'mum') zooms++ } return }
        if (zoom.to > 1) { const X = bw.x * (zoom.to - 1) / 2, Y = bh.x * (zoom.to - 1) / 2; zx.set(clamp(zx.x + vx * .12, -X, X)); zy.set(clamp(zy.x, -Y, Y)); return }
        const span = bw.x + GAP(), [l, h] = phase === 'mum' || phase === 'trim' ? [lo(), hi() - 1] : [0, N - 1], past = pos.x < l ? pos.x - l : pos.x > h ? pos.x - h : 0
        if (phase === 'mum' && Math.abs(past) * span > 44) attempt(+(past > 0))
        const base = Math.round(p0), to = Math.abs(vx) > 320 ? base - Math.sign(vx) : Math.round(pos.x); pos.v = clamp(-vx / span, -9, 9) * (past ? .2 : 1); pos.set(clamp(clamp(to, base - 1, base + 1), l, h)); names()
      },
    })
  }
  let tapAt = 0
  const local = (e: PointerEvent) => (e.clientX - screen.getBoundingClientRect().left) / scale, unit = (x: number) => (x - SX) / STEP
  ;([[gl, 0], [gr, 1]] as const).forEach(([el, right]) => {
    let grab = 0; const s = right ? b : a
    drag(el, {
      start: (e) => { grab = unit(local(e)) - s.x },
      move: (_x, _y, e) => {
        const u = unit(local(e)) - grab, [l, h] = right ? [Math.round(a.to) + 1, N] : [0, Math.round(b.to) - 1], c = clamp(u, l, h), was = Math.round(s.to); s.jump(c + rubber((u - c) * STEP, 14) / STEP)
        const now = clamp(Math.round(s.x), l, h); if (now !== was) thumbs[right ? Math.max(now, was) - 1 : Math.min(now, was)].hop.kick(6)
        const show = right ? now - 1 : now; if (show !== at()) go(show); else names()
      },
      end: () => { s.set(clamp(Math.round(s.x), right ? Math.round(a.to) + 1 : 0, right ? N : Math.round(b.to) - 1)); names() },
    })
    el.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); s.set(clamp(Math.round(s.to) + d, right ? lo() + 1 : 0, right ? N : hi() - 1)); go(right ? hi() - 1 : lo()) })
  })
  { // the middle of the frame moves the whole choice
    let u0 = 0, a0 = 0, n = 1
    drag(slide, { start: (e) => { u0 = unit(local(e)); a0 = lo(); n = hi() - lo() }, move: (_x, _y, e) => { const d = unit(local(e)) - u0, c = clamp(a0 + d, 0, N - n), x = c + rubber((a0 + d - c) * STEP, 14) / STEP, k = at() - lo(); a.jump(x); b.jump(x + n); const to = clamp(Math.round(x), 0, N - n) + clamp(k, 0, n - 1); if (to !== at()) go(to) }, end: (_x, _y, tapped) => { const l = clamp(Math.round(a.x), 0, N - n); a.set(l); b.set(l + n); if (tapped) go(clamp(Math.floor(u0), l, l + n - 1)); names() } })
  }
  { // run a finger along the roll
    drag(strip, {
      start: (e) => { const t = (e.target as HTMLElement).closest('.thumb'); if (!t || phase === 'mum') return false; const i = +(t as HTMLElement).dataset.i!; if (phase === 'trim') { if (i < lo()) a.set(i); else if (i >= hi()) b.set(i + 1); thumbs[i].hop.kick(7); go(i); return false } thumbs[i].hop.kick(7); go(i) },
      move: (_x, _y, e) => { const i = clamp(Math.floor(unit(local(e))), 0, N - 1); if (i !== at()) { thumbs[i].hop.kick(5); go(i) } }, end: () => {},
    })
  }
  pill.onclick = () => phase === 'look' ? choose() : lend()
  round.onclick = () => { if (phase === 'trim') return cancel(); const i = at(); loved.has(i) ? loved.delete(i) : loved.add(i); if (loved.has(i)) love.kick(8); names() }
  backB.onclick = island.onclick = take; one.onclick = () => answer('Not yet'); two.onclick = () => solo.to ? done() : answer(sayW.text)
  const keys = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1) } if (e.key === 'Escape') { if (phase === 'trim') { cancel(); pill.focus({ preventScroll: true }) } else if (phase === 'mum') take() } }
  root.addEventListener('keydown', keys)

  const GAP = () => 44
  /* ---------- drawing ---------- */
  function draw() {
    const w = bw.x, h = bh.x, span = w + GAP(), S = clamp(shut.x), T = clamp(trim.x), D = clamp(dots.x, 0, 1.1), E = clamp(even.x), C = clamp(chrome.x), R = clamp(report.x)
    phone.style.transform = `translate(-50%,0) scale(${scale.toFixed(4)}) translate(${bump.x.toFixed(2)}px,${dip.x.toFixed(2)}px) rotate(${tilt.x.toFixed(3)}deg)`
    // the photos
    const l = Math.round(a.to), r = Math.round(b.to) - 1; over = S > .5 ? pos.x < l ? pos.x - l : pos.x > r ? pos.x - r : 0 : 0
    const pull = over * span, z = Math.max(.9, zoom.x)
    shots.forEach((s, i) => {
      const d = i - pos.x, see = Math.abs(d) < 1.25 && (S < .02 || inside(i, l, r + 1) > 0 || S < 1 && Math.abs(d) < .02); s.el.style.visibility = see ? '' : 'hidden'; if (!see) return
      s.el.style.width = `${w.toFixed(2)}px`; s.el.style.height = `${h.toFixed(2)}px`; s.el.style.transform = `translate(${((393 - w) / 2 + d * span).toFixed(2)}px,${by.x.toFixed(2)}px)`; s.el.style.borderRadius = `${Math.max(br.x, Math.min(48, Math.abs(pull) * .7)).toFixed(2)}px`; const on = Math.abs(d) < .5 && z !== 1; s.img.style.transform = on ? `translate(${zx.x.toFixed(2)}px,${zy.x.toFixed(2)}px) scale(${z.toFixed(4)})` : ''
    })
    const g = Math.abs(pull), show = smooth((g - 34) / 46); gapEl.style.opacity = show.toFixed(3); gapEl.style.transform = `translate(${(pull > 0 ? 393 - g / 2 : g / 2).toFixed(2)}px,${(426 + (1 - show) * 8).toFixed(2)}px) translate(-50%,-50%)`
    // the roll: thumbs, then a folded roll, then page dots
    let x = 0; const cur = clamp(pos.x, 0, N - 1), widths = thumbs.map((_, i) => { const near = Math.max(0, 1 - Math.abs(i - cur)), k = lerp((N - 2.2) / (N - 1) + near * (2.2 - (N - 2.2) / (N - 1)), 1, E), ins = lerp(1, inside(i, l, r + 1), S); return { near, ins, w: lerp(UNIT * k - near * 6 * (1 - E), 7, clamp(D)) * ins, g: lerp(2, 7, clamp(D)) * ins, pad: near * 3 * (1 - E) * (1 - clamp(D)) } })
    const total = widths.reduce((s, q) => s + q.w + q.g, 0) - 2, left = lerp(SX, (393 - total) / 2, S); x = left
    const th = lerp(TH, 7, clamp(D)), edge: number[] = []
    thumbs.forEach((t, i) => {
      const q = widths[i], end = over && ((over > 0 && i === r) || (over < 0 && i === l)) ? Math.min(12, g * .12) * clamp(D) : 0; x += q.pad; edge.push(x); t.x = x; t.w = q.w
      const ww = q.w + end; t.el.style.visibility = ww < .4 ? 'hidden' : ''; t.el.style.width = `${Math.max(0, ww).toFixed(2)}px`; t.el.style.height = `${th.toFixed(2)}px`; t.el.style.transform = `translate(${(x - (over > 0 ? end : 0)).toFixed(2)}px,${(-t.hop.x * 1.2 + (TH - th) / 2).toFixed(2)}px)`
      t.el.style.borderRadius = `${lerp(4, 4, D)}px`; t.img.style.opacity = (1 - smooth(D * 1.3)).toFixed(3); t.el.style.backgroundColor = D > .02 ? `rgb(255 255 255/${lerp(.5, 1, q.near).toFixed(3)})` : ''
      t.el.style.opacity = lerp(1, lerp(.32, 1, clamp(inside(i, a.x, b.x))), T).toFixed(3); x += q.w + q.g + q.pad
    }); edge.push(x)
    const E_ = (u: number) => { const i = clamp(Math.floor(u), 0, N - 1); return lerp(edge[i], edge[i + 1], u - i) }, fa = E_(a.x), fb = E_(b.x) - 2
    strip.style.transform = `translateY(${sy.x.toFixed(2)}px)`
    frame.style.opacity = T.toFixed(3); frame.style.visibility = T > .01 ? '' : 'hidden'; frame.style.width = `${Math.max(0, fb - fa).toFixed(2)}px`; frame.style.transform = `translate(${fa.toFixed(2)}px,0) scaleY(${lerp(.86, 1, T).toFixed(4)})`
    gl.style.transform = `translateX(${(-lerp(4, 14, T)).toFixed(2)}px)`; gr.style.transform = `translateX(${lerp(4, 14, T).toFixed(2)}px)`
    const tx = miss >= 0 ? thumbs[miss].x + thumbs[miss].w / 2 : 0, half = 58, tc = clamp(tx, SX + half - 6, 393 - SX - half + 6), G = clamp(tagged.x, 0, 1.1); tag.style.opacity = clamp(tagged.x * 1.5).toFixed(3); tag.style.visibility = tagged.x > .01 ? '' : 'hidden'; tag.style.transformOrigin = `${half + tx - tc}px 0`; tag.style.transform = `translate(${(tc - half).toFixed(2)}px,${(TH + 11).toFixed(2)}px) scale(${lerp(.9, 1, G).toFixed(4)})`; (tag.firstElementChild as HTMLElement).style.left = `${(half + tx - tc - 4).toFixed(2)}px`
    // chrome
    for (const e of [bar, title]) e.style.opacity = C.toFixed(3); title.style.transform = `translateY(${((1 - C) * -8).toFixed(2)}px)`
    const tl = clamp(use.x); tools.style.opacity = tl.toFixed(3); tools.style.transform = `translateY(${((1 - tl) * 10).toFixed(2)}px)`; pill.style.width = `${pw.x.toFixed(2)}px`
    const sI = clamp(swapI.x), L = clamp(love.x, 0, 1.3); heart.style.opacity = (1 - sI).toFixed(3); heart.style.transform = `scale(${(lerp(1, .7, sI) * (1 + Math.max(0, love.x - love.to) * .3 + Math.max(0, love.v) * .012)).toFixed(4)})`; heart.style.fill = `rgb(255 45 85/${clamp(L).toFixed(3)})`; heart.style.stroke = L > .5 ? 'rgb(255 45 85)' : ''; cross.style.opacity = sI.toFixed(3); cross.style.transform = `rotate(${((1 - sI) * -45).toFixed(2)}deg) scale(${lerp(.7, 1, sI).toFixed(3)})`
    // the report
    told.style.visibility = R > .01 ? '' : 'hidden'; [...told.querySelectorAll<HTMLElement>('.row')].forEach((e, i) => { const k = smooth((report.x - i * .16) / .7); e.style.opacity = k.toFixed(3); e.style.transform = `translateY(${((1 - k) * (12 + i * 6)).toFixed(2)}px)` })
    const K = clamp(noted.x, 0, 1.2); note.style.opacity = (clamp(K * 1.6) * clamp(noteO.x)).toFixed(3); note.style.transform = `translateY(${((1 - noted.x) * -(640 - 60)).toFixed(2)}px) scale(${lerp(.5, 1, noted.x).toFixed(4)})`; const ac = smooth((noted.x - .6) / .4) * clamp(noteO.x), so = clamp(solo.x); one.parentElement!.style.opacity = ac.toFixed(3)
    one.style.opacity = (1 - clamp(so * 1.8)).toFixed(3); one.style.visibility = so > .98 ? 'hidden' : ''; one.style.width = `${(112 * (1 - so * .3)).toFixed(2)}px`; two.style.left = `${lerp(122, 0, solo.x).toFixed(2)}px`
    // the island
    island.style.width = `${iw.x.toFixed(2)}px`; island.style.height = `${ih.x.toFixed(2)}px`; island.style.borderRadius = `${lerp(18, 38, clamp((ih.x - 37) / 87)).toFixed(2)}px`; calm.style.opacity = clamp(said.x).toFixed(3); const lk = clamp(lock.x, 0, 1.3); hoop.style.transform = `translateY(${((1 - lk) * -3).toFixed(2)}px) rotate(${((1 - lk) * -14).toFixed(2)}deg)`
    const sc = clamp(scan.x), oy = clamp(ok.x), t = m.t / 1000; face.style.opacity = sc.toFixed(3); face.style.transform = `translate(-50%,-50%) scale(${lerp(.6, 1, sc).toFixed(3)})`; glyph.style.opacity = (1 - oy).toFixed(3); glyph.style.transform = `scale(${lerp(1, .8, oy).toFixed(3)}) translateY(${(Math.sin(t * 9) * (1 - oy) * 1.2).toFixed(2)}px)`; yes.style.strokeDashoffset = (1 - oy).toFixed(3); yes.style.opacity = oy > .02 ? '1' : '0'
    island.style.setProperty('--dot', clamp(dot.x * (1 - said.x), 0, 1.2).toFixed(3)); home.style.backgroundColor = D > .5 && S > .5 ? '#fff' : ''
    const O = clamp(out.x); chip.style.opacity = O.toFixed(3); chip.style.visibility = O > .005 ? '' : 'hidden'; chip.style.transform = beside ? `translate(${((1 - out.x) * -28).toFixed(2)}px,-50%) scale(${lerp(.95, 1, O).toFixed(4)})` : `translate(-50%,${((1 - out.x) * 20).toFixed(2)}px)`
    for (const s of [place, when, word, says, since, line, sayW]) s.draw()
  }
  function size() {
    beside = innerWidth >= 960; const room = beside ? 48 : 104; scale = Math.min(1, (innerHeight - room) / 876, (innerWidth - 20) / 424); phone.style.top = `${((innerHeight - (beside ? 0 : 76) - 876 * scale) / 2).toFixed(1)}px`
    Object.assign(chip.style, beside ? { left: `${innerWidth / 2 + 208 * scale + 32}px`, top: '50%', bottom: '' } : { left: '50%', top: '', bottom: '14px' }); chip.classList.toggle('stack', beside); draw()
  }
  addEventListener('resize', size); label('Show someone', true); reach(); names(); size()
  if (import.meta.env.DEV) Object.assign(window, { motion: m })
  return () => { m.stop(); removeEventListener('resize', size); root.removeEventListener('keydown', keys) }
}
