import { useEffect, useRef, useState, type PointerEvent as Press } from 'react'
import { createStage, unitFor } from './stage'
import { HALL, World } from './world'
import './dawn.css'

export type DawnProps = {
  /** Progress, 0 to 100. It may go back; everything falls back into the point it came from. */
  value: number
  /** Called once the sun is up, about two and a half seconds after 100. Swap in the page then. */
  onDone?: () => void
  label?: string
  /** What the label becomes at the end. */
  ready?: string
}

/** Fills its parent. <Dawn value={progress} onDone={show} /> */
export function Dawn({ value, onDone, label = 'Loading', ready = 'Ready' }: DawnProps) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), ball = useRef<HTMLButtonElement>(null), text = useRef<HTMLParagraphElement>(null)
  const world = useRef<World | null>(null), unit = useRef(100), latest = useRef({ value, onDone }), grab = useRef({ x: 0, y: 0, t: 0 })
  const [plain, setPlain] = useState(false), [day, setDay] = useState(false), [done, setDone] = useState(false)
  latest.current = { value, onDone }

  useEffect(() => {
    const el = box.current!, still = matchMedia('(prefers-reduced-motion: reduce)').matches, w = new World(still), stage = createStage(canvas.current!)
    world.current = w
    if (!stage) { setPlain(true) }
    let raf = 0, last = 0, held = false, was = false, bright = false
    const fit = () => {
      const { width, height } = el.getBoundingClientRect(); if (!width || !height) return
      const u = (unit.current = unitFor(width, height))
      stage?.size(width, height, u, Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (width * height)))))
      text.current!.style.top = `calc(50% + ${(HALL + 0.62) * u}px)`
      draw()
    }
    const draw = () => {
      stage?.draw(w)
      const u = unit.current, r = Math.max(22, w.radius * u)
      ball.current!.style.transform = `translate(${w.px * u - 22}px, -22px) scale(${r / 22})`
      ball.current!.style.setProperty('--px', `${22 / r}px`) // keeps the focus ring the same width at any size
    }
    const step = (ms: number) => {
      for (let left = Math.min(ms, 1e4); left > 0; left -= 1000 / 120) w.step(Math.min(left, 1000 / 120) / 1000, latest.current.value)
      const lit = w.sweep > 0.42; if (lit !== bright) setDay((bright = lit))
      if (w.done !== was) { was = w.done; setDone(was); if (was) latest.current.onDone?.() }
    }
    const frame = (t: number) => { raf = requestAnimationFrame(frame); if (!held) { step(Math.min(1000, last ? t - last : 16)); draw() } last = t }
    const lost = (e: Event) => { e.preventDefault(); setPlain(true) }
    const cv = canvas.current!; cv.addEventListener('webglcontextlost', lost)
    const watch = new ResizeObserver(fit); watch.observe(el); fit(); raf = requestAnimationFrame(frame)
    if (import.meta.env.DEV) Object.assign(window, { dawn: { world: w, hold: (h: boolean) => { held = h }, step: (ms: number) => { step(ms); draw() } } })
    return () => { cancelAnimationFrame(raf); watch.disconnect(); cv.removeEventListener('webglcontextlost', lost) }
  }, [])

  const down = (e: Press<HTMLButtonElement>) => { if (!e.isPrimary || !world.current) return; e.currentTarget.setPointerCapture(e.pointerId); world.current.held = true; world.current.spin = [0, 0]; grab.current = { x: e.clientX, y: e.clientY, t: e.timeStamp } }
  const move = (e: Press<HTMLButtonElement>) => {
    const w = world.current, g = grab.current; if (!w?.held || !e.isPrimary) return
    const r = w.radius * unit.current, ay = (e.clientX - g.x) / r, ax = (e.clientY - g.y) / r, dt = Math.max(4, e.timeStamp - g.t) / 1000
    w.rotate(ax, ay)
    const mix = (a: number, b: number) => Math.max(-14, Math.min(14, a * 0.6 + (b / dt) * 0.4)); w.spin = [mix(w.spin[0], ax), mix(w.spin[1], ay)]
    grab.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  }
  const up = (e: Press<HTMLButtonElement>) => { const w = world.current; if (!w) return; w.held = false; if (e.timeStamp - grab.current.t > 90) w.spin = [0, 0] }
  const now = Math.round(Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)))

  return (
    <div className="dawn" ref={box} data-day={day || undefined} data-plain={plain || undefined}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="dawn-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={now} style={{ '--v': now / 100 } as React.CSSProperties} />
      <button ref={ball} type="button" aria-label="Spin the planet" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={(e) => { if (e.detail === 0 && world.current) world.current.spin = [0, 7] }} />
      <p ref={text} aria-hidden="true"><span>{done ? ready : label}</span>{!done && <b>{now}%</b>}</p>
      <span className="dawn-say" role="status">{done ? ready : ''}</span>
    </div>
  )
}
