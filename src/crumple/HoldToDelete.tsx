import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RP } from 'react'
import { BALL, CH, CW, createPaper } from './paper'
import { sounds, warm } from './sound'
import './crumple.css'

type Props = { label?: string; /** Said once it is gone. */ done?: string; /** How long to hold, in ms. */ hold?: number; sound?: boolean; onDelete?: () => void; onUndo?: () => void }
type Phase = 'idle' | 'toss' | 'gone' | 'back'
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => t * t * (3 - 2 * t)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** How wide the paper is as it closes, so its shadow keeps to it. */
const WIDE = [1, 0.95, 0.88, 0.62, 0.42, 0.29, 0.2, 0.16], wide = (p: number) => { const x = clamp(p) * 7, i = Math.min(6, Math.floor(x)); return mix(WIDE[i], WIDE[i + 1], x - i) }
const SQUEEZES = 5, HAND = [62, 0] as const, CAN = -34, TOSS = 0.56

export function HoldToDelete({ label = 'Hold to delete', done = 'Deleted', hold = 1300, sound = true, onDelete, onUndo }: Props) {
  const [phase, setPhase] = useState<Phase>('idle'), [held, setHeld] = useState(false), [gl, setGl] = useState(true)
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), can = useRef<HTMLDivElement>(null), rear = useRef<HTMLDivElement>(null), lids = useRef<SVGGElement>(null), shade = useRef<HTMLSpanElement>(null), main = useRef<HTMLButtonElement>(null), undoBtn = useRef<HTMLButtonElement>(null)
  const paper = useRef<ReturnType<typeof createPaper>>(null)
  const s = useRef({ phase: 'idle' as Phase, down: false, auto: false, over: false, open: 0, p: 0, vp: 0, crease: 0, sq: 0, vsq: 0, step: 0, f: 0, lid: 0, vlid: 0, bump: 0, vbump: 0, tilt: 0, vtilt: 0, out: 0, vout: 0, press: [0, 0] as [number, number], frame: 0, then: 0 })
  const call = useRef({ onDelete, onUndo, sound, hold }); call.current = { onDelete, onUndo, sound, hold }
  const to = (p: Phase) => { s.current.phase = p; setPhase(p) }

  const loop = useCallback((now: number) => {
    const q = s.current, calm = still(), c = call.current, play = c.sound ? sounds : null
    let left = Math.min(0.05, (now - (q.then || now)) / 1000); q.then = now
    while (left > 0) {
      const dt = Math.min(left, 1 / 120); left -= dt
      if (q.phase === 'idle') {
        if (q.down || q.auto) {
          q.vp = 0; q.p = Math.min(1, q.p + (dt * 1000) / c.hold)
          const n = Math.floor(q.p * SQUEEZES + 0.92); if (n > q.step) { q.step = n; q.vsq += 9 + q.p * 7; q.vlid += 160; play?.crunch(q.p) } // the hand closes a little at a time
          if (q.p >= 1) { q.down = q.auto = false; q.f = 0; to('toss'); setHeld(false) }
        } else { q.vp += (-q.p * 170 - q.vp * 21) * dt; q.p = clamp(q.p + q.vp * dt); q.step = Math.min(q.step, Math.floor(q.p * SQUEEZES + 0.92)) }
      } else if (q.phase === 'toss') {
        const was = q.f; q.f = Math.min(1, q.f + dt / (calm ? 0.12 : TOSS))
        if (was < 0.86 && q.f >= 0.86) { q.vbump += 120; q.vtilt -= 70; play?.land() }
        if (q.f >= 1) { to('gone'); c.onDelete?.(); q.vlid -= 260 }
      } else if (q.phase === 'back') {
        if (q.f > 0) { if (q.lid > 50 || calm) { if (q.f === 1) { q.vbump -= 70; play?.land() } q.f = Math.max(0, q.f - dt / (calm ? 0.12 : TOSS)); if (q.f === 0) { q.p = 1; q.vp = 0; play?.unfold() } } }
        else { q.vp += (-q.p * 90 - q.vp * 17) * dt; q.p = clamp(q.p + q.vp * dt); if (q.p < 0.004) { q.p = 0; q.step = 0; to('idle') } }
      }
      q.crease = q.p > q.crease ? Math.min(1, q.p * 1.6) : Math.max(q.p, q.crease - dt * 0.75) // folds fade slower than the shape
      q.vsq += (-q.sq * 520 - q.vsq * 26) * dt; q.sq += q.vsq * dt
      const shut = q.phase === 'gone', open = shut ? 0 : q.phase === 'idle' ? (q.down || q.auto ? 26 + 58 * ease(clamp(q.p * 1.7)) : Math.max(q.over ? 13 : 0, 84 * ease(clamp(q.p * 1.2)))) : q.phase === 'back' && q.f === 0 ? 84 * q.p : 84
      q.open = open; const l0 = q.lid; q.vlid += ((open - q.lid) * (shut ? 300 : 260) - q.vlid * (shut ? 15 : 21)) * dt; q.lid += q.vlid * dt
      if (q.lid < 0) { if (l0 > 0 && q.vlid < -220) { play?.lid(); q.vbump += 60 } q.lid = 0; q.vlid *= -0.24; if (Math.abs(q.vlid) < 30) q.vlid = 0 }
      q.vbump += (-q.bump * 480 - q.vbump * 17) * dt; q.bump += q.vbump * dt
      q.vtilt += (-q.tilt * 330 - q.vtilt * 13) * dt; q.tilt += q.vtilt * dt
      const o = shut ? 1 : 0; q.vout += ((o - q.out) * 150 - q.vout * 23) * dt; q.out += q.vout * dt
    }
    // draw
    const flying = q.phase === 'toss' || (q.phase === 'back' && q.f > 0), p = calm && !flying ? 0 : q.p, grow = flying || q.phase === 'gone' ? 1 : ease(clamp(q.p * 1.12)) * (calm ? 0 : 1)
    const cx = mix(mix(-86, CAN, grow), -88, q.out), size = mix(mix(0.36, 1, grow), 0.8, q.out)
    const g = flying ? ease(q.f) * 0.35 + q.f * 0.65 : 0, bx = mix(mix(0, HAND[0], ease(p)), cx, g), by = mix(HAND[1], 6, g) - (flying ? 4 * 74 * g * (1 - g) : 0) - q.sq * 1.6
    const seen = q.phase !== 'gone'
    paper.current?.draw(seen && !(calm && flying) ? { crumple: p, crease: calm ? 0 : q.crease, fill: calm ? q.p : 0, x: bx, y: by, spin: flying ? -g * 5.2 : Math.sin(p * 9) * 0.1 * p, squeeze: q.sq, press: q.press, ball: BALL * mix(1.22, 0.92, g) } : null)
    const sw = flying ? 0.15 : wide(p), low = flying ? 4 * g * (1 - g) : 0
    shade.current!.style.transform = `translate(${bx}px, ${mix(9, 26, flying ? 1 : ease(p))}px) scale(${sw * (1 - low * 0.3)}, ${mix(1, 0.24, flying ? 1 : ease(p))})`; shade.current!.style.borderRadius = `${mix(30, 118, flying ? 1 : ease(p))}px / 30px`; shade.current!.style.opacity = String(seen ? (flying ? (1 - low * 0.7) * clamp((0.8 - g) * 5) : 1) : 0)
    const t = `translate(${cx}px, ${q.bump * 0.6}px) rotate(${q.tilt}deg) scale(${size * (1 + q.bump * 0.008)}, ${size * (1 - q.bump * 0.012)})`
    can.current!.style.transform = t; rear.current!.style.transform = t; rear.current!.style.zIndex = flying ? '1' : '3'
    lids.current!.setAttribute('transform', `rotate(${-q.lid} 6 21)`)
    if (undoBtn.current) { const e = undoBtn.current.parentElement!; e.style.opacity = String(clamp(q.out * 1.5 - 0.5)); e.style.transform = `translateX(${(1 - q.out) * -14}px)` }
    const rest = !q.down && !q.auto && !flying && (q.phase === 'idle' ? q.p < 0.0015 && q.crease < 0.002 : q.phase === 'gone' && Math.abs(1 - q.out) < 0.001) && Math.abs(q.vlid) < 0.5 && Math.abs(q.vbump) < 0.05 && Math.abs(q.vtilt) < 0.05 && Math.abs(q.vsq) < 0.02 && Math.abs(q.vout) < 0.01 && Math.abs(q.lid - q.open) < 0.05
    if (rest) { q.frame = 0; q.then = 0 } else q.frame = requestAnimationFrame(loop)
  }, [])
  const run = useCallback(() => { if (!s.current.frame) { s.current.then = 0; s.current.frame = requestAnimationFrame(loop) } }, [loop])

  useEffect(() => {
    const p = createPaper(canvas.current!, label, [1, 0.796, 0.2]); paper.current = p; setGl(!!p)
    document.fonts.load("600 18px 'Mona Sans Variable'").finally(() => { p?.write(); run() }); run()
    return () => { cancelAnimationFrame(s.current.frame); s.current.frame = 0 }
  }, [label, run])

  const begin = (x = 40, y = 0) => { const q = s.current; if (q.phase !== 'idle' || q.down) return; q.down = true; q.press = [x, y]; setHeld(true); run() }
  const end = () => { const q = s.current; if (!q.down) return; q.down = false; if (q.phase === 'idle' && q.p > 0.12 && sound) sounds.unfold(); setHeld(false); run() }
  const down = (e: RP) => { if (e.button) return; keyed.current = false; e.currentTarget.setPointerCapture(e.pointerId); const r = e.currentTarget.getBoundingClientRect(); begin(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) }
  const move = (e: RP) => { if (!s.current.down) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left - 36 || e.clientX > r.right + 36 || e.clientY < r.top - 36 || e.clientY > r.bottom + 36) end() }
  const keyed = useRef(false), lastKey = useRef(-1e4)
  const key = (e: KeyboardEvent) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); keyed.current = true; lastKey.current = performance.now(); if (!e.repeat) { if (sound) warm(); begin() } }
  const undo = () => { const q = s.current; if (q.phase !== 'gone') return; q.f = 1; q.vlid += 300; to('back'); onUndo?.(); run() }
  // keep the keyboard where the person is
  const byKey = useRef(false)
  useEffect(() => { if (phase === 'toss') byKey.current = document.activeElement === main.current && keyed.current; if (phase === 'gone' && byKey.current) undoBtn.current?.focus(); if (phase === 'back' && (document.activeElement === document.body || document.activeElement === undoBtn.current)) main.current?.focus({ preventScroll: true }) }, [phase])

  return (
    <div className="hd" ref={root} data-phase={phase} data-held={held} data-gl={gl} onPointerEnter={(e) => { if (sound) warm(); if (e.pointerType === 'mouse') { s.current.over = true; run() } }} onPointerLeave={() => { s.current.over = false; run() }}>
      <span className="hd-shade" ref={shade} />
      <div className="hd-can" ref={rear} aria-hidden="true"><Rear /></div>
      <canvas ref={canvas} style={{ width: CW, height: CH }} aria-hidden="true" />
      <div className="hd-can hd-front" ref={can} aria-hidden="true"><svg viewBox="0 0 64 84"><Defs /><Body /><g ref={lids}><Lid /></g></svg></div>
      <button ref={main} type="button" className="hd-main" disabled={phase === 'toss' || phase === 'gone'} style={{ ['--hold' as string]: `${hold}ms` }} aria-describedby="hd-how"
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={key} onKeyUp={() => { lastKey.current = performance.now(); end() }} onBlur={end} onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { if (e.detail === 0 && performance.now() - lastKey.current > 300 && s.current.phase === 'idle') { keyed.current = s.current.auto = true; run() } /* a screen reader cannot hold */ }}><span>{label}</span></button>
      <span id="hd-how" className="hd-sr">Press and hold until the paper is a ball. Let go to keep it.</span>
      <div className="hd-gone" aria-hidden={phase !== 'gone'}><span>{done}</span><button ref={undoBtn} type="button" tabIndex={phase === 'gone' ? 0 : -1} onKeyDown={(e) => { if (e.repeat) e.preventDefault() /* still holding from the delete */ }} onClick={undo}>Undo</button></div>
      <span className="hd-sr" role="status">{phase === 'gone' ? done : ''}</span>
    </div>
  )
}

// The can: 64 by 84, its mouth an ellipse at y 24. The paper is drawn between its back and its front.
const Defs = () => <defs>
  <linearGradient id="hd-m" x1="0" x2="1"><stop offset="0" stopColor="#1d2124" /><stop offset=".16" stopColor="#5d656b" /><stop offset=".3" stopColor="#8d979d" /><stop offset=".46" stopColor="#4d555a" /><stop offset=".8" stopColor="#272c30" /><stop offset="1" stopColor="#3d4449" /></linearGradient>
  <linearGradient id="hd-l" x1="0" x2="1"><stop offset="0" stopColor="#3a4146" /><stop offset=".3" stopColor="#a5afb5" /><stop offset=".55" stopColor="#5a6369" /><stop offset="1" stopColor="#2a3034" /></linearGradient>
  <linearGradient id="hd-s" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".42" /><stop offset=".2" stopColor="#000" stopOpacity="0" /><stop offset=".8" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".35" /></linearGradient>
</defs>
const Rear = () => <svg viewBox="0 0 64 84"><ellipse cx="32" cy="24" rx="26" ry="6.4" fill="#0f1214" /><path d="M6 24a26 6.4 0 0 1 52 0" fill="none" stroke="#7e888e" strokeWidth="1.6" /></svg>
const Body = () => <g><path d="M6 24a26 6.4 0 0 0 52 0L53.4 74a21.4 5.4 0 0 1-42.8 0z" fill="url(#hd-m)" />{[16.5, 24.3, 32, 39.7, 47.5].map((x) => <path key={x} d={`M${x} ${36 - Math.abs(x - 32) * 0.1}L${32 + (x - 32) * 0.83} ${72 - Math.abs(x - 32) * 0.06}`} stroke="#0d1012" strokeOpacity=".62" strokeWidth="2.6" strokeLinecap="round" />)}<path d="M6 24a26 6.4 0 0 0 52 0L53.4 74a21.4 5.4 0 0 1-42.8 0z" fill="url(#hd-s)" /><path d="M6 24a26 6.4 0 0 0 52 0" fill="none" stroke="#b3bdc2" strokeWidth="1.8" /></g>
const Lid = () => <g><path d="M25 10.5V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v2.5" fill="none" stroke="#4b5358" strokeWidth="3.4" /><path d="M4 21.5C7 13 19 10 32 10s25 3 28 11.5a28 6 0 0 1-56 0z" fill="url(#hd-l)" /><path d="M4 21.5a28 6 0 0 0 56 0" fill="none" stroke="#d3dade" strokeOpacity=".8" strokeWidth="1.3" /><path d="M13 16.6c4-2.9 10-3.9 16-4" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.6" strokeLinecap="round" /></g>
