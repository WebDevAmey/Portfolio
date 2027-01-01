import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as PE } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowsClockwise, CaretLeft, CaretRight, Check, Lock, Minus, SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react'
import { Dots } from './dots'
import { Game, build, type Hit } from './game'
import { place, stage, type Size } from './layout'
import { CATS, DOT, ITEMS, easy, free, fresh, groups, pickFor, sum, type Cat, type Group, type View } from './model'
import { Count, Glyph, PlayMark } from './Parts'
import { isOn, play as sound, setOn } from './sound'

const VIEWS: [View, string][] = [['kind', 'Kind'], ['age', 'Age'], ['size', 'Biggest']]
type Phase = 'idle' | 'freeing' | 'freed' | 'undoing' | 'checking' | 'playing'
type Match = Game & { span: number; high: number }
type Said = { name: string; color: string; what: string }
const pop = { initial: { opacity: 0, scale: 0.94 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.94 }, transition: { duration: 0.18 } }
const gb = (n: number) => `${n.toFixed(1)} GB`

export function Room() {
  const [items, setItems] = useState(ITEMS), [gone, setGone] = useState<string[]>([]), [picked, setPicked] = useState<string[]>([]), [view, setView] = useState<View>('kind'), [open, setOpen] = useState<Cat | null>(null), [phase, setPhase] = useState<Phase>('idle'), [hover, setHover] = useState<string | null>(null), [live, setLive] = useState(0), [pct, setPct] = useState(0), [note, setNote] = useState(''), [size, setSize] = useState<Size>({ w: 720, h: 144, cols: 80, rows: 16 }), [pull, setPull] = useState(false), [game, setGame] = useState<Game | null>(null), [served, setServed] = useState(false), [done, setDone] = useState(0), [said, setSaid] = useState<Said | null>(null), [tale, setTale] = useState(''), [loud, setLoud] = useState(isOn), [last, setLast] = useState('')
  const card = useRef<HTMLElement>(null), tank = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), path = useRef<SVGPathElement>(null), grip = useRef<HTMLDivElement>(null), bat = useRef<HTMLDivElement>(null), pad = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), go = useRef<HTMLButtonElement>(null), dots = useRef<Dots>(null), quick = useRef(false), batch = useRef<string[]>([]), checks = useRef(0), pulse = useRef(0), match = useRef<Match | null>(null), playing = phase === 'playing', base = size.cols * (size.w / size.cols) * (size.cols === 40 ? 32 / 40 : 16 / 80), refit = useRef(() => {})
  const calm = useReducedMotion(), here = useMemo(() => items.filter((i) => !gone.includes(i.id)), [items, gone]), list = useMemo(() => groups(here, view, open), [here, view, open]), chosen = useMemo(() => here.filter((i) => picked.includes(i.id)), [here, picked]), room = sum(chosen), space = free(here), busy = phase === 'freeing' || phase === 'undoing' || phase === 'checking' || playing
  const kind = open || view === 'size' ? 'discs' : view === 'age' ? 'stacks' : 'block'
  const layout = useMemo(() => (game ? stage(game.wall, size) : place(kind, list, groups(here, 'kind', null), picked, size)), [game, kind, list, here, picked, size])

  useLayoutEffect(() => {
    const d = (dots.current = new Dots(canvas.current!, path.current!, {
      edge: (x, on) => { const g = grip.current; if (g) { g.style.transform = `translateX(${x.toFixed(2)}px)`; g.dataset.on = String(on) } },
      tag: (x, on) => { const e = tag.current; if (e) { const w = e.offsetWidth / 2; e.style.transform = `translateX(${Math.max(0, Math.min(d.size.w - w * 2, x - w)).toFixed(1)}px)`; e.dataset.on = String(on) } },
      arrived: (n) => { const now = performance.now(); setLive(n); if (now - pulse.current > 70) { pulse.current = now; go.current?.animate([{ scale: '1.035' }, { scale: '1' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' }) } },
      bat: (x, y, w, h, lean, on) => { const b = bat.current; if (b) { b.style.opacity = on ? '1' : '0'; if (on) { b.style.width = `${w.toFixed(2)}px`; b.style.height = `${h.toFixed(2)}px`; b.style.transform = `translate(${(x - w / 2).toFixed(2)}px,${(y - h / 2).toFixed(2)}px) rotate(${lean.toFixed(2)}deg)` } } },
      scan: (p) => setPct(Math.round(p * 100)),
    }))
    if (import.meta.env.DEV) Object.assign(window, { headroom: d })
    const fit = () => { const c = card.current!.getBoundingClientRect(), t = tank.current!.getBoundingClientRect(), w = Math.round(t.width), m = match.current, cols = w < 480 ? 40 : 80; if (m && cols !== m.span) halt.current(); const rows = match.current ? match.current.high : cols === 40 ? 32 : 16, s: Size = { w, cols, rows, h: (w / cols) * rows }; d.resize(c.width, c.height, t.x - c.x, t.y - c.y, s); d.wake(); setSize((o) => (o.w === s.w && o.rows === s.rows ? o : s)) }; refit.current = fit
    const ro = new ResizeObserver(fit); ro.observe(card.current!); fit(); let vis = true; const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; d.show(vis && !document.hidden) }), hide = () => d.show(vis && !document.hidden); io.observe(card.current!); document.addEventListener('visibilitychange', hide); document.fonts.ready.then(fit)
    return () => { ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', hide); d.stop() }
  }, [])
  useLayoutEffect(() => refit.current(), [game])
  useLayoutEffect(() => { const d = dots.current!; d.sync(items); d.arrange(layout, picked, quick.current) }, [items, layout, picked])
  useLayoutEffect(() => { const g = list.find((v) => v.id === hover); dots.current!.point(g ? g.id : null, g?.items.map((i) => i.id) ?? [], g?.color ?? '#fff') }, [hover, list, layout])
  useEffect(() => { if (phase !== 'freed') return; const t = setTimeout(() => settle(), 10000); return () => clearTimeout(t) }, [phase])

  /** The undo time is over: the files are really gone. */
  const settle = () => { const b = batch.current; batch.current = []; setItems((l) => l.filter((i) => !b.includes(i.id))); setGone([]); setPhase('idle'); setTale(''); dots.current?.print(''); dots.current?.fresh(0) }
  const spot = (): [number, number] => { const c = card.current!.getBoundingClientRect(), b = go.current!.getBoundingClientRect(); return [b.x - c.x + b.width / 2, b.y - c.y + b.height / 2] }
  const pick = useCallback((p: string[] | ((o: string[]) => string[]), fast = false) => { quick.current = fast; setNote(''); setPhase((v) => { if (v === 'freed') queueMicrotask(settle); return v }); setPicked(p) }, [])
  const toggle = (g: Group, el?: Element | null) => {
    if (busy) return; const can = g.items.filter((i) => i.grade < 3).map((i) => i.id)
    if (!can.length) { if (g.items.length) setNote(`${g.name} can’t go, your Mac needs ${g.items.length > 1 ? 'them' : 'it'}.`); if (!calm) el?.animate([0, -5, 4, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, easing: 'ease-out' }); return }
    const box = layout.boxes.get(g.id); if (box) { const xs = box.filter((_, i) => i % 2 === 0), ys = box.filter((_, i) => i % 2); dots.current!.ripple((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, 0.55) }
    pick((o) => (can.every((i) => o.includes(i)) ? o.filter((i) => !can.includes(i)) : [...o.filter((i) => !can.includes(i)), ...can]))
  }
  const enter = (g: Group, el?: Element | null) => { if (kind === 'block' && g.cat) { if (g.items.length) { quick.current = false; setHover(null); setOpen(g.cat) } } else toggle(g, el) }
  const change = (v: View) => { quick.current = false; setHover(null); setOpen(null); setNote(''); setView(v) }
  const main = async () => {
    const d = dots.current!; if (playing) { match.current?.finish(); setServed(true); return } if (busy) return
    if (phase === 'freed') { const b = batch.current; batch.current = []; setLive(0); setTale(''); d.print(''); d.fresh(0); setPhase('undoing'); const run = d.send(b, spot(), true); setGone((o) => o.filter((i) => !b.includes(i))); setPicked(b); await run; setPhase('idle'); return }
    if (!picked.length) { pick(easy(here)); return }
    const ids = [...picked]; batch.current = ids; setHover(null); setLive(0); setNote(''); setPhase('freeing'); await d.send(ids, spot(), false); setGone((o) => [...o, ...ids]); setPicked([]); quick.current = false; setPhase('freed'); setTale(''); mark(ids); d.ripple(d.layout ? d.size.w * 0.86 : 0, d.size.h / 2, 0.9)
  }
  const check = async () => {
    if (busy) return; if (phase === 'freed') settle(); setHover(null); setPct(0); setNote(''); setPhase('checking'); await dots.current!.scan(); setPhase('idle'); const had = items.some((i) => i.id.startsWith('new') && !gone.includes(i.id))
    if (had) setNote('Nothing new since last time.'); else { const n = fresh(++checks.current); quick.current = false; setItems((l) => [...l, n]); setNote(`Found ${gb(n.gb)} of new caches.`) }
  }

  /** The files that just went leave their number in the space they made. */
  const mark = (ids: string[], block = kind === 'block') => { const d = dots.current!, l = place('block', groups(here.filter((i) => !ids.includes(i.id)), 'kind', null), [], [], small()), s = small(), p = s.w / s.cols, gone = here.filter((i) => ids.includes(i.id)); if (!block) return; const from = Math.ceil(l.edge / p) + 1; d.fresh(Math.ceil(sum(gone) / DOT / s.rows) * p); const n = sum(gone), room = s.cols - from - 1, text = [`+${n.toFixed(1)}`, `+${Math.round(n)}`, `${Math.round(n)}`].find((t) => t.length * 6 - (t.includes('.') ? 5 : 1) <= room) ?? ''; d.print(text, '#ffffff', 0.62, (from + s.cols) / 2, s.cols === 40 ? s.rows - 6 : s.rows / 2, s.cols - from - 1) }
  const small = (): Size => { const cols = size.cols, rows = cols === 40 ? 32 : 16; return { w: size.w, cols, rows, h: (size.w / cols) * rows } }

  // Playing: the edge becomes a bat, the picked files become bricks, and the files that stay bounce the ball.
  const start = () => {
    if (busy) return; const d = dots.current!; let ids = picked; if (phase === 'freed') { settle(); ids = [] } const left = here.filter((i) => items.includes(i)); if (!ids.length) ids = easy(left); if (!ids.length) return
    const tall = size.cols === 40, p = size.w / size.cols, across = tall ? 40 : Math.min(42, Math.floor(16 + 184 / p)), along = tall ? 60 : 80, picks = left.filter((i) => ids.includes(i.id)), rest = groups(left, 'kind', null).flatMap((g) => g.items).filter((i) => !ids.includes(i.id)), find = (h: Hit) => left.find((i) => i.id === h.file.id)!
    const g = new Game(build(rest, picks, along, across)), need = () => (picks.reduce((a, i) => a + i.gb, 0) - g.broken * DOT).toFixed(1); let quiet = 0, bright = 0
    const say = (h: Hit, what: string, long = 1.1) => { const i = find(h), [x] = d.px(h.u, h.v); d.tagX = x; d.tagT = long; setSaid({ name: i.name, color: CATS[i.cat].color, what }) }, score = (text: string, color: string, level: number) => { const f = g.wall.front + 1, a = tall ? [20, (f + along) / 2, 38] : [(f + along - 2) / 2, across / 2, along - f - 4]; d.print(text, color, level, a[0], a[1], a[2]) }
    const hum = (color = '#8fa0c0', level = 0.36) => { clearTimeout(quiet); quiet = window.setTimeout(() => match.current === g && !g.ended && score(need(), color, level), 1000) }
    g.on = {
      serve: () => { setServed(true); sound.serve(); d.kick = 0.7 },
      bat: (b, off) => { d.kick = 1; const [x, y] = d.px(b.u, b.v); d.ripple(x, y, 0.32); d.warm(x, y, 0.9, 1.8); sound.bat(); if (Math.abs(off) > 0.8) d.lean *= 1.6; navigator.vibrate?.(6) },
      side: (b) => { const [x, y] = d.px(b.u, b.v); d.warm(x, y, 0.8, 1.5) },
      keep: (h) => { const [x, y] = d.px(h.u, h.v); d.ripple(x, y, 0.4); d.flash(h.file.id); say(h, 'kept', 0.9); sound.keep() },
      crack: (h) => { const i = find(h), b = g.balls[0]; d.burst(h.file.id, h.dots, h.u, h.v, 0.7, b ? b.dv * 0.6 : 0, 270); setLive(g.broken); if (performance.now() > bright) score(need(), '#8fa0c0', 0.36); sound.crack(g.streak); say(h, `${(h.file.left * DOT).toFixed(1)} GB left`); if (b) b.tint = CATS[i.cat].color },
      go: (h, end) => { const i = find(h), [x, y] = d.px(h.u, h.v); d.burst(h.file.id, h.dots, h.u, h.v, 0.75, 0, end ? 430 : 330); d.ripple(x, y, end ? 1.3 : 0.85); d.shake = end ? 1.5 : 0.8; if (!end) g.slow = 0.42; setLive(g.broken); setDone(g.done.length); say(h, 'let go', 1.5); if (!end) { bright = performance.now() + 1000; score(i.gb.toFixed(1), CATS[i.cat].color, 1); hum() } sound.go(g.done.length + 3); navigator.vibrate?.(14) },
      split: (b) => { const [x, y] = d.px(b.u, b.v); d.warm(x, y, 1, 2.4) },
      miss: () => { d.shake = 0.7; d.lean = 22; sound.miss(); setNote('Missed. Here comes another.'); window.setTimeout(() => match.current === g && setNote(''), 1800) },
      won: () => { clearTimeout(quiet); sound.won(); score(sum(picks).toFixed(1), '#ffffff', 1); window.setTimeout(() => match.current === g && close(g), calm ? 700 : 1900) },
    }
    match.current = Object.assign(g, { span: size.cols, high: tall ? along : across }) as Match; setHover(null); setOpen(null); setView('kind'); setNote(''); setTale(''); setLive(0); setDone(0); setServed(false); setSaid(null); quick.current = false; setPicked(ids); setPhase('playing'); setGame(g); d.point(null, [], '#fff'); d.over = false; d.play(g); score(need(), '#8fa0c0', 0.36); requestAnimationFrame(() => { pad.current?.focus({ preventScroll: true }); if (tall) card.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }) })
  }
  /** Ends the game. Files that were let go are gone, half broken ones are put back whole. */
  const close = (g: Game) => {
    if (match.current !== g) return; const d = dots.current!, ids = g.done.map((f) => f.id), all = ids.length === g.picks.length; match.current = null; const secs = Math.max(1, Math.round(g.clock)); d.print(''); d.play(null, ids); quick.current = false; setGame(null); batch.current = ids; setGone((o) => [...o, ...ids]); setPicked((p) => (ids.length ? [] : p)); setNote('')
    setTale(all && !g.helped ? `Cleared in ${secs} seconds, ${g.misses ? `${g.misses} missed` : 'none missed'}` : ids.length ? all ? `${ids.length} files cleared` : `${ids.length} of ${g.picks.length} files cleared` : ''); setPhase(ids.length ? 'freed' : 'idle'); if (ids.length) mark(ids, true); requestAnimationFrame(() => card.current?.focus({ preventScroll: true }))
  }
  const halt = useRef(() => {}); halt.current = () => { if (match.current) close(match.current) }
  useEffect(() => {
    if (!game) return; const down = new Set<number>()
    const aim = (e: globalThis.PointerEvent) => { const r = tank.current!.getBoundingClientRect(), p = size.w / size.cols; game.aim = (dots.current!.tall ? e.clientX - r.x : e.clientY - r.y) / p }
    const press = (e: globalThis.PointerEvent) => { if ((e.target as Element).closest?.('button')) return; aim(e); if (card.current!.contains(e.target as Node)) game.serve() }
    const way = (e: globalThis.KeyboardEvent) => ({ ArrowUp: -1, ArrowLeft: -1, w: -1, a: -1, ArrowDown: 1, ArrowRight: 1, s: 1, d: 1 })[e.key]
    const key = (e: globalThis.KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const v = way(e); if (v) { e.preventDefault(); down.delete(v); down.add(v); game.dir = v } else if (e.key === 'Escape') { e.preventDefault(); halt.current() } else if ((e.key === ' ' || e.key === 'Enter') && !(e.target as Element).closest?.('button')) { e.preventDefault(); game.serve() } }
    const up = (e: globalThis.KeyboardEvent) => { const v = way(e); if (v) { down.delete(v); game.dir = [...down].at(-1) ?? 0 } }, blur = () => { down.clear(); game.dir = 0 }
    addEventListener('pointermove', aim); addEventListener('pointerdown', press); addEventListener('keydown', key); addEventListener('keyup', up); addEventListener('blur', blur)
    return () => { removeEventListener('pointermove', aim); removeEventListener('pointerdown', press); removeEventListener('keydown', key); removeEventListener('keyup', up); removeEventListener('blur', blur) }
  }, [game, size])

  // Pulling the edge: the handle stays under the finger and the files are chosen to match.
  const from = useRef<{ x: number; edge: number; full: number; most: number } | null>(null)
  const grab = (e: PE<HTMLDivElement>) => { if (busy || kind !== 'block' || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const d = dots.current!; from.current = { x: e.clientX, edge: d.e, full: place('block', groups(here, 'kind', null), [], [], size).edge, most: sum(here.filter((i) => i.grade < 3)) }; d.held = d.e; setLast(''); setPull(true); setHover(null) }
  const drag = (e: PE<HTMLDivElement>) => { const f = from.current; if (!f) return; const per = (size.w / size.cols) / (size.rows * DOT), low = f.full - f.most * per, raw = f.edge + e.clientX - f.x, x = raw > f.full ? f.full + 14 * (1 - Math.exp((f.full - raw) / 60)) : raw < low ? low - 14 * (1 - Math.exp((raw - low) / 60)) : raw; dots.current!.held = x; const n = pickFor(here, (f.full - x) / per); if (n.join() !== picked.join()) { const more = n.length > picked.length, i = more ? here.find((v) => v.id === n.at(-1)) : undefined; setLast(i ? i.name : ''); navigator.vibrate?.(5); pick(n, true) } }
  const drop = () => { if (!from.current) return; from.current = null; dots.current!.held = null; setPull(false) }
  const nudge = (e: KeyboardEvent) => { const all = pickFor(here, 1e4), n = pickFor(here, room).length; const k = { ArrowLeft: n + 1, ArrowUp: n + 1, ArrowRight: n - 1, ArrowDown: n - 1, Home: 0, End: all.length }[e.key]; if (k === undefined || busy) return; e.preventDefault(); pick(all.slice(0, Math.max(0, k))) }
  const at = (e: PE) => { const r = tank.current!.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y] as const }
  const move = (e: PE) => { if (from.current) return; const [x, y] = at(e), d = dots.current!; d.mx = x; d.my = y; d.over = e.pointerType === 'mouse' && !busy; d.wake(); if (e.pointerType === 'mouse' && !busy) { const h = layout.hit(x, y); if (h !== hover) setHover(h) } }

  const target = list.find((g) => g.id === hover), only = chosen.filter((i) => i.grade === 2), shown = phase === 'freeing' || playing ? Math.min(space + room, space + live * DOT) : phase === 'undoing' ? Math.max(space, space + sum(chosen) - live * DOT) : space
  const text = playing ? (note ? note : !served ? 'Move to steer, press to serve.' : `${done} of ${chosen.length} let go`) : phase === 'freeing' ? `Letting go of ${chosen.length} ${chosen.length === 1 ? 'thing' : 'things'}` : phase === 'undoing' ? 'Putting everything back' : phase === 'checking' ? `Checking your disk, ${pct}%` : note ? note : phase === 'freed' ? 'Changed your mind? You have 10 seconds.' : chosen.length ? (only.length ? `${only.length > 1 ? `${only.length} of these are your only copies` : `${only[0].name}: this is your only copy`}.` : chosen.every((i) => i.grade === 0) ? 'All safe. Your Mac won’t miss any of it.' : 'Nothing you can’t download again.') : kind === 'stacks' ? 'Pick a stack to let go of everything that old.' : kind === 'discs' ? 'Bigger circles take more space. Pick any to let go.' : easy(here).length ? 'Pull the bright edge left to make room.' : 'All tidy. Pull the edge if you need more room.'
  const label = playing ? 'Finish for me' : phase === 'freeing' ? 'Making room' : phase === 'undoing' ? 'Undoing' : phase === 'freed' ? 'Undo' : chosen.length ? `Free ${gb(room)}` : easy(here).length ? 'Pick what’s safe' : 'All tidy'
  const heading = open ? CATS[open].name : null
  return (
    <main>
      <section ref={card} tabIndex={-1} className="card" data-phase={phase} aria-label="Storage" onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(null); setHover(null) } }}>
        <header>
          <div><h1><Count value={shown} unit="GB" /><span className="of">free of 512</span></h1>
            <p className="next"><AnimatePresence mode="popLayout" initial={false}>{chosen.length > 0 && !busy ? <motion.span key="then" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>{gb(space + room)} once this is gone</motion.span> : <motion.span key={phase === 'freed' ? 'freed' : playing ? 'play' : 'used'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>{phase === 'freed' ? tale || 'Room to breathe' : playing ? 'Solid files stay, rings can go' : 'Each dot is 400 MB'}</motion.span>}</AnimatePresence></p></div>
          <div className="tools"><div className="views" role="radiogroup" aria-label="Sort dots by">{VIEWS.map(([v, n]) => <button key={v} type="button" role="radio" aria-checked={view === v} disabled={busy} onClick={() => change(v)}>{view === v && <motion.i layoutId="view" transition={{ type: 'spring', duration: 0.38, bounce: 0.12 }} />}<span>{n}</span></button>)}</div>
            {playing ? <button type="button" className="again" aria-label="Sound" aria-pressed={loud} onClick={() => { setOn(!loud); setLoud(!loud) }}>{loud ? <SpeakerHigh size={18} weight="bold" /> : <SpeakerSlash size={18} weight="bold" />}</button> : <button type="button" className="again" aria-label="Check the disk again" disabled={busy} onClick={check}><ArrowsClockwise size={18} weight="bold" /></button>}</div>
        </header>
        <div className="well">
          <div ref={tag} className="tag" aria-hidden="true">{playing ? said && <><b style={{ color: said.color }}>{said.name}</b> {said.what}</> : target && <><b style={{ color: target.color }}>{target.name}</b> {gb(sum(target.items))}</>}</div>
          <div ref={tank} className="tank" style={{ height: size.h, marginBottom: playing && size.cols === 80 ? 'var(--over)' : undefined, '--over': `${base - size.h}px` } as CSSProperties} onPointerMove={move} onPointerDown={(e) => { if (!busy && !e.button) { move(e); dots.current!.over = true; dots.current!.pressing = true; const up = () => { dots.current!.pressing = false; removeEventListener('pointerup', up); removeEventListener('pointercancel', up) }; addEventListener('pointerup', up); addEventListener('pointercancel', up) } }} onPointerLeave={() => { dots.current!.over = false; if (!from.current) setHover(null) }} onClick={(e) => { const [x, y] = at(e as unknown as PE); if (busy) return; dots.current!.ripple(x, y); const g = list.find((v) => v.id === layout.hit(x, y)); if (g) enter(g) }}>
            {playing && <div ref={pad} className="pad" tabIndex={0} role="application" aria-label="Break the picked files. Arrow keys move the bat, space serves, Escape stops." />}
            <div ref={bat} className="bat" aria-hidden="true" />
            <div ref={grip} className="grip" role="slider" tabIndex={kind === 'block' && !busy ? 0 : -1} aria-label="Room to make" aria-valuemin={0} aria-valuemax={sum(here.filter((i) => i.grade < 3))} aria-valuenow={room} aria-valuetext={`${gb(room)} picked`} data-pull={pull} data-hint={!picked.length && phase === 'idle'} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onClick={(e) => e.stopPropagation()} onKeyDown={nudge}><i /><output data-on={pull}>{room ? `+${gb(room)}` : 'Pull left'}{pull && last && room > 0 && <small key={last}>{last}</small>}</output></div>
          </div>
          <div className="axis" aria-hidden="true" data-away={playing}><AnimatePresence initial={false}><motion.div key={kind + (open ?? '')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>{layout.labels.map((l, i) => <span key={l.id} data-hot={hover === l.id} style={{ left: l.x, '--shift': kind !== 'block' ? '-50%' : i === 0 ? '0%' : i === 4 ? '-100%' : '-50%' } as CSSProperties}>{l.text}</span>)}</motion.div></AnimatePresence></div>
        </div>
        <div className="list" data-back={!!open} data-away={playing} inert={playing}>
          <AnimatePresence mode="popLayout" initial={false} custom={open ? 1 : -1}><motion.div key={view + (open ?? '')} className="rows" initial={{ opacity: 0, x: calm ? 0 : open ? 18 : -18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: calm ? 0 : open ? -18 : 18 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}>
            {open && <button type="button" className="back" onClick={() => { setOpen(null); setHover(null) }}><CaretLeft size={15} weight="bold" />{heading}</button>}
            {list.map((g) => { const can = g.items.filter((i) => i.grade < 3), n = can.filter((i) => picked.includes(i.id)).length, state = n === 0 ? 'false' : n === g.items.length ? 'true' : 'mixed', deep = kind === 'block', locked = !can.length && g.items.length > 0, tick = <span className="tick">{locked ? <Lock size={12} weight="fill" /> : state === 'mixed' ? <Minus size={11} weight="bold" /> : <Check size={11} weight="bold" />}</span>
              return <div key={g.id} className="row" data-deep={deep} data-on={state} data-hot={hover === g.id} data-empty={!g.items.length} style={{ '--c': g.color } as CSSProperties} onPointerEnter={(e) => e.pointerType === 'mouse' && !busy && !from.current && setHover(g.id)} onPointerLeave={() => setHover(null)}>
                {deep && <button type="button" className="pick" role="checkbox" aria-checked={state as 'true' | 'false' | 'mixed'} aria-label={`Pick ${g.name}`} disabled={busy || !g.items.length} onClick={(e) => toggle(g, e.currentTarget.parentElement)}>{tick}</button>}
                <button type="button" className="name" {...(deep ? {} : { role: 'checkbox', 'aria-checked': state as 'true' | 'false' | 'mixed' })} aria-disabled={locked && !deep} disabled={busy || !g.items.length} onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHover(g.id)} onBlur={() => setHover(null)} onClick={(e) => enter(g, e.currentTarget.parentElement)}>{!deep && tick}{g.cat && !open && <Glyph cat={g.cat} />}<span className="what"><span>{g.name}</span>{g.note && <small>{g.note}</small>}</span><span className="gb">{sum(g.items).toFixed(1)}{view !== 'size' && <small>GB</small>}</span>{deep && <CaretRight className="more" size={12} weight="bold" />}</button></div> })}
          </motion.div></AnimatePresence>
        </div>
        <footer>
          <p aria-live="polite" data-warn={!note && !busy && phase !== 'freed' && only.length > 0}><AnimatePresence mode="popLayout" initial={false}><motion.span key={phase === 'checking' ? 'checking' : text} initial={{ opacity: 0, y: calm ? 0 : 7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: calm ? 0 : -7 }} transition={{ duration: 0.2 }}>{text}</motion.span></AnimatePresence></p>
          <AnimatePresence>{chosen.length > 0 && !busy && <motion.button key="clear" type="button" className="clear" onClick={() => pick([])} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>Clear</motion.button>}{phase === 'freed' && <motion.span key="ten" className="ten" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ animationDelay: `${9 - i}s` }} />)}</motion.span>}</AnimatePresence>
          <AnimatePresence mode="popLayout" initial={false}>{playing ? <motion.button key="stop" type="button" className="clear" onClick={() => halt.current()} {...pop}>Stop</motion.button> : (phase === 'idle' && (chosen.length > 0 || easy(here).length > 0)) && <motion.button key="play" type="button" className="play" onClick={start} {...pop}><PlayMark />Play</motion.button>}</AnimatePresence>
          <button ref={go} type="button" className="go" data-has={!playing && (chosen.length > 0 || phase === 'freed')} aria-disabled={(busy && !playing) || label === 'All tidy'} onClick={main} style={{ '--p': phase === 'freeing' ? live * DOT / Math.max(room, 0.4) : phase === 'undoing' ? 1 - live * DOT / Math.max(room, 0.4) : 0 } as CSSProperties}><AnimatePresence mode="popLayout" initial={false}><motion.span key={label.startsWith('Free') ? 'free' : label} initial={{ opacity: 0, filter: 'blur(3px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(3px)' }} transition={{ duration: 0.18 }}>{label}</motion.span></AnimatePresence></button>
        </footer>
        <canvas ref={canvas} aria-hidden="true" /><svg className="line" aria-hidden="true"><path ref={path} /></svg>
      </section>
    </main>
  )
}
