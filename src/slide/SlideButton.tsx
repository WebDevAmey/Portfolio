import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RP } from 'react'
import { material, pic, type Material } from './gl'
import { PW, type Kind } from './scenes/common'
import { Slide, Spring, type Phase } from './slide'
import './slide.css'

type Props = { kind: Kind; /** Runs once, when the handle arrives. Return a promise and the button waits for it; reject and the handle slides back. */ onSlide?: () => void | Promise<void>; onReset?: () => void; disabled?: boolean }
export function SlideButton({ kind, onSlide, onReset, disabled = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), sky = useRef<HTMLCanvasElement>(null), ims = useRef<Record<string, HTMLImageElement>>(null), mat = useRef<Material>(null), box = useRef<HTMLButtonElement>(null), task = useRef(onSlide); task.current = onSlide
  const [phase, setPhase] = useState<Phase>('idle'), [failed, setFailed] = useState(false), [loose, setLoose] = useState(false), [late, setLate] = useState(false), [state, setState] = useState<'loading' | 'ready' | 'plain'>('loading')
  const r = useRef<{ slide: Slide; scene: ReturnType<Kind['scene']> }>(null); r.current ??= { slide: new Slide(() => { navigator.vibrate?.(12); return task.current?.() }, () => { const s = r.current!.slide; setPhase(s.phase); setFailed(s.failed); setLoose(s.loose); s.phase === 'done' && (q.current.doneAt = performance.now()) }, kind.first ? kind.first.px / kind.travel : 0), scene: kind.scene() }
  const q = useRef({ hover: new Spring(0), press: new Spring(0), mx: 0, my: 0, frame: 0, then: 0, id: -1, x: 0, y: 0, k: 1, moved: false, trail: [] as [number, number][], doneAt: 0, seen: true, flew: false, late: false })

  const loop = useCallback((now: number) => {
    const c = q.current, { slide, scene } = r.current!, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let left = Math.min(0.04, (now - (c.then || now - 8)) / 1000), busy = false; c.then = now
    while (left > 0) { const dt = Math.min(left, 1 / 240); left -= dt; c.hover.step(dt, 210, 27); c.press.step(dt, 700, 38); const a = slide.step(dt, calm); busy = scene.step(dt, slide, { hover: c.hover.x, press: c.press.x, mx: c.mx, my: c.my }, calm) || a }
    if (canvas.current) mat.current?.draw(canvas.current, calm ? 3 : (now / 1000) % 1000, Array.from({ length: 24 }, (_, i) => scene.q[i] ?? 0))
    const { live = false, late = false } = scene, k = sky.current; if (late !== c.late) { c.late = late; setLate(late) }
    if (k && kind.sky && scene.sky && ims.current && (live || c.flew)) { const d = Math.min(3, Math.max(2, devicePixelRatio)), w = Math.round(kind.sky.w * d), h = Math.round(kind.sky.h * d); if (k.width !== w || k.height !== h) { k.width = w; k.height = h } const x = k.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); if (live) { x.setTransform(d, 0, 0, d, w / 2 - kind.sky.x * d, h / 2 - kind.sky.y * d); scene.sky(x, ims.current, d) } c.flew = live }
    const life = !calm && !!kind.after && slide.phase === 'done' && now - c.doneAt < kind.after * 1000 // snow keeps falling for a while, then rests
    if (c.seen && (busy || life || slide.phase === 'busy' || !c.hover.still() || !c.press.still())) c.frame = requestAnimationFrame(loop); else { c.frame = 0; c.then = 0 }
  }, [kind])
  const run = useCallback(() => { if (!q.current.frame) q.current.frame = requestAnimationFrame(loop) }, [loop])
  useEffect(() => {
    let live = true, mine: Material = null; material(kind.look, run).then((m) => { if (!live) { m?.free(); return } mine = mat.current = m; setState(m?.ok ? 'ready' : 'plain'); run() }, () => live && setState('plain'))
    if (kind.sky) Promise.all(kind.sky.sprites.map(pic)).then((a) => { if (live) ims.current = Object.fromEntries(a.map((im, i) => [kind.sky!.sprites[i], im])) }, () => {}) // without them, nothing flies and the button still works
    const c = q.current, io = new IntersectionObserver(([e]) => { c.seen = e.isIntersecting; if (c.seen) run() }), away = () => { r.current!.slide.cancel(); c.id = -1; c.press.to = 0; run() }; io.observe(box.current!); addEventListener('blur', away)
    return () => { live = false; mine?.free(); mat.current = null; io.disconnect(); removeEventListener('blur', away); cancelAnimationFrame(c.frame); c.frame = 0 }
  }, [kind, run])

  const at = (e: RP) => { const c = q.current, b = box.current!.getBoundingClientRect(); c.k = b.width / PW; c.mx = (e.clientX - b.x - b.width / 2) / c.k; c.my = (e.clientY - b.y - b.height / 2) / c.k }
  const down = (e: RP) => {
    const c = q.current; if (disabled || e.button || !e.isPrimary || c.id >= 0) return; at(e); const s = r.current!.slide; if (s.phase === 'busy') return
    e.currentTarget.setPointerCapture(e.pointerId); Object.assign(c, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, trail: [[e.timeStamp, e.clientX]] }); c.press.to = 1; if (s.phase !== 'done' && s.phase !== 'idle') { s.grab(); c.moved = true } run() // caught in flight: hold it right there
  }
  const move = (e: RP) => {
    const c = q.current; if (e.pointerType === 'mouse' || c.id === e.pointerId) at(e); if (c.id !== e.pointerId) { run(); return } const s = r.current!.slide
    if (!c.moved) { const dx = e.clientX - c.x; if (Math.abs(dx) < 5) return; c.moved = true; c.x = e.clientX; if (s.phase === 'done') { if (dx < 0) { s.reset(); onReset?.() } c.id = -1; c.press.to = 0; run(); return } s.grab() } // start from here, so nothing jumps
    c.trail.push([e.timeStamp, e.clientX]); while (c.trail.length > 2 && e.timeStamp - c.trail[0][0] > 90) c.trail.shift(); s.drag((e.clientX - c.x) / c.k / kind.travel); run()
  }
  const up = (e: RP) => {
    const c = q.current; if (c.id !== e.pointerId) return; c.id = -1; c.press.to = 0; const s = r.current!.slide
    if (e.type !== 'pointerup') s.cancel(); else if (c.moved) { const [a, b] = [c.trail[0], c.trail[c.trail.length - 1]], ms = b[0] - a[0]; s.release(e.timeStamp - b[0] < 70 && ms > 4 ? ((b[1] - a[1]) / ms) * 1000 / c.k / kind.travel : 0) } else if (s.phase === 'done') { if (performance.now() - c.doneAt > 600) { s.reset(); onReset?.() } } else s.hint()
    if (e.pointerType !== 'mouse') c.hover.to = 0; run()
  }
  const go = () => { const s = r.current!.slide; if (disabled) return; if (s.phase === 'done') { s.reset(); onReset?.() } else s.finish(); run() }
  const key = (e: KeyboardEvent) => { const s = r.current!.slide; if (e.key === 'ArrowRight' && s.phase !== 'done') { e.preventDefault(); if (!e.repeat) go() } else if ((e.key === 'ArrowLeft' || e.key === 'Escape') && s.phase === 'done') { e.preventDefault(); go() } }
  const word = failed ? 'Didn’t work. Slide again' : phase === 'done' ? (late && kind.encore) || kind.words[2] : phase === 'busy' ? kind.words[1] : (!loose && kind.first?.word) || kind.words[0]
  return (
    <button ref={box} type="button" className="sb" data-kind={kind.id} data-phase={phase} data-state={state} aria-disabled={disabled || undefined} aria-busy={phase === 'busy' || undefined} aria-description={phase === 'done' ? 'Press to put it back' : 'Slide right, or press Enter'}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !disabled) { at(e); q.current.hover.to = 1; run() } }} onPointerLeave={() => { q.current.hover.to = 0; run() }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onKeyDown={key} onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) go() }}>
      <canvas ref={canvas} style={{ width: kind.look.w, height: kind.look.h, marginLeft: kind.look.ox }} aria-hidden="true" />{kind.sky && <canvas ref={sky} className="sb-sky" style={{ width: kind.sky.w, height: kind.sky.h, marginLeft: kind.sky.x, marginTop: kind.sky.y }} aria-hidden="true" />}<span className="sb-word" aria-live="polite">{word}</span>
    </button>
  )
}
