import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as PE } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowsClockwise, CaretLeft, CaretRight, Check, Lock, Minus } from '@phosphor-icons/react'
import { Dots } from './dots'
import { place, type Size } from './layout'
import { CATS, DOT, ITEMS, easy, free, fresh, groups, pickFor, sum, type Cat, type Group, type View } from './model'
import { Count, Glyph } from './Parts'

const VIEWS: [View, string][] = [['kind', 'Kind'], ['age', 'Age'], ['size', 'Biggest']]
type Phase = 'idle' | 'freeing' | 'freed' | 'undoing' | 'checking'
const gb = (n: number) => `${n.toFixed(1)} GB`

export function Room() {
  const [items, setItems] = useState(ITEMS), [gone, setGone] = useState<string[]>([]), [picked, setPicked] = useState<string[]>([]), [view, setView] = useState<View>('kind'), [open, setOpen] = useState<Cat | null>(null), [phase, setPhase] = useState<Phase>('idle'), [hover, setHover] = useState<string | null>(null), [live, setLive] = useState(0), [pct, setPct] = useState(0), [note, setNote] = useState(''), [size, setSize] = useState<Size>({ w: 720, h: 144, cols: 80, rows: 16 }), [pull, setPull] = useState(false)
  const card = useRef<HTMLElement>(null), tank = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), path = useRef<SVGPathElement>(null), grip = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), go = useRef<HTMLButtonElement>(null), dots = useRef<Dots>(null), quick = useRef(false), batch = useRef<string[]>([]), checks = useRef(0), pulse = useRef(0)
  const calm = useReducedMotion(), here = useMemo(() => items.filter((i) => !gone.includes(i.id)), [items, gone]), list = useMemo(() => groups(here, view, open), [here, view, open]), chosen = useMemo(() => here.filter((i) => picked.includes(i.id)), [here, picked]), room = sum(chosen), space = free(here), busy = phase === 'freeing' || phase === 'undoing' || phase === 'checking'
  const kind = open || view === 'size' ? 'discs' : view === 'age' ? 'stacks' : 'block'
  const layout = useMemo(() => place(kind, list, groups(here, 'kind', null), picked, size), [kind, list, here, picked, size])

  useLayoutEffect(() => {
    const d = (dots.current = new Dots(canvas.current!, path.current!, {
      edge: (x, on) => { const g = grip.current; if (g) { g.style.transform = `translateX(${x.toFixed(2)}px)`; g.dataset.on = String(on) } },
      tag: (x, on) => { const e = tag.current; if (e) { const w = e.offsetWidth / 2; e.style.transform = `translateX(${Math.max(0, Math.min(d.size.w - w * 2, x - w)).toFixed(1)}px)`; e.dataset.on = String(on) } },
      arrived: (n) => { const now = performance.now(); setLive(n); if (now - pulse.current > 70) { pulse.current = now; go.current?.animate([{ scale: '1.035' }, { scale: '1' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' }) } },
      scan: (p) => setPct(Math.round(p * 100)),
    }))
    const fit = () => { const c = card.current!.getBoundingClientRect(), t = tank.current!.getBoundingClientRect(), w = Math.round(t.width), s: Size = w < 480 ? { w, cols: 40, rows: 32, h: (w / 40) * 32 } : { w, cols: 80, rows: 16, h: (w / 80) * 16 }; d.resize(c.width, c.height, t.x - c.x, t.y - c.y, s); d.wake(); setSize((o) => (o.w === s.w ? o : s)) }
    const ro = new ResizeObserver(fit); ro.observe(card.current!); fit(); let vis = true; const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; d.show(vis && !document.hidden) }), hide = () => d.show(vis && !document.hidden); io.observe(card.current!); document.addEventListener('visibilitychange', hide); document.fonts.ready.then(fit)
    return () => { ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', hide); d.stop() }
  }, [])
  useLayoutEffect(() => { const d = dots.current!; d.sync(items); d.arrange(layout, picked, quick.current) }, [items, layout, picked])
  useLayoutEffect(() => { const g = list.find((v) => v.id === hover); dots.current!.point(g ? g.id : null, g?.items.map((i) => i.id) ?? [], g?.color ?? '#fff') }, [hover, list, layout])
  useEffect(() => { if (phase !== 'freed') return; const t = setTimeout(() => settle(), 10000); return () => clearTimeout(t) }, [phase])

  /** The undo time is over: the files are really gone. */
  const settle = () => { const b = batch.current; batch.current = []; setItems((l) => l.filter((i) => !b.includes(i.id))); setGone([]); setPhase('idle') }
  const spot = (): [number, number] => { const c = card.current!.getBoundingClientRect(), b = go.current!.getBoundingClientRect(); return [b.x - c.x + b.width / 2, b.y - c.y + b.height / 2] }
  const pick = useCallback((p: string[] | ((o: string[]) => string[]), fast = false) => { quick.current = fast; setNote(''); setPhase((v) => { if (v === 'freed') queueMicrotask(settle); return v }); setPicked(p) }, [])
  const toggle = (g: Group, el?: Element | null) => {
    if (busy) return; const can = g.items.filter((i) => i.grade < 3).map((i) => i.id)
    if (!can.length) { if (g.items.length) setNote(`${g.name} can’t go, your Mac needs ${g.items.length > 1 ? 'them' : 'it'}.`); if (!calm) el?.animate([0, -5, 4, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, easing: 'ease-out' }); return }
    pick((o) => (can.every((i) => o.includes(i)) ? o.filter((i) => !can.includes(i)) : [...o.filter((i) => !can.includes(i)), ...can]))
  }
  const enter = (g: Group, el?: Element | null) => { if (kind === 'block' && g.cat) { if (g.items.length) { quick.current = false; setHover(null); setOpen(g.cat) } } else toggle(g, el) }
  const change = (v: View) => { quick.current = false; setHover(null); setOpen(null); setNote(''); setView(v) }
  const main = async () => {
    const d = dots.current!; if (busy) return
    if (phase === 'freed') { const b = batch.current; batch.current = []; setLive(0); setPhase('undoing'); const run = d.send(b, spot(), true); setGone((o) => o.filter((i) => !b.includes(i))); setPicked(b); await run; setPhase('idle'); return }
    if (!picked.length) { pick(easy(here)); return }
    const ids = [...picked]; batch.current = ids; setHover(null); setLive(0); setNote(''); setPhase('freeing'); await d.send(ids, spot(), false); setGone((o) => [...o, ...ids]); setPicked([]); quick.current = false; setPhase('freed'); d.ripple(d.layout ? d.size.w * 0.86 : 0, d.size.h / 2, 0.9)
  }
  const check = async () => {
    if (busy) return; if (phase === 'freed') settle(); setHover(null); setPct(0); setNote(''); setPhase('checking'); await dots.current!.scan(); setPhase('idle'); const had = items.some((i) => i.id.startsWith('new') && !gone.includes(i.id))
    if (had) setNote('Nothing new since last time.'); else { const n = fresh(++checks.current); quick.current = false; setItems((l) => [...l, n]); setNote(`Found ${gb(n.gb)} of new caches.`) }
  }

  // Pulling the edge: the handle stays under the finger and the files are chosen to match.
  const from = useRef<{ x: number; edge: number; full: number; most: number } | null>(null)
  const grab = (e: PE<HTMLDivElement>) => { if (busy || kind !== 'block' || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const d = dots.current!; from.current = { x: e.clientX, edge: d.e, full: place('block', groups(here, 'kind', null), [], [], size).edge, most: sum(here.filter((i) => i.grade < 3)) }; d.held = d.e; setPull(true); setHover(null) }
  const drag = (e: PE<HTMLDivElement>) => { const f = from.current; if (!f) return; const per = (size.w / size.cols) / (size.rows * DOT), low = f.full - f.most * per, raw = f.edge + e.clientX - f.x, x = raw > f.full ? f.full + 14 * (1 - Math.exp((f.full - raw) / 60)) : raw < low ? low - 14 * (1 - Math.exp((raw - low) / 60)) : raw; dots.current!.held = x; const n = pickFor(here, (f.full - x) / per); if (n.join() !== picked.join()) pick(n, true) }
  const drop = () => { if (!from.current) return; from.current = null; dots.current!.held = null; setPull(false) }
  const nudge = (e: KeyboardEvent) => { const all = pickFor(here, 1e4), n = pickFor(here, room).length; const k = { ArrowLeft: n + 1, ArrowUp: n + 1, ArrowRight: n - 1, ArrowDown: n - 1, Home: 0, End: all.length }[e.key]; if (k === undefined || busy) return; e.preventDefault(); pick(all.slice(0, Math.max(0, k))) }
  const at = (e: PE) => { const r = tank.current!.getBoundingClientRect(); return [e.clientX - r.x, e.clientY - r.y] as const }
  const move = (e: PE) => { if (from.current) return; const [x, y] = at(e), d = dots.current!; d.mx = x; d.my = y; d.over = e.pointerType === 'mouse' && !busy; d.wake(); if (e.pointerType === 'mouse' && !busy) { const h = layout.hit(x, y); if (h !== hover) setHover(h) } }

  const target = list.find((g) => g.id === hover), only = chosen.filter((i) => i.grade === 2), shown = phase === 'freeing' ? Math.min(space + room, space + live * DOT) : phase === 'undoing' ? Math.max(space, space + sum(chosen) - live * DOT) : space
  const text = phase === 'freeing' ? `Letting go of ${chosen.length} ${chosen.length === 1 ? 'thing' : 'things'}` : phase === 'undoing' ? 'Putting everything back' : phase === 'checking' ? `Checking your disk, ${pct}%` : note ? note : phase === 'freed' ? 'Changed your mind? You have 10 seconds.' : chosen.length ? (only.length ? `${only.length > 1 ? `${only.length} of these are your only copies` : `${only[0].name}: this is your only copy`}.` : chosen.every((i) => i.grade === 0) ? 'All safe. Your Mac won’t miss any of it.' : 'Nothing you can’t download again.') : kind === 'stacks' ? 'Pick a stack to let go of everything that old.' : kind === 'discs' ? 'Bigger circles take more space. Pick any to let go.' : easy(here).length ? 'Pull the bright edge left to make room.' : 'All tidy. Pull the edge if you need more room.'
  const label = phase === 'freeing' ? 'Making room' : phase === 'undoing' ? 'Undoing' : phase === 'freed' ? 'Undo' : chosen.length ? `Free ${gb(room)}` : easy(here).length ? 'Pick what’s safe' : 'All tidy'
  const heading = open ? CATS[open].name : null
  return (
    <main>
      <section ref={card} className="card" data-phase={phase} aria-label="Storage" onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(null); setHover(null) } }}>
        <header>
          <div><h1><Count value={shown} unit="GB" /><span className="of">free of 512</span></h1>
            <p className="next"><AnimatePresence mode="popLayout" initial={false}>{chosen.length > 0 && !busy ? <motion.span key="then" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>{gb(space + room)} once this is gone</motion.span> : <motion.span key={phase === 'freed' ? 'freed' : 'used'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>{phase === 'freed' ? 'Room to breathe' : 'Each dot is 400 MB'}</motion.span>}</AnimatePresence></p></div>
          <div className="tools"><div className="views" role="radiogroup" aria-label="Sort dots by">{VIEWS.map(([v, n]) => <button key={v} type="button" role="radio" aria-checked={view === v} disabled={busy} onClick={() => change(v)}>{view === v && <motion.i layoutId="view" transition={{ type: 'spring', duration: 0.38, bounce: 0.12 }} />}<span>{n}</span></button>)}</div>
            <button type="button" className="again" aria-label="Check the disk again" disabled={busy} onClick={check}><ArrowsClockwise size={18} weight="bold" /></button></div>
        </header>
        <div className="well">
          <div ref={tag} className="tag" aria-hidden="true">{target && <><b style={{ color: target.color }}>{target.name}</b> {gb(sum(target.items))}</>}</div>
          <div ref={tank} className="tank" style={{ height: size.h }} onPointerMove={move} onPointerLeave={() => { dots.current!.over = false; if (!from.current) setHover(null) }} onClick={(e) => { const [x, y] = at(e as unknown as PE); if (busy) return; dots.current!.ripple(x, y); const g = list.find((v) => v.id === layout.hit(x, y)); if (g) enter(g) }}>
            <div ref={grip} className="grip" role="slider" tabIndex={kind === 'block' && !busy ? 0 : -1} aria-label="Room to make" aria-valuemin={0} aria-valuemax={sum(here.filter((i) => i.grade < 3))} aria-valuenow={room} aria-valuetext={`${gb(room)} picked`} data-pull={pull} data-hint={!picked.length && phase === 'idle'} onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onClick={(e) => e.stopPropagation()} onKeyDown={nudge}><i /><output data-on={pull}>{room ? `+${gb(room)}` : 'Pull left'}</output></div>
          </div>
          <div className="axis" aria-hidden="true"><AnimatePresence initial={false}><motion.div key={kind + (open ?? '')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>{layout.labels.map((l, i) => <span key={l.id} data-hot={hover === l.id} style={{ left: l.x, '--shift': kind !== 'block' ? '-50%' : i === 0 ? '0%' : i === 4 ? '-100%' : '-50%' } as CSSProperties}>{l.text}</span>)}</motion.div></AnimatePresence></div>
        </div>
        <div className="list" data-back={!!open}>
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
          <button ref={go} type="button" className="go" data-has={chosen.length > 0 || phase === 'freed'} aria-disabled={busy || label === 'All tidy'} onClick={main} style={{ '--p': phase === 'freeing' ? live * DOT / Math.max(room, 0.4) : phase === 'undoing' ? 1 - live * DOT / Math.max(room, 0.4) : 0 } as CSSProperties}><AnimatePresence mode="popLayout" initial={false}><motion.span key={label.startsWith('Free') ? 'free' : label} initial={{ opacity: 0, filter: 'blur(3px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(3px)' }} transition={{ duration: 0.18 }}>{label}</motion.span></AnimatePresence></button>
        </footer>
        <canvas ref={canvas} aria-hidden="true" /><svg className="line" aria-hidden="true"><path ref={path} /></svg>
      </section>
    </main>
  )
}
