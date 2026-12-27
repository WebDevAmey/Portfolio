import { Check } from '@phosphor-icons/react'
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { clamp } from './logic'
import { OUT, still, Swap } from './lib'
import { PostBox, ready as boxReady } from './PostBox'
import { tick } from './sound'
import { Stamp, stamps } from './Stamps'
import { makeWax, type Wax } from './wax'

/* write, fold in, press the seal, let it cool, choose a stamp, walk it to the box */
type Phase = 'write' | 'closing' | 'press' | 'warm' | 'stamp' | 'post' | 'posted'
const UP = 20, REST = 11, HIGH = 16, WARM = 6 // em the letter stands out, em the envelope rises, seconds the wax stays soft
const SLOT = { x: 30.8, y: 9.4, lip: 10.9 }, HOME = { x: 10.6, y: 33 }, BIG = 0.42, SMALL = 0.178 // em inside the room; the letter goes in short edge first
const LONG = 21 * SMALL // half the letter, standing on end
const soft = (duration: number, bounce = 0) => ({ type: 'spring', duration, bounce }) as const
const em = (v: number) => `${v}em`
type Playing = { stop: () => void; pause: () => void; play: () => void }

export function Letter({ initial = 'Q' }: { initial?: string }) {
  const [phase, setPhase] = useState<Phase>('write'), [to, setTo] = useState('Mara Ellison'), [text, setText] = useState('The lease is signed and the keys are yours from Monday. Come early, the light is best before nine.')
  const [left, setLeft] = useState(WARM), [hint, setHint] = useState(false), [chosen, setChosen] = useState<number | null>(null), [into, setInto] = useState(false), [time, setTime] = useState('12.30'), [close, setClose] = useState(false)
  const sheet = useMotionValue(-UP), flap = useMotionValue(-180), env = useMotionValue(0), rise = useMotionValue(0), spin = useMotionValue(0)
  const ex = useMotionValue(0), ey = useMotionValue(0), size = useMotionValue(1), lean = useMotionValue(0), slot = useMotionValue(0), shown = useMotionValue(1)
  const die = useMotionValue(0), dieScale = useMotionValue(1.9), grow = useMotionValue(0), press = useMotionValue(0), heat = useMotionValue(1), crack = useMotionValue(0), boxHit = useMotionValue(0), glow = useMotionValue(0), zoom = useMotionValue(1)
  const canvas = useRef<HTMLCanvasElement>(null), draw = useRef<((w: Wax) => void) | null>(null), wax = useRef<Wax>({ grow: 0, press: 0, heat: 1, crack: 0, x: -0.55, y: 0.75 })
  const run = useRef(0), playing = useRef<Playing[]>([]), cooling = useRef<Playing | null>(null), room = useRef<HTMLDivElement>(null), corner = useRef<HTMLDivElement>(null)

  const paint = () => { const w = wax.current; w.grow = Math.max(0, grow.get()); w.press = clamp(press.get(), 0, 1); w.heat = heat.get(); w.crack = Math.max(0, crack.get()); draw.current?.(w) }
  useMotionValueEvent(grow, 'change', paint); useMotionValueEvent(press, 'change', paint); useMotionValueEvent(crack, 'change', paint)
  useMotionValueEvent(heat, 'change', (h) => { paint(); setLeft(Math.ceil(h * WARM)) })
  useEffect(() => { draw.current = makeWax(canvas.current!, initial); paint() }, [initial])
  useEffect(() => { void boxReady() }, [])
  useEffect(() => () => { run.current++; playing.current.forEach((a) => a.stop()) }, [])

  const move = (mv: MotionValue<number>, v: number, t: object) => { const a = animate(mv, v, still() ? { duration: 0.01 } : (t as never)); playing.current.push(a); return a }
  const halt = () => { run.current++; playing.current.forEach((a) => a.stop()); playing.current = []; cooling.current = null }
  const start = () => { halt(); const me = run.current; return () => me === run.current }
  const wait = (ms: number) => new Promise((r) => setTimeout(r, still() ? 0 : ms))

  const seal = async () => {
    const ok = start(); (document.activeElement as HTMLElement | null)?.blur()
    setPhase('closing'); setLeft(WARM); setHint(false); heat.set(1); press.set(0); grow.set(0); crack.set(0); dieScale.set(1.9)
    move(env, REST, { ...soft(0.9), delay: 0.2 })
    await move(sheet, 0.8, soft(0.65)); if (!ok()) return
    tick(900, 0.03, 0.05); await move(flap, 0, soft(0.6, 0.1)); if (!ok()) return
    tick(300, 0.06); await move(grow, 1, soft(1.1, 0.12)); if (!ok()) return
    setPhase('press'); move(die, 1, { duration: 0.25 }); move(dieScale, 1.38, soft(0.6, 0.15))
  }

  // the brass die: hold it down until the wax takes the mark
  const holding = useRef(false)
  const lower = () => {
    if (phase !== 'press' || holding.current) return
    const ok = start(); holding.current = true; die.set(1); tick(230, 0.12, 0.03); setHint(false)
    move(dieScale, 1, { duration: 0.16, ease: [0.5, 0, 0.8, 0.6] }); move(env, REST - 0.5, { duration: 0.16 })
    void move(press, 1, { duration: 0.55, delay: 0.1, ease: OUT }).then(() => { if (ok() && press.get() > 0.98) { tick(1200, 0.05); if (!holding.current) lift() } })
  }
  const lift = () => {
    const done = press.get() > 0.9; holding.current = false
    const ok = start(); move(env, REST, soft(0.45, 0.3))
    if (!done) { setHint(true); move(press, 0, soft(0.4)); move(dieScale, 1.38, soft(0.45, 0.2)); return }
    move(press, 1, { duration: 0.1 }); move(dieScale, 1.9, { duration: 0.4, ease: [0.2, 0, 0.2, 1] }); move(die, 0, { duration: 0.24, delay: 0.08 }); setPhase('warm')
    const c = animate(heat, 0, { duration: WARM, ease: 'linear' }); cooling.current = c; playing.current.push(c); c.then(() => { if (ok()) turnOver() })
  }
  const release = () => { if (holding.current) lift() }
  const pressForMe = () => { lower(); holding.current = false }

  const turnOver = () => { start(); setPhase('stamp'); move(flap, 0, soft(0.3)); move(heat, 0, { duration: 0.4 }); move(env, HIGH, soft(0.8)); move(spin, 180, { type: 'spring', duration: 0.95, bounce: 0.12 }); tick(700, 0.04, 0.05) }
  const stuck = async (i: number) => {
    const ok = start(); setChosen(i); tick(380, 0.1, 0.03); move(spin, 180, soft(0.3)); move(size, 0.985, { duration: 0.07 }).then(() => ok() && move(size, 1, soft(0.4, 0.4)))
    await wait(720); if (!ok()) return
    setPhase('post'); go(HOME.x, HOME.y, soft(1, 0.1)); move(size, BIG, soft(1)); move(lean, -7, soft(1))
  }
  /** Put the middle of the envelope at a point in the room. */
  const go = (x: number, y: number, t: object) => { move(ey, y - 18, t); return move(ex, x - 21, t) }

  const breakSeal = async () => {
    const ok = start(), far = phase === 'post'; setPhase('closing'); setInto(false); move(slot, 0, soft(0.3)); move(zoom, 1, soft(0.7)); setClose(false)
    go(21, 18, soft(0.75)); move(size, 1, soft(0.75)); move(lean, 0, soft(0.75)); move(env, REST, soft(0.8))
    await move(spin, 0, { ...soft(0.8), delay: far ? 0.25 : 0 }); if (!ok()) return
    setChosen(null); tick(2600, 0.12, 0.02); await move(crack, 1, { duration: 0.22, ease: OUT }); if (!ok()) return
    await wait(180); if (ok()) void unfold()
  }
  const unfold = async () => {
    start(); setPhase('write'); holding.current = false; tick(520, 0.07, 0.03)
    move(die, 0, { duration: 0.15 }); move(env, 0, soft(0.8)); move(flap, -180, soft(0.7)); move(press, 0, { duration: 0.2 })
    move(grow, 0, { duration: 0.28, delay: 0.12 }); await move(sheet, -UP, { ...soft(0.8), delay: 0.24 })
  }

  // carry the envelope; it straightens and the brass flap opens as it nears the slot
  const carry = useRef<{ x: number; y: number; ex: number; ey: number; em: number; moved: boolean } | null>(null)
  const near = () => { const x = 21 + ex.get(), top = 18 + ey.get() - LONG, n = clamp(1 - (Math.hypot(x - SLOT.x, top - SLOT.lip) - 1.5) / 11, 0, 1); return n * n * (3 - 2 * n) }
  const lead = () => { if (phase !== 'post' || into) return; const n = near(); if (n > 0.5 && slot.get() < 0.5) tick(1500, 0.05, 0.02); slot.set(n); if (carry.current) { size.set(BIG + (SMALL - BIG) * n); lean.set(-7 - 83 * n + clamp(ex.getVelocity() * 0.12, -9, 9) * (1 - n)) } }
  useMotionValueEvent(ex, 'change', lead); useMotionValueEvent(ey, 'change', lead)
  const pick = (e: PointerEvent) => {
    if (phase !== 'post' || into || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId); start(); carry.current = { x: e.clientX, y: e.clientY, ex: ex.get(), ey: ey.get(), em: room.current!.clientWidth / 42, moved: false }
  }
  const haul = (e: PointerEvent) => { const c = carry.current; if (!c) return; if (Math.hypot(e.clientX - c.x, e.clientY - c.y) > 4) c.moved = true; ex.set(c.ex + (e.clientX - c.x) / c.em); ey.set(c.ey + (e.clientY - c.y) / c.em) }
  const letGo = () => {
    const c = carry.current; if (!c) return; carry.current = null
    if (!c.moved || near() > 0.3) return void post()
    go(HOME.x, HOME.y, soft(0.65, 0.2)); move(size, BIG, soft(0.5)); move(lean, -7, soft(0.6, 0.2))
  }
  const post = async () => {
    const ok = start(); setInto(true); move(slot, 1, { ...soft(0.5), delay: 0.15 }); move(size, SMALL, soft(0.7)); move(lean, -90, soft(0.7)); move(zoom, 1.2, soft(1.1)); setClose(true)
    await go(SLOT.x, SLOT.lip + LONG + 0.35, soft(0.75)); if (!ok()) return
    tick(1100, 0.04, 0.06); await move(ey, SLOT.y - LONG - 18, { duration: 0.8, ease: [0.45, 0, 0.6, 0.85] }); if (!ok()) return
    shown.set(0); setPhase('posted'); move(slot, 0, { type: 'spring', duration: 0.5, bounce: 0.45 }); tick(2100, 0.07, 0.02)
    await wait(170); if (!ok()) return
    tick(150, 0.2, 0.05); knock(); await wait(420); if (!ok()) return; setTime('5.30'); tick(1900, 0.05); await wait(520); if (ok()) { move(zoom, 1, soft(1)); await wait(380); if (ok()) setClose(false) }
  }
  const knock = () => { boxHit.set(0); void animate(boxHit, [0, 1, -0.55, 0.25, 0], { duration: 0.5, ease: 'easeOut' }) }
  const another = async () => {
    const ok = start(); setPhase('write'); setTo(''); setText(''); setChosen(null); rise.set(95)
    ex.set(0); ey.set(0); size.set(1); lean.set(0); spin.set(0); env.set(0); flap.set(-180); sheet.set(-UP); grow.set(0); press.set(0); crack.set(0); shown.set(1); zoom.set(1); setInto(false); setClose(false)
    await move(rise, 0, { ...soft(0.95), delay: 0.25 }); if (ok()) { room.current?.querySelector('input')?.focus({ preventScroll: true }); setTime('12.30') }
  }

  // pull the soft seal up by hand to open the letter again
  const pull = useRef<number | null>(null)
  const grab = (e: PointerEvent) => { if (phase !== 'warm' || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); flap.stop(); cooling.current?.pause(); pull.current = e.clientY }
  const peel = (e: PointerEvent) => { if (pull.current === null) return; const up = clamp((pull.current - e.clientY) / ((room.current!.clientWidth / 42) * 14.4), 0, 1.9); flap.set((-Math.acos(1 - up) * 180) / Math.PI) }
  const drop = () => { if (pull.current === null) return; pull.current = null; if (flap.get() < -48) void unfold(); else { move(flap, 0, soft(0.45, 0.15)); cooling.current?.play() } }

  const light = (e: PointerEvent) => {
    if (phase === 'post' || phase === 'posted') { const b = room.current!.getBoundingClientRect(); animate(glow, clamp((e.clientX - b.left) / b.width - 0.5, -0.6, 0.6), soft(0.6)); return }
    if (phase === 'write' || spin.get() > 90) return
    const r = canvas.current!.getBoundingClientRect(), w = wax.current; w.x = clamp((e.clientX - r.left - r.width / 2) / 260, -0.9, 0.9); w.y = clamp(-(e.clientY - r.top - r.height / 2) / 260, -0.9, 0.9)
    const far = Math.hypot(w.x, w.y); if (far < 0.6) { const a = far > 0.02 ? Math.atan2(w.y, w.x) : 2; w.x = Math.cos(a) * 0.6; w.y = Math.sin(a) * 0.6 } paint()
  }

  const flapZ = useTransform(flap, (r) => (r < -90 ? 1 : 4)), thin = useTransform(spin, (v) => Math.max(0.04, Math.abs(Math.cos((v * Math.PI) / 180)))), rear = useTransform(spin, (s) => (s < 90 ? 'visible' : 'hidden')), front = useTransform(spin, (s) => (s < 90 ? 'hidden' : 'visible'))
  const x = useTransform(ex, em), y = useTransform(() => em(ey.get() - env.get())), sheetY = useTransform(sheet, em), riseY = useTransform(rise, (v) => `${v}vh`)
  const dieShade = useTransform(dieScale, (s) => `inset 0 0 0 1px rgb(60 35 5/.4), 0 ${(s - 1) * 40 + 3}px ${(s - 1) * 60 + 6}px rgb(0 0 0/.4)`)
  const boxTilt = useTransform(boxHit, (v) => v * 1.1), boxPop = useTransform(boxHit, (v) => 1 - Math.abs(v) * 0.012), brow = useTransform(slot, [0.6, 1], [0, 1])
  // whatever has passed the top of the slot is inside the box
  const inside = useTransform(() => { const s = size.get(), over = into ? SLOT.y - (18 + ey.get() - 21 * s) : -1; return over > 0 ? `inset(-9em ${over / s}em -9em -9em)` : 'none' })
  const first = to.trim().split(/\s+/)[0] || 'them', ready = !!(to.trim() && text.trim()), boxed = phase === 'post' || phase === 'posted'
  const undo = <button className="quiet" onClick={() => void breakSeal()}>Break the seal</button>

  return (
    <div className="le" onPointerMove={light}>
      <motion.div className="le-room" ref={room} style={{ y: riseY, scale: zoom, transformOrigin: `${SLOT.x}em ${SLOT.lip}em` }}>
        <AnimatePresence>
          {/* mounted, unseen, while a stamp is chosen, so it is ready to rise without a hitch */}
          {(boxed || phase === 'stamp') && (
            <motion.div key="box" className="le-box" inert={!boxed} initial={{ y: '14%', opacity: 0.001 }} animate={{ y: boxed ? 0 : '14%', opacity: boxed ? 1 : 0.001, x: phase === 'posted' ? '-65%' : 0 }} exit={{ y: '8%', opacity: 0, transition: { duration: 0.28, ease: 'easeIn' } }} transition={{ y: soft(1, 0.12), opacity: { duration: 0.3 }, x: { ...soft(1), delay: 1.11 } }} onClick={() => { if (phase === 'posted') { knock(); tick(170, 0.12, 0.04) } }}>
              <div className="le-ground" /><motion.div style={{ rotate: boxTilt, scaleY: boxPop, transformOrigin: '50% 100%' }}><PostBox open={slot} time={time} glow={glow} /></motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div className="le-env" data-carry={phase === 'post' && !into} style={{ x, y, scale: size, rotate: lean, opacity: shown, clipPath: inside }} onPointerDown={pick} onPointerMove={haul} onPointerUp={letGo} onPointerCancel={letGo}>
          <motion.div className="le-shadow" style={{ scaleX: thin }} />
          <motion.div className="le-turn" style={{ rotateY: spin, transformPerspective: 1400 }}>
            <motion.div className="le-rear" style={{ visibility: rear }}>
              <div className="le-back" />
              <div className="le-pocket"><motion.div className="le-sheet" style={{ y: sheetY }} inert={phase !== 'write'}>
                <label>To<input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Who is it for?" autoComplete="off" maxLength={28} /></label>
                <textarea value={text} onChange={(e) => { setText(e.target.value); tick(3200 + Math.random() * 900, 0.012, 0.012) }} placeholder="Say it well" aria-label="Message" maxLength={170} spellCheck={false} />
              </motion.div></div>
              <div className="le-front"><i /><i /><i /><i /></div>
              <motion.div className="le-flap" style={{ rotateX: flap, zIndex: flapZ, transformPerspective: 1100 }}>
                <div className="le-liner"><i /><i /></div><div className="le-face"><i /></div>
                <div className="le-seal" data-on={phase === 'warm'} onPointerDown={grab} onPointerMove={peel} onPointerUp={drop} onPointerCancel={drop}><canvas ref={canvas} /></div>
              </motion.div>
              <motion.div className="le-die" data-on={phase === 'press'} style={{ opacity: die, scale: dieScale, boxShadow: dieShade }} onPointerDown={(e) => { if (!e.button) { e.currentTarget.setPointerCapture(e.pointerId); lower() } }} onPointerUp={release} onPointerCancel={release} />
            </motion.div>
            <motion.div className="le-addr" style={{ visibility: front }}>
              <p><b>{to || 'Mara Ellison'}</b><span /><span /></p>
              <div className="le-corner" ref={corner}>{chosen !== null && <Stamp i={chosen} />}</div>
            </motion.div>
          </motion.div>
        </motion.div>
        {into && phase === 'post' && <motion.div className="le-brow" style={{ opacity: brow }} />}

        <AnimatePresence>
          {phase === 'stamp' && chosen === null && (
            <motion.div className="le-tray" exit={{ opacity: 0, transition: { duration: 0.2 } }}>{stamps.map((s, i) => <Loose key={s.name} i={i} corner={corner} onStick={stuck} />)}</motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <div className="le-foot" data-hush={close}>
        <Swap id={phase === 'press' && hint ? 'hint' : phase}>
          {phase === 'write' ? <button className="btn" disabled={!ready} style={{ opacity: ready ? 1 : 0.35 }} onClick={seal}>Fold and seal</button>
            : phase === 'closing' ? null
            : phase === 'press' ? <><em>{hint ? 'Hold it a little longer' : 'Hold the brass down on the wax'}</em><button className="quiet" onClick={pressForMe}>Press for me</button></>
            : phase === 'warm' ? <><em>Wax sets in {left}s</em><button className="btn" onClick={() => void unfold()}>Undo</button><button className="quiet" onClick={turnOver}>Turn it over</button></>
            : phase === 'stamp' ? <><em>Choose a stamp</em>{undo}</>
            : phase === 'post' ? <><em>Carry it to the slot</em><button className="btn" onClick={() => void post()} disabled={into}>Post it</button>{!into && undo}</>
            : <><Check size={16} weight="bold" /><em>On its way to {first}</em><button className="btn" onClick={() => void another()}>Write another</button></>}
        </Swap>
      </div>
    </div>
  )
}

/** A stamp on the tray. Drag it to the corner of the envelope, or press it and it goes there itself. */
function Loose({ i, corner, onStick }: { i: number; corner: React.RefObject<HTMLDivElement | null>; onStick: (i: number) => void }) {
  const el = useRef<HTMLButtonElement>(null), x = useMotionValue(0), y = useMotionValue(0), r = useMotionValue([-5, 2, 6][i]), s = useMotionValue(1), from = useRef<{ x: number; y: number; moved: boolean } | null>(null), gone = useRef(false)
  const gap = () => { const a = el.current!.getBoundingClientRect(), b = corner.current!.getBoundingClientRect(); return [b.left + b.width / 2 - a.left - a.width / 2, b.top + b.height / 2 - a.top - a.height / 2] }
  const stick = async () => { if (gone.current) return; gone.current = true; const [dx, dy] = gap(), t = soft(0.5); animate(r, 0, t); animate(x, x.get() + dx, t); void animate(s, [s.get(), 1.18, 1], { duration: 0.42, ease: 'easeInOut' }); await animate(y, y.get() + dy, t); onStick(i) }
  const up = () => {
    const f = from.current; if (!f) return; from.current = null
    const [dx, dy] = gap(), w = el.current!.offsetWidth
    if (!f.moved || Math.hypot(dx, dy) < w * 1.3) void stick(); else { const t = soft(0.55, 0.25); animate(x, 0, t); animate(y, 0, t); animate(r, [-5, 2, 6][i], t); animate(s, 1, t) }
  }
  return (
    <motion.button ref={el} className="le-stamp" aria-label={`${stamps[i].name} stamp`} initial={{ opacity: 0, translateY: 40 }} animate={{ opacity: 1, translateY: 0 }} transition={{ delay: 0.45 + i * 0.07, type: 'spring', duration: 0.6, bounce: 0.2 }} style={{ x, y, rotate: r, scale: s }}
      onPointerDown={(e) => { if (e.button || gone.current) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX - x.get(), y: e.clientY - y.get(), moved: false }; animate(s, 1.12, soft(0.25)); tick(1800, 0.04) }}
      onPointerMove={(e) => { const f = from.current; if (!f) return; const nx = e.clientX - f.x, ny = e.clientY - f.y; if (Math.hypot(nx, ny) > 5) f.moved = true; x.set(nx); y.set(ny); r.set(clamp(x.getVelocity() * 0.012, -14, 14)) }}
      onPointerUp={up} onPointerCancel={up} onClick={(e) => { if (e.detail === 0) void stick() }}><Stamp i={i} /></motion.button>
  )
}
