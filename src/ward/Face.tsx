import { useEffect, useRef, useState } from 'react'
import { useGuard } from './guard'
import { DIRS, head, LOW, VIEW } from './head'
import { blend, buzz, calm, Card, clamp, css, INK, Live, mix, REST, rgb, SAFE, smooth, snd, spot, Spring, still, Swap, useAfter, useCanvas, WHITE } from './kit'
import { mesh } from './mesh'

const PALE = rgb('#9fabff'), round = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** The places a face is measured at. The first eight lie on the middle line, the rest exist on both sides. */
const MID = [[0, .86], [0, .56], [0, .26], [0, .07], [0, -.15], [0, -.36], [0, -.5], [0, -.78]] as const, HALF = [[.26, .78], [.44, .52], [.2, .5], [.1, .26], [.34, .27], [.12, .09], [.3, .09], [.21, .15], [.21, .02], [.47, .08], [.09, -.2], [.27, -.12], [.42, -.2], [.13, -.42], [.32, -.5], [.18, -.72]] as const
const AT = [...MID, ...HALF, ...HALF.map(([x, y]) => [-x, y] as const)], SIDES = mesh(AT, .5), NOSE = 4
type Spot = { p: readonly [number, number, number]; n: readonly [number, number, number] }
/** Setting up Face ID. Dots of light lie on the skin; each part is measured when the head has turned to show it. What is kept is a net of depths, not a photo.
 *  After that the head has to be looking at you before it unlocks. */
export function Face() {
  const done = useGuard((s) => s.face), setDone = useGuard((s) => s.setFace), [seen, setSeen] = useState(0), [say, setSay] = useState(''), after = useAfter()
  const q = useRef({ gl: null as ReturnType<typeof head>, spots: [] as Spot[], yaw: new Spring(-.32, 62, 12.5), pitch: new Spring(.06, 62, 12.5), got: new Uint8Array(DIRS), lv: new Float32Array(DIRS), grow: Array.from({ length: DIRS }, () => new Spring(0, 260, 15)), aim: null as null | { a: number; m: number }, close: new Spring(done ? 1 : 0, 34, 10.5), net: new Spring(done ? 1 : 0, 15, 7.4), open: new Spring(0, 120, 20), wave: 9, nod: 9, n: 0, last: 0, said: 0, swept: null as number | null }).current
  const [canvas, wake] = useCanvas((g, w, h, dt, t) => {
    const fin = useGuard.getState().face; let on = !calm(); q.wave += dt; q.nod += dt
    if (q.aim) { const k = fin ? .82 : 1; q.yaw.to = Math.cos(q.aim.a) * q.aim.m * .72 * k; q.pitch.to = Math.sin(q.aim.a) * q.aim.m * .5 * k } else { q.yaw.to = fin ? 0 : still() ? -.3 : Math.sin(t * .5) * .34; q.pitch.to = fin ? 0 : .04 }
    q.close.to = q.net.to = fin ? 1 : 0; for (const s of [q.yaw, q.pitch, q.close, q.net, q.open]) if (s.step(dt)) on = true
    // a direction counts only when the head has really turned that way, not when the pointer is there
    const yaw = q.yaw.x / .72, pit = q.pitch.x / .5, turned = Math.hypot(yaw, pit), at = Math.atan2(pit, yaw)
    if (q.aim && !fin && turned > .42) {
      // everything it swept past since the last frame counts too, so a quick turn leaves no gaps
      const span = q.swept === null || Math.abs(round(at - q.swept)) > 1.4 ? 0 : round(at - q.swept), mid = at - span / 2, half = Math.abs(span) / 2 + .17; q.swept = at; let hit = false
      for (let i = 0; i < DIRS; i++) if (!q.got[i] && Math.abs(round(i / DIRS * Math.PI * 2 - mid)) < half) { q.got[i] = 1; q.n++; q.grow[i].v = 7; hit = true }
      if (hit) { if (performance.now() - q.last > 40) { q.last = performance.now(); snd.tick(.8 + q.n / DIRS * .8) } setSeen(q.n); if (q.n === DIRS) { setDone(true); q.wave = 0; q.nod = 0; q.aim = null; snd.good(); buzz([10, 40, 20]) } }
    } else q.swept = null
    for (let i = 0; i < DIRS; i++) { const to = q.got[i] || fin ? 1 : 0; q.lv[i] += (to - q.lv[i]) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(to - q.lv[i]) > .004) on = true; else q.lv[i] = to }
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2, c = clamp(q.close.x), net = q.net.x, size = R * 1.62, d = Math.min(2, devicePixelRatio || 1), nod = q.nod < .9 && !calm() ? Math.sin(q.nod / .9 * Math.PI * 2) * .13 * (1 - q.nod / .9) : 0, turn: [number, number] = [q.yaw.x, q.pitch.x + nod]
    if (!q.gl) { q.gl = head(); if (q.gl) q.spots = q.gl.measure(AT) }
    g.save(); g.beginPath(); g.arc(cx, cy, R * .81, 0, 7); g.clip()
    if (q.gl) { q.gl.draw(Math.round(size * d), { turn, wave: q.wave < 1.6 ? q.wave * 1.35 : -9, done: c, got: q.lv, time: still() ? 0 : t, unlock: clamp(q.open.x), ink: INK, safe: SAFE, pale: PALE }); g.drawImage(q.gl.canvas, cx - size / 2, cy - size / 2, size, size) }
    g.restore()
    // the net, drawn from the nose outwards
    const [ca, sa, cb, sb] = [Math.cos(turn[0]), Math.sin(turn[0]), Math.cos(turn[1]), Math.sin(turn[1])], spin = ([x, y, z]: readonly [number, number, number]) => { const y1 = cb * y - sb * z, z1 = sb * y + cb * z; return [ca * x + sa * z1, y1, -sa * x + ca * z1] as const }, unit = size / 2 / VIEW
    const pts = q.spots.map((o) => { const v = spin(o.p), n = spin(o.n), far = Math.hypot(o.p[0], o.p[1] - AT[NOSE][1]); return { x: cx + v[0] * unit, y: cy - (v[1] + LOW) * unit, see: smooth(.02, .3, n[2]), far, on: smooth(0, 1, (net * 1.9 - far) * 2.2) } })
    if (net > .02 && pts.length) for (const [a, b] of SIDES) { const [f, e] = pts[a].far < pts[b].far ? [pts[a], pts[b]] : [pts[b], pts[a]], u = f.on, k = Math.min(f.see, e.see) * clamp(u * 2); if (k < .02) continue; g.strokeStyle = css(SAFE, .62 * k); g.lineWidth = Math.max(1, R * .0095); g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(mix(f.x, e.x, u), mix(f.y, e.y, u)); g.stroke() }
    for (const o of pts) { const k = o.see * clamp(o.on); if (k < .02) continue; g.globalAlpha = k; g.fillStyle = css(blend(WHITE, SAFE, clamp(q.open.x))); g.strokeStyle = css(SAFE); g.lineWidth = R * .014; g.beginPath(); g.arc(o.x, o.y, R * .021 * (.6 + .4 * o.on), 0, 7); g.fill(); g.stroke() }
    g.globalAlpha = 1; g.lineCap = 'round'
    // one mark for each direction. Finished, they lie down and become a ring
    const flat = smooth(0, .55, c), join = smooth(.4, 1, c), beat = clamp(q.open.x) * R * .018
    for (let i = 0; i < DIRS; i++) {
      const s = q.grow[i], a = i / DIRS * Math.PI * 2, close = q.aim && !fin ? Math.exp(-(round(a - at) ** 2) / .045) * clamp(turned * 1.3) : 0; s.to = q.got[i] || fin ? 1 : 0; if (s.step(dt)) on = true
      const len = mix(R * (.045 + s.x * .05 + close * .055), 0, flat), r0 = R * .985 - beat, r1 = r0 - Math.max(.01, len), k = clamp(s.x), half = Math.PI / DIRS * join * 1.04
      g.strokeStyle = css(blend(blend(REST, SAFE, k), PALE, close * k * .4)); g.lineWidth = R * .02; g.beginPath(); if (half > .002) g.arc(cx, cy, r0, a - half, a + half); else { g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1) } g.stroke()
    }
    return on
  })
  useEffect(() => () => { q.gl?.free(); q.gl = null }, [q])
  const wipe = () => { setDone(false); setSay(''); q.got.fill(0); q.n = 0; q.open.to = 0; setSeen(0); snd.down(); wake() }
  /** It opens only for a face that is looking. */
  const look = () => {
    if (!useGuard.getState().face) return; const away = Math.hypot(q.yaw.x / .72, q.pitch.x / .5) > .42, id = ++q.said
    if (away) { setSay('Look here to unlock'); snd.bad(); buzz([14, 50, 14]) } else { setSay('Unlocked'); q.open.to = 1; q.wave = 0; snd.good(); buzz([8, 30, 14]) }
    after(away ? 1800 : 1500, () => { if (id === q.said) { q.open.to = 0; setSay(''); wake() } }); wake()
  }
  const aim = (e: React.PointerEvent) => { const { x, y, w, h } = spot(e), dx = (x - w / 2) / (Math.min(w, h) / 2), dy = (y - h / 2) / (Math.min(w, h) / 2); q.aim = { a: Math.atan2(dy, dx), m: clamp(Math.hypot(dx, dy) * 1.25) }; wake() }
  const pct = done ? 100 : Math.round(seen / DIRS * 100)
  return (
    <Card name="face" title="Face ID" meta={done ? <button type="button" className="link" onClick={wipe}>Remove</button> : 'iPhone'}>
      <div className="ringed" role="button" tabIndex={0} aria-label={done ? 'Saved face. Press to unlock' : `Face scan, ${pct} percent. Use the arrow keys to turn the head`} data-done={done} onPointerMove={aim} onPointerDown={aim} onPointerLeave={() => { q.aim = null }} onClick={look} onPointerUp={(e) => { if (e.pointerType !== 'mouse') q.aim = null }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); q.aim = null; look(); return } const a = { ArrowRight: 0, ArrowDown: Math.PI / 2, ArrowLeft: Math.PI, ArrowUp: -Math.PI / 2 }[e.key]; if (a === undefined || done) return; e.preventDefault(); const was = q.aim; q.aim = { a: was && Math.abs(round(a - was.a)) < 2 && Math.abs(a - was.a) > .01 ? was.a + round(a - was.a) / 2 : a, m: 1 }; wake() }} onBlur={() => { q.aim = null }}><canvas ref={canvas} aria-hidden /></div>
      <div className="base-row"><div className="big mid"><Live text={done ? `${AT.length}` : `${pct}`} unit={done ? 'depths' : '%'} /></div><p className="soft" role="status"><Swap>{done ? say || 'No photo is kept' : seen ? 'Keep going round' : 'Turn it in a circle'}</Swap></p></div>
    </Card>
  )
}
