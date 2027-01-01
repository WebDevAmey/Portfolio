import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Engine, START, type State, type TileId } from './engine'
import { clock, LAST, markAt, spoken } from './time'
/** Follows one finger from press to lift, and tells a tap from a drag. */
function finger(on: { down?: (e: PointerEvent<HTMLElement>) => void; move?: (e: PointerEvent<HTMLElement>, dx: number, dy: number) => void; up?: (moved: boolean) => void }) {
  let id = -1, x = 0, y = 0, moved = false
  const end = (e: PointerEvent<HTMLElement>, tap: boolean) => { if (e.pointerId !== id) return; id = -1; on.up?.(moved || !tap) }
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) { if (id !== -1 || e.button) return; id = e.pointerId; x = e.clientX; y = e.clientY; moved = false; e.currentTarget.setPointerCapture(id); on.down?.(e) },
    onPointerMove(e: PointerEvent<HTMLElement>) { if (e.pointerId !== id) return; const dx = e.clientX - x, dy = e.clientY - y; if (!moved && Math.hypot(dx, dy) < 5) return; moved = true; on.move?.(e, dx, dy) },
    onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, true), onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, false),
  }
}
const keys = (e: KeyboardEvent, v: number, step: number, max: number, set: (v: number) => void) => {
  const d = ({ ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 2, PageDown: -step * 2, Home: -max, End: max } as Record<string, number>)[e.key]; if (d === undefined) return false
  e.preventDefault(); set(Math.min(max, Math.max(0, v + d))); return true
}
export function Relief() {
  const home = useRef<HTMLElement>(null), board = useRef<HTMLDivElement>(null), count = useRef<HTMLSpanElement>(null), eng = useRef<Engine>(null), later = useRef(0)
  const [s, set] = useState<State>(START), [touch, setTouch] = useState<ReturnType<typeof make>>()
  useEffect(() => {
    const e = new Engine(home.current!, board.current!, count.current!, set); eng.current = e; setTouch(make(e)); if (import.meta.env.DEV) Object.assign(window, { relief: e })
    const o = new ResizeObserver(() => e.measure()); o.observe(home.current!); o.observe(board.current!)
    return () => { o.disconnect(); clearTimeout(later.current); e.free() }
  }, [])
  const E = () => eng.current!, off = s.locked || undefined
  const hov = (id: TileId) => ({ onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') E().hover(id, true) }, onPointerLeave: () => E().hover(id, false) })
  const hold = (by: 1 | -1) => ({ onPointerDown: () => E().hold(by, true), onPointerUp: () => E().hold(by, false), onPointerLeave: () => E().hold(by, false), onPointerCancel: () => E().hold(by, false) })
  // A click with no pointer behind it came from the keyboard or a screen reader.
  const tap = (f: () => void) => ({ onClick: (e: { detail: number }) => { if (e.detail === 0) f() } })
  return (
    <main ref={home} data-locked={s.locked} data-torch={s.torch}>
      <h1 className="sr">Quick settings</h1>
      <div className="board" ref={board}>
        <div className="tile" data-tile="theme"><button role="switch" aria-checked={s.night} aria-label={s.night ? 'Night, dark mode' : 'Day, dark mode'} aria-disabled={off} {...hov('theme')} {...touch?.theme} {...tap(() => E().theme())} /><p aria-hidden="true">{s.night ? 'Night' : 'Day'}</p></div>
        <div className="tile" data-tile="light"><div tabIndex={0} role="slider" aria-orientation="vertical" aria-label="Light, brightness" aria-disabled={off} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.bright * 100)} aria-valuetext={`${Math.round(s.bright * 100)}%`} {...hov('light')} {...touch?.light} onKeyDown={(e) => keys(e, s.bright, 0.1, 1, (v) => E().bright(v))} /><p aria-hidden="true">Light</p></div>
        <div className="tile" data-tile="sound"><div tabIndex={0} role="slider" aria-orientation="vertical" aria-label="Sound, volume" aria-disabled={off} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.volume * 100)} aria-valuetext={`${Math.round(s.volume * 100)}%`} {...hov('sound')} {...touch?.sound} onKeyDown={(e) => keys(e, s.volume, 0.125, 1, (v) => E().volume(v))} /><p aria-hidden="true">Sound</p></div>
        <div className="tile" data-tile="wifi"><button role="switch" aria-checked={s.wifi} aria-label="Wi-Fi" aria-disabled={off} {...hov('wifi')} {...touch?.wifi} {...tap(() => E().wifi())} /><p aria-hidden="true">Wi-Fi</p></div>
        <div className="tile" data-tile="mail"><button aria-label={s.unread ? `Inbox, ${s.unread} unread. Mark as read` : 'Inbox, all read'} aria-disabled={off} {...hov('mail')} {...touch?.mail} {...tap(() => E().clear())} /><span className="count" ref={count} aria-hidden="true">{s.unread || ''}</span><p aria-hidden="true">Inbox</p></div>
        <div className="tile" data-tile="torch"><button role="switch" aria-checked={s.torch} aria-label="Torch" aria-disabled={off} {...hov('torch')} {...touch?.torch} {...tap(() => E().torch())} aria-describedby="turn" onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); E().turn(d * Math.PI / 12) } }} /><p aria-hidden="true">Torch</p></div>
        <div className="tile" data-tile="lock"><button role="switch" aria-checked={s.locked} aria-label="Lock panel" {...hov('lock')} {...touch?.lock} {...tap(() => E().lock())} /><p aria-hidden="true">{s.locked ? 'Locked' : 'Lock'}</p></div>
        <div className="tile" data-tile="music">
          <button aria-label={`${s.playing ? 'Pause' : 'Play'} ${s.tune}`} aria-disabled={off} {...hov('music')} {...touch?.music} {...tap(() => E().play())} />
          <button className="skip" data-side="left" aria-label="Previous tune" aria-disabled={off} {...hold(-1)} onClick={() => E().skip(-1)} /><button className="skip" data-side="right" aria-label="Next tune" aria-disabled={off} {...hold(1)} onClick={() => E().skip(1)} /><p aria-hidden="true">{s.tune}</p>
        </div>
        <div className="tile" data-tile="timer">
          <div tabIndex={0} role="slider" aria-label="Timer" aria-disabled={off} aria-valuemin={0} aria-valuemax={LAST} aria-valuenow={Math.round(markAt(s.timer) * 10) / 10} aria-valuetext={spoken(s.timer)} {...hov('timer')} {...touch?.timer}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); E().tapTimer(); return } const m = markAt(s.timer); if (keys(e, Math.round(m), 1, LAST, (v) => E().dial(v))) { clearTimeout(later.current); later.current = window.setTimeout(() => E().start(), 700) } }} />
          <p className="time" aria-hidden="true">{s.ringing ? 'Time’s up' : s.timer > 0 ? clock(s.timer) : 'Timer'}</p>
        </div>
      </div>
      <p className="sr" id="turn">Drag it, or press the left and right arrow keys, to turn the beam.</p>
      <p className="sr" role="status">{s.said}</p>
    </main>
  )
}
/** What each control does with a finger. */
function make(e: Engine) {
  const press = (id: TileId, act: () => void) => finger({ down: (p) => e.down(id, p), up: (moved) => { e.up(id); if (!moved) act() } })
  const loose = (id: TileId, act: () => void) => { let over = true, r: DOMRect; return finger({ down: (p) => { over = true; r = p.currentTarget.getBoundingClientRect(); e.down(id, p) }, move: (p) => { over = p.clientX > r.left && p.clientX < r.right && p.clientY > r.top && p.clientY < r.bottom; if (over) e.down(id, p); else e.up(id) }, up: () => { e.up(id); if (over) act() } }) }
  const slide = (id: TileId, get: () => number, set: (v: number) => void) => { let from = 0, h = 1; return finger({
    down: (p) => { const r = p.currentTarget.getBoundingClientRect(); h = r.height * 0.61; e.down(id, p); e.sound.wake(); const at = (r.top + r.height * 0.76 - p.clientY) / h; from = get(); if (Math.abs(at - from) > 0.16) { from = Math.min(1, Math.max(0, at)); set(from) } else if (e.s.locked) e.refuse() },
    move: (_, __, dy) => { if (!e.s.locked) set(from - dy / h) }, up: () => e.up(id) }) }
  let ray = -1, turn = 0, last = 0, mid = { x: 0, y: 0 }, half = 1, base = 0
  return {
    // The sun's rays are keys of their own: press one, or slide across them. The disc still turns day to night.
    theme: finger({ down: (p) => { ray = e.rayAt(p); if (ray >= 0) { e.strum(ray); return } e.down('theme', p); half = p.currentTarget.offsetWidth * 0.6; base = e.s.night ? 1 : 0 }, move: (p, dx) => { if (ray >= 0) { const n = e.rayAt(p); if (n >= 0) e.strum(n); return } if (!e.s.locked) { e.up('theme'); turn = Math.min(1, Math.max(0, base - dx / half)); e.eclipse(turn) } }, up: (moved) => { if (ray >= 0) { ray = -1; e.strum(-1); return } e.up('theme'); if (!moved) e.theme(); else if (!e.s.locked) e.theme(Math.abs(turn - base) > 0.35 ? base === 0 : base === 1) } }),
    light: slide('light', () => e.s.bright, (v) => e.bright(v)), sound: slide('sound', () => e.s.volume, (v) => e.volume(v)),
    wifi: loose('wifi', () => e.wifi()), torch: finger({ down: (p) => e.down('torch', p), move: () => { if (!e.s.locked && !e.s.torch) e.torch() }, up: (moved) => { e.up('torch'); if (!moved) e.torch() } }), lock: loose('lock', () => e.lock()), music: press('music', () => e.play()),
    mail: finger({ down: (p) => { half = p.currentTarget.offsetWidth; e.down('mail', p) }, move: (_, dx, dy) => { e.up('mail'); e.pull(dx / half, -dy / half) }, up: (moved) => { e.up('mail'); if (moved) e.letGo(); else e.clear() } }),
    timer: finger({
      down: (p) => { const r = p.currentTarget.getBoundingClientRect(); mid = { x: r.left + r.width / 2, y: r.top + r.height * 0.42 }; last = Math.atan2(p.clientX - mid.x, mid.y - p.clientY); turn = markAt(e.s.timer); e.down('timer', p) },
      move: (p) => { if (e.s.locked) return; const a = Math.atan2(p.clientX - mid.x, mid.y - p.clientY); let d = a - last; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; last = a; turn = Math.min(LAST + 1.2, Math.max(-1.2, turn + (d / Math.PI) * 6)); e.dial(turn) },
      up: (moved) => { e.up('timer'); if (moved) e.start(); else e.tapTimer() },
    }),
  }
}
