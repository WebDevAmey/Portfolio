import { MinusIcon, PlusIcon, ShuffleIcon } from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { clampZ, flight, frame, zoomAt, type Cam } from './camera'
import { pieces, type Piece } from './content'
import { near, type Spot } from './scatter'
import sheet from './spots.json'

/** Empty parts of a component's page: dragging these moves the canvas, everything else belongs to the component. */
const BARE = 'html,body,#root,main,main>section,.set,.wall,.show,.ember>canvas'
/** Worked out ahead of time by `scatter`, so a phone never has to. `npm run scatter` makes it again after the list changes. */
const { size, spots } = sheet as { size: number; spots: Spot[] }, info = Object.fromEntries(pieces.map((p) => [p.id, p]))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), calm = matchMedia('(prefers-reduced-motion: reduce)')
/** Where you were, kept while you look at other pages. */
let kept: Cam | null = null

/** An endless sheet with every component dropped on it. Each one is drawn once and always shown at its nearest copy, so the sheet has no edge. */
export function Playground({ onOpen }: { onOpen: (p: Piece, card: HTMLElement) => void }) {
  const shell = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), bits = useRef<Record<string, HTMLElement | null>>({})
  const [loaded, setLoaded] = useState<string[]>([]), [ready, setReady] = useState<Record<string, boolean>>({}), [live, setLive] = useState<string[]>([])
  const s = useRef({ cam: { x: 0, y: 0, z: 0.3 } as Cam, v: { w: innerWidth, h: innerHeight }, raf: 0, move: null as null | ((now: number) => boolean), dirty: false, rest: 0, at: {} as Record<string, string>, fingers: new Map<number, { x: number; y: number }>(), trail: [] as { t: number; x: number; y: number }[], wheel: { t: 0, mine: true }, aim: '', last: '', loaded: [] as string[], ready: {} as Record<string, boolean>, live: [] as string[] }).current
  s.loaded = loaded; s.ready = ready; s.live = live

  const api = useMemo(() => {
    const phone = () => s.v.w < 760
    /** Zoomed right out, the window must still be smaller than one sheet. */
    const low = () => Math.max(0.12, Math.max(s.v.w, s.v.h) / (size - 1900)), fix = (z: number) => Math.min(2, Math.max(low(), clampZ(z)))
    /** The copy of a piece closest to the middle of the window. */
    const copy = (p: Spot): Spot => ({ ...p, x: s.cam.x + near(p.x + p.w / 2 - s.cam.x, size) - p.w / 2, y: s.cam.y + near(p.y + p.h / 2 - s.cam.y, size) - p.h / 2 })
    const paint = () => {
      const c = s.cam, x = s.v.w / 2 - c.x * c.z, y = s.v.h / 2 - c.y * c.z
      world.current!.style.transform = `translate3d(${x}px,${y}px,0) scale(${c.z})`
      for (const p of spots) { const q = copy(p), at = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; if (s.at[p.id] !== at) { s.at[p.id] = at; bits.current[p.id]!.style.transform = at } }
    }
    /** Runs once things stop: the few pieces nearest the middle start running, one after another, and the rest go back to a picture. */
    const settle = () => {
      const { cam: c, v } = s; kept = c; world.current!.style.willChange = 'auto'; world.current!.style.setProperty('--u', String(Math.min(3.4, 1 / c.z)))
      const far = (p: Spot) => { const q = copy(p); return Math.hypot(Math.max(q.x - c.x, 0, c.x - q.x - q.w), Math.max(q.y - c.y, 0, c.y - q.y - q.h)) * c.z + Math.hypot(q.x + q.w / 2 - c.x, q.y + q.h / 2 - c.y) * c.z * 0.2 }
      // A phone keeps the canvas to pictures. Pressing one opens it over the whole screen, at the size it was made for a phone.
      const next = phone() ? [] : spots.filter((p) => { const q = copy(p), pad = s.live.includes(p.id) ? 200 : -40; return c.z * p.k > 0.4 && Math.abs(q.x + q.w / 2 - c.x) * c.z < v.w / 2 + (q.w / 2) * c.z + pad && Math.abs(q.y + q.h / 2 - c.y) * c.z < v.h / 2 + (q.h / 2) * c.z + pad }).sort((a, b) => far(a) - far(b)).slice(0, 4).map((p) => p.id)
      if (next.join() !== s.live.join()) setLive((s.live = next))
      const go = next.find((id) => !s.loaded.includes(id)); if (go && !next.some((id) => s.loaded.includes(id) && !s.ready[id])) setLoaded((l) => { const keep = [...l, go]; while (keep.length > 7) { const i = keep.findIndex((id) => !next.includes(id)); if (i < 0) break; const [id] = keep.splice(i, 1); setReady((r) => ({ ...r, [id]: false })) } return keep })
    }
    const loop = (now: number) => { s.raf = 0; if (s.move && !s.move(now)) s.move = null; if (s.dirty) { s.dirty = false; paint(); clearTimeout(s.rest); s.rest = window.setTimeout(settle, 160) } if (s.move) wake() }
    const wake = () => { s.raf ||= requestAnimationFrame(loop) }
    const set = (c: Cam) => { s.cam = { x: ((c.x % size) + size) % size, y: ((c.y % size) + size) % size, z: fix(c.z) }; s.dirty = true; world.current!.style.willChange = 'transform'; wake() }
    const stop = () => { s.move = null; s.aim = '' }
    const go = (to: Cam, most = 1300) => {
      if (calm.matches) { s.move = null; set(to); return }
      const f = flight(s.cam, to, s.v), ms = Math.min(most, Math.max(340, f.S * 560)), t0 = performance.now()
      s.move = (now) => { const t = Math.min(1, Math.max(0, (now - t0) / ms)); set(f.at(ease(t))); return t < 1 }; wake()
    }
    const view = (p: Spot) => frame(copy(p), s.v, phone() ? 14 : 60, phone() ? 96 : 110, phone() ? 110 : 96, 1.1)
    const visit = (id: string) => { stop(); s.aim = s.last = id; go(view(spots.find((p) => p.id === id)!)) }
    const by = (dx: number, dy: number) => { stop(); set({ ...s.cam, x: s.cam.x + dx / s.cam.z, y: s.cam.y + dy / s.cam.z }) }
    const glide = (to: Cam, ms: number) => { stop(); if (calm.matches) { set(to); return } const a = s.cam, t0 = performance.now(), l = Math.log(fix(to.z) / a.z); s.move = (now) => { const t = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - (1 - t) ** 3; set({ x: a.x + (to.x - a.x) * e, y: a.y + (to.y - a.y) * e, z: a.z * Math.exp(l * e) }); return t < 1 }; wake() }
    const zoom = (k: number) => glide({ ...s.cam, z: s.cam.z * k }, 280), step = (dx: number, dy: number) => glide({ ...s.cam, x: s.cam.x + (dx * s.v.w * 0.32) / s.cam.z, y: s.cam.y + (dy * s.v.h * 0.32) / s.cam.z }, 320)
    /** Somewhere far from here, and not the place you just left. */
    const wander = () => { const list = spots.filter((p) => { const q = copy(p); return p.id !== s.last && Math.hypot(q.x + q.w / 2 - s.cam.x, q.y + q.h / 2 - s.cam.y) > size * 0.18 }); visit(list[Math.floor(Math.random() * list.length)].id) }

    // One finger or the mouse pans, two fingers pinch. Coordinates are always window pixels, wherever the press began.
    const down = (id: number, x: number, y: number) => { stop(); s.fingers.set(id, { x, y }); s.trail = [{ t: performance.now(), x, y }]; shell.current!.dataset.pan = '' }
    const drag = (id: number, x: number, y: number) => {
      const f = s.fingers.get(id); if (!f) return
      if (s.fingers.size === 1) { set({ ...s.cam, x: s.cam.x - (x - f.x) / s.cam.z, y: s.cam.y - (y - f.y) / s.cam.z }); const t = performance.now(); s.trail.push({ t, x, y }); while (s.trail.length > 2 && t - s.trail[0].t > 90) s.trail.shift() }
      else { const o = [...s.fingers].find(([k]) => k !== id)![1], a = Math.hypot(f.x - o.x, f.y - o.y) || 1, b = Math.hypot(x - o.x, y - o.y) || 1, c = zoomAt(s.cam, s.v, (f.x + o.x) / 2, (f.y + o.y) / 2, fix((s.cam.z * b) / a)); set({ ...c, x: c.x - (x - f.x) / 2 / c.z, y: c.y - (y - f.y) / 2 / c.z }) }
      f.x = x; f.y = y
    }
    const up = (id: number, thrown = true) => {
      if (!s.fingers.delete(id) || s.fingers.size) { s.trail = []; return }
      delete shell.current!.dataset.pan; const now = performance.now(), a = s.trail[0], b = s.trail.at(-1); if (!a || !b || !thrown || calm.matches || now - b.t > 60 || b.t - a.t < 12) return
      let vx = (b.x - a.x) / (b.t - a.t), vy = (b.y - a.y) / (b.t - a.t), last = now; if (Math.hypot(vx, vy) < 0.12) return
      s.move = (t) => { const dt = Math.min(40, Math.max(0, t - last)); last = t; set({ ...s.cam, x: s.cam.x - (vx * dt) / s.cam.z, y: s.cam.y - (vy * dt) / s.cam.z }); const k = Math.exp(-dt / 325); vx *= k; vy *= k; return Math.hypot(vx, vy) > 0.015 }; wake()
    }
    const wheel = (e: WheelEvent, x: number, y: number) => {
      e.preventDefault(); stop(); const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? s.v.h : 1
      if (e.ctrlKey || e.metaKey) set(zoomAt(s.cam, s.v, x, y, fix(s.cam.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * 0.0095))))
      else { const side = e.shiftKey && !e.deltaX; by((side ? e.deltaY : e.deltaX) * u, (side ? 0 : e.deltaY) * u) }
    }
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return false
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (d) step(d[0], d[1]); else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else if (e.key === 'Escape') go({ ...s.cam, z: phone() ? 0.24 : 0.36 }); else return false
      e.preventDefault(); return true
    }
    /** Lets a running component pass on what it does not use itself: scrolls, pinches and drags on its empty parts. */
    const adopt = (id: string, f: HTMLIFrameElement) => {
      const w = f.contentWindow as (Window & typeof globalThis) | null, d = f.contentDocument, p = spots.find((q) => q.id === id)!; if (!w || !d) return
      if (info[id].css) { const st = d.createElement('style'); st.textContent = info[id].css!; d.head.append(st) }
      const at = (e: { clientX: number; clientY: number }) => { const q = copy(p); return [(q.x + e.clientX * p.k - s.cam.x) * s.cam.z + s.v.w / 2, (q.y + e.clientY * p.k - s.cam.y) * s.cam.z + s.v.h / 2] as const }
      const scrolls = (t: Element | null, dx: number, dy: number) => { for (let n = t; n && n !== d.body && n !== d.documentElement; n = n.parentElement) { const c = w.getComputedStyle(n); if (/auto|scroll/.test(c.overflowY) && Math.abs(dy) >= Math.abs(dx) && (dy < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return true; if (/auto|scroll/.test(c.overflowX) && Math.abs(dx) > Math.abs(dy) && (dx < 0 ? n.scrollLeft > 0 : n.scrollLeft + n.clientWidth < n.scrollWidth - 1)) return true } return false }
      // Pinch always zooms the canvas. A scroll belongs to whoever it started with until it pauses.
      w.addEventListener('wheel', (e) => { const fresh = performance.now() - s.wheel.t > 180; if (e.ctrlKey || e.metaKey || (!fresh && s.wheel.mine)) { e.stopImmediatePropagation(); s.wheel = { t: performance.now(), mine: true }; wheel(e, ...at(e)) } }, { capture: true, passive: false })
      w.addEventListener('wheel', (e) => { const mine = !e.defaultPrevented && !scrolls(e.target as Element, e.deltaX, e.deltaY); s.wheel = { t: performance.now(), mine }; if (mine) wheel(e, ...at(e)) }, { passive: false })
      w.addEventListener('pointerdown', (e) => { s.wheel.mine = false; s.move = null; if (e.button === 0 && (e.target as Element).matches?.(BARE)) down(e.pointerId, ...at(e)) }, { capture: true })
      w.addEventListener('pointermove', (e) => drag(e.pointerId, ...at(e))); w.addEventListener('pointerup', (e) => up(e.pointerId)); w.addEventListener('pointercancel', (e) => up(e.pointerId, false))
      w.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !(e.target as Element).matches?.('input,textarea,[contenteditable]')) { window.focus(); document.querySelector<HTMLElement>(`[data-bit="${id}"] .called`)?.focus({ preventScroll: true }); key(e) } })
      setTimeout(() => { setReady((r) => ({ ...r, [id]: true })) }, 420)
    }
    const press = (id: string) => { if (phone()) { stop(); s.last = id; onOpen(info[id], bits.current[id]!.querySelector<HTMLElement>('.face')!) } else visit(id) }
    return { press, paint, settle, set, go, fix, phone, visit, zoom, wander, down, drag, up, wheel, key, adopt }
  }, [s, onOpen])

  useLayoutEffect(() => {
    const first = spots.find((p) => p.id === pieces[0].id)!, home: Cam = { x: first.x + first.w * 0.62, y: first.y + first.h * 0.6, z: api.phone() ? 0.26 : Math.min(0.46, innerWidth / 3000) }
    const fresh = !kept; s.cam = kept ?? (calm.matches ? home : { ...home, z: api.fix(home.z * 0.62) }); s.cam.z = api.fix(s.cam.z); api.paint(); api.settle(); if (fresh && !calm.matches) api.go(home, 1500)
  }, [api, s])
  useEffect(() => { const t = setTimeout(api.settle, 80); return () => clearTimeout(t) }, [loaded, ready, api])
  useEffect(() => {
    const el = shell.current!, off = new AbortController(), on = { signal: off.signal }
    el.addEventListener('wheel', (e) => { s.wheel = { t: performance.now(), mine: true }; api.wheel(e, e.clientX, e.clientY) }, { ...on, passive: false })
    addEventListener('resize', () => { s.v = { w: innerWidth, h: innerHeight }; if (s.aim) { const id = s.aim; api.visit(id) } else api.set(s.cam) }, on)
    addEventListener('keydown', (e) => { if (!(e.target as HTMLElement).closest?.('input,select,dialog')) api.key(e) }, on)
    const drop = () => { for (const id of [...s.fingers.keys()]) api.up(id, false) }; addEventListener('blur', drop, on); document.addEventListener('visibilitychange', drop, on)
    return () => { off.abort(); cancelAnimationFrame(s.raf); s.raf = 0; clearTimeout(s.rest) }
  }, [api, s])

  const small = innerWidth < 760, tap = useRef({ id: '', x: 0, y: 0 }).current
  return (
    <>
      <h1 className="hush" tabIndex={-1}>Playground</h1>
      <div className="sheet" ref={shell}
        onPointerDown={(e) => { if (e.button || (e.target as Element).closest('.tag')) return; const t = (e.target as Element).closest<HTMLElement>('[data-bit]'); Object.assign(tap, { id: s.fingers.size ? '' : t?.dataset.bit ?? '', x: e.clientX, y: e.clientY }); e.currentTarget.setPointerCapture(e.pointerId); api.down(e.pointerId, e.clientX, e.clientY) }}
        onPointerMove={(e) => api.drag(e.pointerId, e.clientX, e.clientY)}
        onPointerUp={(e) => { const hit = tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6; api.up(e.pointerId, !hit); if (hit) api.press(tap.id); tap.id = '' }}
        onPointerCancel={(e) => api.up(e.pointerId, false)}>
        <div className="world" ref={world}>
          {spots.map((p) => {
            const it = info[p.id], on = live.includes(p.id) && ready[p.id]
            return (
              <section className="bit" key={p.id} data-bit={p.id} aria-label={it.name} ref={(el) => { bits.current[p.id] = el }} style={{ width: p.w, height: p.h }}>
                <div className="face">
                  <img src={small ? it.small : it.image} alt="" draggable={false} decoding="async" loading="lazy" />
                  {loaded.includes(p.id) && <iframe src={`/${it.page}`} title={it.name} tabIndex={on ? 0 : -1} data-on={on || undefined} hidden={!live.includes(p.id)} style={{ width: it.w, height: it.h, transform: `scale(${p.k})` }} onLoad={(e) => api.adopt(p.id, e.currentTarget)} />}
                </div>
                <p className="tag"><button className="called" onClick={() => api.press(p.id)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) api.visit(p.id) }}>{it.name}</button></p>
              </section>
            )
          })}
        </div>
      </div>
      <div className="dock" role="group" aria-label="Canvas">
        <button aria-label="Zoom out" title="Zoom out" onClick={() => api.zoom(1 / 1.4)}><MinusIcon /></button>
        <button aria-label="Zoom in" title="Zoom in" onClick={() => api.zoom(1.4)}><PlusIcon /></button>
        <button className="wander" onClick={api.wander}><ShuffleIcon />Take me somewhere</button>
      </div>
    </>
  )
}
