import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RP } from 'react'
import { A, B, MID, PIVOT, R, angleAt, progressAt, time } from './arm'
import { TRACK, createPlayer, prepare, type Player } from './player'
import './vinyl.css'

type Props = { label: string; /** An audio file to play. Leave it out for the built-in record. */ src?: string; defaultOn?: boolean; onChange?: (on: boolean) => void; /** Widest the deck gets, in px. */ width?: number }
type Drag = { kind: 'press' | 'slide' | 'spin' | 'arm'; id: number; x: number; y: number; at: number; grab: number; last: number; moved: boolean; v: number; t: number }
const SPEED = 200 // degrees a second: 33⅓ rpm
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function VinylToggle({ label, src, defaultOn = false, onChange, width = 480 }: Props) {
  const [on, setOn] = useState(defaultOn), [secs, setSecs] = useState(0)
  const deck = useRef<HTMLDivElement>(null), record = useRef<HTMLSpanElement>(null), spin = useRef<HTMLSpanElement>(null), grooves = useRef<HTMLCanvasElement>(null), arm = useRef<HTMLDivElement>(null), shade = useRef<HTMLSpanElement>(null), lit = useRef<HTMLSpanElement>(null), platter = useRef<HTMLSpanElement>(null)
  const s = useRef({ on: defaultOn, x: defaultOn ? 1 : 0, vx: 0, ang: -14, w: 0, arm: 0, va: 0, lift: 0, vl: 0, pos: 0, len: TRACK, down: false, sec: -1, frame: 0, then: 0, fed: false })
  const drag = useRef<Drag | null>(null), player = useRef<Player | null>(null), waking = useRef(false), used = useRef(false)

  const loop = useCallback((now: number) => {
    const q = s.current, d = drag.current, real = Math.min(3600, (now - (q.then || now)) / 1000), calm = still(); q.then = now
    let left = Math.min(real, 0.05)
    while (left > 0) {
      const dt = Math.min(left, 1 / 120); left -= dt
      const home = q.x > 0.985
      // the record: along the track, rolling as it goes
      if (d?.kind !== 'slide') {
        const to = q.on ? 1 : q.x > 0.97 && (q.arm > 9 || q.w > 70) ? 1 : 0, was = q.x
        if (calm) { q.x = to; q.vx = 0 } else { q.vx += ((to - q.x) * 150 - q.vx * 21) * dt; q.x += q.vx * dt }
        q.ang += ((q.x - was) * (B - A) / R) * 57.3
      }
      // the motor
      if (d?.kind !== 'spin') { const go = q.on && home && d?.kind !== 'slide'; q.w += ((go ? SPEED : 0) - q.w) * (1 - Math.exp(-dt / (go ? 0.3 : 0.15))); q.ang += q.w * dt }
      // the arm lifts, swings, then lowers
      const play = q.on && home && d?.kind !== 'slide', to = play ? angleAt(q.pos / q.len) : 0, off = Math.abs(to - q.arm), held = d?.kind === 'arm' && d.moved
      const up = held || (off > 1.4 && q.arm + to > 1) ? 1 : 0
      q.vl += ((up - q.lift) * 420 - q.vl * 40) * dt; q.lift += q.vl * dt
      if (!held) { if (calm) q.arm = to; else if (q.lift > 0.6 || off < 1.6) { q.va += ((to - q.arm) * 70 - q.va * 16) * dt; q.arm += q.va * dt } else q.va = 0 }
      const down = play && !held && q.lift < 0.12 && off < 1.6
      if (down && !q.down) player.current?.thump()
      q.down = down
      if (down && d?.kind !== 'spin') q.pos += (q.w / SPEED) * dt
    }
    if (real > 0.25 && q.down && !d) q.pos += real - 0.05 // the page was in the background; the music was not
    if (q.pos >= q.len) q.pos -= q.len; else if (q.pos < 0) q.pos = 0 // spun back to the start: the needle waits at the edge
    if (d?.kind === 'spin' && now - d.t > 60) { q.w = 0 }
    player.current?.feed(q.pos, q.w / SPEED, q.down ? 1 : 0)

    record.current!.style.transform = `translateX(${q.x * (B - A)}em)`
    spin.current!.style.transform = `rotate(${calm && d?.kind !== 'spin' ? 0 : q.ang}deg)`
    platter.current!.style.transform = `rotate(${calm ? 0 : q.x > 0.97 ? q.ang : 0}deg)`
    arm.current!.style.transform = `rotate(${q.arm}deg) scale(${1 + q.lift * 0.018})`
    shade.current!.style.transform = `translate(${0.25 + q.lift * 0.35}em, ${0.35 + q.lift * 0.65}em) rotate(${q.arm}deg)`
    shade.current!.style.opacity = String(0.5 - q.lift * 0.2)
    lit.current!.style.opacity = String(clamp(q.x * 1.25 - 0.12, 0, 1))
    const sec = Math.floor(held(d) ? progressAt(q.arm) * q.len : q.pos)
    if (sec !== q.sec) { q.sec = sec; setSecs(sec) }
    const rest = !q.on && !d && q.x < 0.001 && Math.abs(q.vx) < 0.01 && q.arm < 0.05 && q.w < 0.5 && q.lift < 0.01
    if (rest) { q.frame = 0; q.then = 0 } else q.frame = requestAnimationFrame(loop)
  }, [])
  const run = useCallback(() => { if (!s.current.frame) { s.current.then = 0; s.current.frame = requestAnimationFrame(loop) } }, [loop])

  const wake = () => {
    if (waking.current) return
    waking.current = true
    createPlayer(src).then((p) => { player.current = p; s.current.pos *= p.length / s.current.len; s.current.len = p.length }, () => { waking.current = false })
  }
  const turn = (v: boolean) => { if (v) wake(); run(); if (v !== s.current.on) { s.current.on = v; setOn(v); onChange?.(v) } }

  useEffect(() => {
    // pressed grooves: hundreds of rings of uneven depth, with quiet bands between the songs
    const c = grooves.current!, n = 1024, k = n / 640, g = c.getContext('2d')!; c.width = c.height = n
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let r = n * 0.185; r < n * 0.487; r += 1.15 * k) {
      const p = r / (n / 2), gap = [0.51, 0.66, 0.82].some((b) => Math.abs(p - b) < 0.006) || p > 0.955 || p < 0.4
      g.strokeStyle = gap ? 'rgb(0 0 0 / .5)' : `rgb(${rnd() > 0.5 ? '255 255 255' : '0 0 0'} / ${0.03 + rnd() * 0.12})`; g.lineWidth = (gap ? 1.6 : 0.8) * k
      g.beginPath(); g.arc(n / 2, n / 2, r, 0, 7); g.stroke()
    }
    run()
    const early = src ? 0 : window.setTimeout(prepare, 500) // ready before the first press
    return () => { clearTimeout(early); cancelAnimationFrame(s.current.frame); s.current.frame = 0; player.current?.close(); player.current = null; waking.current = false }
  }, [run, src])

  const at = (e: RP) => { const r = deck.current!.getBoundingClientRect(), em = r.width / 40; return [(e.clientX - r.left) / em, (e.clientY - r.top) / em] as const }
  const begin = (e: RP, kind: 'press' | 'arm') => {
    if (drag.current || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId); used.current = false
    const q = s.current, [x, y] = at(e), cx = A + q.x * (B - A), dist = Math.hypot(x - cx, y - MID)
    const d: Drag = { kind, id: e.pointerId, x, y, at: performance.now(), grab: 0, last: 0, moved: false, v: 0, t: performance.now() }
    if (kind === 'arm') d.grab = armAngle(x, y) - q.arm
    else { d.grab = x - cx; if (q.on && q.x > 0.985 && dist < R) { d.kind = 'spin'; d.last = Math.atan2(y - MID, x - B); q.w = 0 } }
    drag.current = d; if (q.on) wake(); run()
  }
  const move = (e: RP) => {
    const d = drag.current, q = s.current
    if (!d || d.id !== e.pointerId) return
    const [x, y] = at(e), now = performance.now(), dt = Math.max(1, now - d.t) / 1000
    if (Math.hypot(x - d.x, y - d.y) > 0.45) d.moved = true
    if (!d.moved) return
    if (d.kind === 'arm') { q.arm = clamp(armAngle(x, y) - d.grab, 0, angleAt(1)); q.va = 0; return }
    if (d.kind === 'spin') {
      const a = Math.atan2(y - MID, x - B), dist = Math.hypot(x - B, y - MID)
      if (dist > R + 1.3 && x < B) { d.kind = 'slide'; d.grab = x - B; d.v = 0; q.w = 0; return } // pulled past the rim: it comes off the platter
      let da = a - d.last; da -= Math.round(da / 6.2832) * 6.2832; d.last = a; d.t = now
      if (dist < 0.9) return
      da *= 57.3; q.ang += da; q.w = q.w * 0.5 + clamp(da / dt, -1400, 1400) * 0.5; if (q.down) q.pos += da / SPEED
      return
    }
    d.kind = 'slide'; q.w = 0
    const raw = (x - d.grab - A) / (B - A), nx = raw < 0 ? raw * 0.18 : raw > 1 ? 1 + (raw - 1) * 0.12 : raw
    q.vx = q.vx * 0.5 + ((nx - q.x) / dt) * 0.5; q.ang += ((nx - q.x) * (B - A) / R) * 57.3; q.x = nx; d.t = now
  }
  const end = (e: RP) => {
    const d = drag.current, q = s.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    used.current = d.moved || performance.now() - d.at > 320 // holding or moving is not a press
    if (e.type === 'pointercancel') used.current = true
    if (d.kind === 'arm') { if (!d.moved) turn(!q.on); else if (q.arm > angleAt(0) - 9) { q.pos = progressAt(q.arm) * q.len; turn(true) } else turn(false) }
    else if (d.kind === 'slide') { if (performance.now() - d.t > 80) q.vx = 0; q.vx = clamp(q.vx, -7, 7); turn(q.x + q.vx * 0.12 > 0.5) }
    run()
  }
  const seek = (e: KeyboardEvent) => {
    const q = s.current, by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 15, PageDown: -15 }[e.key]
    if (by) q.pos = clamp(q.pos + by, 0, q.len - 0.5); else if (e.key === 'Home') q.pos = 0; else if (e.key === 'End') q.pos = q.len - 5; else if (e.key === ' ' || e.key === 'Enter') turn(!q.on); else return
    e.preventDefault(); run(); setSecs(Math.floor(q.pos)); q.sec = Math.floor(q.pos)
  }

  return (
    <div className="vt" style={{ maxWidth: width, ['--w' as string]: `${width / 40}px` }} data-on={on}>
      <div className="vt-deck" ref={deck}>
        <span className="vt-track"><span className="vt-lit" ref={lit}><b>{time(secs)}</b></span></span>
        <span className="vt-platter" ref={platter} /><i className="vt-pin" />
        <button type="button" role="switch" aria-checked={on} aria-label={label} className="vt-switch" onPointerDown={(e) => begin(e, 'press')} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onClick={() => { if (used.current) used.current = false; else turn(!s.current.on) }}>
          <span className="vt-record" ref={record}>
            <span className="vt-spin" ref={spin}>
              <canvas ref={grooves} />
              <svg viewBox="-50 -50 100 100" aria-hidden="true">
                <circle r="50" fill="#d6401c" /><path d="M-50 0A50 50 0 0 0 50 0Z" fill="#f6ead6" /><circle r="47.5" fill="none" stroke="#7a1d08" strokeOpacity=".35" strokeWidth=".8" />
                <text y="-19" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff3e4">Side A</text>
                <g fill="#5a2413"><rect x="-24" y="18" width="48" height="2.4" rx="1.2" /><rect x="-17" y="25" width="34" height="2.4" rx="1.2" opacity=".6" /><rect x="-9" y="32" width="18" height="2.4" rx="1.2" opacity=".6" /></g>
                <circle r="6" fill="#2a1009" fillOpacity=".25" />
              </svg>
            </span>
            <i className="vt-sheen" /><i className="vt-hole" />
          </span>
        </button>
        <span className="vt-rest" /><span className="vt-base" />
        <span className="vt-shade" ref={shade}><ArmShape /></span>
        <div className="vt-arm" ref={arm} role="slider" tabIndex={0} aria-label="Needle" aria-valuemin={0} aria-valuemax={Math.round(s.current.len)} aria-valuenow={secs} aria-valuetext={on ? time(secs) : `Resting, starts at ${time(secs)}`} onKeyDown={seek}
          onPointerDown={(e) => begin(e, 'arm')} onPointerMove={move} onPointerUp={end} onPointerCancel={end}><ArmShape /></div>
        <span className="vt-cap" />
      </div>
      <div className="vt-foot"><span>{label}</span><span>{on ? 'On' : 'Off'}</span></div>
    </div>
  )
}
const held = (d: Drag | null) => d?.kind === 'arm' && d.moved
const armAngle = (x: number, y: number) => Math.atan2(PIVOT[0] - x, y - PIVOT[1]) * 57.3

function ArmShape() {
  return (
    <svg viewBox="-20 -30 40 130" aria-hidden="true">
      <defs>
        <linearGradient id="vt-tube" x1="0" x2="1"><stop offset="0" stopColor="#77797c" /><stop offset=".28" stopColor="#fdfdfc" /><stop offset=".55" stopColor="#c3c5c6" /><stop offset="1" stopColor="#5d5f62" /></linearGradient>
        <linearGradient id="vt-dark" x1="0" x2="1"><stop offset="0" stopColor="#17181a" /><stop offset=".3" stopColor="#5a5d61" /><stop offset=".6" stopColor="#2b2d30" /><stop offset="1" stopColor="#0e0f10" /></linearGradient>
      </defs>
      <rect x="-1.4" y="-22" width="2.8" height="95" fill="url(#vt-tube)" />
      <rect x="-6.4" y="-27" width="12.8" height="14" rx="1.6" fill="url(#vt-dark)" /><path d="M-6.4-23.5h12.8M-6.4-16.5h12.8" stroke="#fff" strokeOpacity=".22" strokeWidth=".5" />
      <rect x="-2.3" y="68" width="4.6" height="6" rx=".8" fill="url(#vt-dark)" />
      <path d="M-3.6 73.4h7.2l1.2 3v14.2a2 2 0 0 1-2 2h-5.6a2 2 0 0 1-2-2V76.4z" fill="url(#vt-dark)" /><rect x="-3.4" y="82" width="6.8" height="8.6" rx="1" fill="#d6401c" />
      <path d="M4.6 84c4 .4 5.8 2.4 6.6 5.6" fill="none" stroke="url(#vt-tube)" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}
