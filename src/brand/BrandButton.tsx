import { useCallback, useEffect, useRef, useState, type PointerEvent as RP } from 'react'
import type { Kind } from './buttons'
import { material } from './gl'
import { H, W } from './shaders'
import { sounds, warm } from './sound'
import './brand.css'

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** Click to play it, click again to take it back, or drag across it to do it by hand. */
export function BrandButton({ kind, sound = true, onChange }: { kind: Kind; sound?: boolean; onChange?: (on: boolean) => void }) {
  const [on, setOn] = useState(false), [gl, setGl] = useState(true)
  const canvas = useRef<HTMLCanvasElement>(null), mat = useRef<ReturnType<typeof material>>(null), loud = useRef(sound); loud.current = sound
  const s = useRef({ t: 0, to: 0, h: 0, vh: 0, over: false, m: [0, 0] as [number, number], mt: [0, 0] as [number, number], press: 0, vp: 0, down: false, hand: false, hx: 0, ht: 0, want: 0, frame: 0, then: 0, time: 0 })

  const loop = useCallback((now: number) => {
    const q = s.current, dt = Math.min(0.04, (now - (q.then || now)) / 1000), was = q.t; q.then = now; q.time += dt
    if (q.hand) q.t += (q.want - q.t) * (1 - Math.exp(-dt * 28))
    else if (q.t !== q.to) q.t = matchMedia('(prefers-reduced-motion: reduce)').matches ? q.to : q.to > q.t ? Math.min(q.to, q.t + (dt * 1000) / kind.ms) : Math.max(q.to, q.t - (dt * 1700) / kind.ms) // going back is quicker
    if (loud.current && q.t > was) for (const [at, name] of kind.cues) if (was < at && q.t >= at) sounds[name]()
    for (let i = 0; i < 4; i++) { const d = dt / 4; q.vh += ((q.over ? 1 : 0) - q.h) * 210 * d - q.vh * 27 * d; q.h += q.vh * d; q.vp += ((q.down ? 1 : 0) - q.press) * 700 * d - q.vp * 38 * d; q.press += q.vp * d }
    const f = 1 - Math.exp(-dt * 20); q.m[0] += (q.mt[0] - q.m[0]) * f; q.m[1] += (q.mt[1] - q.m[1]) * f
    mat.current?.draw(canvas.current!, { t: q.t, h: clamp(q.h), m: q.m, time: q.time }); canvas.current!.style.transform = `translate(-50%,-50%) scale(${1 - q.press * 0.022})`
    const busy = q.hand || q.t !== q.to || Math.abs(q.h - (q.over ? 1 : 0)) > 0.002 || Math.abs(q.press - (q.down ? 1 : 0)) > 0.002 || Math.abs(q.mt[0] - q.m[0]) + Math.abs(q.mt[1] - q.m[1]) > 0.05
    q.frame = busy ? requestAnimationFrame(loop) : 0; if (!busy) q.then = 0
  }, [kind])
  const run = useCallback(() => { if (!s.current.frame) s.current.frame = requestAnimationFrame(loop) }, [loop])
  useEffect(() => {
    mat.current = material(kind.frag, kind.ink); setGl(!!mat.current); run()
    document.fonts.load("650 27px 'Mona Sans Variable'").then(() => { mat.current?.write(); run() })
    return () => { cancelAnimationFrame(s.current.frame); s.current.frame = 0 }
  }, [kind, run])

  useEffect(() => { if (!sound) return; const id = setTimeout(warm, 400); return () => clearTimeout(id) }, [sound]) // opening the speaker takes a moment, so not while something moves
  const go = (v: boolean) => { s.current.to = v ? 1 : 0; if (v !== on) { setOn(v); onChange?.(v) } run() }
  const at = (e: RP) => { const r = e.currentTarget.getBoundingClientRect(); s.current.mt = [e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2] }
  const skip = useRef(false)
  const down = (e: RP) => { if (e.button) return; const q = s.current; e.currentTarget.setPointerCapture(e.pointerId); skip.current = false; q.down = true; q.hx = e.clientX; q.ht = q.t; if (sound) warm(); run() }
  const move = (e: RP) => {
    const q = s.current; if (e.pointerType === 'mouse' || q.down) at(e)
    if (q.down) { const dx = e.clientX - q.hx; if (!q.hand && Math.abs(dx) > 7) { q.hand = skip.current = true; q.hx = e.clientX; q.ht = q.t } if (q.hand) q.want = clamp(q.ht + (e.clientX - q.hx) / 230) } run()
  }
  const up = () => { const q = s.current; if (!q.down) return; q.down = false; if (q.hand) { q.hand = false; go(q.want > 0.5) } run() }
  return (
    <button type="button" className="bb" data-kind={kind.id} data-on={on} data-gl={gl} aria-pressed={on}
      onPointerEnter={(e) => { if (e.pointerType !== 'mouse') return; at(e); s.current.m = [...s.current.mt]; s.current.over = true; if (sound) warm(); run() }} onPointerLeave={() => { s.current.over = false; run() }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onClick={() => { if (skip.current) { skip.current = false; return } go(!on) }}>
      <canvas ref={canvas} style={{ width: W, height: H }} aria-hidden="true" /><span>{on ? kind.after : kind.before}</span>
    </button>
  )
}
