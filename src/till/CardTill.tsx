import { animate, motion, useMotionValue, useSpring, useTransform, useVelocity } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RP } from 'react'
import { money, receiptText, sum, tipOf, type Item, type Sale } from './money'
import { sounds, warm } from './sound'
import './till.css'

type Props = { shop: string; items: Item[]; currency?: string; tips?: number[]; /** Last four digits. */ card?: string; sound?: boolean; /** Take the payment. Resolve false when it is declined. */ onPay?: (total: number) => Promise<boolean>; onDone?: (sale: Sale) => void }
type Phase = 'ready' | 'reading' | 'approved' | 'printing' | 'printed' | 'torn'
const DEEP = -108, LIP = -24, spring = { type: 'spring', stiffness: 330, damping: 32 } as const, soft = { type: 'spring', stiffness: 150, damping: 22 } as const
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function CardTill({ shop, items, currency = 'USD', tips = [10, 15, 20], card = '4021', sound = true, onPay, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>('ready'), [tip, setTip] = useState(0), [fault, setFault] = useState(''), [leds, setLeds] = useState(0), [at, setAt] = useState(() => new Date()), [copied, setCopied] = useState(false), [near, setNear] = useState(false)
  const net = sum(items), extra = tipOf(net, tip), total = net + extra
  const sale = useMemo<Sale>(() => ({ shop, items, tip: extra, total, card, at, currency }), [shop, items, extra, total, card, at, currency])
  const now = useRef<Phase>('ready'), run = useRef(0), to = (p: Phase) => { now.current = p; setPhase(p) }
  const play = (k: keyof typeof sounds) => { if (sound) sounds[k]() }
  const go = (v: ReturnType<typeof useMotionValue<number>>, x: number, o: object = spring) => animate(v, x, still() ? { duration: 0 } : o)

  // the card
  const cx = useMotionValue(0), cy = useMotionValue(0), fade = useMotionValue(1), tx = useSpring(0, { stiffness: 220, damping: 22 }), ty = useSpring(0, { stiffness: 220, damping: 22 })
  const foil = useTransform([tx, ty, cy], ([a, b, c]: number[]) => `${50 + a * 3.4 + c * 0.25}% ${50 - b * 3.4}%`), glare = useTransform([tx, ty], ([a, b]: number[]) => `translate(${a * 7}px, ${-b * 9}px)`)
  const cardShade = useTransform(cy, [0, LIP, DEEP], [1, 0.75, 0.25])
  // the reader and the paper
  const ry = useMotionValue(0), rz = useMotionValue(1), feed = useMotionValue(100), px = useMotionValue(0), py = useMotionValue(0), lean = useMotionValue(0)
  const pv = useVelocity(px), sway = useSpring(useTransform(pv, [-1600, 1600], [-13, 13]), { stiffness: 190, damping: 17 }), rot = useTransform([lean, sway], ([a, b]: number[]) => a + (now.current === 'torn' ? b : 0))
  const feedY = useTransform(feed, (v) => `${v}%`), paperY = useTransform([ry, py], ([a, b]: number[]) => (now.current === 'torn' ? b : a + b))
  const drag = useRef<{ id: number; x: number; y: number; a: number; b: number; side: number } | null>(null)
  useEffect(() => () => { run.current++ }, [])

  const eject = (msg = '') => { run.current++; setLeds(0); setFault(msg); to('ready'); go(cy, 0); go(cx, 0) }
  const pay = async () => {
    if (now.current !== 'ready') return
    const id = ++run.current, live = () => run.current === id
    setFault(''); setNear(false); to('reading'); go(cx, 0); tx.set(0); ty.set(0); play('insert')
    void go(cy, DEEP, { type: 'spring', stiffness: 420, damping: 30 }); await wait(200)
    if (!live()) return
    const answer = (onPay ? onPay(total) : Promise.resolve(true)).catch(() => false)
    for (let i = 1; i <= 3; i++) { setLeds(i); await wait(430); if (!live()) return }
    const ok = await answer
    if (!live()) return
    if (!ok) { play('no'); eject('Card declined'); return }
    setLeds(4); setAt(new Date()); to('approved'); play('ok')
    await wait(620); if (!live()) return
    await go(cy, -12, { type: 'spring', stiffness: 260, damping: 26 }); if (!live()) return
    print(id)
  }
  const print = async (id = ++run.current) => {
    to('printing'); go(cy, 330, soft); go(fade, 0, { duration: 0.28 }); go(ry, 232, soft)
    await wait(still() ? 0 : 260)
    if (still()) feed.set(0)
    else {
      const n = 17; let line = -1
      await animate(0, 1, { duration: 1.5, ease: 'linear', onUpdate: (t) => { const k = Math.min(n - 1, Math.floor(t * n)), f = clamp((t * n - k) * 1.7, 0, 1); if (run.current !== id) return; if (k !== line) { line = k; play('line') } feed.set(100 - ((k + f * f * (3 - 2 * f)) / n) * 100) } })
    }
    if (run.current === id) { feed.set(0); to('printed') }
  }
  const tear = (held = false) => {
    if (now.current !== 'printed') return
    play('rip'); py.set(py.get() + ry.get()); to('torn'); go(ry, 760, { type: 'spring', stiffness: 90, damping: 20 }); go(rz, 0, { duration: 0.35 })
    if (!held) settle(); onDone?.(sale)
  }
  const settle = () => { go(px, 0, soft); go(py, 384, soft); go(lean, -1.4, soft) }
  const again = () => {
    run.current++; to('ready'); setLeds(0); setTip(0); setCopied(false); setFault(''); setNear(false)
    for (const [v, x] of [[feed, 100], [px, 0], [py, 0], [lean, 0], [ry, -30], [rz, 0], [cy, 90], [fade, 0]] as const) v.set(x)
    go(ry, 0, soft); go(rz, 1, { duration: 0.25 }); go(cy, 0, soft); go(fade, 1, { duration: 0.25 })
  }
  const copy = async () => { try { await navigator.clipboard.writeText(receiptText(sale)); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* the button keeps its label */ } }

  // holding the card
  const cardDown = (e: RP) => { if (drag.current || e.button || !['ready', 'reading'].includes(now.current)) return; e.currentTarget.setPointerCapture(e.pointerId); cx.stop(); cy.stop(); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, a: cx.get(), b: cy.get(), side: 0 } }
  const cardMove = (e: RP) => {
    const r = e.currentTarget.getBoundingClientRect(), d = drag.current
    if (e.pointerType === 'mouse' && now.current === 'ready' && !still()) { tx.set(clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5) * 18); ty.set(clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5) * -14) }
    if (!d || d.id !== e.pointerId) return
    let y = d.b + e.clientY - d.y
    if (now.current === 'reading') { y = DEEP + Math.max(0, y - DEEP) * 0.7; if (y > DEEP) { cy.stop(); cy.set(y) } if (y > DEEP + 30) { drag.current = null; play('no'); eject('Card removed too soon') } return }
    if (now.current !== 'ready') { drag.current = null; return } // the payment went through while the card was still held
    if (y > 0) y *= 0.35; if (y < DEEP + 14) y = Math.max(DEEP, DEEP + 14 + (y - DEEP - 14) * 0.6)
    cy.set(y); cx.set((d.a + (e.clientX - d.x) * 0.7) * clamp(1 - y / LIP, 0, 1)) // the slot lines the card up
    setNear(y < LIP); if (y <= DEEP + 4) { drag.current = { ...d, y: e.clientY, b: DEEP }; void pay() } // still in hand, so it can be pulled straight out
  }
  const cardUp = (e: RP) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    drag.current = null; setNear(false)
    if (now.current === 'reading') { go(cy, DEEP); return }
    if (cy.get() < DEEP * 0.5 || (cy.get() < LIP && cy.getVelocity() < -350) || (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4 && e.type === 'pointerup')) void pay(); else { go(cy, 0, { ...spring, velocity: cy.getVelocity() }); go(cx, 0) }
  }
  const cardOut = () => { tx.set(0); ty.set(0) }

  // tearing the paper
  const paperDown = (e: RP) => { if (drag.current || e.button || !['printed', 'torn'].includes(now.current)) return; e.currentTarget.setPointerCapture(e.pointerId); px.stop(); py.stop(); lean.stop(); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, a: px.get(), b: py.get(), side: 0 } }
  const paperMove = (e: RP) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    const x = e.clientX - d.x, y = e.clientY - d.y
    if (now.current === 'torn') { px.set(d.a + x); py.set(d.b + y); return }
    if (!d.side && Math.abs(x) > 3) { d.side = Math.sign(x); setSide(d.side) }
    const pull = clamp(Math.hypot(x, Math.min(0, y)) / 92, 0, 1) // it gives a little, then lets go
    lean.set((d.side || 1) * pull * 8); py.set(-pull * 5)
    if (pull >= 1) { tear(true); d.x = e.clientX; d.y = e.clientY; d.a = px.get(); d.b = py.get(); go(lean, (d.side || 1) * 3, soft) }
  }
  const paperUp = (e: RP) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; drag.current = null; if (now.current === 'torn') settle(); else { go(lean, 0); go(py, 0) } }
  const [side, setSide] = useState(1)

  const says = fault && phase === 'ready' ? [fault, 'Insert it again'] : ({ ready: ['', near ? 'Keep going' : 'Insert card'], reading: ['Reading card', 'Leave it in'], approved: ['Approved', 'Take your card'], printing: ['Paid', 'Printing receipt'], printed: ['Paid', 'Tear off receipt'], torn: ['Paid', ''] } as const)[phase]
  const tint = fault && phase === 'ready' ? 'bad' : phase === 'approved' || phase === 'printing' || phase === 'printed' ? 'good' : ''

  return (
    <section className="tl" aria-label={`${shop} checkout`} data-phase={phase} onPointerEnter={() => { if (sound) warm() }} onFocus={() => { if (sound) warm() }}>
      <div className="tl-stage">
        <motion.div className="tl-paper" style={{ x: px, y: paperY, rotate: rot, transformOrigin: phase === 'torn' ? '50% 40%' : side > 0 ? '100% 100%' : '0% 100%' }} aria-hidden={phase !== 'printed' && phase !== 'torn'}>
          <div className="tl-slip"><motion.div className="tl-sheet" style={{ y: feedY }} onPointerDown={paperDown} onPointerMove={paperMove} onPointerUp={paperUp} onPointerCancel={paperUp}><Receipt sale={sale} /></motion.div></div>
        </motion.div>

        <motion.div className="tl-card" style={{ x: cx, y: cy, opacity: fade }} onPointerDown={cardDown} onPointerMove={cardMove} onPointerUp={cardUp} onPointerCancel={cardUp} onPointerLeave={cardOut}>
          <motion.i className="tl-under" style={{ opacity: cardShade }} />
          <motion.div className="tl-face" style={{ rotateX: ty, rotateY: tx }}>
            <motion.i className="tl-foil" style={{ backgroundPosition: foil }} /><motion.i className="tl-glare" style={{ transform: glare }} />
            <Chip /><span className="tl-bank">Halden</span><span className="tl-last">{card}</span>
          </motion.div>
        </motion.div>

        <motion.div className="tl-reader" style={{ y: ry, opacity: rz }}>
          <i className="tl-cut" />
          <div className="tl-leds" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} data-on={leds >= i} />)}</div>
          <div className="tl-screen" data-tint={tint}>
            <span className="tl-top" key={`a${says[0]}`}>{tint === 'good' && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.6 6.4 12 13 4.6" /></svg>}{says[0] || (tip ? `Includes ${tip}% tip` : shop)}</span>
            <Roll text={money(total, currency)} />
            <span className="tl-say" key={`b${says[1]}`} >{says[1]}{phase === 'reading' && <em><i /><i /><i /></em>}{phase === 'ready' && <svg className="tl-up" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3.5M3.8 7.5 8 3.2l4.2 4.3" /></svg>}</span>
          </div>
          <div className="tl-keys" role="group" aria-label="Tip">
            {tips.map((t) => <button key={t} type="button" aria-pressed={tip === t} aria-label={`${t} percent tip`} disabled={phase !== 'ready'} onClick={() => { play('key'); setFault(''); setTip(tip === t ? 0 : t) }}><span>{t}%</span></button>)}
          </div>
          <i className="tl-slot" data-near={near} />
        </motion.div>
      </div>

      <p className="tl-sr" role="status">{[says[0], says[1]].filter(Boolean).join(". ")}</p>
      <div className="tl-bar">
        {phase === 'torn' && <button type="button" className="tl-quiet" onClick={again}>New sale</button>}
        <button type="button" className="tl-main" aria-disabled={!['ready', 'printed', 'torn'].includes(phase)} onClick={() => (phase === 'torn' ? void copy() : phase === 'printed' ? tear() : void pay())}>
          {phase === 'ready' ? `Pay ${money(total, currency)}` : phase === 'reading' ? 'Reading card' : phase === 'printed' ? 'Tear off receipt' : phase === 'torn' ? (copied ? 'Copied' : 'Copy receipt') : 'Paid'}
        </button>
      </div>
    </section>
  )
}

/** Digits that roll to their new value. */
function Roll({ text }: { text: string }) {
  return <span className="tl-sum"><span className="tl-sr">{text}</span><span aria-hidden="true">{[...text].map((c, i) => { const k = text.length - i; return /\d/.test(c) ? <span className="tl-digit" key={k}><span style={{ '--n': +c } as CSSProperties}>{'0123456789'.split('').map((n) => <b key={n}>{n}</b>)}</span></span> : <span key={`s${k}`}>{c}</span> })}</span></span>
}
function Chip() {
  return <svg className="tl-chip" viewBox="0 0 44 34" aria-hidden="true"><defs><linearGradient id="tl-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fbeec2" /><stop offset=".45" stopColor="#d9b565" /><stop offset=".7" stopColor="#f4dea0" /><stop offset="1" stopColor="#a87d30" /></linearGradient></defs><rect width="44" height="34" rx="6" fill="url(#tl-gold)" /><path d="M0 11.5h13.5M0 22.5h13.5M30.5 11.5H44M30.5 22.5H44M13.5 34V8a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4v26M22 0v4M13.5 17h17" fill="none" stroke="#6e4d17" strokeOpacity=".7" strokeWidth="1" /></svg>
}
function Receipt({ sale }: { sale: Sale }) {
  const m = (c: number) => money(c, sale.currency)
  const bars = useMemo(() => { let x = 0, s = sale.total * 7919 + 13; const out: [number, number][] = []; while (x < 176) { s = (s * 16807) % 2147483647; const w = 1 + (s % 3), g = 1 + ((s >> 4) % 3); out.push([x, w]); x += w + g } return out }, [sale.total])
  return (
    <div className="tl-receipt">
      <strong>{sale.shop}</strong>
      <small>{sale.at.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</small>
      <dl>{sale.items.map((i) => <div key={i.name}><dt>{i.name}</dt><dd>{m(i.price)}</dd></div>)}{sale.tip > 0 && <div><dt>Tip</dt><dd>{m(sale.tip)}</dd></div>}<div className="tl-total"><dt>Total</dt><dd>{m(sale.total)}</dd></div></dl>
      <small>Paid by card ending {sale.card}</small>
      <svg viewBox="0 0 176 26" preserveAspectRatio="none" aria-hidden="true">{bars.map(([x, w]) => <rect key={x} x={x} width={w} height="26" />)}</svg>
    </div>
  )
}
