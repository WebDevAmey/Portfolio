import { ArrowUUpLeft, Check } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Roll, still, Swap, useLoop } from '../ink/lib'
import { tick } from '../ink/sound'
import { Scene, SH, SW, type Piece } from './scene'
import { evenly, money, shares, snap, squares, whole, type Block } from './share'

type Phase = 'wrapped' | 'split' | 'asked' | 'square'
type State = { b: Block; name: string }[]
const tips = [0, 10, 15, 20]

/** Split a bill by snapping a chocolate bar. Each piece is one share, and it is eaten when it has been paid. */
export function Split({ place = 'Osteria Lina', date = '26 December', bill = 18600, onAsk }: { place?: string; date?: string; /** In cents. */ bill?: number; onAsk?: (shares: { name: string; cents: number }[]) => void }) {
  const el = useRef<HTMLCanvasElement>(null), scene = useRef<Scene>(null), past = useRef<State[]>([]), run = useRef(0), names = useRef<Record<number, string>>({})
  const [phase, setPhase] = useState<Phase>('wrapped'), [, redraw] = useState(0), [tip, setTip] = useState(0), [say, setSay] = useState(''), [busy, setBusy] = useState(false), [paid, setPaid] = useState<number[]>([])
  const up = () => redraw((n) => n + 1), s = scene.current, pieces = s?.pieces ?? [], total = bill + Math.round((bill * tip) / 100), cents = shares(total, pieces.map(squares)), label = (p: Piece) => names.current[p.id] ?? p.name
  const wake = useLoop((dt, now) => scene.current?.frame(dt, now) ?? false)

  useEffect(() => {
    let live = true, ro: ResizeObserver
    void document.fonts.load("550 27px 'Mona Sans Variable'").catch(() => {}).then(() => {
      if (!live) return
      const s = (scene.current = new Scene(el.current!, place, date, money(bill))); s.still = still()
      s.onSnap = up; s.onBare = () => { setPhase('split'); tick(1300, 0.05) }; s.onSound = (k) => (k === 'snap' ? (tick(420, 0.3, 0.035), tick(1500, 0.12, 0.014)) : k === 'crack' ? tick(900 + Math.random() * 900, 0.05, 0.01) : k === 'bite' ? (tick(650, 0.16, 0.05), setTimeout(() => tick(480, 0.1, 0.04), 55)) : k === 'leaf' ? tick(4200, 0.015, 0.02) : tick(5200, 0.03, 0.02))
      ro = new ResizeObserver(() => { s.size(); wake() }); ro.observe(el.current!); up(); wake()
    })
    return () => { live = false; run.current++; ro?.disconnect() }
  }, []) // eslint-disable-line

  const wait = (ms: number) => new Promise((r) => setTimeout(r, still() ? 0 : ms)), used = () => s!.pieces.map(label), keep = () => past.current.push(s!.pieces.map((p) => ({ b: { c0: p.c0, c1: p.c1, r0: p.r0, r1: p.r1 }, name: label(p) })))
  const at = (e: PointerEvent): [number, number] => { const r = el.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * SW, ((e.clientY - r.top) / r.height) * SH] }
  const unwrap = async () => { const w = s!; if (w.bare) return; if (!w.pull) w.pull = [...w.fold]; for (const f of [0.35, 0]) { if (w.pull[0] > w.fw * f) { w.pull = [w.fw * f, w.fh * (f + 0.35)]; tick(4600, 0.05, 0.05); wake(); await wait(170) } } w.pull = [-w.fw * 1.4, -w.fh * 0.35]; tick(3800, 0.07, 0.09); wake() }

  // one hand: peel, bend, or bite, depending on where the bill has got to
  const grip = useRef<{ x: number; y: number; moved: boolean; peel?: boolean } | null>(null)
  const down = (e: PointerEvent) => {
    if (!s || e.button || busy) return; const [x, y] = at(e)
    if (phase === 'wrapped') { const [a, b] = s.sheet(x, y); if (a < 0 || b < 0 || a > s.fw || b > s.fh) return; e.currentTarget.setPointerCapture(e.pointerId); grip.current = { x, y, moved: false, peel: true }; wake(); return }
    if (phase === 'asked') { const p = s.hit(x, y); if (p) bite(p, ...s.on(p, x, y)); return }
    if (phase !== 'split') return; const h = s.groove(x, y); if (!h) return; e.currentTarget.setPointerCapture(e.pointerId); grip.current = { x, y, moved: false }; s.bend(h.p, h.g, used()); s.strain!.want = 0.18; s.strain!.kids.forEach((k, i) => { if (!i) names.current[k.id] = label(h.p) }); wake()
  }
  const move = (e: PointerEvent) => {
    if (!s) return; const [x, y] = at(e), g = grip.current; s.aim = [x, y]; wake()
    if (g?.peel) { if (Math.hypot(x - g.x, y - g.y) > 5) g.moved = true; if (g.moved) { const was = s.pull?.[0] ?? 0; s.pull = s.sheet(x, y); if (Math.abs(was - s.pull[0]) > 7) tick(4200 + Math.random() * 1500, 0.02, 0.02) } return }
    if (g && s.strain) { const st = s.strain, d = Math.hypot(x - g.x, y - g.y); if (d > 5) g.moved = true; st.want = 0.18 + Math.min(1, d / 62) * 0.95; if (d > 62) { keep(); grip.current = null; s.break(); setSay('') } return }
    if (phase !== 'split' || busy || e.pointerType === 'touch') return
    const h = s.groove(x, y), was = s.hover; if (!h) { if (was) { s.hover = null; setSay('') } return }
    if (was?.p !== h.p || was.g.at !== h.g.at || was.g.up !== h.g.up) { s.hover = { ...h, a: 0 }; tick(2400, 0.012, 0.01); const [a, b] = snap(h.p, h.g), c = shares(cents[s.pieces.indexOf(h.p)], [squares(a), squares(b)]); setSay(`${money(c[0])} and ${money(c[1])}`) }
  }
  const lift = () => {
    const g = grip.current; grip.current = null; if (!g || !s) return
    if (g.peel) { if (!g.moved || (s.pull && s.pull[0] < s.fw * 0.42)) void unwrap(); else { s.pull = null; wake() } return }
    const st = s.strain; if (!st) return; if (g.moved) { st.want = 0; wake(); return }
    st.want = 1.05; wake(); setTimeout(() => { if (scene.current?.strain === st) { keep(); s.break(); setSay(''); wake() } }, still() ? 0 : 170)
  }
  const leave = () => { if (s && !grip.current) { s.hover = null; s.aim = [SW / 2, -200]; setSay(''); wake() } }

  const share = async (n: number) => {
    if (busy || !s) return; const me = ++run.current; setBusy(true); keep(); s.hover = null; const first = label(s.pieces[0])
    if (s.pieces.length > 1) { const p = s.mend([{ b: whole, name: first }], wait); wake(); await p; names.current = {}; wake(); await wait(140) }
    for (const g of evenly[n]) for (const p of [...s.pieces]) {
      if (me !== run.current) return; if (g.up ? g.at <= p.c0 || g.at >= p.c1 : g.at <= p.r0 || g.at >= p.r1) continue
      s.bend(p, g, used()); s.strain!.want = 1.1; wake(); await wait(190); s.break(); wake(); await wait(150)
    }
    setBusy(false)
  }
  const undo = async () => { const to = past.current.pop(); if (!to || busy || !s) return; setBusy(true); const p = s.mend(to, wait); tick(600, 0.06, 0.04); wake(); await p; names.current = {}; wake(); setBusy(false) }
  const ask = async () => { if (!s) return; onAsk?.(s.pieces.map((p, i) => ({ name: label(p), cents: cents[i] }))); s.hover = null; setSay(''); setPaid([]); setPhase('asked'); for (const p of s.pieces.slice(1)) { s.hop(p); tick(1100, 0.06); wake(); await wait(110) } }
  const done = (p: Piece) => setPaid((v) => (v.includes(p.id) ? v : [...v, p.id]))
  const bite = (p: Piece, x: number, y: number) => { if (!p.left) return; s!.bite(p, x, y); wake(); if (!p.left) done(p); up() }
  const eat = async (p: Piece) => { const me = run.current, a = p.c0 * 80, b = p.r0 * 80, w = (p.c1 - p.c0) * 80, h = (p.r1 - p.r0) * 80; for (let i = 0; p.left && i < 24 && me === run.current; i++) { bite(p, a + w * (0.95 - (i * 0.618) % 1), b + h * Math.min(1, i / 7)); await wait(150) } }
  const again = () => { run.current++; past.current = []; names.current = {}; setPaid([]); setTip(0); setPhase('wrapped'); s!.wrap(); wake(); tick(3600, 0.06, 0.08) }
  const owed = pieces.slice(1), back = owed.reduce((a, p) => a + (paid.includes(p.id) ? cents[pieces.indexOf(p)] : 0), 0), due = owed.reduce((a, p) => a + cents[pieces.indexOf(p)], 0)
  useEffect(() => { if (phase === 'asked' && owed.length && owed.every((p) => paid.includes(p.id))) { const t = setTimeout(() => { setPhase('square'); [1200, 1600, 2100].forEach((f, i) => setTimeout(() => tick(f, 0.06, 0.05), i * 80)) }, still() ? 0 : 500); return () => clearTimeout(t) } }, [paid, phase]) // eslint-disable-line
  const gild = (t: number) => { setTip(t); s?.gild(t * 4); wake(); tick(1500 + t * 30) }

  return (
    <div className="sp">
      <header><p>{phase === 'wrapped' ? 'Dinner for the table' : `${place}${tip ? `, with ${tip}% tip` : ''}`}</p><h1><Roll>{money(total)}</Roll></h1></header>
      <div className="sp-stage">
        <canvas ref={el} role="img" aria-label={phase === 'wrapped' ? `A chocolate bar in gold foil, labelled ${place}, ${money(bill)}` : `A chocolate bar in ${pieces.length} pieces`} data-phase={phase} onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onPointerLeave={leave} />
        <AnimatePresence>{phase !== 'wrapped' && s && pieces.length > 1 && pieces.map((p, i) => {
          const [x, y, w] = s.foot(p), eaten = !p.left, mine = i === 0
          return <motion.div key={p.id} className="sp-tag" style={{ width: `${(w * 1.12 / SW) * 100}%`, x: '-50%' }} initial={{ opacity: 0, left: `${(x / SW) * 100}%`, top: `${((y - 10) / SH) * 100}%` }} animate={{ opacity: 1, left: `${(x / SW) * 100}%`, top: `${(y / SH) * 100}%` }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ type: 'spring', duration: 0.6, bounce: 0.12, opacity: { duration: 0.25, delay: 0.08 } }}>
            <input aria-label={`Name for share ${i + 1}`} value={label(p)} readOnly={phase !== 'split'} maxLength={12} onChange={(e) => { names.current[p.id] = e.target.value; up() }} onFocus={(e) => phase === 'split' && e.target.select()} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} spellCheck={false} />
            {phase === 'asked' ? <button className="sp-pay" aria-pressed={eaten} aria-label={`${label(p)}, ${money(cents[i])}, ${mine ? 'eaten' : 'paid'}`} onClick={() => { if (!eaten) return void eat(p); s.regrow(p); setPaid((v) => v.filter((q) => q !== p.id)); wake(); up() }}><i><Check size={9} weight="bold" /></i>{money(cents[i])}</button> : <span className="sp-sum" data-off={eaten}><Roll>{money(cents[i])}</Roll></span>}
          </motion.div> })}</AnimatePresence>
      </div>
      <footer>
        <Swap id={phase} className="sp-foot">
          {phase === 'wrapped' ? <div className="mid"><em>Peel the corner</em><button className="btn" onClick={() => void unwrap()}>Unwrap</button></div>
            : phase === 'split' ? <><div className="row">
              <div className="set" role="group" aria-label="Split evenly"><em>Evenly</em>{[2, 3, 4, 6].map((n) => <button key={n} aria-label={`${n} ways`} disabled={busy} aria-pressed={pieces.length === n && new Set(pieces.map(squares)).size === 1} onClick={() => void share(n)}>{n}</button>)}</div>
              <div className="set" role="group" aria-label="Tip"><em>Tip</em>{tips.map((t) => <button key={t} aria-pressed={tip === t} onClick={() => gild(t)}>{t ? `${t}%` : 'None'}</button>)}</div></div>
              <div className="row"><p role="status"><Swap id={say || (pieces.length > 1 ? 'more' : 'first')}>{say || (pieces.length > 1 ? 'Tap a name to edit' : 'Pull the bar apart at a groove')}</Swap></p><span><button className="quiet" aria-label="Undo" disabled={!past.current.length || busy} onClick={() => void undo()}><ArrowUUpLeft size={17} /></button><button className="btn" disabled={pieces.length < 2 || busy} onClick={() => void ask()}>Ask for <Roll>{money(due)}</Roll></button></span></div></>
            : phase === 'asked' ? <div className="mid"><em><Roll>{money(back)}</Roll> of {money(due)} back. Bite each piece as it is paid</em></div>
            : <div className="mid"><Check size={16} weight="bold" /><em>All square</em><button className="btn" onClick={again}>Next bill</button></div>}
        </Swap>
      </footer>
    </div>
  )
}
