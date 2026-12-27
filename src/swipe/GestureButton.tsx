import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RP } from 'react'
import { material } from '../brand/gl'
import type { Kind } from './buttons'
import { Spring, type Drag, type Move } from './moves'
import { H, W } from './shaders'
import './swipe.css'

export function GestureButton({ kind, onChange }: { kind: Kind; onChange?: (label: string) => void }) {
  const move = useRef<Move>(null); move.current ??= kind.move()
  const [label, setLabel] = useState(() => move.current!.label()), [on, setOn] = useState(() => move.current!.on?.()), [gl, setGl] = useState(true)
  const canvas = useRef<HTMLCanvasElement>(null), mat = useRef<ReturnType<typeof material>>(null), said = useRef(label), tell = useRef(onChange); tell.current = onChange
  const s = useRef({ hover: new Spring(0), press: new Spring(0), mx: 0, my: 0, frame: 0, then: 0, down: false, moved: false, id: -1, x: 0, y: 0, d: { dx: 0, dy: 0, vx: 0, vy: 0 } as Drag, trail: [] as [number, number, number][] })

  const loop = useCallback((now: number) => {
    const q = s.current, m = move.current!, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let left = Math.min(0.04, (now - (q.then || now - 8)) / 1000), busy = false; q.then = now
    while (left > 0) { const dt = Math.min(left, 1 / 240); left -= dt; q.hover.step(dt, 210, 27); q.press.step(dt, 700, 38); busy = m.step(dt, q.hover.x, q.mx, calm, q.my) }
    mat.current?.draw(canvas.current!, { t: 0, h: 0, m: [0, 0], time: (now / 1000) % 1000, q: Array.from({ length: 24 }, (_, i) => m.q[i] ?? 0) })
    canvas.current!.style.transform = `translate(-50%,-50%) perspective(700px) rotateY(${(m.lean?.() ?? 0).toFixed(3)}deg) scale(${(1 - q.press.x * 0.018).toFixed(4)})`
    if (m.open) canvas.current!.parentElement!.dataset.open = String(m.open())
    const l = m.label(); if (l !== said.current) { said.current = l; setLabel(l); setOn(m.on?.()); tell.current?.(l) }
    if (busy || !q.hover.still() || !q.press.still()) q.frame = requestAnimationFrame(loop); else { q.frame = 0; q.then = 0 }
  }, [])
  const run = useCallback(() => { if (!s.current.frame) s.current.frame = requestAnimationFrame(loop) }, [loop])
  useEffect(() => {
    mat.current = material(kind.frag, kind.ink, ...(kind.size ?? [W, H]), kind.sharp); setGl(!!mat.current); run()
    document.fonts.load("650 27px 'Mona Sans Variable'").then(() => { mat.current?.write(); run() })
    return () => { cancelAnimationFrame(s.current.frame); s.current.frame = 0 }
  }, [kind, run])

  const down = (e: RP) => { const q = s.current; if (e.button || q.down) return; e.currentTarget.setPointerCapture(e.pointerId); Object.assign(q, { down: true, moved: false, id: e.pointerId, x: e.clientX, y: e.clientY, d: { dx: 0, dy: 0, vx: 0, vy: 0 }, trail: [[e.timeStamp, e.clientX, e.clientY]] }); q.press.to = 1; move.current!.down?.(); run() }
  const drag = (e: RP) => {
    const q = s.current; if (e.pointerType === 'mouse' || q.down) { const r = e.currentTarget.getBoundingClientRect(); q.mx = e.clientX - r.x - r.width / 2; q.my = e.clientY - r.y - r.height / 2 } if (!q.down || e.pointerId !== q.id) { run(); return }
    if (!q.moved) { if (Math.hypot(e.clientX - q.x, e.clientY - q.y) < 5) return; q.moved = true; q.x = e.clientX; q.y = e.clientY } // start from here, so nothing jumps
    q.trail.push([e.timeStamp, e.clientX, e.clientY]); while (q.trail.length > 2 && e.timeStamp - q.trail[0][0] > 90) q.trail.shift()
    q.d.dx = e.clientX - q.x; q.d.dy = e.clientY - q.y; move.current!.drag(q.d); run()
  }
  const up = (e: RP) => {
    const q = s.current; if (!q.down || e.pointerId !== q.id) return; q.down = false; q.press.to = 0
    const [a, b] = [q.trail[0], q.trail[q.trail.length - 1]], ms = b[0] - a[0], fresh = e.timeStamp - b[0] < 70 && ms > 4; q.d.vx = fresh ? ((b[1] - a[1]) / ms) * 1000 : 0; q.d.vy = fresh ? ((b[2] - a[2]) / ms) * 1000 : 0
    move.current!.up(q.d, q.moved || e.type !== 'pointerup'); if (!q.moved && kind.id !== 'binge' && e.type === 'pointerup') move.current!.tap(); run()
  }
  const key = (e: KeyboardEvent) => { const back = e.key === 'ArrowLeft' || e.key === 'ArrowDown', go = e.key === 'ArrowRight' || e.key === 'ArrowUp'; if ((back || go) && on === undefined) { e.preventDefault(); move.current!.tap(back); run() } }
  return (
    <button type="button" className="gb" data-kind={kind.id} data-gl={gl} aria-pressed={on} aria-description={kind.how}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') { s.current.hover.to = 1; run() } }} onPointerLeave={() => { s.current.hover.to = 0; run() }}
      onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onKeyDown={key} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0) { move.current!.tap(); run() } }}>
      <canvas ref={canvas} style={{ width: kind.size?.[0] ?? W, height: kind.size?.[1] ?? H }} aria-hidden="true" /><span aria-live="polite">{label}</span>
    </button>
  )
}
