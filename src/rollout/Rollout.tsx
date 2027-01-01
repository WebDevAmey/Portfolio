import { useRef, useState } from 'react'
import { buzz, clamp, Num, Swap, useCanvas } from '../blocks/kit'
import { Grain } from './grain'
import { back, CHECKS, fresh, LIMIT, pause, place, STAGES, start, step, type Phase } from './release'
import { drawRail, EACH, Scene, Trace } from './scene'

/** Seconds of gentle movement after the last change. Then everything rests and stops drawing. */
const REST = 5
const NAMES = ['Team', 'Early access', 'Half', 'Everyone'], VERB = ['Checking the build', 'Running tests', 'Checking security']
type Props = { from: string; to: string; /** how many people visit */ visitors?: number }
export function Rollout({ from, to, visitors = 12000 }: Props) {
  const r = useRef(fresh()).current, scene = useRef<Scene>(null!), trace = useRef<Trace>(null!), bar = useRef<Grain>(null!)
  scene.current ??= new Scene(); trace.current ??= new Trace(); bar.current ??= new Grain()
  const idle = useRef(0), wobble = useRef(0), held = useRef(false), last = useRef({ x: 0, y: 0, t: 0 }), thumb = useRef<HTMLSpanElement>(null)
  const look = () => ({ phase: r.phase as Phase, pct: Math.round(r.share), goal: Math.round(r.goal), scan: Math.floor(r.scan), safe: r.safe, errors: r.errors.toFixed(1), high: r.errors > LIMIT * 0.8, bug: r.bug, held: held.current })
  const [ui, setUi] = useState(look), shown = useRef(JSON.stringify(ui)), [over, setOver] = useState<'screen' | 'parcel' | null>(null)

  const [canvas, wake] = useCanvas((g, w, h, dt, t) => {
    const was = r.phase, checks = Math.floor(r.scan); wobble.current += (Math.random() * 2 - 1 - wobble.current) * 0.08
    step(r, dt, clamp(wobble.current * 2.2, -1, 1))
    if (Math.floor(r.scan) > checks) buzz(8)
    if (was !== r.phase) { if (r.phase === 'live') { scene.current.cheer(); buzz([10, 40, 16]) } if (r.phase === 'back') buzz([30, 30, 30]); idle.current = 0 }
    const busy = ['scanning', 'moving', 'checking', 'back'].includes(r.phase) || (r.bug && r.share > 0) || held.current
    idle.current = busy ? 0 : idle.current + dt; const awake = idle.current < REST, moving = scene.current.draw(g, w, h, dt, t, r, awake)
    if (awake) trace.current.feed(dt, r.errors)
    if (thumb.current) thumb.current.style.left = `${r.hand || held.current ? r.goal : r.share}%`
    drawBar(); drawTrace(); const now = look(), key = JSON.stringify(now); if (key !== shown.current) { shown.current = key; setUi(now) }
    return awake || moving || r.share !== r.goal
  })
  const [rail, drawBar] = useCanvas((g, w, h) => { drawRail(bar.current, g, w, h, r); return false })
  const [strip, drawTrace] = useCanvas((g, w, h) => { trace.current.draw(g, w, h); return false })
  const act = (f: () => void) => { f(); idle.current = 0; wake() }

  const at = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, w: b.width } }
  const stir = (e: React.PointerEvent) => {
    const p = at(e), q = last.current, dt = Math.max(8, e.timeStamp - q.t) / 1000, h = scene.current.hand
    if (dt < 0.12) { h.vx += (clamp((p.x - q.x) / dt / 2, -400, 400) - h.vx) * 0.4; h.vy += (clamp((p.y - q.y) / dt / 2, -400, 400) - h.vy) * 0.4 }
    h.x = p.x / 2; h.y = p.y / 2; last.current = { x: p.x, y: p.y, t: e.timeStamp }
    const s = scene.current.find(p.x, p.y); scene.current.hover = s; setOver(s >= 0 ? 'screen' : scene.current.onParcel(p.x, p.y) ? 'parcel' : null); idle.current = Math.min(idle.current, REST - 1); wake()
  }
  const leave = () => { scene.current.hand.x = -99; scene.current.hover = -1; setOver(null); wake() }
  // A screen gets the update, and so does everyone before it. The last one to get it can give it back.
  const tap = (e: React.MouseEvent) => {
    const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, s = scene.current.find(x, y)
    if (s >= 0) act(() => place(r, Math.round(r.goal) === (s + 1) * EACH ? s * EACH : (s + 1) * EACH)); else if (scene.current.onParcel(x, y)) act(() => { scene.current.knock(); if (r.phase === 'ready' || r.phase === 'reverted') start(r) })
  }
  const slide = (e: React.PointerEvent) => { const p = at(e), v = (p.x / p.w) * 100; act(() => place(r, v < 1.2 ? 0 : v > 98.8 ? 100 : v)) }
  const drop = () => { held.current = false; wake() }
  const key = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key], v = e.key === 'Home' ? 0 : e.key === 'End' ? 100 : by && Math.round(r.goal) + by * (e.shiftKey ? 10 : 1)
    if (v === undefined) return; e.preventDefault(); act(() => place(r, v))
  }

  const { phase, pct, goal, scan } = ui, exact = ui.held || phase === 'back', rolling = phase === 'scanning' || phase === 'moving' || phase === 'checking'
  const status = { ready: scan === 3 ? 'Checked, ready to ship' : 'Ready to ship', scanning: VERB[Math.min(2, scan)], moving: `Delivering to ${goal}%`, checking: 'Watching errors', paused: ui.held ? 'Set by hand' : `Paused at ${goal}%`, live: 'Delivered to everyone', back: ui.high || ui.bug ? 'Too many errors' : `Going back to ${from}`, reverted: `Back on ${from}` }[phase]
  const main = rolling ? 'Pause' : phase === 'paused' ? 'Resume' : phase === 'live' ? 'Delivered' : phase === 'back' ? 'Going back' : phase === 'reverted' ? 'Try again' : 'Start rollout', off = phase === 'live' || phase === 'back'
  const stage = (i: number) => {
    const low = STAGES[i - 1] ?? 0, high = STAGES[i], part = clamp((pct - low) / (high - low)), all = Math.round(((high - low) / 100) * visitors)
    const word = part === 0 ? 'Waiting' : phase === 'back' ? 'Returning' : ui.bug && ui.high ? 'Failing' : part < 1 ? (phase === 'paused' ? 'Paused' : 'Sending') : ui.safe >= high ? 'Delivered' : phase === 'checking' ? 'Watching' : 'Arrived'
    return { high, part, all, word, tone: word === 'Failing' || word === 'Returning' ? 'bad' : word === 'Delivered' ? 'good' : part > 0 ? 'on' : 'off' }
  }

  return (
    <main>
      <section className="card" aria-label={`Rollout of ${to}`} data-phase={phase}>
        <header><h1>Release {to}</h1><p className="status"><Swap>{status}</Swap><span className="mark" aria-hidden><i /><i /></span></p></header>
        <div className="top">
          <div className="big" data-held={exact}><Num text={`${pct}%`} />{exact && <span className="roll now" aria-hidden>{[...`${pct}%`].map((c, i) => <span key={i} className="slot" data-one={c === '1'} data-kind={c === '%' ? 'sign' : 'now'}><b>{c}</b></span>)}</span>}</div>
          <p className="who">on {to}<br /><span>{100 - pct}% on {from}</span></p>
          <div className="errors"><p>Errors <b data-high={ui.high}>{ui.errors}%</b></p><canvas ref={strip} aria-hidden /></div>
        </div>

        <div className="scene" data-over={over} onPointerMove={stir} onPointerLeave={leave} onPointerUp={(e) => e.pointerType !== 'mouse' && leave()} onClick={tap}>
          <canvas ref={canvas} aria-hidden />
          <ol className="checks" aria-label="Checks before shipping">{CHECKS.map((c, i) => <li key={c} data-state={scan > i ? 'done' : phase === 'scanning' && scan === i ? 'on' : 'off'}>{c}<span className="sr">{scan > i ? ', passed' : ''}</span></li>)}</ol>
        </div>

        <div className="rail" role="slider" tabIndex={0} aria-label={`Visitors on ${to}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal} aria-valuetext={`${goal}%`} onKeyDown={key}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = true; slide(e) }} onPointerMove={(e) => held.current && slide(e)} onPointerUp={drop} onPointerCancel={drop}>
          <canvas ref={rail} aria-hidden /><span ref={thumb} className="thumb" aria-hidden />
        </div>

        <ul className="stages">{STAGES.map((s, i) => { const q = stage(i); return (
          <li key={s}><button type="button" data-tone={q.tone} data-stage={i} onClick={() => act(() => place(r, s))} aria-label={`${NAMES[i]}, up to ${s}%, ${q.word}`}>
            <i className="cell" aria-hidden><i style={{ transform: `scaleY(${q.part.toFixed(2)})` }} /></i><b>{NAMES[i]}</b><span className="pct">{s}%</span><span className="sum">{Math.round(q.part * q.all).toLocaleString('en')} of {q.all.toLocaleString('en')}</span><span className="word"><Swap>{q.word}</Swap></span>
          </button></li>) })}</ul>

        <footer>
          <button type="button" className="go" aria-disabled={off} onClick={() => { if (!off) act(() => (rolling ? pause(r) : start(r))) }}><Swap>{main}</Swap></button>
          <button type="button" className="undo" aria-disabled={pct === 0 || phase === 'back'} onClick={() => { if (pct > 0 && phase !== 'back') act(() => back(r)) }}>Roll back</button>
        </footer>
        <p className="sr" role="status">{phase === 'back' ? `Too many errors or stopped. Going back to ${from}.` : phase === 'moving' || ui.held ? '' : status}</p>
      </section>
      <button type="button" className="demo" role="switch" aria-checked={ui.bug} onClick={() => act(() => { r.bug = !r.bug })}><i aria-hidden />Put a bug in {to}</button>
    </main>
  )
}
