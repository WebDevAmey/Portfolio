import { useEffect, useRef } from 'react'
import { music } from './music'
import { pluck } from './sound'

type String = { x: number; h: number; k: number; bend: number; a: number; p: number; t: number; heat: number; held: boolean; side: number }
const GAP = 26, CLEAR = 148, REACH = 15
/** The empty sides of the page, strung like a harp. Draw the pointer across to pluck them. When the song plays, every beat runs outward through them. */
export function Strings() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!, root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), off = new AbortController(), o = { signal: off.signal }
    let all: String[] = [], n = 0, edge = 0, W = 0, H = 0, raf = 0, last = 0, born = 0, px = -1, py = -1, rest = '', hot = '', level = new Float32Array(1)
    const colours = () => { const c = getComputedStyle(root); rest = c.getPropertyValue('--string').trim(); hot = c.getPropertyValue('--silk').trim() }
    const size = () => {
      W = root.clientWidth; H = innerHeight; const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0)
      const c = document.querySelector('.col')!, r = c.getBoundingClientRect(), pad = parseFloat(getComputedStyle(c).paddingLeft), room = r.left + pad - CLEAR - 28; n = room < GAP * 2 ? 0 : Math.min(16, Math.floor(room / GAP) + 1); if (!n) { cv.width = cv.height = 1; all = []; return } level = new Float32Array(Math.max(1, n)); all = []; edge = Math.max(0, Math.ceil(r.left + pad - CLEAR + REACH + 20)); g.clearRect(0, 0, W, H)
      for (let k = 0; k < n; k++) for (const side of [-1, 1]) all.push({ x: Math.round(side < 0 ? r.left + pad - CLEAR - k * GAP : r.right - pad + CLEAR + k * GAP) + 0.5, h: H * (0.09 + 0.5 * Math.cos((k / Math.max(1, n)) * Math.PI * 0.5) ** 1.35), k, bend: 0, a: 0, p: 0.5, t: 0, heat: 0, held: false, side })
      wake()
    }
    const tick = (now: number) => {
      raf = 0; const dt = Math.min(0.06, last ? (now - last) / 1000 : 1 / 60); last = now; born ||= now; let busy = false
      const playing = music.state === 'playing' && !calm.matches; if (playing) { const b = music.beat(); for (let k = 0; k < n; k++) level[k] = Math.exp(-((b.at * (n + 4) - k - 1) ** 2) / 3) * (b.n % 4 ? 0.62 : 1) * (0.25 + 0.75 * music.loud); busy = true }
      g.clearRect(0, 0, edge, H); g.clearRect(W - edge, 0, edge, H); g.lineWidth = 1; g.lineCap = 'round'
      for (const s of all) {
        // The strings are drawn outward from the text when the page opens.
        const e = calm.matches ? 1 : Math.min(1, Math.max(0, (now - born - 300 - s.k * 45) / 900)), grow = 1 - (1 - e) ** 4; if (e < 1) busy = true; if (!grow) continue
        s.t += dt; s.a *= Math.exp(-dt * (playing ? 6 : 2.6)); s.heat *= Math.exp(-dt * (playing ? 5 : 1.9))
        if (playing) { const l = level[s.k]; s.a = Math.max(s.a, l * 13); s.heat = Math.max(s.heat, l) }
        if (s.held || s.a > 0.12 || s.heat > 0.01) busy = true; else s.a = s.heat = 0
        const top = (H - s.h * grow) / 2, y = top + s.h * grow, x = s.x + (s.held ? s.bend : s.a * Math.cos(s.t * (46 + s.k * 3.4))), c = top + (y - top) * (s.held ? s.p : 0.5 + (s.p - 0.5) * Math.min(1, s.a / 14))
        const line = () => { g.beginPath(); g.moveTo(s.x, top); if (s.held) { g.lineTo(x, c) ; g.lineTo(s.x, y) } else g.quadraticCurveTo(s.x + (x - s.x) * 2, c, s.x, y); g.stroke() }
        g.strokeStyle = rest; g.globalAlpha = 1; line(); if (s.heat > 0.01) { g.strokeStyle = hot; g.globalAlpha = Math.min(1, s.heat); line() }
      }
      g.globalAlpha = 1; if (busy) raf = requestAnimationFrame(tick); else last = 0
    }
    const wake = () => { raf ||= requestAnimationFrame(tick) }
    const free = (s: String) => { if (!s.held) return; s.held = false; s.a = Math.abs(s.bend) + 3; s.t = s.bend < 0 ? Math.PI / (46 + s.k * 3.4) : 0; s.heat = 1; pluck(1 - (s.k + 0.5) / n, Math.min(1, Math.abs(s.bend) / REACH)) }
    addEventListener('pointermove', (e) => {
      const x = e.clientX, y = e.clientY, was = px; px = x; py = y
      if (e.pointerType === 'touch' || calm.matches || was < 0 || !n) return
      const over = e.target instanceof Element && e.target.closest('.shelf, .stage, dialog')
      for (const s of all) {
        const top = (H - s.h) / 2, inside = !over && !root.dataset.wide && py > top + 4 && py < top + s.h - 4
        if (s.held) { s.bend = x - s.x; s.p = (py - top) / s.h; if (!inside || Math.abs(s.bend) > REACH) { s.bend = Math.max(-REACH, Math.min(REACH, s.bend)); free(s) } wake() }
        else if (inside && (was - s.x) * (x - s.x) <= 0 && was !== x) { s.held = true; s.p = (py - top) / s.h; s.bend = x - s.x; if (Math.abs(s.bend) > REACH) { s.bend = Math.sign(s.bend) * REACH; free(s) } wake() }
      }
    }, o)
    root.addEventListener('pointerleave', () => { px = -1; all.forEach(free); wake() }, o)
    addEventListener('resize', size, o); const quit = music.on(wake), seen = new MutationObserver(() => { colours(); wake() }); seen.observe(root, { attributeFilter: ['data-theme', 'data-silk', 'data-tone'] })
    colours(); size(); return () => { off.abort(); quit(); seen.disconnect(); cancelAnimationFrame(raf) }
  }, [])
  return <canvas ref={ref} className="strings" aria-hidden="true" />
}
