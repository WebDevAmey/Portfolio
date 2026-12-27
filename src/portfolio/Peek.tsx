import { useEffect, useRef } from 'react'
import { projects } from './content'

/** One picture card that trails the pointer. Moving between projects slides the next picture in rather than swapping the card. */
export function Peek() {
  const card = useRef<HTMLDivElement>(null), strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const el = card.current!, s = { on: false, x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, raf: 0, last: 0 }, calm = matchMedia('(prefers-reduced-motion: reduce)'), off = new AbortController(), W = 300, H = 188
    const tick = (now: number) => {
      const dt = Math.min(0.032, s.last ? (now - s.last) / 1000 : 1 / 60), n = 4, h = dt / n; s.last = now
      if (calm.matches) { s.x = s.tx; s.y = s.ty; s.vx = s.vy = 0 } else for (let i = 0; i < n; i++) { s.vx += ((s.tx - s.x) * 210 - s.vx * 25) * h; s.vy += ((s.ty - s.y) * 210 - s.vy * 25) * h; s.x += s.vx * h; s.y += s.vy * h }
      el.style.translate = `${s.x.toFixed(1)}px ${s.y.toFixed(1)}px`; el.style.rotate = `${Math.max(-7, Math.min(7, s.vx * 0.006)).toFixed(2)}deg`
      s.raf = Math.hypot(s.vx, s.vy) > 1 || Math.hypot(s.tx - s.x, s.ty - s.y) > 0.3 ? requestAnimationFrame(tick) : 0; if (!s.raf) s.last = 0
    }
    const move = (e: PointerEvent) => {
      const hit = e.pointerType === 'mouse' && e.target instanceof Element ? e.target.closest<HTMLElement>('[data-peek]') : null, i = hit && hit.getAttribute('aria-expanded') !== 'true' ? projects.findIndex((p) => p.id === hit.dataset.peek) : -1
      if (i < 0) { if (s.on) { s.on = false; delete el.dataset.on } return }
      const right = e.clientX + 28 + W < innerWidth - 12; s.tx = right ? e.clientX + 28 : e.clientX - W - 28; s.ty = Math.max(12, Math.min(innerHeight - H - 12, e.clientY - H * 0.5))
      if (!s.on) { s.on = true; s.x = s.tx; s.y = s.ty + 10; s.vx = s.vy = 0; strip.current!.style.transition = 'none'; el.style.transformOrigin = right ? '0 50%' : '100% 50%' }
      strip.current!.style.transform = `translateY(${-i * 100}%)`; if (!el.dataset.on) { void strip.current!.offsetWidth; strip.current!.style.transition = ''; el.dataset.on = '' }
      s.raf ||= requestAnimationFrame(tick)
    }
    const hide = () => { s.on = false; delete el.dataset.on }, o = { signal: off.signal }
    addEventListener('pointermove', move, o); addEventListener('scroll', hide, { ...o, passive: true }); addEventListener('click', hide, o); document.documentElement.addEventListener('pointerleave', hide, o)
    return () => { off.abort(); cancelAnimationFrame(s.raf) }
  }, [])
  return <div className="peek" ref={card} aria-hidden="true"><div ref={strip}>{projects.map((p) => <img key={p.id} src={`/portfolio/${p.image}.webp`} alt="" width="300" height="188" />)}</div></div>
}
