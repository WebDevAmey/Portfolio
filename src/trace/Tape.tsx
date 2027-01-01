import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref } from 'react'
import { calm } from '../money/parts'
import { LIMIT, type Pace } from './pace'
import type { Moment, Trip } from './trip'
import { A_DAY, CITIES, lerp, YARD } from './world'

const SPAN = 130, HEAD = 0.62, HUES = ['#c93a44', '#ff5a38', '#ff9a52', '#ffdcae'], RUST = '#ff5a38', BACK = '#16181b', FONT = "'Mona Sans Variable',system-ui,sans-serif"
export type Taped = { show: (s: Moment) => void }
type Props = { ref: Ref<Taped>; trip: Trip | null; pace: Pace; whole: boolean; locked: boolean; says: (km: number) => string; onSeek: (km: number) => void; onHold: (on: boolean) => void }
/** The road as a strip. Close up it is the speed, kilometre by kilometre, with every town that slows the truck. From afar it is the whole round. Drag either to move the truck. */
export function Tape({ ref, trip, pace, whole, locked, says, onSeek, onHold }: Props) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), m = useRef({ km: 0, z: 0, v: 0, raf: 0, last: 0, grab: null as null | { x: number; km: number }, W: 0, H: 0 }), p = useRef({ trip, pace, whole }), told = useRef(0); p.current = { trip, pace, whole }
  const draw = () => {
    const c = canvas.current!, { W, H, km, z } = m.current, { trip, pace } = p.current, D = Math.min(2, devicePixelRatio || 1); if (!W) return; const g = c.getContext('2d')!; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round'
    const text = (s: string, x: number, y: number, col: string, w = 540, a: CanvasTextAlign = 'center') => { g.font = `${w} 11px ${FONT}`; g.textAlign = a; g.fillStyle = col; g.fillText(s, x, y) }
    if (z < 0.98) {
      const a = 1 - Math.min(1, z * 1.8), from = km - SPAN * HEAD, X = (k: number) => ((k - from) / SPAN) * W, floor = H - 17, top = 22, Y = (v: number) => floor - (v / 92) * (floor - top), hx = X(km); g.globalAlpha = a
      g.strokeStyle = '#3d4247'; g.lineWidth = 1; g.beginPath(); for (let k = Math.max(0, Math.ceil(from / 5) * 5); k <= Math.min(pace.km, from + SPAN); k += 5) { const x = X(k); g.moveTo(x, floor + 3); g.lineTo(x, floor + (k % 25 ? 6 : 9)) } g.stroke()
      g.setLineDash([2, 4]); g.beginPath(); g.moveTo(0, Y(LIMIT)); g.lineTo(W - 20, Y(LIMIT)); g.strokeStyle = '#6b7278'; g.stroke(); g.setLineDash([]); text(String(LIMIT), W, Y(LIMIT) + 4, '#a3abb2', 540, 'right')
      const line = (a: number, b: number) => { g.beginPath(); a = Math.max(0, a); b = Math.min(pace.km, b); if (b < a) return; g.moveTo(X(a), Y(pace.speed(a))); for (let k = Math.ceil(a / 1.25) * 1.25; k < b; k += 1.25) g.lineTo(X(k), Y(pace.speed(k))); g.lineTo(X(b), Y(pace.speed(b))) }
      if (km > 0.5) { line(from, km); g.lineTo(hx, floor); g.lineTo(X(Math.max(0, from)), floor); const f = g.createLinearGradient(0, top, 0, floor); f.addColorStop(0, '#ff5a3840'); f.addColorStop(1, '#ff5a3800'); g.fillStyle = f; g.fill() }
      line(km, from + SPAN); g.strokeStyle = '#7b838a'; g.lineWidth = 1.75; g.setLineDash([1, 4.5]); g.stroke(); g.setLineDash([]); if (km > 0) { line(from, km); g.strokeStyle = RUST; g.lineWidth = 2.25; g.stroke() }
      for (const [name, k, i] of marks(trip)) { const x = X(k); if (x < -60 || x > W + 60) continue; const stop = i >= 0; g.strokeStyle = stop ? HUES[i % 4] : '#50565c'; g.lineWidth = stop ? 1.5 : 1; g.beginPath(); g.moveTo(x, 17); g.lineTo(x, floor); g.stroke(); g.font = `${stop ? 640 : 540} 11px ${FONT}`; const w = g.measureText(name).width / 2; if (x > -w && x < W + w) text(name, Math.max(w, Math.min(W - w, x)), 11, km >= k - 0.5 ? '#f3f1ec' : '#a3abb2', stop ? 640 : 540) }
      g.strokeStyle = '#f3f1ec'; g.lineWidth = 1; g.globalAlpha = a * 0.25; g.beginPath(); g.moveTo(hx, 17); g.lineTo(hx, floor); g.stroke(); g.globalAlpha = a; const y = Y(pace.speed(km)); g.fillStyle = BACK; g.beginPath(); g.arc(hx, y, 6.5, 0, 7); g.fill(); g.fillStyle = RUST; g.beginPath(); g.arc(hx, y, 4.25, 0, 7); g.fill()
      g.globalAlpha = a; g.fillStyle = '#f3f1ec'
    }
    if (z > 0.02) {
      const a = Math.max(0, z * 1.8 - 0.8), pad = 10, X = (k: number) => pad + (k / pace.km) * (W - pad * 2), y = H * 0.5, grow = lerp(0.9, 1, z), hx = X(km); g.globalAlpha = a; g.save(); g.translate(hx, 0); g.scale(grow, 1); g.translate(-hx, 0)
      g.lineWidth = 5; g.strokeStyle = '#f3f1ec'; g.beginPath(); g.moveTo(X(0), y); g.lineTo(X(pace.km), y); g.stroke(); if (km > 1) { g.strokeStyle = RUST; g.beginPath(); g.moveTo(X(0), y); g.lineTo(hx, y); g.stroke() }
      g.fillStyle = BACK; for (const [, k, i] of marks(trip)) if (i < 0) { g.beginPath(); g.arc(X(k), y, 1.4, 0, 7); g.fill() }
      let end = -99; for (let d = 0; d * A_DAY < pace.km; d++) { const x = X(d * A_DAY); g.strokeStyle = '#50565c'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, H - 24); g.lineTo(x, H - 19); g.stroke(); const mid = X(Math.min(pace.km, (d + 0.5) * A_DAY)); if (mid - end > 15 && X(Math.min(pace.km, (d + 1) * A_DAY)) - x > 12) { text(String(d + 1), mid, H - 9, km >= d * A_DAY && km < (d + 1) * A_DAY ? '#f3f1ec' : '#a3abb2', km >= d * A_DAY && km < (d + 1) * A_DAY ? 680 : 480); end = mid } }
      for (const [, k, i] of marks(trip)) if (i >= 0 && i < 4) { const x = X(k); g.fillStyle = BACK; g.beginPath(); g.arc(x, y, 10.5, 0, 7); g.fill(); g.fillStyle = HUES[i]; g.beginPath(); g.arc(x, y, 8.5, 0, 7); g.fill(); g.font = `700 10px ${FONT}`; g.textAlign = 'center'; g.fillStyle = i ? '#1d0a06' : '#fff'; if (km >= k - 0.5) { g.strokeStyle = g.fillStyle; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x - 3.2, y + 0.2); g.lineTo(x - 0.9, y + 2.5); g.lineTo(x + 3.4, y - 2.4); g.stroke() } else g.fillText(String(i + 1), x, y + 3.6) }
      g.restore(); g.globalAlpha = a; g.fillStyle = BACK; g.shadowColor = '#0008'; g.shadowBlur = 6 * D; g.shadowOffsetY = 1.5 * D; g.beginPath(); g.arc(hx, y, 7, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = RUST; g.beginPath(); g.arc(hx, y, 4, 0, 7); g.fill()
    } g.globalAlpha = 1
  }
  const turn = () => { const s = m.current; if (s.raf) return; s.last = performance.now(); const go = (t: number) => { const h = Math.min(0.03, (t - s.last) / 1000), to = p.current.whole ? 1 : 0; s.last = t; s.v += (170 * (to - s.z) - 26 * s.v) * h; s.z += s.v * h; if (calm() || Math.abs(to - s.z) + Math.abs(s.v) < 0.002) { s.z = to; s.v = 0; s.raf = 0 } else s.raf = requestAnimationFrame(go); draw() }; s.raf = requestAnimationFrame(go) }
  useImperativeHandle(ref, () => ({ show: (s) => { m.current.km = s.km; const k = Math.round(s.km / 25) * 25; if (k !== told.current && box.current) { told.current = k; box.current.setAttribute('aria-valuenow', String(k)); box.current.setAttribute('aria-valuetext', says(s.km)) } draw() } }))
  useLayoutEffect(() => { const fit = () => { const b = box.current!, D = Math.min(2, devicePixelRatio || 1), s = m.current; s.W = b.clientWidth; s.H = b.clientHeight; canvas.current!.width = s.W * D; canvas.current!.height = s.H * D; draw() }; fit(); const o = new ResizeObserver(fit); o.observe(box.current!); void document.fonts?.ready.then(draw); return () => { o.disconnect(); cancelAnimationFrame(m.current.raf) } }, []) // eslint-disable-line
  useEffect(turn, [whole]); useEffect(draw, [trip, pace]) // eslint-disable-line
  const seek = (km: number) => onSeek(Math.max(0, Math.min(pace.km, km)))
  const end = () => { if (!m.current.grab) return; m.current.grab = null; delete box.current!.dataset.held; onHold(false) }
  return (
    <div ref={box} className="tape" role="slider" tabIndex={locked ? -1 : 0} aria-label={whole ? 'Where the truck is on the whole round' : 'Speed along the road'} aria-valuemin={0} aria-valuemax={Math.round(pace.km)} aria-valuenow={0} aria-valuetext={says(0)} aria-disabled={locked}
      onPointerDown={(e) => { if (locked || !e.isPrimary || e.button) return; const s = m.current; e.currentTarget.setPointerCapture(e.pointerId); s.grab = { x: e.clientX, km: s.km }; box.current!.dataset.held = ''; onHold(true); if (whole) { const r = box.current!.getBoundingClientRect(), k = ((e.clientX - r.left - 10) / (s.W - 20)) * pace.km; if (Math.abs(k - s.km) > (14 / s.W) * pace.km) { s.grab.km = k; seek(k) } } }}
      onPointerMove={(e) => { const s = m.current; if (!s.grab) return; const d = e.clientX - s.grab.x; seek(whole ? s.grab.km + (d / (s.W - 20)) * pace.km : s.grab.km - (d / s.W) * SPAN) }} onPointerUp={end} onPointerCancel={end}
      onKeyDown={(e) => { const s = m.current, to = { ArrowRight: s.km + 25, ArrowUp: s.km + 25, ArrowLeft: s.km - 25, ArrowDown: s.km - 25, PageUp: s.km + 250, PageDown: s.km - 250, Home: 0, End: pace.km }[e.key]; if (to === undefined || locked) return; e.preventDefault(); seek(to) }}><canvas ref={canvas} aria-hidden="true" /></div>)
}
/** Name, kilometre and stop number of everything along the way. Towns that are only driven through count as -1. */
const marks = (trip: Trip | null): [string, number, number][] => (trip ? [[CITIES[YARD].name, 0, 4], ...trip.passes.map((p): [string, number, number] => [CITIES[p.city].name, p.km, -1]), ...trip.legs.slice(1).map((l, i): [string, number, number] => [CITIES[trip.cities[i]].name, l.km, i]), [CITIES[YARD].name, trip.km, 4]] : [])
