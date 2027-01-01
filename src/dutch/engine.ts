import { $, clamp, drag, lerp, Motion, Roll, smooth, Swap } from '../lib/motion'
import { cuts, dishes, money, open, owed, people, tipped, tips, total, wedge, wheels } from './bill'

const DIGITS = '0123456789', CASH = ['$', { faces: DIGITS, hides: true }, { faces: DIGITS }, '.', { faces: DIGITS }, { faces: DIGITS }]
type Stage = 'split' | 'asked' | 'seen' | 'excuse' | 'busy' | 'done'

export function setup(root: HTMLElement) {
  const table = $(root, '.table'), even = $<HTMLButtonElement>(root, '.even'), askB = $<HTMLButtonElement>(root, '.ask'), live = $(root, '[role=status].sr')
  const m = new Motion(draw), N = people.length
  let W = 720, H = 560, wide = true, stage: Stage = 'split', held = -1, order = 0, off: (() => void)[] = [], px = 0, py = 0
  /** Who shares each dish, and who the plate in your hand has passed over so far. */
  const eaters: number[][] = dishes.map(() => []); let brush: number[] = [], proof = false

  const plates = [...root.querySelectorAll<HTMLElement>('.plate')].map((el, d) => ({
    el, shade: $(el, '.shade'), x: m.spring(0, .44, .14), y: m.spring(0, .44, .14), s: m.spring(1, .4, .12), lift: m.spring(0, .26), rot: m.spring(0, .5, .3), o: m.spring(0, .24, 0, true), solo: m.spring(1, .26, 0, true), z: d,
    pieces: [...el.querySelectorAll<HTMLElement>('.piece')].map((p) => ({ el: p, w: m.spring(0, .42, .06), gap: m.spring(0, .42, .22), x: m.spring(0, .52, .12), y: m.spring(0, .52, .12), s: m.spring(1, .5, .08), o: m.spring(1, .3, 0, true), home: true, at: 0 })),
  }))
  const spots = [...root.querySelectorAll<HTMLElement>('.spot')].map((el, d) => ({ el, ring: $(el, '.ring'), take: $(el, '.take'), name: $(el, '.name'), faces: [...el.querySelectorAll<HTMLElement>('.ate img')].map((f) => ({ el: f, o: m.spring(0, .3), x: m.spring(0, .36, .1) })), price: new Swap(m, $(el, '.price'), money(dishes[d].cents)), x: 0, y: 0, r: 0 }))
  const seats = [...root.querySelectorAll<HTMLElement>('.seat')].map((el, p) => { const roll = new Roll(m, $(el, '.amount'), CASH, .55); roll.set([0, 0, 0, 0], true, true); return { el, tint: $(el, '.tint'), face: $(el, '.face'), tick: $(el, '.tick'), check: el.querySelector('path')!, roll, status: new Swap(m, $(el, '.status'), p ? '' : 'Paid the bill'), hot: m.spring(0, .24, 0, true), ok: m.spring(0, .4, .3), shake: m.spring(0, .5, .75), hop: m.spring(0, .4, .4), now: 0, x: 0, y: 0, w: 0, h: 0 } })
  const sum = new Roll(m, $(root, '.sum'), CASH, .6), state = new Swap(m, $(root, '.state'), 'to split'), hint = new Swap(m, $(root, '.hint')), label = new Swap(m, $(root, '.ask span')), bw = m.spring(120, .36, .08)
  const tipBox = $(root, '.tips'), tipB = [...tipBox.querySelectorAll('button')], knob = $(root, '.knob'), bubble = $(root, '.bubble'), words = $(bubble, 'span'), cash = $(root, '.cash'), square = $(root, '.square'), mark = square.querySelector('path')!, told = $(square, 'span')
  const evenO = m.spring(1, .22, 0, true), tipO = m.spring(0, .3, 0, true), kx = m.spring(0, .36, .1), kw = m.spring(60, .36, .1), talk = m.spring(0, .36, .22), fly = m.spring(0, .62, .04), flyO = m.spring(0, .18, 0, true), stack = m.spring(0, .6, .08), won = m.spring(0, .46, .1), hush = m.spring(0, .3, 0, true)
  let tip = 0, talker = 2, payer = 1, paidBack = 0, nudges = 0, cx = 360, cy = 222
  let left = total; sum.set(wheels(total), true, true)

  /* ---------- where things sit ---------- */
  function size() {
    wide = innerWidth >= 700; W = Math.min(720, innerWidth - 24)
    const gap = 10, sw = (W - 40 - gap * (N - 1)) / N, sh = wide ? 148 : 164; let y: number
    if (wide) {
      const pad = 40, free = (W - pad * 2 - dishes.reduce((s, d) => s + d.size, 0)) / (dishes.length - 1); let x = pad; const mid = 222
      dishes.forEach((d, i) => { spots[i].r = d.size / 2; spots[i].x = x + d.size / 2; spots[i].y = mid; x += d.size + free }); y = 382
    } else {
      const k = Math.min(1, (W - 60) / 320); dishes.forEach((d, i) => { spots[i].r = d.size * .72 * k / 2; spots[i].x = W * (i % 2 ? .73 : .27); spots[i].y = 172 + (i / 2 | 0) * 166 }); y = 456
    }
    H = y + sh + (wide ? 76 : 106); table.classList.toggle('slim', !wide); table.style.width = `${W}px`; table.style.height = `${H}px`; table.style.top = `${Math.max(12, (innerHeight - H) / 2)}px`; table.style.marginLeft = `${-W / 2}px`
    spots.forEach((s) => { const under = wide ? 222 + 188 / 2 + 10 : s.y + 70; for (const e of [s.ring, s.take]) Object.assign(e.style, { left: `${s.x - s.r}px`, top: `${s.y - s.r}px`, width: `${s.r * 2}px`, height: `${s.r * 2}px` }); Object.assign(s.name.style, { left: `${s.x - 80}px`, width: '160px', top: `${under}px` }) })
    cx = W / 2; cy = wide ? 222 : 244; Object.assign(square.style, { left: `${cx - 150}px`, top: `${cy - 22}px` }); seats.forEach((s, p) => { s.x = 20 + p * (sw + gap); s.y = y; s.w = sw; s.h = sh; Object.assign(s.el.style, { width: `${sw}px`, height: `${sh}px`, transform: `translate(${s.x}px,${s.y}px)` }) })
    plates.forEach((q, d) => { q.el.style.width = q.el.style.height = `${spots[d].r * 2}px`; q.x.jump(spots[d].x); q.y.jump(spots[d].y); q.s.jump(1) })
    piles(true)
  }
  /** What everyone owes right now. The tip only counts once every dish has a home. */
  const dues = () => { const d = owed(eaters); return open(eaters) ? d : tipped(d, tips[tip]) }
  function pickTip(i: number, now = false) { tip = i; const b = tipB[i]; now ? (kx.jump(b.offsetLeft), kw.jump(b.offsetWidth)) : (kx.set(b.offsetLeft), kw.set(b.offsetWidth)); tipB.forEach((e, k) => e.setAttribute('aria-pressed', String(k === i))) }
  /** Small plates line up from the right edge of a seat, each one over the last. */
  function piles(now = false) {
    seats.forEach((s, p) => {
      const mine = plates.flatMap((q, d) => eaters[d].includes(p) && !q.pieces[p].home ? [{ d, piece: q.pieces[p] }] : []).sort((a, b) => a.piece.at - b.piece.at), n = mine.length
      const box = wide ? 58 : 44, room = wide ? s.w - 28 - 88 : s.w - 20, step = Math.min(box * .6, (room - box) / Math.max(1, n - 1)), cy = wide ? s.y + s.h - 14 - box / 2 : s.y + 104
      mine.forEach(({ d, piece }, i) => {
        if (proof && p === talker) return; const share = eaters[d].length, c = cuts(people.map((_, k) => +eaters[d].includes(k)))[p], a = (c[0] + c[1]) / 2 * Math.PI / 180, r = spots[d].r
        const k = (share > 1 ? box * 1.24 : box) / (r * 2), pull = share > 1 ? r * k * .5 : 0
        const cx = wide ? s.x + s.w - 14 - box / 2 - (n - 1 - i) * step : s.x + 10 + box / 2 + i * step, x = cx - Math.cos(a) * pull, y = cy - Math.sin(a) * pull
        if (now) { piece.x.jump(x); piece.y.jump(y); piece.s.jump(k) } else { piece.x.set(x); piece.y.set(y); piece.s.set(k) }
      })
    })
  }

  /* ---------- the money ---------- */
  function add() {
    const live_ = eaters.map((e, d) => d === held ? brush : e), rest = open(live_), due = rest ? owed(live_) : tipped(owed(live_), tips[tip])
    seats.forEach((s, p) => { if (due[p] !== s.now) { s.roll.set(wheels(due[p]), due[p] > s.now); s.now = due[p] } s.hot.set(+(held >= 0 && brush.includes(p))) })
    const done = rest === 0, big = done ? due.reduce((a, b) => a + b, 0) : rest; if (big !== left) { sum.set(wheels(big), big > left); left = big }
    state.set(!done ? 'to split' : tip ? 'with tip' : 'in all'); if (stage === 'split') { evenO.set(+!done); tipO.set(+(done && held < 0)); tipBox.inert = !(done && held < 0); even.inert = done }
    spots.forEach((s, d) => { const n = live_[d].length; s.faces.forEach((f, p) => { const at = live_[d].indexOf(p), on = at >= 0 && d !== held; f.o.set(+on); if (on) f.x.set((at - (n - 1) / 2) * 21) }); s.price.set(n > 1 ? `${n} ways, ${money(Math.ceil(dishes[d].cents / n))}` : n ? people[live_[d][0]].name : money(dishes[d].cents)); s.take.setAttribute('aria-label', `${dishes[d].name}, ${money(dishes[d].cents)}. ${n ? `Shared by ${live_[d].map((p) => people[p].name).join(', ')}. Press Enter to take it back.` : 'Press Enter to split it between everyone, or 1, 2, 3 to pick people.'}`) })
    if (stage === 'split') { even.disabled = done; askB.disabled = !done || held >= 0 || due[1] + due[2] === 0; text(`Request ${money(due[1] + due[2])}`); hint.set(held >= 0 ? (brush.length === 0 ? 'Drag it over whoever ate it.' : brush.length === 1 ? `Drop it for ${brush[0] ? people[brush[0]].name : 'yourself'}, or keep going to share.` : `Drop it to share between ${brush.length}.`) : done ? 'Every dish has a home. Leave a tip?' : eaters.some((e) => e.length) ? 'Tap an empty plate to take it back.' : 'Drag a dish to whoever ate it.') }
  }
  function text(t: string, now = false) { if (label.text === t) return; label.set(t, 1, now); const n = $(root, '.ask>span').lastElementChild as HTMLElement; askB.setAttribute('aria-label', t); now ? bw.jump(n.offsetWidth + 32) : bw.set(n.offsetWidth + 32) }

  /* ---------- the plates ---------- */
  /** Slice the plate for these people. Slices sweep open from the cuts already there. */
  function slice(d: number, who: number[], now = false) { const q = plates[d], many = who.length > 1; q.solo.set(+!many); q.pieces.forEach((p, i) => { const on = who.length ? who.includes(i) : i === 0; now ? p.w.jump(+on) : p.w.set(+on); now ? p.gap.jump(+many) : p.gap.set(+many) }) }
  function serve(d: number, who: number[], v = [0, 0]) {
    const q = plates[d]; eaters[d] = [...who].sort((a, b) => a - b); slice(d, eaters[d]); order++
    q.pieces.forEach((p, i) => { if (!eaters[d].includes(i)) return; p.x.x = q.x.x; p.y.x = q.y.x; p.s.x = q.s.x; p.x.v = v[0]; p.y.v = v[1]; p.home = false; p.at = order; p.o.jump(1); seats[i].hop.kick(4) })
    q.lift.set(0); q.x.jump(spots[d].x); q.y.jump(spots[d].y); q.s.jump(1); piles(); add()
    live.textContent = `${dishes[d].name} goes to ${eaters[d].map((p) => people[p].name).join(', ')}. ${open(eaters) ? `${money(left)} left to split.` : 'Every dish has a home.'}`
  }
  function back(d: number) {
    const q = plates[d], had = eaters[d]; if (!had.length) return
    // The slices fly home still cut, then close up into one plate.
    for (const i of had) { const p = q.pieces[i]; p.x.set(spots[d].x); p.y.set(spots[d].y); p.s.set(1) }
    eaters[d] = []; piles(); add(); off.push(m.after(300, () => { if (!eaters[d].length && held !== d) { for (const p of q.pieces) p.home = true; for (const p of q.pieces) p.gap.set(0); off.push(m.after(150, () => { if (!eaters[d].length && held !== d) slice(d, []) })) } }))
    live.textContent = `${dishes[d].name} is back on the table.`
  }
  function all(d: number) { serve(d, people.map((_, i) => i)) }

  spots.forEach((s, d) => {
    let ox = 0, oy = 0, last = 0
    s.take.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || held !== -1 || stage !== 'split') return; if (eaters[d].length) s.faces.forEach((f) => { if (f.o.to) f.x.set(f.x.to * 1.35) }); else { plates[d].lift.set(.3); plates[d].rot.set(5) } })
    s.take.addEventListener('pointerleave', () => { if (held === d) return; plates[d].lift.set(0); plates[d].rot.set(0); s.faces.forEach((f, p) => { if (f.o.to) f.x.set((eaters[d].indexOf(p) - (eaters[d].length - 1) / 2) * 21) }) })
    const seatAt = (x: number, y: number) => seats.findIndex((t) => x > t.x - 5 && x < t.x + t.w + 5 && y > t.y - 8 && y < t.y + t.h + 40)
    drag(s.take, {
      start: () => { if (held !== -1 || stage !== 'split' || (eaters[d].length === 0 && plates[d].pieces.some((p) => !p.home))) return false; last = 0; if (!eaters[d].length) plates[d].lift.set(.45) },
      move: (dx, dy, e) => {
        if (eaters[d].length) return
        const q = plates[d], box = table.getBoundingClientRect(); px = e.clientX - box.left; py = e.clientY - box.top
        if (held !== d) { held = d; brush = []; q.z = 100 + ++order; ox = px - dx - q.x.x; oy = py - dy - q.y.x; q.lift.set(1); slice(d, [], true) }
        // A plate leans into the direction it is carried.
        q.rot.set(clamp((dx - last) * 1.6, -14, 14)); last = dx; q.x.jump(px - ox); q.y.jump(py - oy)
        const p = seatAt(px, py), low = smooth((py - s.y - s.r * .4) / (seats[0].y - s.y - s.r * .4)); q.s.feel(.18).set(lerp(1, Math.min(1, 80 / (s.r * 2)), low))
        // Held low, the plate rides on the finger itself so it never hides who is being picked.
        ox *= 1 - low * .06; oy *= 1 - low * .06
        if (p >= 0 && !brush.includes(p)) { brush = [...brush, p]; seats[p].hop.kick(3); slice(d, brush); add() } else if (p < 0 && py < seats[0].y - 24 && brush.length) { brush = []; slice(d, []); add() } else if (brush.length === 0) add()
      },
      end: (vx, vy, tapped) => {
        const q = plates[d]; q.lift.set(0); q.rot.set(0); if (tapped) { eaters[d].length ? back(d) : all(d); return }
        if (held !== d) return; held = -1; const who = brush; brush = []
        if (who.length) serve(d, who, [clamp(vx, -1200, 1200), clamp(vy, -1200, 1200)]); else { slice(d, []); q.x.v = clamp(vx, -2400, 2400); q.y.v = clamp(vy, -2400, 2400); q.x.set(s.x); q.y.set(s.y); q.s.feel(.4, .12).set(1); add() }
      },
    })
    s.take.addEventListener('keydown', (e) => {
      if (stage !== 'split' || held !== -1) return; const n = +e.key - 1
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); eaters[d].length ? back(d) : all(d) }
      else if (n >= 0 && n < N) { const had = eaters[d], who = had.includes(n) ? had.filter((p) => p !== n) : [...had, n]; if (!who.length) back(d); else if (!had.length) serve(d, who); else { eaters[d] = who.sort(); slice(d, who); plates[d].pieces.forEach((p, i) => { if (who.includes(i) && p.home) { p.x.x = s.x; p.y.x = s.y; p.s.x = 1; p.home = false; p.at = order } else if (!who.includes(i)) p.home = true }); piles(); add() ; live.textContent = `${dishes[d].name} is shared by ${who.map((p) => people[p].name).join(', ')}.` } }
    })
  })

  even.onclick = () => { let k = 0; dishes.forEach((_, d) => { if (!eaters[d].length) off.push(m.after(1 + k++ * 90, () => { if (!eaters[d].length && held !== d) all(d) })) }) }

  /* ---------- asking for it ---------- */
  function eat(p: number) { plates.forEach((q) => { if (!q.pieces[p].home) { q.pieces[p].o.set(0); q.pieces[p].s.set(q.pieces[p].s.to * .86) } }) }
  /** Once you have asked, the big number counts down what is still to come. */
  function owing(c: number) { sum.set(wheels(c), c > left); left = c; state.set('to come') }
  const later = (ms: number, run: () => void) => { off.push(m.after(ms, run)) }
  /** The money crosses the table: out of their seat, into yours. */
  function paid(p: number) {
    const s = seats[p], c = s.now; payer = p; s.status.set('Paid'); s.ok.set(1); s.hop.kick(5); eat(p); cash.textContent = money(c); fly.jump(0); flyO.jump(0); flyO.set(1); fly.set(1)
    later(330, () => { flyO.set(0); seats[0].hop.kick(6); paidBack += c; seats[0].status.set(`${money(paidBack)} back`); owing(left - c) }); live.textContent = `${people[p].name} paid ${money(c)}.`
  }
  function say(p: number, t: string) { talker = p; words.textContent = t; talk.x = Math.min(talk.x, .2); talk.set(1) }
  /** Lay their share out in front of them, bigger than they remember it. */
  function lay(p: number) {
    const mine = plates.flatMap((q, d) => eaters[d].includes(p) ? [{ d, piece: q.pieces[p] }] : []), s = seats[p], n = mine.length, gap = Math.min(76, (W - 110) / Math.max(1, n)), mid = clamp(s.x + s.w / 2, 60 + (n - 1) * gap / 2, W - 60 - (n - 1) * gap / 2)
    mine.forEach(({ d, piece }, i) => { const many = eaters[d].length > 1, c = cuts(people.map((_, k) => +eaters[d].includes(k)))[p], a = (c[0] + c[1]) / 2 * Math.PI / 180, r = spots[d].r, k = (many ? 156 : 96) / (r * 2), pull = many ? r * k * .5 : 0; later(1 + i * 60, () => { piece.x.set(mid + (i - (n - 1) / 2) * gap - Math.cos(a) * pull); piece.y.set(s.y - 66 - Math.sin(a) * pull); piece.s.set(k) }) })
  }
  tipB.forEach((b, i) => { b.onclick = () => { pickTip(i); add(); const [, x, y] = dues(); live.textContent = `${tips[i] ? `${tips[i]} percent tip` : 'No tip'}. You will ask for ${money(x + y)}.` } })
  askB.onclick = () => {
    const [, a, j] = dues(), last = j ? 2 : 1, name = people[last].name
    if (stage === 'split') {
      stage = 'asked'; tipO.set(0); tipBox.inert = true; even.disabled = true; askB.disabled = true; text('Requested'); hint.set(''); eat(0); paidBack = 0; nudges = 0; owing(a + j); live.textContent = `Requested ${money(a + j)}.`
      if (a) seats[1].status.set('Requested'); if (j) later(70, () => seats[2].status.set('Requested'))
      if (a && last === 2) later(1200, () => paid(1))
      later(2400, () => { seats[last].status.set('Seen 9:41'); hint.set(`${name} opened it. ${name} did not pay it.`); text(`Nudge ${name}`); askB.disabled = false; stage = 'seen'; live.textContent = `${name} has seen the request but not paid.` })
    } else if (stage === 'seen') {
      stage = 'busy'; nudges++; askB.disabled = true; seats[last].shake.kick(90); seats[last].status.set('Nudged'); hint.set('')
      later(700, () => seats[last].status.set('Typing…')); later(1700, () => { say(last, 'i only had like one bite'); hush.set(1); seats[last].status.set('Seen 9:43'); seats[last].hop.kick(3); text('Show the plate'); askB.disabled = false; stage = 'excuse'; live.textContent = `${name} says: I only had like one bite.` })
    } else if (stage === 'excuse') {
      stage = 'busy'; askB.disabled = true; talk.feel(.2).set(0); proof = true; hush.set(1); lay(last); hint.set(`${name}’s one bite.`); live.textContent = `You showed ${name} what they ate.`
      later(1500, () => { talk.feel(.36, .22); proof = false; piles(); say(last, 'ok ok'); seats[last].shake.kick(30); hint.set('') })
      later(2300, () => { talk.feel(.2).set(0); hush.set(0); paid(last) }); later(3000, () => finish(a > 0 && last === 2 ? `Ana paid first. ${name} needed proof.` : `${name} needed proof.`))
    } else if (stage === 'done') {
      for (const f of off) f(); off = []; stage = 'split'; talk.feel(.36, .22); stack.set(0); won.feel(.2).set(0); pickTip(0)
      seats.forEach((s, p) => { s.status.set(p ? '' : 'Paid the bill'); s.ok.feel(.2).set(0); s.ok.feel(.4, .3) })
      dishes.forEach((_, d) => { for (const p of plates[d].pieces) p.o.set(1); later(120 + d * 60, () => back(d)) })
    }
  }
  /** The empty plates clear themselves into one stack. */
  function finish(line: string) { stage = 'done'; stack.set(1); later(380, () => won.feel(.46, .1).set(1)); told.textContent = line; state.set('to come'); text('Start again'); askB.disabled = false; live.textContent = `All square. ${line}` }

  function draw() {
    plates.forEach((q, d) => {
      const c = cuts(q.pieces.map((p) => Math.max(0, p.w.x))), r = spots[d].r, up = clamp(q.lift.x), away = q.pieces.some((p) => !p.home), at = clamp(q.solo.x)
      q.el.style.zIndex = String(q.z); q.el.style.transform = `translate(${(-r).toFixed(2)}px,${(-r).toFixed(2)}px)`
      q.shade.style.opacity = (away ? 0 : at * lerp(.75, 1, up) * clamp(q.o.x)).toFixed(3); q.shade.style.transform = `translate(${q.x.x.toFixed(2)}px,${(q.y.x + up * 10 - (1 - q.o.x) * 16).toFixed(2)}px) scale(${(q.s.x * (1 + up * .02)).toFixed(4)})`
      q.pieces.forEach((p, i) => {
        const [a, b] = c[i], mid = (a + b) / 2 * Math.PI / 180, whole = b - a > 359, g = whole ? 0 : p.gap.x * r * .075, x = p.home ? q.x.x : p.x.x, y = p.home ? q.y.x - (1 - q.o.x) * 16 : p.y.x, s = p.home ? q.s.x * (1 + up * .045) : p.s.x
        p.el.style.visibility = b - a < .3 || p.o.x < .004 ? 'hidden' : ''; if (b - a < .3) return
        p.el.style.opacity = clamp(p.o.x * q.o.x).toFixed(3); p.el.style.clipPath = ''; p.el.style.transform = `translate(${(x + Math.cos(mid) * g * s).toFixed(2)}px,${(y + Math.sin(mid) * g * s).toFixed(2)}px) scale(${s.toFixed(4)})${p.home && Math.abs(q.rot.x) > .01 ? ` rotate(${q.rot.x.toFixed(2)}deg)` : ''}`
        p.el.style.filter = whole && p.home ? '' : `drop-shadow(0 ${(p.home ? 5 : 3) / s}px ${(p.home ? 6 : 4) / s}px rgb(20 20 30/.28))`; (p.el.firstElementChild as HTMLElement).style.clipPath = wedge(a, b)
      })
    })
    seats.forEach((s) => {
      s.roll.draw(); s.status.draw(); s.tint.style.opacity = clamp(s.hot.x).toFixed(3); s.face.style.transform = `translateX(${s.shake.x.toFixed(2)}px) scale(${(1 + s.hop.x * .035).toFixed(4)})`
      const k = clamp(s.ok.x, 0, 1.2); s.tick.style.opacity = clamp(k * 2).toFixed(3); s.tick.style.transform = `scale(${lerp(.6, 1, k).toFixed(3)})`; s.check.style.strokeDashoffset = (1 - clamp((s.ok.x - .35) / .6)).toFixed(3)
    })
    const K = clamp(stack.x), away = (1 - clamp(K * 2.2)) * lerp(1, .12, clamp(hush.x))
    spots.forEach((s) => {
      s.price.draw(); s.ring.style.transform = `translate(${((cx - s.x) * stack.x).toFixed(2)}px,${((cy - s.y) * stack.x).toFixed(2)}px)`; s.ring.style.zIndex = String(spots.filter((o) => o.r > s.r).length); s.ring.style.boxShadow = K > .01 ? `inset 0 0 0 1px #ededf0,0 ${(6 * K).toFixed(1)}px ${(14 * K).toFixed(1)}px -4px rgb(20 20 30/${(.16 * K).toFixed(3)})` : ''; s.name.style.opacity = away.toFixed(3)
      for (const f of s.faces) { const o = clamp(f.o.x); f.el.style.opacity = (o * away).toFixed(3); f.el.style.visibility = o > .01 ? '' : 'hidden'; f.el.style.transform = `translate(${(s.x + f.x.x - 15).toFixed(2)}px,${(s.y - 15).toFixed(2)}px) scale(${lerp(.8, 1, o).toFixed(3)})` }
    })
    const eo = clamp(evenO.x), to = clamp(tipO.x); even.style.opacity = String(even.disabled && stage !== 'split' ? 0 : eo); even.style.visibility = eo > .01 ? '' : 'hidden'; tipBox.style.opacity = to.toFixed(3); tipBox.style.visibility = to > .01 ? '' : 'hidden'; tipBox.style.transform = `translateY(${((1 - to) * 5).toFixed(2)}px)`; knob.style.width = `${kw.x.toFixed(2)}px`; knob.style.transform = `translateX(${kx.x.toFixed(2)}px)`
    { const s = seats[talker], k = talk.x, bw_ = bubble.offsetWidth, bx = clamp(s.x + 34 - 24, 12, W - 12 - bw_); bubble.style.opacity = clamp(k * 1.6).toFixed(3); bubble.style.visibility = k > .01 ? 'visible' : 'hidden'; bubble.style.transformOrigin = `${(s.x + 34 - bx).toFixed(1)}px 100%`; bubble.style.transform = `translate(${bx.toFixed(1)}px,${(s.y - 48).toFixed(1)}px) scale(${lerp(.86, 1, k).toFixed(4)})`; (bubble.lastElementChild as HTMLElement).style.left = `${(s.x + 34 - bx - 5).toFixed(1)}px` }
    { const a = seats[payer], b = seats[0], t = fly.x, o = clamp(flyO.x), x0 = a.x + 14, x1 = b.x + 14, y0 = a.y + a.h - 44; cash.style.opacity = o.toFixed(3); cash.style.visibility = o > .01 ? 'visible' : 'hidden'; cash.style.transform = `translate(${lerp(x0, x1, t).toFixed(2)}px,${(y0 - Math.sin(Math.PI * clamp(t)) * 74).toFixed(2)}px) scale(${lerp(.9, 1, o).toFixed(3)})` }
    const wn = clamp(won.x, 0, 1.2); square.style.opacity = clamp(wn * 1.5).toFixed(3); square.style.visibility = wn > .01 ? 'visible' : 'hidden'; (square.firstElementChild as SVGElement).style.transform = `scale(${lerp(.7, 1, wn).toFixed(4)})`; mark.style.strokeDashoffset = (1 - smooth((won.x - .35) / .65)).toFixed(3)
     sum.draw(); state.draw(); hint.draw(); label.draw(); askB.style.width = `${bw.x.toFixed(2)}px`
  }
  addEventListener('resize', size); size(); dishes.forEach((_, d) => slice(d, [], true)); text(`Request ${money(0)}`, true); pickTip(0, true); add(); tipBox.inert = true; plates.forEach((q, d) => m.after(60 + d * 55, () => q.o.set(1))); draw()
  if (import.meta.env.DEV) Object.assign(window, { motion: m })
  return () => { m.stop(); removeEventListener('resize', size) }
}
