import { useCallback, useEffect, useRef, useState, type PointerEvent as RP } from 'react'
import { parts } from '../morpho/scene'
import { Garden } from './garden'
import { poppies } from './poppies'
import { MAX_DPR, scene } from './scene'
import { Flight, type Act } from './sim'
import './flight.css'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
type Props = { label?: string; again?: string; fly?: string; gather?: string; back?: string; onChange?: (act: Act) => void }
/** A button in four acts. It breaks into a butterfly, the butterfly flies off to a garden of poppies, breaks into a globe of small ones, and the globe bursts and becomes the button again. */
export function FlightButton({ label = 'set me free', again = 'once more', fly = 'let it fly', gather = 'gather the others', back = 'come back', onChange }: Props) {
  const [act, setAct] = useState<Act>(0), [seen, setSeen] = useState(false), [gl, setGl] = useState(true)
  const root = useRef<HTMLButtonElement>(null), canvas = useRef<HTMLCanvasElement>(null), bed = useRef<HTMLCanvasElement>(null), plants = useRef<ReturnType<typeof poppies>>(null), tabbed = useRef(false), [ring, setRing] = useState(false), view = useRef<ReturnType<typeof scene>>(null), film = useRef<Flight>(null)
  const loop = useRef({ frame: 0, then: 0, shown: true, fade: 1, swaps: 0, idle: 0 }), hand = useRef({ x: 0, y: 0, t: 0, far: 0, on: false })
  const word = act === 0 ? (seen ? again : label) : act === 1 ? fly : act === 2 ? gather : back

  const frame = useCallback((now: number) => {
    const l = loop.current, s = film.current!, dt = Math.min(0.034, (now - (l.then || now - 16)) / 1000), r = root.current!.getBoundingClientRect(), w = document.documentElement.clientWidth, h = innerHeight; l.then = now
    s.reach = w / 2; s.garden.floor = h - r.y - r.height / 2; const still = calm()
    if (still) { // one fades out, the next fades in, nothing moves
      s.sx = s.mx; s.sy = s.my; l.fade = Math.min(1, Math.max(0, l.fade + (l.swaps ? -dt : dt) * 8)); if (l.swaps && l.fade === 0) { s.settle(((s.target + l.swaps) % 4) as Act); l.swaps = 0 }
    } else { l.fade = 1; s.step(dt) }
    const ox = r.x + r.width / 2 - w / 2, oy = r.y + r.height / 2 - h / 2; view.current?.draw(s, w, h, ox, oy, l.fade)
    const b = s.body, on = s.target === 2 && (s.seat >= 0 || b.s < 0.7); plants.current?.draw(s.garden, w, h, [s.cam.x - ox / s.cam.zoom, s.cam.y - oy / s.cam.zoom, s.cam.zoom, s.cam.roll], Math.min(MAX_DPR.v, Math.max(1.5, devicePixelRatio)), on ? { ...b, fold: s.fold } : null, s.t, l.fade)
    l.frame = l.shown && (still ? l.swaps || l.fade < 1 : s.busy) ? requestAnimationFrame(frame) : 0; if (!l.frame) l.then = 0
  }, [])
  const wake = useCallback(() => { if (!loop.current.frame && view.current && film.current) loop.current.frame = requestAnimationFrame(frame) }, [frame])

  useEffect(() => {
    const l = loop.current, p = parts(); film.current ??= new Flight([p.slabAt, p.markAt]); view.current = scene(canvas.current!, label); setGl(!!view.current); wake()
    // the flowers are made ready while nothing is happening, so growing them never stutters
    const ready = setTimeout(() => { plants.current = poppies(bed.current!); const g = new Garden(); g.finish(); plants.current?.draw(g, 64, 64, [0, 0, 0.1, 0], 1, null, 0); g.clear(); plants.current?.draw(g, 64, 64, [0, 0, 1, 0], 1, null, 0); wake() }, 350)
    const see = new IntersectionObserver(([e]) => { l.shown = e.isIntersecting; if (l.shown) wake() }); see.observe(root.current!)
    addEventListener('resize', wake); addEventListener('scroll', wake, { passive: true, capture: true })
    return () => { clearTimeout(ready); plants.current?.free(); plants.current = null; see.disconnect(); removeEventListener('resize', wake); removeEventListener('scroll', wake, { capture: true }); cancelAnimationFrame(l.frame); l.frame = 0; view.current?.free(); view.current = null }
  }, [label, wake])
  // the printed word changes while the button is in pieces
  useEffect(() => { if (act) return; let live = true; const put = () => { if (live) { view.current?.write(seen ? again : label); wake() } }; const id = setTimeout(put, seen && !calm() ? 700 : 0); document.fonts.load("650 27px 'Mona Sans Variable'").then(() => { if (!seen) put() }); return () => { live = false; clearTimeout(id) } }, [act, seen, label, again, wake])
  // left alone, the scales lift in a slow wave now and then
  useEffect(() => { if (act) return; const id = setInterval(() => { const s = film.current; if (s && s.settled && !s.over && loop.current.shown && !calm() && !document.hidden) { s.ripple(-165, 0, 0.55); wake() } }, 7000); return () => clearInterval(id) }, [act, wake])

  // the ring is for people who move with the Tab key, and for nobody else
  useEffect(() => {
    const key = (e: KeyboardEvent) => { tabbed.current = e.key === 'Tab' }, off = () => { tabbed.current = false; setRing(false) }
    addEventListener('keydown', key, true); addEventListener('pointerdown', off, true); return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', off, true) }
  }, [])

  const at = (e: { clientX: number; clientY: number }) => { const r = root.current!.getBoundingClientRect(), s = film.current!; s.mx = e.clientX - r.x - r.width / 2; s.my = e.clientY - r.y - r.height / 2 }
  const leave = () => { film.current?.leave(); hand.current.on = false; wake() }
  const enter = (e: RP) => { const s = film.current; if (!s) return; at(e); s.sx = s.mx; s.sy = s.my; s.enter(); wake() }
  return (
    <button ref={root} type="button" className="fb" data-act={act} data-gl={gl} data-ring={ring || undefined} aria-label={word} onFocus={() => setRing(tabbed.current)} onBlur={() => setRing(false)}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') enter(e) }} onPointerLeave={(e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) leave() }} onPointerCancel={leave}
      onPointerDown={(e) => { const s = film.current; if (e.button || !s) return; if (e.pointerType !== 'mouse') enter(e); at(e); hand.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, far: 0, on: act === 3 }; if (act === 3) e.currentTarget.setPointerCapture(e.pointerId); if (!calm()) s.hold(); wake() }}
      onPointerMove={(e) => {
        const s = film.current, h = hand.current; if (!s) return; at(e)
        if (h.on && !calm()) { const dx = e.clientX - h.x, dy = e.clientY - h.y; h.far += Math.hypot(dx, dy); if (h.far > 5) s.drag(dx, (e.timeStamp - h.t) / 1000, dy); h.x = e.clientX; h.y = e.clientY; h.t = e.timeStamp }
        wake()
      }}
      onPointerUp={(e) => { film.current?.letGo(); const r = e.currentTarget.getBoundingClientRect(); if (e.pointerType !== 'mouse' || (hand.current.on && Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) > 190)) leave(); hand.current.on = false; wake() }}
      onClick={(e) => {
        const s = film.current; if (!s) return
        if (e.detail && hand.current.far > 5) { hand.current.far = 0; return } // that was a spin, not a click
        if (e.detail) at(e); if (calm()) loop.current.swaps++; else s.go(e.detail ? s.mx : 0, e.detail ? s.my : 0)
        const next = ((act + 1) % 4) as Act; if (next === 0) setSeen(true); setAct(next); onChange?.(next); wake()
      }}>
      <canvas ref={bed} aria-hidden="true" /><canvas ref={canvas} aria-hidden="true" /><span className="fb-word" aria-hidden="true">{gl ? '' : word}</span>
    </button>
  )
}
