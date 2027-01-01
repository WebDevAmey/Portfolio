import { useEffect, useRef } from 'react'
import { shown } from './content'
import { link } from './router'

const shelf = [0, 1].map((r) => shown.filter((_, i) => i % 2 === r))
const SPEED = 16 // px a second, slow enough to read a name as it goes by
/** Two endless rows of components. They drift until you touch them, then they belong to your hand. */
export function Shelf({ onOpen }: { onOpen: (photo: HTMLElement) => void }) {
  const box = useRef<HTMLDivElement>(null), g = useRef({ x: 0, v: -SPEED, id: -1, from: 0, at: 0, t: 0, moved: false, over: false, seen: false, set: false, raf: 0, last: 0, wake: () => {}, aim: null as number | null }).current
  useEffect(() => {
    const el = box.current!, tracks = [...el.querySelectorAll<HTMLElement>('.track')], calm = matchMedia('(prefers-reduced-motion: reduce)'), one = tracks.map(() => 1)
    const size = () => { if (!g.set) { g.set = true; const c = document.querySelector('.col')!; g.x = c.getBoundingClientRect().left + parseFloat(getComputedStyle(c).paddingLeft) } tracks.forEach((t, i) => (one[i] = (t.children[1] as HTMLElement).offsetLeft - (t.children[0] as HTMLElement).offsetLeft)); paint() }
    const paint = () => tracks.forEach((t, i) => { const w = one[i], x = ((g.x % w) - w) % w; t.style.transform = `translate3d(${x.toFixed(2)}px,0,0)` })
    const tick = (now: number) => {
      const dt = Math.min(0.04, g.last ? (now - g.last) / 1000 : 1 / 60); g.last = now; g.raf = 0
      const rest = calm.matches || g.over || document.hidden || el.contains(document.activeElement) || document.querySelector('dialog[open]') ? 0 : -SPEED
      if (g.aim !== null) { const d = g.aim - g.x; g.x += d * (calm.matches ? 1 : 1 - Math.exp(-dt / 0.09)); if (Math.abs(d) < 0.5) g.aim = null; g.v = 0 }
      else if (g.id < 0) { g.v += (rest - g.v) * (1 - Math.exp(-dt / 0.42)); g.x += g.v * dt }
      paint(); if (g.seen && (g.id >= 0 || g.aim !== null || rest || Math.abs(g.v) > 0.3)) g.raf = requestAnimationFrame(tick); else g.last = 0
    }
    g.wake = () => { g.raf ||= requestAnimationFrame(tick) }
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); g.aim = null; g.x -= e.deltaX; g.v = 0; g.wake() }
    const seen = new IntersectionObserver(([e]) => { g.seen = e.isIntersecting; if (g.seen) g.wake() }, { rootMargin: '80px' }), ro = new ResizeObserver(size)
    // Tabbing to a component brings it to the middle, wherever the row has drifted to.
    const focus = (e: FocusEvent) => { const b = e.target as HTMLElement; el.scrollLeft = 0; if (!b.matches(':focus-visible')) return; const r = b.getBoundingClientRect(); g.aim = g.x + innerWidth / 2 - r.left - r.width / 2; g.wake() }
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('focusin', focus); el.addEventListener('focusout', g.wake); document.addEventListener('visibilitychange', g.wake); seen.observe(el); ro.observe(el); size()
    return () => { cancelAnimationFrame(g.raf); g.raf = 0; seen.disconnect(); ro.disconnect(); el.removeEventListener('wheel', wheel); el.removeEventListener('focusin', focus); el.removeEventListener('focusout', g.wake); document.removeEventListener('visibilitychange', g.wake) }
  }, [g])
  const drop = (e: React.PointerEvent) => { if (g.id !== e.pointerId) return; g.id = -1; delete box.current!.dataset.drag; if (performance.now() - g.t > 80 || matchMedia('(prefers-reduced-motion: reduce)').matches) g.v = 0; g.wake() }
  return (
    <div className="shelf" ref={box} role="group" aria-label="Components"
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') g.over = true }} onPointerLeave={() => { g.over = false; g.wake() }}
      onPointerDown={(e) => { g.moved = false; if (e.button) return; g.aim = null; Object.assign(g, { id: e.pointerId, from: e.clientX - g.x, at: e.clientX, t: performance.now(), v: 0 }); g.wake() }}
      onPointerMove={(e) => {
        if (g.id !== e.pointerId) return
        if (!g.moved) { if (Math.abs(e.clientX - g.from - g.x) < 5) return; g.moved = true; g.from = e.clientX - g.x; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.dataset.drag = '' }
        const n = performance.now(), v = ((e.clientX - g.at) / Math.max(1, n - g.t)) * 1000; g.v = g.v * 0.6 + Math.max(-3200, Math.min(3200, v)) * 0.4; g.at = e.clientX; g.t = n; g.x = e.clientX - g.from
      }}
      onPointerUp={drop} onPointerCancel={drop} onDragStart={(e) => e.preventDefault()} onClickCapture={(e) => { if (g.moved) { e.preventDefault(); e.stopPropagation(); g.moved = false } }}>
      {shelf.map((row, r) => (
        <div className="track" key={r}>
          {[0, 1, 2].map((copy) => (
            <ul key={copy} aria-hidden={copy > 0 || undefined}>
              {row.map((p) => <li key={p.id}><a tabIndex={copy ? -1 : 0} {...link(`/ui/${p.id}`, (el) => onOpen(el.querySelector<HTMLElement>('.photo')!))} aria-label={`${p.name}. ${p.text}`}><span className="photo" style={{ aspectRatio: `${p.w} / ${p.h}` }}><img src={p.small} srcSet={`${p.small} ${Math.min(640, p.w)}w, ${p.image} ${p.w}w`} sizes="(max-width: 760px) 260px, 380px" alt="" draggable={false} loading="lazy" decoding="async" /></span><b>{p.name}</b></a></li>)}
            </ul>
          ))}
        </div>
      ))}
    </div>
  )
}
