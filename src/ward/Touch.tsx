import { useEffect, useRef, useState } from 'react'
import { MATCH, marks, N, next, prev, sides, TALL, under, X, Y } from './finger'
import { useGuard } from './guard'
import { blend, buzz, calm, Card, clamp, css, Live, mix, rgb, SAFE, silent, smooth, snd, spot, Spring, Swap, useAfter, useCanvas, WHITE } from './kit'

const NEED = .9, THICK = .0205, PALE = rgb('#a9b4ff'), DOT = rgb('#b3bacb'), REACH = .27, STEP = 9
type Held = { x: number; y: number; r: Spring }
/** Setting up Touch ID. The print waits as rows of beads. Where the finger lands, every ridge draws itself outwards along its own curve.
 *  When enough is read, the picture is thrown away: only the points where ridges end or fork are kept, joined into a map. That map is what the next press is compared with. */
export function Touch() {
  const done = useGuard((s) => s.finger), setDone = useGuard((s) => s.setFinger), [share, setShare] = useState(done ? 1 : 0), [down, setDown] = useState(false), [say, setSay] = useState(''), after = useAfter()
  const q = useRef({
    held: null as Held | null, /** when each bead lights up */ due: new Float32Array(N).fill(done ? 0 : 1e9), lv: new Float32Array(N).fill(done ? 1 : 0), sp: new Float32Array(N), n: 0, clock: 1, last: 0,
    sink: new Spring(0, 420, 22), px: .5, py: TALL / 2, hx: .5, hy: .6, feel: new Spring(0, 170, 22), wave: 9, map: new Spring(done ? 1 : 0, 26, 9.6), pops: marks.map(() => new Spring(done ? 1 : 0, 330, 17)), ask: new Spring(0, 190, 22), asked: false,
  }).current
  const [canvas, wake] = useCanvas((g, w, h, dt) => {
    q.clock += dt; const now = q.clock, fin = useGuard.getState().finger, k = w; let on = !!q.held || q.wave < 1.6
    if (q.held) {
      const f = q.held; if (!fin) f.r.to = Math.min(.36, f.r.to + dt * .26); f.r.step(dt)
      if (!fin) {
        // each ridge starts where it is nearest to the finger, and is followed both ways from there
        const r = f.r.x, far = (i: number) => Math.hypot(X[i] - f.x, Y[i] - f.y)
        for (let i = 0; i < N; i++) { if (q.due[i] < 1e8) continue; const d = far(i); if (d > r) continue; if ((prev[i] < 0 || far(prev[i]) >= d) && (next[i] < 0 || far(next[i]) >= d)) q.due[i] = now + d * .22 }
        for (let i = 0; i < N; i++) if (prev[i] >= 0 && q.due[prev[i]] + .013 < q.due[i] && far(i) < r) q.due[i] = q.due[prev[i]] + .013
        for (let i = N - 1; i >= 0; i--) if (next[i] >= 0 && q.due[next[i]] + .013 < q.due[i] && far(i) < r) q.due[i] = q.due[next[i]] + .013
      }
    }
    let lit = 0
    for (let i = 0; i < N; i++) { const to = q.due[i] <= now ? 1 : 0; lit += to; if (q.lv[i] === to && !q.sp[i]) { if (!to && q.due[i] < 1e8) on = true; continue } if (calm()) { q.lv[i] = to; q.sp[i] = 0; continue } on = true; for (let s = 0; s < 2; s++) { q.sp[i] += ((to - q.lv[i]) * 420 - q.sp[i] * 27) * dt / 2; q.lv[i] += q.sp[i] * dt / 2 } if (Math.abs(to - q.lv[i]) < .004 && Math.abs(q.sp[i]) < .05) { q.lv[i] = to; q.sp[i] = 0 } }
    if (!fin && lit !== q.n) { q.n = lit; const s = Math.min(1, lit / N / NEED); setShare(s); if (now - q.last > .07 && !silent() && q.held) { q.last = now; snd.tick(.7 + s * .9) } if (s >= 1) finish() }
    for (const s of [q.sink, q.feel, q.map, q.ask]) if (s.step(dt)) on = true; q.wave += dt
    marks.forEach((m, i) => { const s = q.pops[i]; s.to = q.lv[m.at] > .5 ? 1 : 0; if (s.step(dt)) on = true })

    // where every bead is: pushed out a little by the finger pressing on it
    const push = q.sink.x * .02, at = (x: number, y: number) => { const dx = x - q.px, dy = y - q.py, e = push * Math.exp(-(dx * dx + dy * dy) / .035); return [(x + dx * e * 4) * k, (y + dy * e * 4) * k] as const }
    const m = clamp(q.map.x), beads = new Path2D(), soft = new Path2D(), lines: Path2D[] = Array.from({ length: STEP + 1 }, () => new Path2D()), glow: Path2D[] = Array.from({ length: 5 }, () => new Path2D())
    const ring = q.held && !fin ? q.held.r.x : q.wave * 1.25, ringOn = q.held && !fin ? .8 : clamp(1.15 - q.wave), cx = q.held && !fin ? q.held.x : q.px, cy = q.held && !fin ? q.held.y : q.py
    let ax = 0, ay = 0
    for (let i = 0; i < N; i++) {
      const [x, y] = at(X[i], Y[i]), l = q.lv[i], hd = Math.hypot(X[i] - q.hx, Y[i] - q.hy), near = q.feel.x * Math.exp(-hd * hd / .012), told = q.ask.x * (1 - smooth(REACH * .75, REACH, Math.hypot(X[i] - q.px, Y[i] - q.py)))
      // unread it is a bead, read it is part of a line, and once the map is made it is a faint bead again
      const width = l * mix(1, told, m) * (1 + q.sink.x * .16 * Math.exp(-((X[i] - q.px) ** 2 + (Y[i] - q.py) ** 2) / .03)), bead = k * (.0056 + near * .004) * (1 - clamp(l)), rest = k * .0036 * clamp(l) * m
      if (bead > .15) { beads.moveTo(x + bead, y); beads.arc(x, y, bead, 0, 7) } if (rest > .15) { soft.moveTo(x + rest, y); soft.arc(x, y, rest, 0, 7) }
      if (prev[i] >= 0 && width > .06) {
        const b = Math.min(STEP, Math.round(width * (STEP - 1))); if (b > 0) { lines[b].moveTo(ax, ay); lines[b].lineTo(x, y) }
        const fresh = l < .96 || q.due[i] > now - .1 ? .9 : 0, shine = Math.max(fresh, ringOn * Math.max(0, 1 - Math.abs(Math.hypot(X[i] - cx, Y[i] - cy) - ring) / .075)), c = Math.round(shine * 4); if (c > 0) { glow[c].moveTo(ax, ay); glow[c].lineTo(x, y) }
      } else if (prev[i] < 0 && width > .3) { lines[Math.min(STEP, Math.round(width * (STEP - 1)))].moveTo(x, y); lines[Math.min(STEP, Math.round(width * (STEP - 1)))].lineTo(x + .01, y) }
      ax = x; ay = y
    }
    g.lineCap = g.lineJoin = 'round'; g.fillStyle = css(DOT); g.fill(beads); g.fillStyle = css(PALE, .75); g.fill(soft); g.strokeStyle = css(blend(SAFE, PALE, m * .35))
    lines.forEach((p, b) => { if (!b) return; g.lineWidth = k * THICK * b / (STEP - 1); g.stroke(p) })
    glow.forEach((p, b) => { if (!b) return; g.strokeStyle = css(blend(SAFE, PALE, b / 4)); g.lineWidth = k * THICK * .62 * (b / 4 + .3); g.globalAlpha = 1 - m * .6; g.stroke(p); g.globalAlpha = 1 })
    // the map: sides grow from the middle of the print outwards
    if (m > .02) { g.lineWidth = Math.max(1, k * .0058); g.strokeStyle = css(SAFE, .5); g.beginPath(); for (const [a, b] of sides) { const A = marks[a], B = marks[b], da = Math.hypot(A.x - .5, A.y - .6), db = Math.hypot(B.x - .5, B.y - .6), [f, t] = da < db ? [A, B] : [B, A], u = smooth(0, 1, (m * 1.5 - Math.min(da, db) * .9) * 1.6); if (u <= 0) continue; const [x0, y0] = at(f.x, f.y), [x1, y1] = at(t.x, t.y); g.moveTo(x0, y0); g.lineTo(mix(x0, x1, u), mix(y0, y1, u)) } g.stroke() }
    marks.forEach((o, i) => {
      const p = Math.max(0, q.pops[i].x); if (p < .02) return; const [x, y] = at(o.x, o.y), told = clamp(q.ask.x) * (Math.hypot(o.x - q.px, o.y - q.py) < REACH ? 1 : 0), r = k * mix(.0145, .0175, m) * p * (1 + told * .4)
      g.fillStyle = css(blend(WHITE, SAFE, told)); g.strokeStyle = css(SAFE); g.lineWidth = k * .0085; g.beginPath()
      if (o.fork) { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath() } else g.arc(x, y, r, 0, 7); g.fill(); g.stroke()
    })
    return on
  })
  const finish = () => { const c = q.clock; if (q.held) { q.px = q.held.x; q.py = q.held.y } q.held = null; q.sink.to = 0; q.wave = 0; for (let i = 0; i < N; i++) if (q.due[i] > 1e8) q.due[i] = c + Math.hypot(X[i] - q.px, Y[i] - q.py) * .4; setDown(false); setDone(true); setShare(1); snd.good(); buzz([10, 40, 20]); after(calm() ? 0 : 1050, () => { if (useGuard.getState().finger) { q.map.to = 1; snd.hum(); wake() } }) }
  const press = (x: number, y: number) => {
    q.px = q.hx = x; q.py = q.hy = y; q.sink.to = 1; q.feel.to = 1; setDown(true); snd.thock(); buzz(10)
    if (useGuard.getState().finger) {
      if (q.map.to < 1) { wake(); return } q.ask.to = 1; q.asked = true; setSay('Comparing')
      after(calm() ? 60 : 380, () => { const n = under(x, y, REACH); if (n >= MATCH) { q.wave = 0; setSay(`${n} points match`); snd.good(); buzz([8, 30, 14]) } else { setSay('Cover more of it'); snd.bad(); buzz([14, 50, 14]) } wake() })
    } else { q.held = { x, y, r: new Spring(.04, 200, 24) }; q.held.r.to = .17 } wake()
  }
  const lift = () => { q.held = null; q.sink.to = 0; q.feel.to = 0; if (down) snd.tick(.6); setDown(false); if (q.asked) { q.asked = false; after(520, () => { if (!q.asked) { q.ask.to = 0; wake() } }); after(2400, () => { if (!q.asked) setSay('') }) } wake() }
  const wipe = () => { snd.down(); setDone(false); setShare(0); setSay(''); q.n = 0; q.wave = 9; q.map.to = 0; q.ask.to = 0; q.due.fill(1e9); wake() }
  useEffect(() => { wake() }, [wake])
  /** From the keyboard each press lands on the biggest part still missing. */
  const spotLeft = () => { let best = [.5, .62], most = -1; for (const p of [[.5, .6], [.25, .95], [.75, .95], [.28, .32], [.74, .32], [.5, 1.15], [.18, .65], [.82, .65], [.5, .2]]) { let n = 0; for (let i = 0; i < N; i++) if (q.due[i] > 1e8 && Math.hypot(X[i] - p[0], Y[i] - p[1]) < .3) n++; if (n > most) { most = n; best = p } } return best }
  const pct = Math.round(share * 100)
  return (
    <Card name="touch" title="Touch ID" meta={done ? <button type="button" className="link" onClick={wipe}>Remove</button> : 'This Mac'}>
      <div className="print" role="button" tabIndex={0} aria-label={done ? 'Saved fingerprint. Press to compare your finger with it' : `Fingerprint, ${pct} percent read. Press and hold`} data-down={down} data-done={done}
        onPointerDown={(e) => { if (!e.isPrimary || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const { x, y, w } = spot(e); press(x / w, y / w) }} onPointerUp={lift} onPointerCancel={lift}
        onPointerMove={(e) => { const { x, y, w } = spot(e); q.hx = x / w; q.hy = y / w; q.feel.to = 1; if (q.held) { q.held.x = mix(q.held.x, q.hx, .5); q.held.y = mix(q.held.y, q.hy, .5); q.px = q.held.x; q.py = q.held.y } wake() }} onPointerLeave={() => { q.feel.to = 0; wake() }}
        onKeyDown={(e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) { const [x, y] = done ? [.5, .62] : spotLeft(); press(x, y) } }} onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') lift() }} onBlur={() => { if (down) lift() }}><canvas ref={canvas} aria-hidden /></div>
      <div className="base-row"><div className="big mid"><Live text={done ? `${marks.length}` : `${pct}`} unit={done ? 'points' : '%'} /></div><p className="soft" role="status"><Swap>{done ? say || 'No picture is kept' : down ? 'Keep holding' : share ? 'Now another part' : 'Press and hold'}</Swap></p></div>
    </Card>
  )
}
