import { ArrowClockwise, ArrowLeft, ArrowLineDown, ArrowRight, ArrowUUpLeft, ChatCircle, File, Wrench, X } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { calm, buzz, clamp, Num, Swap, useCanvas } from '../blocks/kit'
import { add, AUTO, clear, compact, finish, fresh, KINDS, loose, step, total, undo, type Kind, type Phase } from './context'
import { WIDE } from './play'
import { Past, Sand, type Layer } from './sand'

/** Seconds of gentle shimmer after the last change. Then it rests and stops drawing. */
const REST = 4
const NAMES: Record<Kind, string> = { rules: 'Instructions', files: 'Files', tools: 'Tool results', chat: 'Messages', summary: 'Summary' }
const UNIT: Record<Kind, [string, string]> = { rules: ['Always kept', ''], files: ['file', 'files'], tools: ['result', 'results'], chat: ['message', 'messages'], summary: ['Written by Compact', ''] }
/** A chat that has been going for a while, oldest first. */
const START: Layer[] = [['rules', 12000], ['chat', 5000], ['files', 21000], ['tools', 9000], ['chat', 6000], ['files', 16000], ['tools', 12000], ['chat', 9000]]
const sum = (k: Kind) => START.reduce((n, [q, t]) => n + (q === k ? t : 0), 0)
const short = (n: number) => (n < 950 ? `${Math.round(n / 100) * 100}` : `${n < 9950 ? (n / 1000).toFixed(1).replace('.0', '') : Math.round(n / 1000)}k`)

export function ContextWindow({ size = 200000 }: { size?: number }) {
  const c = useRef(fresh(size, { rules: sum('rules'), files: sum('files'), tools: sum('tools'), chat: sum('chat') }, { rules: 1, files: 4, tools: 6, chat: 14 })).current
  const sand = useRef<Sand>(null!), past = useRef<Past>(null!); sand.current ??= new Sand(START); past.current ??= new Past()
  const idle = useRef(0), last = useRef({ x: 0, y: 0, t: 0 }), freed = useRef(0), cleared = useRef(0), scene = useRef<HTMLDivElement>(null), go = useRef<HTMLButtonElement>(null), grab = useRef<{ id: number; x: number; y: number; at: number; t: number; far: boolean; down: boolean } | null>(null)
  const look = () => ({ phase: c.phase as Phase, used: KINDS.map((k) => short(c.used[k])), share: KINDS.map((k) => Math.round((c.used[k] / size) * 50) / 50), items: KINDS.map((k) => c.items[k]), pct: Math.round((total(c.used) / size) * 100), rows: sand.current.lines, gone: c.phase === 'clearing' ? c.gone : null, all: short(total(c.used)), free: short(size - total(c.used)), adding: c.phase === 'idle' && c.queue.length ? c.queue[0].kind : null, can: loose(c) >= 1, undo: !!c.before && c.phase === 'idle', auto: c.auto, hand: c.hand, won: c.phase === 'playing' ? short(total(c.from) - total(c.used)) : '', paused: !!sand.current.game?.board?.paused, freed: short(freed.current) })
  const [ui, setUi] = useState(look), shown = useRef(JSON.stringify(ui)), [focus, setFocus] = useState<Kind | null>(null)

  const [canvas, wake] = useCanvas((g, w, h, dt, t) => {
    const was = c.phase; step(c, calm() && c.phase !== 'idle' && !c.hand ? dt * 4 : dt)
    // The rows move the numbers. If the box changed size there is no game left, so it is finished for you.
    if (c.phase === 'playing') { const [done, rows] = sand.current.lines; if (!rows) finish(c); else { c.share = done / rows; if (done > cleared.current && c.hand) buzz(14); cleared.current = done; if (sand.current.game!.board.done) finish(c) } }
    if (c.phase === 'reading') freed.current = total(c.from) - total(c.to); if (was !== c.phase && c.phase === 'playing') { cleared.current = 0; if (c.hand && !document.hasFocus()) sand.current.game!.board.paused = true } if (was !== c.phase && c.phase !== 'playing') buzz(c.phase === 'lifting' ? [12, 40, 18] : 8)
    const busy = c.phase !== 'idle' || c.queue.length > 0; idle.current = busy ? 0 : idle.current + dt
    const awake = idle.current < REST, moving = sand.current.draw(g, w, h, dt, t, c, awake); if (awake) past.current.feed(dt, total(c.used) / size)
    drawPast(); const now = look(), key = JSON.stringify(now); if (key !== shown.current) { shown.current = key; setUi(now) }
    return awake || moving
  })
  const [strip, drawPast] = useCanvas((g, w, h) => { past.current.draw(g, w, h); return false })
  const act = (f: () => void) => { f(); idle.current = 0; wake() }
  const show = (k: Kind | null) => { setFocus(k); sand.current.focus = k; wake() }

  const board = () => (c.phase === 'playing' && c.hand ? sand.current.game?.board ?? null : null)
  const pause = (on?: boolean) => { const b = board(); if (b) { b.paused = on ?? !b.paused; b.held = 0; b.soft = false; act(() => {}) } }
  const start = () => { act(() => compact(c)); if (c.hand) scene.current!.focus({ preventScroll: true }) }
  /** Changes who moves the blocks, also in the middle of a game. */
  const mode = (hand: boolean) => { const b = sand.current.game?.board; act(() => { c.hand = hand; if (b) { b.paused = false; b.aim = null; b.held = 0; b.soft = false } }); if (hand && c.phase !== 'idle') scene.current!.focus({ preventScroll: true }) }
  // It waits when you look away, and gives the focus back when it is over.
  useEffect(() => { const away = () => pause(true); addEventListener('blur', away); return () => removeEventListener('blur', away) })
  useEffect(() => { if (ui.phase === 'lifting' && document.activeElement === scene.current) go.current?.focus({ preventScroll: true }) }, [ui.phase])
  const key = (e: React.KeyboardEvent, down: boolean) => {
    const b = board(), k = e.key; if (!b || e.metaKey || e.ctrlKey || e.altKey) return; const side = k === 'ArrowLeft' || k === 'a' ? -1 : k === 'ArrowRight' || k === 'd' ? 1 : 0
    if (side) { if (down ? !e.repeat : b.held === side) b.hold(down ? side : 0) }
    else if (k === 'ArrowDown' || k === 's') { b.soft = down; b.aim = null }
    else if (k === 'Escape' || k === 'p') { if (down && !e.repeat) pause() }
    else if (k === 'ArrowUp' || k === 'w' || k === 'x' || k === 'z') { if (down && !e.repeat) b.turn(k === 'z' ? -1 : 1) }
    else if (k === ' ' || k === 'Enter') { if (down && !e.repeat) { if (b.paused) pause(false); else b.drop() } }
    else return
    e.preventDefault(); wake()
  }
  /** Which column of the well a place in the box is over. */
  const column = (x: number, w: number) => { const [a, z] = sand.current.game!.well; return ((x / w - a) / (z - a)) * WIDE }
  // A mouse points at the column. A finger drags the piece from wherever it is. A tap turns, a quick pull down drops.
  const steer = (e: React.PointerEvent) => {
    const b = board(); if (!b) return; const p = at(e), g = grab.current, w = e.currentTarget.clientWidth
    if (g && g.id === e.pointerId) {
      if (Math.hypot(p.x - g.x, p.y - g.y) > 8) g.far = true
      if (!g.down && p.y - g.y > 46 && p.y - g.y > Math.abs(p.x - g.x) * 1.4) { g.down = true; b.aim = null; b.drop() }
      if (e.pointerType !== 'mouse' && g.far && !g.down && Math.abs(p.x - g.x) > 6) b.aim = clamp(g.at + ((p.x - g.x) / w) * (WIDE / (sand.current.game!.well[1] - sand.current.game!.well[0])), 0, WIDE)
    }
    if (e.pointerType === 'mouse' && !g?.down) b.aim = clamp(column(p.x, w), 0, WIDE); wake()
  }
  const grabbed = (e: React.PointerEvent) => { const b = board(), q = b?.piece; if (!b || e.button || (grab.current && e.pointerType !== 'mouse')) return; e.currentTarget.setPointerCapture(e.pointerId); if (b.paused) { pause(false); return }
    const p = at(e), xs = q ? q.cells.map((v) => v[0] + q.x) : [4, 5]; grab.current = { id: e.pointerId, ...p, at: (Math.min(...xs) + Math.max(...xs) + 1) / 2, t: e.timeStamp, far: false, down: false } }
  const letGo = (e: React.PointerEvent) => { const g = grab.current; if (!g || g.id !== e.pointerId) return; grab.current = null; const b = board(); if (b && e.type === 'pointerup' && !g.far && e.timeStamp - g.t < 400) b.turn(); if (b && e.pointerType !== 'mouse') b.aim = null; wake() }
  const at = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const stir = (e: React.PointerEvent) => {
    const p = at(e), q = last.current, dt = Math.max(8, e.timeStamp - q.t) / 1000, h = sand.current.hand
    if (dt < 0.12) { h.vx += (clamp((p.x - q.x) / dt / 2, -400, 400) - h.vx) * 0.4; h.vy += (clamp((p.y - q.y) / dt / 2, -400, 400) - h.vy) * 0.4 }
    h.x = p.x / 2; h.y = p.y / 2; last.current = { x: p.x, y: p.y, t: e.timeStamp }; idle.current = Math.min(idle.current, REST - 1); wake()
  }
  const leave = () => { sand.current.hand.x = -99; wake() }

  const { phase, pct } = ui, busy = phase !== 'idle', level = pct >= 75 ? 'high' : 'ok'
  const status = { reading: ui.auto ? 'Almost full, reading it all' : 'Reading it all', playing: !ui.hand ? 'Clearing rows' : ui.paused ? 'Paused' : 'Your turn', pressing: 'Writing a summary', lifting: `${ui.freed} freed`, restoring: 'Bringing it back', clearing: `Clearing ${ui.gone ? NAMES[ui.gone].toLowerCase() : ''}`, idle: ui.adding ? `Adding ${ui.adding === 'files' ? 'a file' : ui.adding === 'tools' ? 'a tool result' : 'a message'}` : ui.undo ? `${ui.freed} freed` : level === 'high' ? 'Getting full' : 'Plenty of room' }[phase]
  const main = phase === 'playing' && ui.hand ? (ui.paused ? 'Resume' : 'Pause') : phase === 'reading' ? 'Reading' : phase === 'pressing' || phase === 'playing' ? 'Compacting' : phase === 'lifting' ? 'Compacted' : phase === 'restoring' ? 'Restoring' : phase === 'clearing' ? 'Clearing' : 'Compact', mine = phase === 'playing' && ui.hand, off = (busy && !mine) || !ui.can, rows = ui.rows[1] ? `${ui.rows[0]} of ${ui.rows[1]} rows cleared` : ''
  const press = (label: string, icon: React.ReactNode, f: (b: NonNullable<ReturnType<typeof board>>) => void, side = 0) => <button type="button" aria-disabled={ui.paused} onPointerDown={(e) => { e.preventDefault(); const b = board(); if (b && side && !e.button) { b.hold(side); wake() } }} onPointerUp={() => side && board()?.hold(0)} onPointerLeave={() => side && board()?.hold(0)} onPointerCancel={() => side && board()?.hold(0)} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { const b = board(); if (b && (!side || !e.detail)) { b.aim = null; f(b); wake() } }}>{icon}{label}</button>

  return (
    <main>
      <section className="card" aria-label="Context window" data-phase={phase} data-level={level}>
        <header><h1>Context</h1><p className="status" data-good={phase === 'lifting' || (ui.undo && !ui.adding)}><Swap>{status}</Swap></p></header>
        <div className="top">
          <Num text={`${pct}%`} /><p className="who">{ui.all} used<br /><span>of {short(size)} tokens</span></p>
          <div className="past"><p>Room left <b>{ui.free}</b></p><canvas ref={strip} aria-hidden /></div>
        </div>

        <div ref={scene} className="scene" data-play={mine} tabIndex={ui.hand && busy ? 0 : -1} role="group" aria-label={mine ? 'Blocks. Arrow keys move, up turns, space drops, Escape pauses.' : undefined} onKeyDown={(e) => key(e, true)} onKeyUp={(e) => key(e, false)} onBlur={() => { const b = board(); if (b) { b.held = 0; b.soft = false } }}
          onPointerMove={(e) => (mine ? steer(e) : stir(e))} onPointerLeave={leave} onPointerCancel={letGo} onPointerUp={(e) => { letGo(e); if (e.pointerType !== 'mouse') leave() }} onPointerDown={(e) => { if (mine) return grabbed(e); const p = at(e); if (c.phase === 'idle') act(() => sand.current.scoop(p.x / 2, p.y / 2, 13, 0, -75, 0.85)) }}>
          <canvas ref={canvas} aria-hidden /><span className="auto" aria-hidden><Swap>{(phase === 'playing' || phase === 'pressing') && rows ? rows : ui.hand ? `Your turn at ${AUTO * 100}%` : `Compacts by itself at ${AUTO * 100}%`}</Swap></span><span className="won" aria-hidden data-on={phase === 'playing' && ui.rows[0] > 0}>{ui.won} freed</span><span className="paused" aria-hidden data-on={ui.paused && mine}>Paused</span>
        </div>

        <ul className="kinds" onPointerLeave={() => show(null)}>{KINDS.map((k, i) => { const n = ui.items[i], has = ui.used[i] !== '0'; return (
          <li key={k} data-kind={k} data-has={has} data-focus={focus === k} onPointerEnter={(e) => e.pointerType === 'mouse' && show(has ? k : null)}>
            <i className="cell" aria-hidden /><b>{NAMES[k]}</b><span className="sum">{UNIT[k][1] ? `${n} ${UNIT[k][n === 1 ? 0 : 1]}` : k === 'summary' && has ? 'Everything so far' : UNIT[k][0]}</span>
            <span className="bar" aria-hidden><i style={{ transform: `scaleX(${ui.share[i]})` }} /></span><span className="num-of">{ui.used[i]}</span>
            {k !== 'rules' && <button type="button" aria-label={`Clear ${NAMES[k].toLowerCase()}`} aria-disabled={busy || !has} onFocus={() => has && show(k)} onBlur={() => show(null)} onClick={() => { if (!busy && has) { freed.current = c.used[k]; sand.current.forget(); act(() => clear(c, k)); show(null) } }}><X size={14} weight="bold" aria-hidden /></button>}
          </li>) })}</ul>

        <footer>
          <button ref={go} type="button" className="go" aria-disabled={off} onClick={() => { if (mine) { pause(); scene.current!.focus({ preventScroll: true }) } else if (!off) start() }}><Swap>{main}</Swap></button>
          <div className="mode" role="group" aria-label="Who moves the blocks" data-hand={ui.hand}><button type="button" aria-pressed={!ui.hand} onClick={() => mode(false)}>Auto</button><button type="button" aria-pressed={ui.hand} onClick={() => mode(true)}>Manual</button></div>
          <button type="button" className="undo" aria-disabled={!ui.undo} onClick={() => { if (ui.undo) act(() => undo(c)) }}><ArrowUUpLeft size={16} weight="bold" aria-hidden /><span className="word">Undo</span></button>
        </footer>
        <p className="sr" role="status">{phase === 'pressing' || phase === 'restoring' || phase === 'clearing' || ui.adding ? '' : mine && !ui.paused && ui.rows[0] ? rows : phase === 'playing' && !ui.hand ? '' : status}</p>
      </section>
      {mine ? <div className="demo" role="group" aria-label="Move the block">
        {press('Left', <ArrowLeft size={16} aria-hidden />, (b) => b.move(-1), -1)}{press('Turn', <ArrowClockwise size={16} aria-hidden />, (b) => b.turn())}{press('Right', <ArrowRight size={16} aria-hidden />, (b) => b.move(1), 1)}{press('Drop', <ArrowLineDown size={16} aria-hidden />, (b) => b.drop())}
      </div> : <div className="demo" role="group" aria-label="Add to the chat">
        <button type="button" onClick={() => act(() => add(c, 'chat', 2500))}><ChatCircle size={16} aria-hidden />Message</button>
        <button type="button" onClick={() => act(() => add(c, 'files', 18000))}><File size={16} aria-hidden />File</button>
        <button type="button" onClick={() => act(() => add(c, 'tools', 9000))}><Wrench size={16} aria-hidden />Tool result</button>
      </div>}
      <p className="hint" data-on={ui.hand}><span className="by-mouse">Point to move, click to turn, pull down to drop. Arrow keys and space work too.</span><span className="by-touch">Drag to move, tap to turn, pull down to drop.</span></p>
    </main>
  )
}
