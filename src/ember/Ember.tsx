import { useEffect, useRef, useState } from 'react'
import { BANG, clamp, drums, nova, spring, step, throwTo } from './motion'
import { sounds } from './sound'
import { narrow, PCT, renderer, wide } from './render'

type Props = { label: string; /** Length of the session. */ minutes: number; /** Percent to begin at. */ start?: number; /** Playback speed; 1 is real time. */ rate?: number; onChange?: (percent: number) => void; onDone?: () => void; /** Plays the finale's sound, once the person has touched the page. */ sound?: boolean }

/** A progress bar made of light in a glass tube. It runs by itself; drag, flick or tap the tube to move it. */
export function Ember({ label, minutes, start = 0, rate = 1, onChange, onDone, sound = true }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), tube = useRef<HTMLDivElement>(null), keyEl = useRef<HTMLButtonElement>(null)
  const [playing, setPlaying] = useState(true), [whole, setWhole] = useState(start), [plain, setPlain] = useState(false)
  const cb = useRef({ onChange, onDone }); cb.current = { onChange, onDone }
  const s = useRef({ value: start, playing: true, held: false, handV: 0, press: false, hover: false, kick: 0 }).current
  const play = (on: boolean) => { if (on && s.value >= 100) s.value = 0; s.playing = on; setPlaying(on) }

  useEffect(() => {
    const cv = canvas.current!, r = renderer(cv); setPlain(!r); if (!r) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    const shown = spring(0), slosh = spring(), power = spring(0), icon = spring(0), press = spring(), hover = spring(), lx = spring(), ly = spring()
    const big = [spring(), spring(), spring()], here = [spring(1), spring(), spring()], small = [spring(minutes), spring(Math.floor(minutes / 10))], here2 = spring(1)
    const gate = spring(), cloud = spring(start >= 100 ? 1 : 0), kick = spring()
    let fin = -1, l = wide, dpr = 1, S = 1, adv = 0.8, pitch = 3, flow = 0, lastV = 0, last = 0, raf = 0, time = 0, saidWhole = -1, doneSaid = start >= 100, beat = 0.016, was = 0, settled = false, nextLook = 2, cap = 2, aim = [0, 0], live = true
    const A = new Float32Array(r.count * 4), B = new Float32Array(r.count * 3)
    const size = () => {
      const w = innerWidth, h = innerHeight; l = w < 640 ? narrow : wide
      const k = Math.min(1.6, l === narrow ? (w - 32) / l.w : (w * 0.74) / l.w, (h * 0.72) / l.h)
      dpr = Math.min(cap, devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); S = k * dpr
      const mx = Math.round(cv.width / 2), my = Math.round(cv.height * 0.49)
      pitch = Math.max(3, Math.round((l === narrow ? 2.5 : 2.9) * S)) / S  // whole device pixels, so the grid never shimmers
      adv = r.type(l, S)
      const left = mx / dpr - (l.w * k) / 2, top = my / dpr - (l.h * k) / 2, [x0, x1, y, rad] = l.tube, [kx, ky, kr] = l.key
      Object.assign(tube.current!.style, { left: `${left + x0 * k}px`, top: `${top + (y - rad) * k}px`, width: `${(x1 - x0) * k}px`, height: `${rad * 2 * k}px` })
      Object.assign(keyEl.current!.style, { left: `${left + (kx - kr) * k}px`, top: `${top + (ky - kr) * k}px`, width: `${kr * 2 * k}px`, height: `${kr * 2 * k}px` })
      const hx = l.w / 2, hy = l.h / 2
      r.set('res', cv.width, cv.height); r.set('mid', mx, my); r.set('S', S); r.set('box', hx, hy); r.set('tube', x0 - hx, x1 - hx, y - hy, rad); r.set('key', kx - hx, ky - hy, kr); r.set('pitch', pitch); r.set('adv', adv)
    }
    const put = (i: number, x: number, y: number, c: number, a: number, pos: number, vel: number, pct = 0) => { A.set([x - l.w / 2, y - l.h / 2, c, a], i * 4); B.set([pos, vel, pct], i * 3) }
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; time += dt
      // On a weak GPU, draw fewer pixels. If that does not help, the display itself is slow (low power mode), so go back to sharp.
      beat += (dt - beat) * 0.05
      if (!settled && time > nextLook) {
        nextLook = time + 1.2
        if (was && beat > was * 0.85) { cap = 2; settled = true; size() } else if (beat > 0.022 && cap > 1) { was = beat; cap -= 0.5; size() } else was = 0
      }
      const still = calm.matches
      if (s.playing && !s.held && s.value < 100) s.value = clamp(s.value + (dt * rate * 100) / (minutes * 60))
      if (s.held) { shown.v += (s.handV - shown.v) * Math.min(1, dt * 30); shown.x = s.value; s.handV *= Math.exp(-dt * 14) }
      else { if (s.kick) { shown.v = s.kick; s.kick = 0 } step(shown, s.value, still ? 60 : 10, 1, dt); if (shown.x > 100 || shown.x < 0) { shown.x = clamp(shown.x); shown.v *= -0.12 } }
      if (s.value >= 100 && shown.x > 99.4) { if (!doneSaid) { doneSaid = true; if (!still) { fin = 0; gate.x = 1; gate.v = 0; if (sound) sounds.nova() } cb.current.onDone?.(); if (s.playing) { s.playing = false; setPlaying(false) } } } else if (s.value < 99.5) { if (doneSaid) sounds.hush(); doneSaid = false }
      // finale; leaving 100 at any point folds it away smoothly
      const was2 = fin; if (fin >= 0) { fin += dt; if (was2 < BANG && fin >= BANG && doneSaid) kick.v = -0.75 }
      step(gate, doneSaid ? 1 : 0, 14, 1, dt); if (fin > 6 || (!doneSaid && gate.x < 0.01)) fin = -1
      const nv = nova(fin); step(cloud, doneSaid && (fin < 0 || nv.age >= 0) ? 1 : 0, 2.6, 1, dt); step(kick, nv.age < 0 ? nv.fall * 0.022 : 0, 15, 0.42, dt)
      const [x0, x1] = l.tube, a = x0 + 18, b = x1 - 18, ends = clamp(shown.x) / 100, vel = (shown.v / 100) * (b - a)
      step(slosh, clamp(-(vel - lastV) * 0.02 - vel * 0.0006, -0.9, 0.9), 13, 0.28, dt); lastV = vel
      const lit = s.playing || s.held || shown.x > 99.9 ? 1 : 0.42
      step(power, lit, 7, 1, dt); step(icon, s.playing ? 0 : 1, 22, 0.8, dt); step(press, s.press ? 1 : 0, 38, 0.75, dt); step(hover, s.hover ? 1 : 0, 16, 1, dt)
      step(lx, still ? 0 : aim[0], 4, 1, dt); step(ly, still ? 0 : aim[1], 4, 1, dt)
      if (!still) flow += dt * (s.playing && s.value < 100 ? 0.32 : shown.x > 99.9 ? 0.16 : 0.035) + (shown.v * dt) / 32
      // numbers
      const read = Math.abs(s.value - shown.x) < 0.6 ? s.value : clamp(shown.x), n = Math.floor(read + 0.001), t = drums(n, 3), wq = still ? 200 : 17, z = still ? 1 : 0.84
      t.forEach((to, i) => { step(big[i], to, wq, z, dt); step(here[i], i === 0 || to > 0 ? 1 : 0, still ? 200 : 13, 1, dt) })
      const left = Math.ceil(minutes * (1 - read / 100) - 1e-3), t2 = drums(left, 2)
      t2.forEach((to, i) => step(small[i], to, wq, z, dt)); step(here2, t2[1] > 0 ? 1 : 0, still ? 200 : 13, 1, dt)
      const [bx, by, bc] = l.big, w = adv * bc; let x = bx + w / 2 - bc * 0.06
      for (const i of [2, 1, 0]) { put(i, x - (1 - here[i].x) * w * 0.5, by, bc, sat(here[i].x), big[i].x, big[i].v); x += w * here[i].x }
      { const pc = (bc * 0.54) / PCT; put(3, x - w * 0.5 + bc * 0.34, by + bc / 2 - pc / 2, pc, 1, 0, 0, 1) }
      const [sx, sy, sc] = l.small, w2 = adv * sc
      put(4, sx + w2 * 1.5 - sc * 0.06, sy, sc, 1, small[0].x, small[0].v); put(5, sx + w2 / 2 - sc * 0.06, sy, sc, sat(here2.x), small[1].x, small[1].v)
      r.glyphs(A, B)
      r.set('time', still ? 0 : time); r.set('flow', flow); r.set('hover', hover.x); r.set('lamp', lx.x, ly.x)
      r.set('fill', a + (b - a) * ends - l.w / 2 - (1 - Math.min(1, ends * 40)) * 24, vel, slosh.x, ends); r.set('st', power.x, 0, press.x, icon.x); r.set('nv', nv.fall * gate.x, nv.age, sat(cloud.x), sat(gate.x)); r.set('kick', kick.x)
      r.draw()
      if (n !== saidWhole) { saidWhole = n; setWhole(n); cb.current.onChange?.(n) }
    }
    const move = (e: PointerEvent) => { aim = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1] }
    size(); raf = requestAnimationFrame(frame)
    document.fonts.load("600 100px 'Mona Sans Variable'").then(() => live && size())
    addEventListener('resize', size); addEventListener('pointermove', move)
    return () => { live = false; cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', move) }
  }, [minutes, rate, sound])

  // Drag: 1:1 while held, thrown on release. A press that never moves is a tap and glides there.
  const hand = useRef({ x: 0, from: 0, w: 1, moved: false, px: 0, pt: 0, v: 0 }).current
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button) return; sounds.wake(); e.currentTarget.setPointerCapture(e.pointerId)
    const b = e.currentTarget.getBoundingClientRect(), k = b.width / (innerWidth < 640 ? 312 : 600)
    Object.assign(hand, { x: e.clientX, from: s.value, w: b.width - 36 * k, moved: false, px: e.clientX, pt: performance.now(), v: 0 }); e.currentTarget.dataset.held = ''
  }
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    if (!hand.moved) { if (Math.abs(e.clientX - hand.x) < 4) return; hand.moved = true; hand.x = e.clientX; hand.from = s.value; s.held = true }
    s.value = clamp(hand.from + ((e.clientX - hand.x) / hand.w) * 100)
    const t = performance.now(), dt = Math.max(1, t - hand.pt), v = (((e.clientX - hand.px) / hand.w) * 100000) / dt
    hand.v += (v - hand.v) * Math.min(1, dt / 24); s.handV = hand.v; hand.px = e.clientX; hand.pt = t
  }
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget; if (!('held' in el.dataset)) return; delete el.dataset.held
    if (hand.moved) { const v = performance.now() - hand.pt > 70 ? 0 : hand.v; s.held = false; s.value = throwTo(s.value, v); s.kick = v }
    else if (e.type === 'pointerup') { const b = el.getBoundingClientRect(); s.value = clamp(((e.clientX - b.left - (b.width - hand.w) / 2) / hand.w) * 100) }
  }
  const keys = (e: React.KeyboardEvent) => {
    sounds.wake()
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -100, End: 100 }[e.key]
    if (by) { s.value = clamp((Math.abs(by) < 100 ? Math.round(s.value) : s.value) + by * (e.shiftKey && Math.abs(by) === 1 ? 10 : 1)); e.preventDefault() } else if (e.key === ' ') { play(!s.playing); e.preventDefault() }
  }
  const mins = Math.ceil(minutes * (1 - whole / 100))
  return (
    <main className="ember">
      <canvas ref={canvas} aria-hidden="true" hidden={plain} />
      {plain && <p className="ember-plain">{whole}%, {mins} min left</p>}
      <div ref={tube} className="ember-tube" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={whole} aria-valuetext={`${whole}%, ${mins} minutes left`}
        onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} />
      <button ref={keyEl} className="ember-key" aria-label={playing ? 'Pause' : whole >= 100 ? 'Start again' : 'Resume'} onClick={() => { sounds.wake(); play(!s.playing) }}
        onPointerDown={() => { s.press = true }} onPointerUp={() => { s.press = false }} onPointerCancel={() => { s.press = false }} onPointerEnter={() => { s.hover = true }} onPointerLeave={() => { s.hover = s.press = false }} />
    </main>
  )
}
const sat = (x: number) => clamp(x, 0, 1)
