import { ArrowClockwise, ArrowSquareOut, CornersOut, GridFour, Minus, Plus } from '@phosphor-icons/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { bounds, clampZ, flight, frame, load, nearest, save, sees, toward, toWorld, zoomAt, type Cam } from './camera'
import { pieces, type Piece } from './pieces'

/** Empty parts of a component's page: dragging these moves the canvas, everything else belongs to the component. */
const BARE = 'html,body,#root,main,main>section,.set,.ember>canvas'
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const saved = load()

export function Lab() {
  const shell = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), pct = useRef<HTMLButtonElement>(null), eye = useRef<HTMLElement>(null), map = useRef<HTMLDivElement>(null)
  const [moved, setMoved] = useState(saved.moved)
  const all = useMemo(() => pieces.map((p) => ({ ...p, ...moved[p.id] })), [moved])
  const [mounted, setMounted] = useState<Record<string, number>>({}), [ready, setReady] = useState<Record<string, boolean>>({}), [awake, setAwake] = useState<string[]>([])
  const [here, setHere] = useState(''), [menu, setMenu] = useState(false), [hint, setHint] = useState(!saved.cam), [space, setSpace] = useState(false), [lift, setLift] = useState('')
  const s = useRef({ cam: { x: 0, y: 0, z: 0.2 } as Cam, v: { w: innerWidth, h: innerHeight }, all, raf: 0, move: null as null | ((now: number) => boolean), dirty: false, touched: [] as string[], awake: [] as string[], mounted: {} as Record<string, number>, ready: {} as Record<string, boolean>, rest: 0, fingers: new Map<number, { x: number; y: number }>(), trail: [] as { t: number; x: number; y: number }[], wheel: { t: 0, mine: true }, space: false, aim: '', fit: false }).current
  s.all = all; s.mounted = mounted; s.ready = ready

  // ── camera ──
  const api = useMemo(() => {
    const paint = () => {
      const { cam: c, v } = s, x = v.w / 2 - c.x * c.z, y = v.h / 2 - c.y * c.z, w = world.current!, sh = shell.current!
      w.style.transform = `translate3d(${x}px,${y}px,0) scale(${c.z})`; w.style.setProperty('--u', String(Math.min(4.6, 1 / c.z)))
      // the dots keep a steady density: every doubling of zoom folds back onto the same grid
      const g = 40 * 2 ** (((Math.log2(c.z) % 1) + 1) % 1); sh.style.backgroundSize = `${g}px ${g}px`; sh.style.backgroundPosition = `${x}px ${y}px`
      pct.current!.textContent = `${Math.round(c.z * 100)}%`
      const m = map.current, e = eye.current
      if (m && e) { const b = bounds(s.all), k = Math.min(m.clientWidth / b.w, m.clientHeight / b.h), l = (c.x - v.w / 2 / c.z - b.x) * k, t = (c.y - v.h / 2 / c.z - b.y) * k; e.style.transform = `translate(${l}px,${t}px)`; e.style.width = `${(v.w / c.z) * k}px`; e.style.height = `${(v.h / c.z) * k}px` }
    }
    /** Runs once things stop: decides which pieces are live, wakes them one at a time, and remembers the view. */
    const settle = () => {
      const { cam: c, v } = s, show = s.all.filter((p) => sees(c, v, p, s.awake.includes(p.id) ? 500 : 40)), // once awake, a piece dozes off only when it is well away
         mid = toWorld(c, v, v.w / 2, v.h / 2), dist = (p: Piece) => Math.hypot(p.x + p.w / 2 - mid.x, p.y + p.h / 2 - mid.y)
      world.current!.style.willChange = 'auto'
      const live = show.filter((p) => (c.z > 0.33 && p.w * c.z > 150) || s.touched.includes(p.id)).sort((a, b) => dist(a) - dist(b)).slice(0, 9)
      s.awake = live.map((p) => p.id); setAwake((a) => { const n = s.awake; return a.length === n.length && n.every((x) => a.includes(x)) ? a : n })
      setHere(nearest(s.all, mid).id)
      const next = live.find((p) => !(p.id in s.mounted)); if (next && !live.some((p) => p.id in s.mounted && !s.ready[p.id])) setMounted((m) => ({ ...m, [next.id]: 0 }))
      save({ cam: c, moved: Object.fromEntries(s.all.flatMap((p) => { const o = pieces.find((q) => q.id === p.id)!; return o.x === p.x && o.y === p.y ? [] : [[p.id, { x: p.x, y: p.y }]] })) })
    }
    const loop = (now: number) => {
      s.raf = 0; if (s.move && !s.move(now)) s.move = null
      if (s.dirty || s.move) { s.dirty = false; paint(); clearTimeout(s.rest); s.rest = window.setTimeout(settle, s.move ? 400 : 140) }
      if (s.move) wake()
    }
    const wake = () => { s.raf ||= requestAnimationFrame(loop) }
    const set = (c: Cam) => { s.cam = c; s.dirty = true; world.current!.style.willChange = 'transform'; wake() }
    const stop = () => { s.move = null; s.fit = false; s.aim = '' }
    const nudge = () => { setHint(false); setMenu(false) }
    const go = (to: Cam) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { s.move = null; set(to); return }
      const f = flight(s.cam, to, s.v), ms = Math.min(1300, Math.max(320, f.S * 520)), t0 = performance.now()
      s.move = (now) => { const t = Math.min(1, Math.max(0, (now - t0) / ms)); set(f.at(ease(t))); return t < 1 }; wake()
    }
    const all_ = () => { stop(); s.fit = true; go(frame(bounds(s.all), s.v, 32, 44, 80)) }
    const visit = (p: Piece) => { stop(); s.aim = p.id; setHere(p.id); go(frame(p, s.v)) }
    const by = (dx: number, dy: number) => { stop(); set({ ...s.cam, x: s.cam.x + dx / s.cam.z, y: s.cam.y + dy / s.cam.z }) }
    /** Buttons and keys glide to the new zoom instead of jumping. */
    const zoom = (k: number, to = s.cam.z * k) => { stop(); const c0 = s.cam, t0 = performance.now(), l0 = Math.log(c0.z), l1 = Math.log(clampZ(to)); s.move = (now) => { const t = Math.min(1, Math.max(0, (now - t0) / 260)), e = 1 - (1 - t) ** 3; set({ ...c0, z: Math.exp(l0 + (l1 - l0) * e) }); return t < 1 }; wake() }
    const step = (dx: number, dy: number) => { const from = s.all.find((p) => p.id === s.aim) ?? nearest(s.all, s.cam), n = toward(s.all, from, dx, dy); visit(n ?? from) }

    // One finger or the mouse pans, two fingers pinch. Coordinates are always screen pixels, wherever the press began.
    const down = (id: number, x: number, y: number) => { stop(); nudge(); s.fingers.set(id, { x, y }); s.trail = [{ t: performance.now(), x, y }]; shell.current!.dataset.pan = '' }
    const move = (id: number, x: number, y: number) => {
      const f = s.fingers.get(id); if (!f) return
      if (s.fingers.size === 1) { set({ ...s.cam, x: s.cam.x - (x - f.x) / s.cam.z, y: s.cam.y - (y - f.y) / s.cam.z }); const t = performance.now(); s.trail.push({ t, x, y }); while (s.trail.length > 2 && t - s.trail[0].t > 90) s.trail.shift() }
      else { const o = [...s.fingers].find(([k]) => k !== id)![1], d0 = Math.hypot(f.x - o.x, f.y - o.y) || 1, d1 = Math.hypot(x - o.x, y - o.y) || 1, c = zoomAt(s.cam, s.v, (f.x + o.x) / 2, (f.y + o.y) / 2, (s.cam.z * d1) / d0); set({ ...c, x: c.x - (x - f.x) / 2 / c.z, y: c.y - (y - f.y) / 2 / c.z }) }
      f.x = x; f.y = y
    }
    const up = (id: number, thrown = true) => {
      if (!s.fingers.delete(id) || s.fingers.size) { s.trail = []; return }
      delete shell.current!.dataset.pan
      const now = performance.now(), a = s.trail[0], b = s.trail.at(-1); if (!a || !b || !thrown || now - b.t > 60 || b.t - a.t < 12) return
      let vx = (b.x - a.x) / (b.t - a.t), vy = (b.y - a.y) / (b.t - a.t), last = now; if (Math.hypot(vx, vy) < 0.15) return
      s.move = (t) => { const dt = Math.min(40, Math.max(0, t - last)); last = t; set({ ...s.cam, x: s.cam.x - (vx * dt) / s.cam.z, y: s.cam.y - (vy * dt) / s.cam.z }); const k = Math.exp(-dt / 260); vx *= k; vy *= k; return Math.hypot(vx, vy) > 0.02 }; wake()
    }
    const wheel = (e: WheelEvent, x: number, y: number) => {
      e.preventDefault(); nudge(); stop(); const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? s.v.h : 1
      if (e.ctrlKey || e.metaKey) set(zoomAt(s.cam, s.v, x, y, s.cam.z * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * u)) * 0.0095)))
      else { const sideways = e.shiftKey && !e.deltaX; by((sideways ? e.deltaY : e.deltaX) * u, (sideways ? 0 : e.deltaY) * u) }
    }
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return false
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (d) { if (e.shiftKey) by(d[0] * 120, d[1] * 120); else step(d[0], d[1]) }
      else if (e.key === '+' || e.key === '=') zoom(1.35); else if (e.key === '-') zoom(1 / 1.35); else if (e.key === '0' || e.key === 'Escape') all_(); else if (e.key === '1') zoom(1, 1); else return false
      nudge(); e.preventDefault(); return true
    }
    const touch = (id: string) => { s.touched = [id, ...s.touched.filter((x) => x !== id)].slice(0, 4) }
    return { paint, settle, set, stop, go, all: all_, visit, by, zoom, down, move, up, wheel, key, touch, nudge }
  }, [s])

  useLayoutEffect(() => { s.cam = saved.cam ?? frame(bounds(s.all), s.v, 32, 44, 80); s.fit = !saved.cam; api.paint(); api.settle() }, [api, s])
  useEffect(() => { api.paint(); const t = setTimeout(api.settle, 60); return () => clearTimeout(t) }, [all, mounted, ready, api])
  useEffect(() => {
    const el = shell.current!, off = new AbortController(), on = { signal: off.signal }
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('button,a,input')
    el.addEventListener('wheel', (e) => { s.wheel = { t: e.timeStamp, mine: true }; api.wheel(e, e.clientX, e.clientY) }, { ...on, passive: false })
    addEventListener('resize', () => { s.v = { w: innerWidth, h: innerHeight }; const p = s.all.find((q) => q.id === s.aim); if (s.fit) s.cam = frame(bounds(s.all), s.v, 32, 44, 80); else if (p) s.cam = frame(p, s.v); api.set(s.cam) }, on)
    addEventListener('keydown', (e) => { if (e.key === ' ' && !typing(e.target)) { e.preventDefault(); s.space = true; setSpace(true) } else api.key(e) }, on)
    addEventListener('keyup', (e) => { if (e.key === ' ') { s.space = false; setSpace(false) } }, on)
    const drop = () => { for (const id of [...s.fingers.keys()]) api.up(id, false); s.space = false; setSpace(false) }
    addEventListener('blur', drop, on); document.addEventListener('visibilitychange', drop, on)
    addEventListener('scroll', () => scrollTo(0, 0), on) // focus inside a preview must never scroll the shell
    return () => { off.abort(); cancelAnimationFrame(s.raf); s.raf = 0; clearTimeout(s.rest) }
  }, [api, s])

  // ── previews ── each is the component's own page; the shell only listens for what the component leaves alone
  const adopt = useCallback((id: string, f: HTMLIFrameElement) => {
    const w = f.contentWindow as (Window & typeof globalThis) | null, d = f.contentDocument, piece = pieces.find((p) => p.id === id)!; if (!w || !d) return
    if (piece.css) { const st = d.createElement('style'); st.textContent = piece.css; d.head.append(st) }
    const at = (e: { clientX: number; clientY: number }) => { const p = s.all.find((q) => q.id === id)!; return [(p.x + e.clientX - s.cam.x) * s.cam.z + s.v.w / 2, (p.y + e.clientY - s.cam.y) * s.cam.z + s.v.h / 2] as const }
    const scrolls = (t: Element | null, dx: number, dy: number) => {
      for (let n = t; n && n !== d.body && n !== d.documentElement; n = n.parentElement) { const c = w.getComputedStyle(n); if (/auto|scroll/.test(c.overflowY) && Math.abs(dy) >= Math.abs(dx) && (dy < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return true; if (/auto|scroll/.test(c.overflowX) && Math.abs(dx) > Math.abs(dy) && (dx < 0 ? n.scrollLeft > 0 : n.scrollLeft + n.clientWidth < n.scrollWidth - 1)) return true }
      return false
    }
    // Pinch always zooms the canvas. A scroll belongs to whoever it started with until it pauses.
    w.addEventListener('wheel', (e) => { const fresh = performance.now() - s.wheel.t > 180; if (e.ctrlKey || e.metaKey || (!fresh && s.wheel.mine)) { e.stopImmediatePropagation(); s.wheel = { t: performance.now(), mine: true }; api.wheel(e, ...at(e)) } }, { capture: true, passive: false })
    w.addEventListener('wheel', (e) => { const mine = !e.defaultPrevented && !scrolls(e.target as Element, e.deltaX, e.deltaY); s.wheel = { t: performance.now(), mine }; if (mine) api.wheel(e, ...at(e)) }, { passive: false })
    w.addEventListener('pointerdown', (e) => { api.touch(id); api.nudge(); s.wheel.mine = false; if (s.move) { s.move = null } if (e.button === 0 && (e.target as Element).matches?.(BARE)) api.down(e.pointerId, ...at(e)) }, { capture: true })
    w.addEventListener('pointermove', (e) => api.move(e.pointerId, ...at(e))); w.addEventListener('pointerup', (e) => api.up(e.pointerId)); w.addEventListener('pointercancel', (e) => api.up(e.pointerId, false))
    w.addEventListener('dblclick', (e) => { if ((e.target as Element).matches?.(BARE)) api.visit(s.all.find((q) => q.id === id)!) })
    w.addEventListener('keydown', (e) => { if (!e.defaultPrevented && (e.target === d.body || e.target === d.documentElement || (e.key === 'Escape' && !(e.target as Element).matches?.('input,textarea,[contenteditable]'))) && api.key(e)) window.focus() })
    setTimeout(() => setReady((r) => ({ ...r, [id]: true })), 450)
  }, [api, s])

  // ── moving a piece by its name ──
  const grab = useRef({ id: -1, x: 0, y: 0, ox: 0, oy: 0, moved: false }).current
  const label = (p: Piece) => ({
    onPointerDown: (e: React.PointerEvent) => { if (e.button || s.space || e.pointerType === 'touch') return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); api.stop(); api.nudge(); Object.assign(grab, { id: e.pointerId, x: e.clientX, y: e.clientY, ox: p.x, oy: p.y, moved: false }) },
    onPointerMove: (e: React.PointerEvent) => { if (grab.id !== e.pointerId) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y; if (!grab.moved && Math.hypot(dx, dy) < 5) return; grab.moved = true; setLift(p.id); setMoved((m) => ({ ...m, [p.id]: { x: Math.round(grab.ox + dx / s.cam.z), y: Math.round(grab.oy + dy / s.cam.z) } })) },
    onPointerUp: () => { grab.id = -1; setLift('') }, onPointerCancel: () => { grab.id = -1; setLift('') },
    onClick: () => { if (grab.moved) grab.moved = false; else api.visit(p) },
  })
  const restart = (id: string) => { setReady((r) => ({ ...r, [id]: false })); setMounted((m) => ({ ...m, [id]: (m[id] ?? 0) + 1 })) }
  const total = bounds(all), jump = (e: React.PointerEvent) => { const r = map.current!.getBoundingClientRect(), k = Math.min(r.width / total.w, r.height / total.h); api.stop(); api.set({ ...s.cam, x: total.x + (e.clientX - r.left) / k, y: total.y + (e.clientY - r.top) / k }) }
  const now = all.find((p) => p.id === here) ?? all[0], tidy = Object.keys(moved).length > 0
  const bare = (e: React.PointerEvent) => e.button === 1 || (e.button === 0 && (s.space || !(e.target as Element).closest('.tile') || !!(e.target as Element).closest('.still') || (e.pointerType === 'touch' && !!(e.target as Element).closest('.name'))))

  return (
    <>
      <div ref={shell} className="shell" data-space={space || undefined}
        onPointerDown={(e) => { if (!bare(e)) return; const t = (e.target as Element).closest<HTMLElement>('.still,.name'); e.currentTarget.setPointerCapture(e.pointerId); if (s.fingers.size) delete e.currentTarget.dataset.tap; else if (t) e.currentTarget.dataset.tap = `${t.dataset.id},${e.clientX},${e.clientY}`; api.down(e.pointerId, e.clientX, e.clientY) }}
        onPointerMove={(e) => api.move(e.pointerId, e.clientX, e.clientY)}
        onPointerUp={(e) => { const [id, x, y] = (e.currentTarget.dataset.tap ?? '').split(','); delete e.currentTarget.dataset.tap; const tap = id && !s.space && Math.hypot(e.clientX - +x, e.clientY - +y) < 5; api.up(e.pointerId, !tap); if (tap) api.visit(s.all.find((p) => p.id === id)!) }}
        onPointerCancel={(e) => api.up(e.pointerId, false)}>
        <div ref={world} className="world">
          {all.map((p) => {
            const on = awake.includes(p.id) && ready[p.id]
            return (
              <section key={p.id} className="tile" aria-label={p.name} data-lift={lift === p.id || undefined} style={{ left: p.x, top: p.y, width: p.w, height: p.h, zIndex: lift === p.id ? 3 : moved[p.id] ? 2 : 1 }}>
                <header style={{ width: `calc(${p.w}px / var(--u))` }}>
                  <button className="name" data-id={p.id} {...label(p)}>{p.name}</button>
                  <span><button title="Start over" aria-label={`Start ${p.name} over`} onClick={() => restart(p.id)}><ArrowClockwise /></button><a title="Open on its own" aria-label={`Open ${p.name} on its own`} href={`/${p.page.replace('?lab', '')}`} target="_blank" rel="noreferrer"><ArrowSquareOut /></a></span>
                </header>
                <div className="pane" style={{ background: p.tint }}>
                  <img src={`/lab/${p.id}.webp`} alt="" draggable={false} decoding="async" />
                  {p.id in mounted && <iframe key={mounted[p.id]} src={`/${p.page}`} title={p.name} width={p.w} height={p.h} data-on={on || undefined} hidden={!awake.includes(p.id)} onLoad={(e) => adopt(p.id, e.currentTarget)} />}
                  {!on && <i className="still" data-id={p.id} />}
                </div>
              </section>
            )
          })}
        </div>
      </div>
      {hint && <p className="hint">Drag to move, pinch to zoom, click a piece to play with it. Arrow keys jump between them.</p>}
      <nav className="bar" aria-label="Canvas">
        <button className="here" aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu(!menu)}><img src={`/lab/${now.id}.webp`} alt="" />{now.name}</button>
        <hr />
        <button aria-label="Zoom out" title="Zoom out" onClick={() => api.zoom(1 / 1.35)}><Minus /></button>
        <button ref={pct} className="pct" title="Go to 100%" onClick={() => api.zoom(1, 1)} />
        <button aria-label="Zoom in" title="Zoom in" onClick={() => api.zoom(1.35)}><Plus /></button>
        <hr />
        <button aria-label="See everything" title="See everything" onClick={() => { api.nudge(); api.all() }}><CornersOut /></button>
        {tidy && <button aria-label="Put pieces back" title="Put pieces back" onClick={() => setMoved({})}><GridFour /></button>}
        {menu && <ul>{all.map((p) => <li key={p.id}><button aria-current={p.id === here || undefined} onClick={() => { api.nudge(); api.visit(p) }}><img src={`/lab/${p.id}.webp`} alt="" />{p.name}</button></li>)}</ul>}
      </nav>
      <div ref={map} className="map" aria-hidden="true" style={{ aspectRatio: `${total.w} / ${total.h}` }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); jump(e) }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) jump(e) }}>
        {all.map((p) => <b key={p.id} data-here={p.id === here || undefined} style={{ left: `${((p.x - total.x) / total.w) * 100}%`, top: `${((p.y - total.y) / total.h) * 100}%`, width: `${(p.w / total.w) * 100}%`, height: `${(p.h / total.h) * 100}%`, background: p.tint }} />)}
        <em ref={eye} />
      </div>
    </>
  )
}
