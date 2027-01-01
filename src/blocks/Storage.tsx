import { ArrowCounterClockwise, Trash } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { files, PLAN_GB, used } from './data'
import { Act, blend, calm, Card, clamp, css, Num, rgb, Spring, Swap, Toggle, useCanvas, useTask, type RGB } from './kit'

const inks = files.map((f) => rgb(f.color)), pale: RGB = [218, 221, 225], CELL = 5
/** Where each drop rests in the merged mass, in units of its scale. */
const heap = [[-5.6, 0.3], [7.4, -3.6], [5.6, 7.4], [16.2, 3.4], [-17, 4.6]]

/** Distance to a drop's skin. A drop can stretch upright into a column. */
const reach = (d: { x: Spring; y: Spring; r: Spring; tall: Spring }, x: number, y: number) => Math.hypot(x - d.x.x, Math.max(0, Math.abs(y - d.y.x) - Math.max(0, d.tall.x))) - d.r.x

/** What fills your storage: one drop per kind of file, its area is its size. Sorted by type, the drops stretch into columns. */
export function Storage() {
  const [view, setView] = useState<'all' | 'type'>('all'), [over, setOver] = useState(-1), [pin, setPin] = useState(-1), [emptied, setEmptied] = useState(false), [busy, run] = useTask(1050)
  const on = over < 0 ? pin : over, gone = emptied || busy, touch = useMemo(() => ({ x: new Spring(0, 420, 38), y: new Spring(0, 420, 38), on: new Spring(0, 160, 22) }), []), hold = useRef({ i: -1, dx: 0, dy: 0, x: 0, y: 0, moved: false })
  const drops = useMemo(() => files.map((_, i) => ({ x: new Spring(0, 90 - i * 8, 13), y: new Spring(0, 90 - i * 8, 13), r: new Spring(0, 80, 14), tall: new Spring(0, 90 - i * 6, 14), lit: new Spring(1, 200, 28) })), []), first = useRef(true)
  const [ref, wake] = useCanvas((g, w, h, dt, t) => {
    const q = hold.current, col = w / 5, big = Math.min(w / 46, h / 27), thin = Math.min(17, col * 0.3), room = h - 8
    let moving = false
    drops.forEach((d, i) => {
      const gb = files[i].gb, out = i === 4 && gone, s = big, bar = (files[i].gb / files[0].gb) * room, float = view === 'all' && !calm() ? 2.4 : 0
      d.x.to = (view === 'all' ? w / 2 + heap[i][0] * s : col * (i + 0.5)) + Math.sin(t * 0.7 + i * 2.1) * float
      d.y.to = (view === 'all' ? h / 2 + heap[i][1] * s : h - 4 - bar / 2) + Math.cos(t * 0.8 + i * 1.7) * float
      d.r.to = (view === 'all' || out ? Math.sqrt(gb) * s * (out ? 0.8 : 1) : thin) * (on === i ? 1.06 : 1); d.tall.to = view === 'all' || out ? 0 : Math.max(0, bar / 2 - thin)
      // the bin lets go and pours out of the bottom, towards the button that swallows it
      d.x.k = d.y.k = out ? 15 : 90 - i * 8; d.x.c = d.y.c = out ? 6 : 13
      if (out) { d.x.to = w * 0.8; d.y.to = h + 70 } d.lit.to = on < 0 || on === i ? 1 : 0
      if (q.i === i) { const s = Math.max(dt, 0.004), vx = (q.x - d.x.x) / s, vy = (q.y - d.y.x) / s; d.x.x = d.x.to = q.x; d.y.x = d.y.to = q.y; d.x.v += (vx - d.x.v) * 0.35; d.y.v += (vy - d.y.v) * 0.35 }
      if (first.current) { d.x.x = w / 2; d.y.x = h / 2 }
      for (const s of q.i === i ? [d.r, d.tall, d.lit] : [d.x, d.y, d.r, d.tall, d.lit]) if (s.step(dt)) moving = true
    }); first.current = false
    for (const s of [touch.x, touch.y, touch.on]) if (s.step(dt)) moving = true
    const k = 7
    for (let row = 0, y = CELL / 2; y < h; y += CELL * 0.87, row++) for (let x = row % 2 ? CELL : CELL / 2; x < w; x += CELL) {
      let sum = 0, tint = 0, lit = 0; const c: RGB = [0, 0, 0]
      for (let i = 0; i < 5; i++) {
        const d = drops[i]; if (d.r.x < 1) continue
        const far = reach(d, x, y); if (far > 40) continue
        const a = Math.exp(-far / k), b = Math.exp(-far / 2.6); sum += a; tint += b; lit += b * d.lit.x
        c[0] += inks[i][0] * b; c[1] += inks[i][1] * b; c[2] += inks[i][2] * b
      }
      if (!sum) continue
      const deep = Math.log(sum) * k; if (deep < -4) continue
      // the dots under your finger press fuller and are pushed a little aside
      const ax = x - touch.x.x, ay = y - touch.y.x, feel = touch.on.x * Math.exp(-(ax * ax + ay * ay) / 900)
      const size = CELL * 0.5 * clamp(0.36 + deep / 21 + feel * 0.42, 0.12, 1.06)
      g.fillStyle = css(blend(pale, [c[0] / tint, c[1] / tint, c[2] / tint], lit / tint)); g.beginPath(); g.arc(x + ax * feel * 0.1, y + ay * feel * 0.1, size, 0, 7); g.fill()
    }
    return moving || q.i >= 0 || (view === 'all' && !calm())
  })
  useEffect(wake, [view, on, gone, wake])
  const spot = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
  const find = (x: number, y: number) => { let best = -1, near = 6; drops.forEach((d, i) => { const f = reach(d, x, y); if (d.r.x > 1 && f < near) { near = f; best = i } }); return best }
  const move = (e: React.PointerEvent) => {
    const [x, y] = spot(e), q = hold.current; if (!touch.on.to) { touch.x.x = x; touch.y.x = y } touch.x.to = x; touch.y.to = y; touch.on.to = calm() ? 0 : 1
    if (q.i >= 0) { if (Math.hypot(x + q.dx - q.x, y + q.dy - q.y) > 3) q.moved = true; if (q.moved) { q.x = x + q.dx; q.y = y + q.dy } } else setOver(find(x, y)); wake()
  }
  const grab = (e: React.PointerEvent) => { if (e.button) return; const [x, y] = spot(e), i = find(x, y); move(e); if (i < 0) return setPin(-1); e.currentTarget.setPointerCapture(e.pointerId); const d = drops[i]; hold.current = { i, dx: d.x.x - x, dy: d.y.x - y, x: d.x.x, y: d.y.x, moved: false }; setOver(i); wake() }
  const free = (e: React.PointerEvent) => { const q = hold.current, i = q.i; if (i < 0) return; q.i = -1; if (!q.moved) { drops[i].x.v = drops[i].y.v = 0; setPin(pin === i ? -1 : i) } if (e.pointerType !== 'mouse') leave(); wake() }
  const leave = () => { touch.on.to = 0; setOver(-1); wake() }
  const empty = () => { setPin(-1); setOver(-1); run(() => setEmptied(true)) }
  const total = used(gone), gb = on < 0 ? total : gone && on === 4 ? 0 : files[on].gb
  return (
    <Card name="Storage" accent="#1c49f0">
      <header><h2>Storage</h2><Toggle label="Arrange drops" options={[['all', 'All'], ['type', 'By type']]} value={view} onChange={setView} /></header>
      <Num text={gb.toFixed(1)} unit="GB" />
      <p className="sub"><Swap>{on < 0 ? `of ${PLAN_GB} GB used` : `${files[on].name}, ${Math.round((gb / total) * 100)}% of what you use`}</Swap></p>
      <canvas ref={ref} className="art" style={{ height: 172 }} role="img" aria-label={files.map((f, i) => `${f.name} ${gone && i === 4 ? 0 : f.gb} GB`).join(', ')} data-held={over >= 0} onPointerMove={move} onPointerDown={grab} onPointerUp={free} onPointerCancel={free} onPointerLeave={leave} />
      <ul className="key five" onPointerLeave={() => setOver(-1)}>{files.map((f, i) => <li key={f.name}><button type="button" aria-pressed={pin === i} data-dim={on >= 0 && on !== i} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(i)} onClick={() => setPin(pin === i ? -1 : i)}><span><i style={{ background: f.color }} />{f.name}</span><b>{gone && i === 4 ? '0' : f.gb}</b></button></li>)}</ul>
      <footer><p><Swap>{busy ? 'Emptying the bin' : `${(PLAN_GB - total).toFixed(1)} GB left`}</Swap></p><Act label="Empty bin" icon={<Trash weight="bold" />} busy={busy} done={emptied && `${files[4].gb} GB freed`} onAct={empty} undo={{ label: 'Put the files back', icon: <ArrowCounterClockwise weight="bold" />, onAct: () => setEmptied(false) }} /></footer>
    </Card>
  )
}
