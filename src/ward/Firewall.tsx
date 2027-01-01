import { LockSimple, LockSimpleOpen } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PORTS, useGuard } from './guard'
import { blend, buzz, Card, clamp, css, INK, mix, Num, REST, rgb, RISK, SAFE, smooth, snd, spot, Spring, still, Swap, useCanvas } from './kit'

const GREY = rgb('#8d94a8'), SOFT_SAFE = rgb('#a5b0ff'), SOFT_RISK = rgb('#ffb09c'), GATE = .74, READ = .36, ROWS = 7
/** What a hostile request is really after, by door. */
const TRICKS: Record<number, string[]> = { 22: ['Password guess', 'Root sign-in', 'Stolen key'], 3389: ['Password guess', 'Old Windows bug', 'Screen grab'] }
/** Addresses from the ranges kept for examples (RFC 5737), so nobody real is accused. */
const address = () => `${['203.0.113', '198.51.100', '192.0.2'][Math.floor(Math.random() * 3)]}.${2 + Math.floor(Math.random() * 252)}`
type Packet = { lane: number; x: number; y: number; v: number; bad: boolean; ip: string; what: string; read: number; size: number; a: number; seed: number; passed: boolean; back: number }
type Bit = { x: number; y: number; vx: number; vy: number; life: number; bad: boolean; r: number; floor: number }
type Wave = { x: number; y: number; age: number; bad: boolean; big: number }
type Entry = { id: number; ip: string; what: string }
/** Four doors into the network. A request is a small block of data that nobody knows anything about until it has been read. Then it reaches its door. */
export function Firewall() {
  const { open, blocked, flip } = useGuard(), risky = PORTS.filter((p) => p.bad && open.includes(p.port)), rows = useRef<HTMLDivElement>(null), [log, setLog] = useState<Entry[]>([])
  const q = useRef({ list: [] as Packet[], bits: [] as Bit[], waves: [] as Wave[], next: PORTS.map((_, i) => .2 + i * .35), burst: PORTS.map(() => ({ left: 0, ip: '', what: '' })), gate: PORTS.map((p) => new Spring(useGuard.getState().open.includes(p.port) ? 0 : 1, 360, 20)), kick: PORTS.map(() => new Spring(0, 520, 17)), hot: PORTS.map(() => 0), scan: PORTS.map(() => 0), over: -1, hit: -1, mx: -99, my: -99, warm: false, said: 0, id: 0 }).current
  const tell = (p: Packet, what = p.what) => { const now = performance.now(); if (now - q.said < 1100) return; q.said = now; setLog((l) => [{ id: ++q.id, ip: p.ip, what }, ...l].slice(0, 2)) }
  /** The block comes apart into the nine bits it was made of. */
  const shatter = (p: Packet, x: number, y: number, lane: number, w: number, push = -1) => { for (let i = 0; i < 9; i++) q.bits.push({ x: x + (i % 3 - 1) * p.size * .62, y: y + (((i / 3) | 0) - 1) * p.size * .62, vx: push * w * (.05 + Math.random() * .3), vy: (((i / 3) | 0) - 1 - Math.random() * .9) * lane * 1.5, life: 1, bad: p.bad, r: p.size * .24, floor: (p.lane + 1) * lane - lane * .16 }); q.waves.push({ x, y, age: 0, bad: p.bad, big: 1 }) }
  const step = (w: number, h: number, dt: number, count = true) => {
    const now = useGuard.getState(), wall = w * GATE, lane = h / 4, th = lane * .22
    PORTS.forEach((p, i) => {
      if ((q.next[i] -= dt) > 0) return; const b = q.burst[i]
      // attackers come back again and again from one address, visitors arrive one at a time
      if (!b.left && Math.random() < p.bad) { b.left = 2 + Math.floor(Math.random() * 3); b.ip = address(); const t = TRICKS[p.port]; b.what = t[Math.floor(Math.random() * t.length)] }
      const bad = b.left > 0; if (bad) b.left--; q.next[i] = bad && b.left ? .3 + Math.random() * .1 : .85 + Math.random() * .8
      q.list.push({ lane: i, x: -14, y: bad ? (Math.random() - .5) * lane * .16 : 0, v: w * (bad ? .36 : .28 + Math.random() * .05), bad, ip: bad ? b.ip : address(), what: bad ? b.what : '', read: 0, size: lane * .15, a: 1, seed: Math.random() * 9, passed: false, back: 0 })
    })
    for (const p of q.list) {
      const y = (p.lane + .5) * lane + p.y, shut = q.gate[p.lane].x > .5, front = p.x + p.size
      if (p.back > 0) { p.back -= dt; p.x -= w * .34 * dt * clamp(p.back * 2); p.a = clamp(p.back * 1.6); continue }
      if (p.x > w * READ && !p.read) { p.read = .001; q.scan[p.lane] = 1 } if (p.read) p.read = Math.min(1, p.read + dt * 5)
      if (shut && front < wall + th && front + p.v * dt >= wall - th * .5) {
        q.kick[p.lane].v += p.bad ? 24 : 12
        if (p.bad) { shatter(p, wall - th * .5 - p.size, y, lane, w); p.a = 0; if (count) { now.block(); tell(p) } } else { p.back = .9; q.waves.push({ x: front, y, age: 0, bad: false, big: .5 }) }
        continue
      }
      p.x += p.v * dt; if (p.x > wall && !p.passed) { p.passed = true; if (p.bad && count) { q.hot[p.lane] = 1; now.leak(PORTS[p.lane].port); q.waves.push({ x: p.x, y, age: 0, bad: true, big: .8 }) } } if (p.passed) p.y = mix(p.y, 0, clamp(dt * 6)); if (p.x > w * .94) p.a -= dt * 7
    }
    q.list = q.list.filter((p) => p.a > 0 && p.x < w + 20)
    for (const b of q.bits) { b.vy += lane * 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > b.floor) { b.y = b.floor; b.vy *= -.42; b.vx *= .7 } b.life -= dt * 1.25 } q.bits = q.bits.filter((b) => b.life > 0)
    for (const v of q.waves) v.age += dt; q.waves = q.waves.filter((v) => v.age < .9)
  }
  const clock = useRef(0) // stops when the page is paused
  const [canvas] = useCanvas((g, w, h, dt) => {
    const wall = w * GATE, lane = h / 4, th = lane * .22, pitch = lane * .118, cols = Math.floor(w / pitch), side = (w - (cols - 1) * pitch) / 2; if (!q.warm) { q.warm = true; for (let i = 0; i < 230; i++) step(w, h, .016, false); q.bits = []; q.waves = [] }
    if (!still()) { step(w, h, dt); clock.current += dt } const t = clock.current
    // the floor of each lane is a field of dots. They light up under a request and carry the shock when one breaks
    PORTS.forEach((_, l) => {
      const here = q.list.filter((p) => p.lane === l), mid = (l + .5) * lane, shut = clamp(q.gate[l].x); q.scan[l] = Math.max(0, q.scan[l] - dt * 2.6)
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < cols; c++) {
        const x = side + c * pitch, y = mid + (r - 3) * pitch; let k = 0, col = REST, dy = 0
        for (const p of here) { const dx = x - p.x; if (dx > p.size * 1.6 || dx < -lane * .95) continue; const e = Math.exp(-((y - mid - p.y) ** 2) / (lane * lane * .035)) * (dx > 0 ? 1 - dx / (p.size * 1.6) : 1 + dx / (lane * .95)) * p.a; if (e > k) { k = e; col = blend(GREY, p.bad ? SOFT_RISK : SOFT_SAFE, p.read) } }
        for (const v of q.waves) { const f = Math.hypot(x - v.x, y - v.y), e = Math.exp(-(((f - v.age * lane * 3.4) / (lane * .17)) ** 2)) * (1 - v.age / .9) ** 1.6 * v.big; if (e > .03) { dy += e * (y > v.y ? 1 : -1) * pitch * .3; if (e > k * .8) { k = Math.max(k, e); col = v.bad ? SOFT_RISK : SOFT_SAFE } } }
        const scan = q.scan[l] * Math.max(0, 1 - Math.abs(x - w * READ) / pitch), beyond = x > wall + th ? shut * .5 : 0; if (scan > k) { k = scan; col = INK }
        const z = pitch * (.15 + k * .24 + (q.over === l ? .035 : 0)) * (1 - beyond * .5); g.fillStyle = css(blend(REST, col, clamp(k * 1.5)), 1 - beyond); g.beginPath(); g.arc(x, y + dy, z, 0, 7); g.fill()
      }
    })
    q.hit = -1; let best = lane * .3
    for (const p of q.list) {
      const y = (p.lane + .5) * lane + p.y, d = Math.hypot(p.x - q.mx, y - q.my), near = 1 - clamp(Math.abs(p.x - wall) / (lane * .55)), slim = smooth(0, 1, near) * (1 - clamp(q.gate[p.lane].x)), c = blend(GREY, p.bad ? RISK : SAFE, p.read); if (p.bad && p.read && !p.passed && d < best) { best = d; q.hit = q.list.indexOf(p) }
      // three by three. A door squeezes it long and thin; a hostile one is missing its edges and will not sit still
      for (let i = 0; i < 9; i++) { const a = i % 3 - 1, b = ((i / 3) | 0) - 1, odd = p.bad && (i & 1) ? 1 - p.read * .72 : 1, j = p.bad ? p.read * Math.sin(t * 17 + i * 2.1 + p.seed) * p.size * .09 : 0; g.fillStyle = css(c, clamp(p.a) * clamp((p.x + 14) / 20)); g.beginPath(); g.arc(p.x + a * p.size * .66 * (1 + slim * .75) + j, y + b * p.size * .66 * (1 - slim * .5) - j, p.size * .3 * odd * (1 - slim * .12) * (p.read && p.read < 1 ? 1.25 : 1), 0, 7); g.fill() }
    }
    if (q.hit >= 0) { const p = q.list[q.hit], y = (p.lane + .5) * lane + p.y; g.strokeStyle = css(RISK); g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, y, p.size * 1.75, 0, 7); g.stroke() }
    // the doors: two jaws that meet in the middle of the lane
    PORTS.forEach((_, i) => {
      const s = q.gate[i], k = q.kick[i]; s.to = open.includes(PORTS[i].port) ? 0 : 1; s.step(dt); k.step(dt); q.hot[i] = Math.max(0, q.hot[i] - dt * 1.4)
      const mid = (i + .5) * lane, half = lane * .47, j = mix(half * .26, half - .5, clamp(s.x, 0, 1.03)), x = wall - th / 2 + k.x * 1.1, c = blend(blend(rgb('#aab1c3'), INK, clamp(s.x)), RISK, q.hot[i] * .9)
      g.fillStyle = css(c); g.beginPath(); g.roundRect(x, mid - half, th, j, [th * .5, th * .5, th * .22, th * .22]); g.roundRect(x, mid + half - j, th, j, [th * .22, th * .22, th * .5, th * .5]); g.fill()
      const e = mix(j - half * .03, j - half * .16, clamp(s.x)); g.fillStyle = css(blend(rgb('#ffffff'), RISK, q.hot[i]), .9 * clamp(s.x)); g.beginPath(); g.arc(x + th / 2, mid - half + e, th * .1, 0, 7); g.arc(x + th / 2, mid + half - e, th * .1, 0, 7); g.fill()
    })
    for (const b of q.bits) { g.fillStyle = css(b.bad ? RISK : SAFE, smooth(0, .55, b.life)); g.beginPath(); g.arc(b.x, b.y, b.r * (.6 + .4 * b.life), 0, 7); g.fill() }
    if (canvas.current) canvas.current.style.cursor = q.hit >= 0 ? 'crosshair' : 'pointer'
    rows.current?.querySelectorAll<HTMLElement>('button').forEach((b, i) => { b.style.setProperty('--hot', q.hot[i].toFixed(2)) })
    return true
  })
  const was = useRef(open); useEffect(() => { if (was.current !== open) { const shut = open.length < was.current.length; shut ? snd.slam() : snd.thock(); buzz(shut ? 18 : 8); was.current = open } }, [open])
  /** Click a red one before it gets to the door and its address is thrown out, with everything else it had on the way. */
  const click = (e: React.MouseEvent) => {
    const p = spot(e), lane = p.h / 4, hit = q.list[q.hit]
    if (!hit) return flip(PORTS[clamp(Math.floor(p.y / lane), 0, 3)].port)
    q.said = 0; tell(hit, 'Banned by you'); for (const x of q.list) if (x.bad && x.ip === hit.ip && !x.passed) { shatter(x, x.x, (x.lane + .5) * lane + x.y, lane, p.w, x === hit ? 0 : -.4); x.a = 0; useGuard.getState().block() } q.burst[hit.lane].left = 0; snd.snip(); buzz(12)
  }
  return (
    <Card name="wall" title="Firewall" meta="Today" data-risk={risky.length > 0}>
      <div className="split">
        <div className="side"><div className="big"><Num text={blocked.toLocaleString('en-US')} /></div><p className="soft">attacks blocked</p>
          <ul className="log" aria-hidden><AnimatePresence initial={false} mode="popLayout">{log.map((l, i) => <motion.li key={l.id} layout="position" initial={{ opacity: 0, y: -10, filter: 'blur(4px)' }} animate={{ opacity: [1, .7][i], y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(4px)', transition: { duration: .16 } }} transition={{ type: 'spring', visualDuration: .36, bounce: 0 }}><b>{l.ip}</b><em>{l.what}</em></motion.li>)}</AnimatePresence></ul>
          <p className="soft foot say"><i className="dot" data-on={!risky.length && open.includes(443)} /><Swap>{risky.length ? `${risky[0].name} is open` : !open.includes(443) ? 'Websites cannot load' : 'Only safe doors are open'}</Swap></p></div>
        <canvas ref={canvas} aria-hidden onPointerMove={(e) => { const p = spot(e); q.mx = p.x; q.my = p.y; q.over = Math.floor(p.y / p.h * 4) }} onPointerDown={(e) => { const p = spot(e); q.mx = p.x; q.my = p.y }} onPointerLeave={() => { q.over = -1; q.mx = -99 }} onClick={click} />
        <div className="ports" ref={rows}>{PORTS.map((p, i) => { const on = open.includes(p.port); return <button key={p.port} type="button" role="switch" aria-checked={on} aria-label={`Port ${p.port}, ${p.name}`} data-bad={on && !!p.bad} onClick={() => flip(p.port)} onPointerEnter={() => { q.over = i }} onPointerLeave={() => { q.over = -1 }}><span><b>{p.name}</b><em>{p.port}</em></span><u>{on ? <LockSimpleOpen /> : <LockSimple weight="fill" />}</u></button> })}</div>
      </div>
    </Card>
  )
}
