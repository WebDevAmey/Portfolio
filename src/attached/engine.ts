import { $, clamp, drag, lerp, Motion, smooth, Swap } from '../lib/motion'
import { boxes, files, rounded, upload } from './files'

type Phase = 'draft' | 'write' | 'ask' | 'ready' | 'sent' | 'answered' | 'ordered'
const PIC = 104, HOLE = 22, WAIT = 4200, LOAD = 1500, TALL = { sent: 64, answered: 128, ordered: 290 }

export function setup(root: HTMLElement) {
  const win = $(root, '.window'), compose = $(root, '.compose'), toast = $(root, '.toast'), bodyEl = $(root, '.body'), key = $(root, '.key'), hole = $(root, '.hole'), [path, fill] = [...root.querySelectorAll('.folder path')], caret = $(root, '.caret'), send = $(root, '.send'), slot = root.querySelector<SVGElement>('.slot')!, plane = root.querySelector<SVGElement>('.plane')!, left = $<HTMLButtonElement>(root, '.left'), undo = $(root, '.undo'), reply = $(root, '.reply'), dotsEl = $(root, '.dots'), order = $(root, '.order'), check = order.querySelector('path')!, live = $(root, '[role=status]'), ring = root.querySelector<SVGCircleElement>('.ring')!
  const m = new Motion(draw), dims = [...root.querySelectorAll<HTMLElement>('.dim')], caps = [...root.querySelectorAll<HTMLElement>('.cap')], capText = caps.map((c) => $(c, 'span'))
  const words = [...root.querySelectorAll<HTMLElement>('.w')].map((el, i) => ({ el, ink: m.spring(+(i < 2), .26, 0, true), x: m.spring(0, .38), y: m.spring(0, .38), ox: 0, oy: 0, below: false })), LAST = words.length - 1
  const shots = [...root.querySelectorAll<HTMLElement>('.shot')].map((el) => ({ el, x: m.spring(0, .46, .1), y: m.spring(0, .46, .1), w: m.spring(HOLE, .46, .06), h: m.spring(HOLE, .46, .06), r: m.spring(5, .4), o: m.spring(0, .2, 0, true), lift: m.spring(0, .28) }))
  const wall = [...root.querySelectorAll<HTMLElement>('.wall i')].map((el) => ({ el, p: m.spring(0, .52, .12), o: m.spring(0, .14, 0, true) }))
  let TRAY = 176, phase: Phase = 'draft', W = 620, base = 300, picked = -1, held = -1, hot = -1, near = false, stick: (() => void) | undefined, sentAt = 0, loadAt = -1, queued = false, penned = 1, off: (() => void)[] = [], tray = { l: 0, r: 0, t: 0, b: 0 }, tab = { x: 0, y: 0, w: 0, h: 26 }, cw = 0, path_ = { x0: 0, y0: 0, x1: 0, y1: 0, cx: 0, cy: 0 }, no = new Set<number>()
  const w = m.spring(620, .52, .06), h = m.spring(300, .52, .06), gap = m.spring(0, .46, .04), mark = m.spring(0, .34), open = m.spring(0, .46, .04), dim = m.spring(0, .3, 0, true), fold = m.spring(0, .32, 0, true), wait = m.spring(0, .28, 0, true), sw = m.spring(66, .36, .08), more = m.spring(0, .3, 0, true), tw = m.spring(0, .38), ringO = m.spring(1, .2, 0, true)
  const fly = m.spring(0, .62, 0), flyO = m.spring(0, .12, 0, true), home = m.spring(1, .28, .2), knock = m.spring(0, .4, .4), full = m.spring(0, .3, 0, true), typing = m.spring(0, .24, 0, true), undoO = m.spring(1, .2, 0, true), done = m.spring(0, .44), gaps = m.spring(1, .5), look = m.spring(0, .6, .1), uw = m.spring(84, .34, .06)
  const label = new Swap(m, $(root, '.send .word'), 'Send'), note = new Swap(m, $(root, '.left span')), line = new Swap(m, $(root, '.line span')), said = new Swap(m, $(root, '.reply .text')), file = $(root, '.file'), undoText = new Swap(m, $(root, '.undo span'))
  const toastW = () => Math.min(400, innerWidth - 24), gone = () => phase === 'sent' || phase === 'answered' || phase === 'ordered', later = (ms: number, run: () => void) => { off.push(m.after(ms, run)) }

  /** Read where the browser puts every word, then let each one slide there from where it was. */
  function flow(change?: () => void, now = false) {
    const was = words.map((q) => [q.ox, q.oy]); change?.()
    for (const q of words) { q.ox = q.el.offsetLeft; q.oy = q.el.offsetTop }
    tab.x = key.offsetLeft; tab.y = key.offsetTop + 1; const kw = key.offsetWidth
    words.forEach((q, i) => { q.below = q.oy > tab.y + 8; if (now) { q.x.jump(0); q.y.jump(0) } else { const dx = was[i][0] - q.ox, dy = was[i][1] - q.oy; if (dx || dy) { q.x.x += dx; q.y.x += dy; q.x.set(0); q.y.set(0) } } })
    now ? tw.jump(kw) : tw.set(kw); tab.w = kw
    base = bodyEl.offsetTop + bodyEl.offsetHeight + 22 + 60
    tray = { l: 10, r: W - 10, t: tab.y + tab.h, b: tab.y + tab.h + TRAY - 12 }
  }
  const top = () => bodyEl.offsetTop
  /** The photo under the pointer takes room from the other two. */
  function seat(i: number) { const n = files.length, g = 10, inner = tray.r - tray.l - 20 - g * (n - 1), k = (j: number) => hot < 0 ? 1 : j === hot ? 1.42 : .79, sum = files.reduce((s, _, j) => s + k(j), 0); let x = tray.l + 10; for (let j = 0; j < i; j++) x += inner * k(j) / sum + g; return { x, y: top() + tray.t + 10, w: inner * k(i) / sum, h: PIC } }
  const spot = () => ({ x: key.offsetLeft + hole.offsetLeft + 4, y: top() + key.offsetTop + 3, w: HOLE, h: HOLE })
  function go(i: number, to: { x: number; y: number; w: number; h: number }, r: number, now = false) { const s = shots[i]; for (const k of ['x', 'y', 'w', 'h'] as const) now ? s[k].jump(to[k]) : s[k].set(to[k]); now ? s.r.jump(r) : s.r.set(r) }
  const word = () => ({ x: tab.x + tab.w / 2 - 12, y: top() + tab.y + 6, w: 24, h: 16 })
  const clear = () => { for (const f of off) f(); off = [] }
  function button(text: string, waiting: boolean, now = false) { label.set(text, 1, now); const n = $(root, '.send .word').lastElementChild as HTMLElement, to = n.offsetWidth + (waiting ? 32 : 54); now ? sw.jump(to) : sw.set(to); wait.set(+waiting); home.set(+!waiting); send.setAttribute('aria-label', text) }
  function back(text: string, circle = false) { undoText.set(text); const n = $(root, '.undo span').lastElementChild as HTMLElement; uw.set(n.offsetWidth + (circle ? 47 : 28)); ringO.set(+circle); undo.setAttribute('aria-label', text) }
  function warm(i: number) { if (phase !== 'ask' || held !== -1 || i === hot) return; hot = i; shots.forEach((_, k) => go(k, seat(k), 9)) }
  function reach() {
    const c = gone(); compose.inert = c; toast.inert = !c; undo.inert = undoO.to === 0
    shots.forEach((s, i) => { s.el.inert = phase !== 'ask'; s.el.classList.toggle('pick', phase === 'ask' && held === -1); s.el.classList.toggle('no', no.has(i) && phase === 'ask'); capText[i].textContent = no.has(i) ? 'Maya said no' : files[i].when; s.el.setAttribute('aria-label', `Attach ${files[i].name}, ${capText[i].textContent}`); s.el.style.pointerEvents = phase === 'ask' ? '' : 'none'; s.el.style.zIndex = String(i === held || i === picked ? 5 : 3) })
    key.tabIndex = phase === 'ready' ? 0 : -1; key.classList.toggle('on', phase === 'ready'); left.disabled = phase !== 'ask' && phase !== 'draft'; left.classList.toggle('tab', phase === 'draft'); caret.classList.toggle('still', phase === 'draft' || phase === 'write')
  }

  /* ---------- writing ---------- */
  /** The grey suggestion turns to ink word by word, with the caret running along. */
  function accept() { if (phase !== 'draft') return; clear(); phase = 'write'; note.set(''); for (let i = 2; i <= LAST; i++) later((i - 2) * 24, () => { words[i].ink.set(1); penned = i }); reach(); live.textContent = 'Draft accepted.'; send.focus({ preventScroll: true }) }
  function ink() { for (const q of words) q.ink.set(1); penned = LAST }

  /* ---------- sending ---------- */
  function route(x1: number, y1: number, high: number) { const x0 = win.offsetWidth - 12 - 19, y0 = win.offsetHeight - 30; path_ = { x0, y0, x1, y1, cx: (x0 + x1) / 2 + 40, cy: Math.min(y0, y1) - high }; fly.jump(0); flyO.jump(1); home.jump(0) }
  /** The mail leaves, turns round, and lands on the word that promised a file. */
  function bounce() { clear(); ink(); phase = 'ask'; route(tab.x + tab.w / 2, top() + tab.y + 13, 74); fly.set(1); button('Which one?', true); later(330, () => { flyO.set(0); knock.kick(11); ask() }); reach() }
  function ask() {
    clear(); phase = 'ask'; hot = -1; loadAt = -1; queued = false; full.set(0); mark.feel(.3).set(1); dim.set(1); button('Which one?', true); note.set('Send without it')
    shots.forEach((s, i) => { if (i !== picked) { go(i, word(), 4, true); s.o.jump(0) } })
    later(110, () => { open.set(1); gap.set(TRAY); h.set(base + TRAY) })
    // They come out of the word itself, the nearest one first.
    shots.map((_, i) => i).sort((a, b) => Math.abs(seat(a).x - tab.x) - Math.abs(seat(b).x - tab.x)).forEach((i, k) => later(150 + k * 45, () => { shots[i].o.feel(.2).set(1); go(i, seat(i), 9) }))
    if (picked >= 0) later(150, () => { flow(() => key.classList.remove('room')); picked = -1 })
    reach(); live.textContent = no.size ? 'Choose another photo.' : 'You wrote attached, but there is no file. Choose one of three.'
  }
  function close() { open.set(0); gap.set(0); h.set(base); dim.set(0) }
  function choose(i: number) {
    clear(); hot = -1; picked = i; phase = 'ready'; queued = false
    if (!key.classList.contains('room')) flow(() => key.classList.add('room'))
    close(); go(i, spot(), 5); shots[i].lift.set(0)
    shots.forEach((s, k) => { if (k !== i) { s.o.feel(.1).set(0); go(k, { ...seat(k), y: seat(k).y - 14 }, 9) } })
    // The word itself fills up while the file goes.
    loadAt = m.t + 260; full.set(0); m.keep(LOAD + 400); later(260 + LOAD, loaded); tellSize()
    button('Send', false); reach(); live.textContent = `${files[i].name} is uploading.`; send.focus({ preventScroll: true })
  }
  const mb = () => parseFloat(files[picked].size)
  function tellSize() { if (phase !== 'ready' || picked < 0) return; const p = upload((m.t - loadAt) / LOAD); if (p >= 1) return; note.set(`Uploading ${(p * mb()).toFixed(1)} of ${files[picked].size}`, 1, note.text.startsWith('Up')); later(90, tellSize) }
  function loaded() { full.set(1); knock.kick(5); note.set(`${files[picked].name}, ${files[picked].size}`); live.textContent = `${files[picked].name} attached.`; if (queued) later(260, mail) }
  function cancel(keep = false) { if (phase !== 'ask' || !open.to && fly.to && fly.x < .9) return; clear(); phase = 'write'; picked = -1; hot = -1; if (key.classList.contains('room')) flow(() => key.classList.remove('room')); close(); mark.set(0); shots.forEach((s, i) => { s.o.set(0); go(i, word(), 4) }); button('Send', false); note.set(''); reach(); if (!keep) send.focus({ preventScroll: true }) }

  function mail() {
    clear(); queued = false; phase = 'sent'; const f = files[picked]; cw = toastW()
    route(win.offsetWidth + 150, -130, -40); fly.set(1); later(300, () => flyO.set(0))
    open.set(0); gap.set(0); dim.set(0); fold.set(1); w.set(cw); h.set(TALL.sent); more.jump(0); typing.jump(0); done.jump(0); undoO.jump(1); look.jump(0); gaps.jump(1); for (const t of wall) { t.p.jump(0); t.o.jump(0) }
    line.set('Sending', 1, true); file.textContent = f ? f.name : 'No attachment'; said.set(''); back('Undo', true)
    if (f) go(picked, { x: 14, y: 13, w: 38, h: 38 }, 8)
    $(root, '.sent').style.left = f ? '64px' : '18px'
    sentAt = m.t; m.keep(WAIT + 100); later(620, () => line.set('Sent to Maya')); later(2100, () => line.set('Delivered')); later(WAIT, opened); reach(); live.textContent = 'Sent to Maya. You can still undo.'; undo.focus({ preventScroll: true })
  }
  /** She opens it, looks closely, and writes back. */
  function opened() {
    phase = 'answered'; line.set(picked >= 0 ? 'Maya is looking' : 'Maya opened it'); undoO.set(0); look.set(1); reach()
    later(1100, () => { h.set(TALL.answered); more.set(1); typing.set(1); m.keep(1500) })
    later(2500, () => { typing.set(0); look.set(0); const f = files[picked], text = f ? f.reply : 'Attached where?'; said.set(text); line.set(f?.right ? 'Maya loves it' : 'Not quite'); live.textContent = `Maya replied: ${text}`; if (f?.right) later(1100, ordered); else { if (f) no.add(picked); back(f ? 'Send another' : 'Attach it'); undoO.set(1); reach(); undo.focus({ preventScroll: true }) } })
  }
  /** The photo you sent becomes the fourteen boxes. */
  function ordered() {
    phase = 'ordered'; h.set(TALL.ordered); for (const t of wall) t.el.style.backgroundImage = `url(${files[picked].src})`
    wall.forEach((t, i) => { const c = i % boxes.across, r = i / boxes.across | 0; later(110 + (c + r * 1.6) * 52, () => { t.o.set(1); t.p.set(1) }) })
    later(860, () => { gaps.set(.5); done.set(1); line.set('All sorted'); back('New email'); undoO.set(1); reach(); live.textContent = 'Maya ordered 14 boxes, arriving Thursday.'; undo.focus({ preventScroll: true }) })
  }
  function reopen() {
    const fresh = phase === 'ordered', again = phase === 'answered'; clear(); fold.set(0); w.set(W); h.set(base); more.set(0); typing.set(0); done.set(0); flyO.set(0); compose.style.visibility = ''
    if (fresh) { phase = 'draft'; shots[picked].o.set(0); picked = -1; no.clear(); full.set(0); mark.set(0); flow(() => key.classList.remove('room')); words.forEach((q, i) => q.ink.set(+(i < 2))); penned = 1; note.set('Finish the draft'); button('Send', false); h.set(base); reach(); left.focus({ preventScroll: true }); live.textContent = 'New email, with a suggested draft.'; return }
    if (again) { if (picked >= 0) go(picked, spot(), 5); phase = 'ready'; reach(); later(260, () => { ask(); shots.find((_, i) => !no.has(i))!.el.focus({ preventScroll: true }) }); return }
    phase = picked >= 0 ? 'ready' : 'write'; if (picked >= 0) go(picked, spot(), 5); else { mark.set(0); note.set('') }
    button('Send', false); reach(); live.textContent = 'Back to the draft.'; send.focus({ preventScroll: true })
  }

  send.onclick = () => { if (phase === 'draft') accept(); else if (phase === 'write') bounce(); else if (phase === 'ready') { if (full.to) mail(); else if (!queued) { queued = true; button('Sending', true); live.textContent = 'It will send when the upload is done.' } } else if (phase === 'ask') shots.forEach((s, i) => { s.y.kick(i === 1 ? -260 : -190) }) }
  left.onclick = () => { if (phase === 'draft') accept(); else if (phase === 'ask' && open.to) { shots.forEach((s) => s.o.set(0)); mark.set(0); picked = -1; if (key.classList.contains('room')) flow(() => key.classList.remove('room')); mail() } }
  key.onclick = () => { if (phase === 'ready') ask() }
  undo.onclick = reopen
  const esc = (e: KeyboardEvent) => {
    if (e.key === 'Tab' && !e.shiftKey && phase === 'draft') { e.preventDefault(); accept() }
    else if (e.key === 'Escape') cancel(); else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send.click() }
    else if (phase === 'ask' && open.to && +e.key >= 1 && +e.key <= files.length) choose(+e.key - 1)
    else if (phase === 'ask' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); const n = files.length, i = shots.findIndex((s) => s.el === document.activeElement), to = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n; shots[to].el.focus({ preventScroll: true }) }
  }
  const away = (e: PointerEvent) => { if (phase === 'ask' && !win.contains(e.target as Node)) cancel(true) }
  addEventListener('keydown', esc); root.addEventListener('pointerdown', away)

  shots.forEach((s, i) => {
    let px = 0, py = 0, fx = 0, fy = 0
    drag(s.el, {
      start: () => { if (phase !== 'ask' || held !== -1) return false; s.lift.set(.5) },
      move: (dx, dy, e) => {
        const box = win.getBoundingClientRect(); px = e.clientX - box.left; py = e.clientY - box.top
        if (held !== i) { held = i; fx = (px - dx - s.x.x) / s.w.x; fy = (py - dy - s.y.x) / s.h.x; reach(); s.lift.set(1) }
        stick = () => { s.x.jump(px - fx * s.w.x); s.y.jump(py - fy * s.h.x) }; stick()
        const close_ = py - top() < tray.t + (near ? 34 : 20)
        if (close_ !== near) { near = close_; if (near) knock.kick(5); const g = seat(i), n = near ? .42 : 1; s.w.feel(.3, .1).set(g.w * n); s.h.feel(.3, .1).set(g.h * n); flow(() => key.classList.toggle('room', near)) }
      },
      end: (_vx, vy, tapped) => { held = -1; stick = undefined; s.w.feel(.46, .06); s.h.feel(.46, .06); s.lift.set(0); const take = tapped || near || vy < -900; near = false; if (take) choose(i); else { s.y.v = clamp(vy, -1500, 1500); go(i, seat(i), 9) } reach() },
    })
    s.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') warm(i) }); s.el.addEventListener('pointerleave', () => { if (hot === i) warm(-1) }); s.el.addEventListener('focus', () => { if (s.el.matches(':focus-visible')) warm(i) }); s.el.addEventListener('blur', () => { if (hot === i) warm(-1) })
    s.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(i) } })
  })

  function draw() {
    stick?.()
    const ww = w.x, hh = h.x, f = clamp(fold.x), kx = Math.max(0, 1 + knock.x * .028)
    win.style.width = `${ww.toFixed(2)}px`; win.style.height = `${hh.toFixed(2)}px`; win.style.transform = `translate(-50%,-50%)`; win.style.borderRadius = `${lerp(14, 18, f).toFixed(2)}px`
    // The page of the letter shrinks with the window; the receipt grows into the same space.
    const k = ww / W; compose.style.transform = `translateX(-50%) scale(${k.toFixed(4)})`; compose.style.height = `${(hh / k).toFixed(2)}px`; compose.style.opacity = (1 - smooth(f * 1.9)).toFixed(3); compose.style.filter = f > .01 && f < .9 ? `blur(${(f * 6).toFixed(2)}px)` : ''; compose.style.visibility = f > .97 ? 'hidden' : ''
    const q = smooth((f - .35) / .6); toast.style.opacity = q.toFixed(3); toast.style.visibility = q > 0 ? '' : 'hidden'; toast.style.transform = `translate(-50%,${Math.max(0, (hh - h.to) / 2).toFixed(2)}px) scale(${lerp(1.06, 1, q).toFixed(4)})`; toast.style.width = `${cw}px`
    const d = clamp(dim.x); for (const e of dims) e.style.opacity = lerp(1, .32, d).toFixed(3)
    for (const o of words) { const mine = o.el === key, i = clamp(o.ink.x); o.el.style.transform = `translate(${mine ? 0 : o.x.x.toFixed(2)}px,${(o.y.x + (o.below ? gap.x : 0)).toFixed(2)}px)${mine ? ` scale(${kx.toFixed(4)})` : ''}`; o.el.style.opacity = (lerp(.36, 1, i) * (mine ? 1 : lerp(1, .28, d))).toFixed(3) }
    const c = words[Math.min(penned, LAST)]; caret.style.transform = `translate(${(c.ox + c.el.offsetWidth + 2).toFixed(1)}px,${(c.oy + 4 + (c.below ? gap.x : 0)).toFixed(1)}px)`; caret.style.opacity = (1 - clamp(d + f + mark.x)).toFixed(3)
    const u = clamp(open.x, 0, 1.1), mk = clamp(mark.x), x0 = tab.x + words.find((o) => o.el === key)!.x.x - 3, x1 = x0 + (tw.x + 6) * mk, y0 = tab.y, y1 = y0 + tab.h, l = lerp(x0, Math.min(tray.l, x0), clamp(u)), r = lerp(x1, Math.max(tray.r, x1), clamp(u)), b = lerp(y1, tray.b, u)
    key.firstElementChild!.setAttribute('style', `color:rgb(${lerp(23, 27, mk) | 0},${lerp(24, 74, mk) | 0},${lerp(26, 200, mk) | 0})`)
    path.setAttribute('d', mk < .01 ? '' : u < .01 ? rounded([[x0, y0, 7], [x1, y0, 7], [x1, y1, 7], [x0, y1, 7]]) : rounded([[x0, y0, 7], [x1, y0, 7], [x1, y1, 9 * Math.min(1, u * 2)], [r, y1, 14], [r, b, 14], [l, b, 14], [l, y1, 14], [x0, y1, 9 * Math.min(1, u * 2)]]))
    path.setAttribute('opacity', clamp(mk * 3).toFixed(3)); const up = loadAt < 0 ? 0 : upload((m.t - loadAt) / LOAD), xf = lerp(x0, x1, up); fill.setAttribute('d', up <= 0 || full.x > .99 ? '' : rounded([[x0, y0, 7], [xf, y0, 7], [xf, y1, 7], [x0, y1, 7]])); fill.setAttribute('opacity', (1 - clamp(full.x)).toFixed(3))
    shots.forEach((s, i) => {
      const L = s.lift.x, e = s.el, cx = i === picked ? 1 : 0, scale = f > 0 && !cx ? 1 : lerp(k, 1, f)
      e.style.width = `${s.w.x.toFixed(2)}px`; e.style.height = `${s.h.x.toFixed(2)}px`; e.style.borderRadius = `${s.r.x.toFixed(2)}px`; e.style.opacity = clamp(s.o.x).toFixed(3); e.style.visibility = s.o.x > .005 ? '' : 'hidden'
      e.style.transform = `translate(${(s.x.x * scale).toFixed(2)}px,${(s.y.x * scale).toFixed(2)}px) scale(${(scale * (1 + L * .04)).toFixed(4)})`
      if (cx) (e.firstElementChild as HTMLElement).style.scale = f > .5 ? (1 + look.x * .7).toFixed(4) : ''; else (e.firstElementChild as HTMLElement).style.scale = ''
      e.style.boxShadow = L > .01 ? `0 ${(14 * L).toFixed(1)}px ${(28 * L).toFixed(1)}px -6px rgb(16 32 80/${(.34 * L).toFixed(2)})` : ''
      const c = caps[i], g = seat(i), x = i === held ? g.x : s.x.x, cw_ = i === held ? g.w : s.w.x; c.style.width = `${cw_.toFixed(1)}px`; c.style.transform = `translate(${x.toFixed(2)}px,${(g.y + g.h + 7 + (1 - clamp(u)) * -10).toFixed(2)}px)`; c.style.opacity = (smooth((r - g.x - g.w) / 40 + .8) * smooth((b + top() - g.y - g.h - 24) / 16) * smooth((s.w.x - 60) / 40) * (1 - clamp(L))).toFixed(3)
    })
    const wt = clamp(wait.x); send.style.width = `${sw.x.toFixed(2)}px`; send.style.backgroundColor = `rgb(${lerp(23, 227, wt) | 0},${lerp(24, 235, wt) | 0},${lerp(26, 255, wt) | 0})`; send.style.color = `rgb(${lerp(255, 27, wt) | 0},${lerp(255, 74, wt) | 0},${lerp(255, 200, wt) | 0})`
    const hm = clamp(home.x, 0, 1.2); slot.style.opacity = clamp(home.x).toFixed(3); slot.style.transform = `translate(${((1 - hm) * -7).toFixed(2)}px,${((1 - hm) * 7).toFixed(2)}px)`
    // the plane
    const fo = clamp(flyO.x), t = clamp(fly.x), P = path_, bx = (a: number, b_: number, c_: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b_ + t * t * c_, dx = 2 * (1 - t) * (P.cx - P.x0) + 2 * t * (P.x1 - P.cx), dy = 2 * (1 - t) * (P.cy - P.y0) + 2 * t * (P.y1 - P.cy); plane.style.opacity = fo.toFixed(3); plane.style.visibility = fo > .005 ? 'visible' : 'hidden'; if (fo > .005) plane.style.transform = `translate(${(bx(P.x0, P.cx, P.x1) - 11).toFixed(2)}px,${(bx(P.y0, P.cy, P.y1) - 11).toFixed(2)}px) rotate(${(Math.atan2(dy, dx) * 180 / Math.PI + 45).toFixed(1)}deg) scale(${lerp(.75, 1, Math.sin(Math.PI * t)).toFixed(3)})`
    // the receipt
    ring.style.strokeDashoffset = clamp((m.t - sentAt) / WAIT).toFixed(4); const ro = clamp(ringO.x), uo = clamp(undoO.x); undo.style.width = `${uw.x.toFixed(2)}px`; undo.style.opacity = uo.toFixed(3); undo.style.visibility = uo > .01 ? '' : 'hidden'; (undo.firstElementChild as SVGElement).style.opacity = ro.toFixed(3); (undo.lastElementChild as HTMLElement).style.left = `${lerp(14, 33, ro).toFixed(2)}px`
    const a = clamp(more.x); reply.style.opacity = a.toFixed(3); reply.style.transform = `translateY(${((1 - a) * -8).toFixed(2)}px)`
    const ty = clamp(typing.x); dotsEl.style.opacity = ty.toFixed(3); if (ty > .01) [...dotsEl.children].forEach((e, i) => { const p = Math.max(0, Math.sin(m.t / 150 - i * .9)); (e as HTMLElement).style.transform = `translateY(${(-p * 3).toFixed(2)}px)`; (e as HTMLElement).style.opacity = lerp(.35, .9, p).toFixed(2) })
    const cols = boxes.across, G = 4 * clamp(gaps.x), cell = (cw - 32) / cols, high = 54
    wall.forEach((o, i) => { const c = i % cols, r = i / cols | 0, X = 16 + c * cell, Y = 136 + r * high, p = o.p.x, s = lerp(38 / cell, 1, p); o.el.style.visibility = o.o.x > .01 ? '' : 'hidden'; o.el.style.opacity = clamp(o.o.x * done_()).toFixed(3); o.el.style.width = `${(cell - G + .4).toFixed(2)}px`; o.el.style.height = `${(high - G + .4).toFixed(2)}px`; o.el.style.backgroundSize = `${cw - 32}px ${((cw - 32) * .714).toFixed(1)}px`; o.el.style.backgroundPosition = `${(-c * cell).toFixed(2)}px ${(-r * high - ((cw - 32) * .714 - high * 2) / 2).toFixed(2)}px`; const e = clamp(gaps.x * 2 - 1), R = (a: boolean) => `${lerp(a ? 12 : 3, 7, e).toFixed(1)}px`; o.el.style.borderRadius = `${R(c === 0 && !r)} ${R(c === cols - 1 && !r)} ${R(c === cols - 1 && !!r)} ${R(c === 0 && !!r)}`; o.el.style.transform = `translate(${lerp(14, X, p).toFixed(2)}px,${(lerp(13, Y, p) - Math.sin(Math.PI * clamp(p)) * 10).toFixed(2)}px) scale(${s.toFixed(4)})` })
    const dn = clamp(done.x); order.style.opacity = dn.toFixed(3); order.style.transform = `translateY(${((1 - dn) * 8).toFixed(2)}px)`; check.style.strokeDashoffset = (1 - smooth((done.x - .3) / .7)).toFixed(3)
    for (const s of [label, note, line, said, undoText]) s.draw()
  }
  /** The boxes leave with the receipt. */
  const done_ = () => phase === 'ordered' ? 1 : clamp(more.x)
  function size() { W = Math.min(620, innerWidth - 24); TRAY = PIC + (innerWidth <= 520 ? 56 : 72); compose.style.width = `${W}px`; cw = toastW(); flow(undefined, true); const c = gone(); if (phase === 'ask') gap.jump(TRAY); w.jump(c ? cw : W); h.jump(c ? TALL[phase as 'sent'] : base + (phase === 'ask' ? TRAY : 0)); if (phase === 'ask') shots.forEach((_, i) => go(i, seat(i), 9, true)); if (phase === 'ready') go(picked, spot(), 5, true) }
  addEventListener('resize', size); note.set('Finish the draft', 1, true); button('Send', false, true); size(); reach(); draw()
  if (import.meta.env.DEV) Object.assign(window, { motion: m })
  return () => { m.stop(); removeEventListener('resize', size); removeEventListener('keydown', esc); root.removeEventListener('pointerdown', away) }
}
