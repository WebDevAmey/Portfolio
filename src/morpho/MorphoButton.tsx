import { useCallback, useEffect, useRef, useState, type PointerEvent as RP } from 'react'
import { parts, ROOM, scene } from './scene'
import { Swarm } from './sim'
import './morpho.css'

/** Soft to the touch. Click to break it into butterflies that land as one; click again to get the button back. */
export function MorphoButton({ label = 'set me free', back = 'come back', onChange }: { label?: string; back?: string; onChange?: (free: boolean) => void }) {
  const [on, setOn] = useState(false), [gl, setGl] = useState(true)
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<ReturnType<typeof scene>>(null), swarm = useRef<Swarm>(null)
  const loop = useRef({ frame: 0, then: 0, shown: true, fade: 1, swap: false })

  const frame = useCallback((now: number) => {
    const l = loop.current, s = swarm.current!, dt = Math.min(0.034, (now - (l.then || now - 16)) / 1000); l.then = now
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { // one fades out, the other fades in, nothing moves
      s.sx = s.mx; s.sy = s.my
      l.fade = Math.min(1, Math.max(0, l.fade + (l.swap ? -dt : dt) * 8)); if (l.swap && l.fade === 0) { s.settle(s.target ? 0 : 1); l.swap = false }
      view.current?.draw(s, l.fade); l.frame = l.swap || l.fade < 1 || s.over ? requestAnimationFrame(frame) : 0
    } else { s.step(dt); view.current?.draw(s); l.frame = l.shown && s.busy ? requestAnimationFrame(frame) : 0 }
    if (!l.frame) l.then = 0
  }, [])
  const wake = useCallback(() => { if (!loop.current.frame && view.current && swarm.current) loop.current.frame = requestAnimationFrame(frame) }, [frame])

  useEffect(() => {
    const l = loop.current, p = parts(); swarm.current ??= new Swarm([p.slabAt, p.markAt]); view.current = scene(canvas.current!, label); setGl(!!view.current); wake()
    let live = true; document.fonts.load("650 27px 'Mona Sans Variable'").then(() => { if (live) { view.current?.write(); wake() } })
    const see = new IntersectionObserver(([e]) => { l.shown = e.isIntersecting; if (l.shown) wake() }); see.observe(canvas.current!)
    return () => { live = false; see.disconnect(); cancelAnimationFrame(l.frame); l.frame = 0; view.current?.free(); view.current = null }
  }, [label, wake])

  const at = (e: { clientX: number; clientY: number; currentTarget: Element }) => { const r = e.currentTarget.getBoundingClientRect(), s = swarm.current!; s.mx = e.clientX - r.x - r.width / 2; s.my = e.clientY - r.y - r.height / 2; s.reach = innerWidth / 2 }
  const leave = () => { swarm.current?.leave(); wake() }
  const enter = (e: RP) => { const s = swarm.current; if (!s) return; at(e); s.sx = s.mx; s.sy = s.my; s.enter(); wake() }
  return (
    <button type="button" className="mb" data-on={on} data-gl={gl} aria-label={on ? back : label}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') enter(e) }} onPointerLeave={leave} onPointerCancel={leave}
      onPointerDown={(e) => { if (e.button || !swarm.current) return; if (e.pointerType !== 'mouse') enter(e); at(e); swarm.current.down = true; wake() }}
      onPointerMove={(e) => { if (swarm.current) { at(e); wake() } }}
      onPointerUp={(e) => { if (!swarm.current) return; swarm.current.down = false; if (e.pointerType !== 'mouse') leave(); wake() }}
      onClick={(e) => {
        const s = swarm.current; if (!s) return
        if (e.detail) at(e); else s.reach = innerWidth / 2
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) loop.current.swap = !loop.current.swap; else s.toggle(e.detail ? s.mx : 0, e.detail ? s.my : 0)
        setOn(!on); onChange?.(!on); wake()
      }}>
      <canvas ref={canvas} style={{ width: ROOM.w, height: ROOM.h }} aria-hidden="true" /><span className="mb-word" aria-hidden="true">{gl ? '' : on ? back : label}</span>
    </button>
  )
}
