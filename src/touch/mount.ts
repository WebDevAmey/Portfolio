import { draw, free, skin, write } from './gl'
import { CH, CW, HX, HY, Spring, clamp, ease, type Kind, type State } from './types'
/** Sharpness limit; `?px=6` raises it for close-up recordings. */
const MAX = Number(new URLSearchParams(location.search).get('px')) || 2.5
/** Runs one button: pointer in, physics, picture out. It only draws while something moves. */
export function mount(btn: HTMLButtonElement, canvas: HTMLCanvasElement, k: Kind, told: (text: string) => void) {
  const sk = skin(k); if (!sk) return () => {}
  const quiet = matchMedia('(prefers-reduced-motion: reduce)'), live = k.make(), press = new Spring(0, 900, 42), [gn, gm] = k.grid ?? [1, 1]
  let from = 0, to = 0, fx = 0, fy = 0, front = 900, raf = 0, last = 0, timer = 0, id = -1, still = 0, seen = true
  const s = {
    t: 0, x: 0, y: 0, hover: 0, press: 0, down: false, over: false, on: false, calm: quiet.matches, a: new Float32Array(32), field: new Float32Array(gn * gm * 4),
    set(v: boolean, x = s.x, y = s.y) {
      clearTimeout(timer); if (v === s.on) return
      from = s.on ? 1 : 0; to = v ? 1 : 0; fx = x; fy = y; front = 0; s.on = v; told(v ? k.done : k.label); live.changed?.(s); wake()
      if (v && k.back) timer = window.setTimeout(() => s.set(false, 0, 0), k.back)
    },
  } as State
  Object.assign(s, { write: (done: string, mid?: string) => write(k, sk, done, mid), tell: told })
  const frame = (now: number) => {
    const dt = clamp((now - last) / 1000, .001, 1 / 30); last = now; s.t += dt
    s.hover = ease(s.hover, s.over || s.down ? 1 : 0, 9, dt); let busy = press.to(s.down ? 1 : 0, dt); s.press = press.x
    if (front < 320) { front += (s.calm ? 1800 : 260 + front * 2.6) * dt; busy = true }
    busy = (live.step?.(s, dt) ?? false) || busy || Math.abs(s.hover - (s.over || s.down ? 1 : 0)) > .004
    paint(); still = busy ? 0 : still + 1; raf = still < 3 && seen ? requestAnimationFrame(frame) : 0
  }
  const paint = () => draw(k, sk, { p: [s.x, s.y, s.hover, s.press], s: [fx, fy, front < 320 ? front : 900, 0], o: [from, to], t: s.t, a: s.a, field: s.field }, canvas)
  function wake() { still = 0; if (!raf && seen) { last = performance.now() - 8; raf = requestAnimationFrame(frame) } }
  const spot = (e: PointerEvent) => { const r = btn.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * HX * 2 - HX, (e.clientY - r.top) / r.height * HY * 2 - HY] }
  const inside = () => Math.abs(s.x) < HX + 6 && Math.abs(s.y) < HY + 6
  const on = {
    pointerenter(e: PointerEvent) { if (e.pointerType === 'touch') return; [s.x, s.y] = spot(e); s.over = true; wake() },
    pointerleave() { s.over = false; wake() },
    pointermove(e: PointerEvent) {
      if (id >= 0 && e.pointerId !== id) return
      const [x, y] = spot(e), dx = x - s.x, dy = y - s.y; s.x = x; s.y = y; if (s.down || s.over) { live.move?.(s, dx, dy); wake() }
    },
    pointerdown(e: PointerEvent) { if (e.button || id >= 0) return; id = e.pointerId; try { btn.setPointerCapture(id) } catch { /* already gone */ } [s.x, s.y] = spot(e); s.down = true; live.down?.(s); wake() },
    pointerup(e: PointerEvent) { if (e.pointerId !== id) return; id = -1; [s.x, s.y] = spot(e); s.down = false; const i = inside(); if (e.pointerType === 'touch' || !i) s.over = false; up(i); wake() },
    pointercancel(e: PointerEvent) { if (e.pointerId !== id) return; id = -1; s.down = s.over = false; up(false); wake() },
    click(e: MouseEvent) { if (e.detail) return; s.x = s.y = 0; if (live.key) live.key(s); else { live.down?.(s); up(true) } press.v += s.calm ? 0 : 16; wake() },
  }
  function up(i: boolean) { if (live.up) live.up(s, i); else if (i) s.set(!s.on) }
  const calm = () => { s.calm = quiet.matches; wake() }
  for (const [n, f] of Object.entries(on)) btn.addEventListener(n, f as EventListener)
  quiet.addEventListener('change', calm)
  const size = () => { const z = clamp(MAX > 2.5 ? MAX : devicePixelRatio, 1, MAX) * canvas.clientWidth / CW; const w = Math.round(CW * z), h = Math.round(CH * z); if (w && canvas.width !== w) { canvas.width = w; canvas.height = h; live.step?.(s, 1 / 120); paint() } }
  const ro = new ResizeObserver(size); ro.observe(canvas); size()
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake() }, { rootMargin: '48px' }); io.observe(btn)
  return () => { cancelAnimationFrame(raf); io.disconnect(); clearTimeout(timer); ro.disconnect(); quiet.removeEventListener('change', calm); for (const [n, f] of Object.entries(on)) btn.removeEventListener(n, f as EventListener); free(sk) }
}
