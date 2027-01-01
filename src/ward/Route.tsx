import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CITIES, cityOf, HOME, useGuard } from './guard'
import { blend, calm, Card, clamp, css, held, INK, mix, REST, rgb, RISK, SAFE, smooth, snd, spot, Spring, still, Swap, useAfter, useCanvas, WHITE } from './kit'
import { LAND } from './land'

type V = [number, number, number]
const rad = Math.PI / 180, vec = (lat: number, lon: number): V => [Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lon * rad)], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const slerp = (a: V, b: V, t: number): V => { const o = Math.acos(clamp(dot(a, b), -1, 1)), s = Math.sin(o) || 1, p = Math.sin((1 - t) * o) / s, q = Math.sin(t * o) / s; return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q] }
const bitsOf = () => Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0))
const land = (() => { const b = bitsOf(), out: V[] = [], N = 9000; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, lat = Math.asin(y) / rad, lon = (((i * 137.50776) % 360) + 360) % 360 - 180, k = Math.min(119, Math.floor((90 - lat) / 1.5)) * 240 + Math.min(239, Math.floor((lon + 180) / 1.5)); if ((b[k >> 3] >> (7 - (k & 7))) & 1 && lat > -62) out.push(vec(lat, lon)) } return out })()
const home = vec(HOME.lat, HOME.lon), pins = CITIES.map((c) => ({ ...c, v: vec(c.lat, c.lon) })), fromHome = land.map((v) => Math.acos(clamp(dot(v, home), -1, 1)))
const STEPS = 96, PALE = rgb('#93a0ff')
/** One trip there and back to agree on keys, then the tunnel. Seconds. */
const HELLO = .82, DRAW = 1.15, KEYS = 120
function route(id: string) {
  const c = cityOf(id), via = vec(...c.via), end = vec(c.lat, c.lon), a = Math.acos(clamp(dot(home, via), -1, 1)), b = Math.acos(clamp(dot(via, end), -1, 1)), cut = a / (a + b)
  const path = Array.from({ length: STEPS + 1 }, (_, i) => { const t = i / STEPS, first = t < cut, u = first ? t / cut : (t - cut) / (1 - cut), v = slerp(first ? home : via, first ? via : end, u), up = 1 + Math.sin(u * Math.PI) * .34 * (first ? a : b) * .6; return { v, up } })
  // no sharp corner where it changes server: the line is pulled smooth, and the server sits on the bend
  for (let n = 0; n < 70; n++) for (let i = 1, a = path[0]; i < STEPS; i++) { const o = path[i], b = path[i + 1], up = (a.up + 2 * o.up + b.up) / 4, v = o.v.map((x, k) => (a.v[k] + 2 * x + b.v[k]) / 4), l = Math.hypot(...v); a = o; path[i] = { v: v.map((x) => x / l) as typeof o.v, up } }
  // which dots of land lie under the line, and how far along it
  const near = land.map((v) => { let best = -1, u = 0; for (let i = 0; i <= STEPS; i += 2) { const d = dot(v, path[i].v); if (d > best) { best = d; u = i / STEPS } } return { d: Math.acos(clamp(best, -1, 1)), u } })
  const mid = slerp(home, end, .5), fromEnd = land.map((v) => Math.acos(clamp(dot(v, end), -1, 1))); return { path, near, fromEnd, via: path[Math.round(cut * STEPS)].v, end, cut, lat: Math.asin(mid[1]) / rad, lon: Math.atan2(mid[0], mid[2]) / rad, name: c.name }
}
/** The particles of the river: where each one starts, its lane, how fast it goes and how big it is. Most keep to the middle. */
const FLOW = Array.from({ length: 330 }, (_, i) => { const r = (k: number) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s) }, lane = (r(1) + r(2) + r(3) - 1.5) / 1.5 * 1.25; return { at: (i * .61803) % 1, lane, pace: .1 + .075 * (1 - Math.min(1, Math.abs(lane))) + r(4) * .02, sway: .6 + r(5), size: .0052 + r(6) ** 2 * .0068 } })
type Tunnel = { line: ReturnType<typeof route>; /** seconds since it was asked for */ age: number; /** the end that lets go when it is closed */ tail: number; closing: boolean; /** moved here from another city: nothing is let out in between */ kept: boolean }
const inOut = (x: number) => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
export function Route() {
  const { vpn, city, setVpn, go } = useGuard(), here = cityOf(city), line = useMemo(() => route(city), [city]), [ready, setReady] = useState(vpn), [keys, setKeys] = useState(KEYS), after = useAfter(), turnOf = useRef(0)
  const q = useRef({ lon: new Spring(48, 38, 11), lat: new Spring(22, 38, 11), tunnels: [] as Tunnel[], tone: new Spring(0, 70, 17), heat: new Float32Array(land.length), drag: null as null | { x: number; y: number; moved: number }, vx: 0, vy: 0, free: false, mx: -99, my: -99, over: -1, pin: pins.map(() => new Spring(0, 320, 20)), press: new Spring(0, 260, 16), clock: 0, box: { cx: 0, cy: 0, R: 1 } }).current
  const project = (v: V) => { const a = q.lon.x * rad, b = q.lat.x * rad, x = v[0] * Math.cos(a) - v[2] * Math.sin(a), z = v[0] * Math.sin(a) + v[2] * Math.cos(a), y = v[1]; return [x, y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)] as V }
  const [canvas, wake] = useCanvas((g, w, h, dt, t) => {
    const R = Math.min(h * .45, w * .43), cx = w < 520 ? w / 2 : w - R - h * .2, cy = h * .52; q.box = { cx, cy, R }
    if (q.free && !q.drag) { q.lon.x += q.vx * dt; q.lat.x = clamp(q.lat.x + q.vy * dt, -60, 70); q.vx *= Math.exp(-dt * 2.2); q.vy *= Math.exp(-dt * 3); q.lon.to = q.lon.x; q.lat.to = q.lat.x; q.lon.v = q.lat.v = 0; if (Math.hypot(q.vx, q.vy) < 1) q.vx = q.vy = 0 } else if (!q.drag) { q.lon.step(dt); q.lat.step(dt) }
    if (!still()) q.clock += dt
    for (const l of q.tunnels) { l.age += calm() ? 9 : dt; if (l.closing) l.tail = Math.min(1, l.tail + dt / (calm() ? .01 : .5)) } q.tunnels = q.tunnels.filter((l) => l.tail < 1)
    const now = q.tunnels.find((l) => !l.closing), ease = now ? inOut(clamp((now.age - HELLO) / DRAW)) : 0, landed = now ? now.age - HELLO - DRAW : -1
    q.tone.to = vpn && now && (now.kept || now.age > HELLO * .5) ? 1 : 0; q.tone.step(dt); q.press.to = q.drag ? 1 : 0; q.press.step(dt)
    const r = R * (1 - q.press.x * .012), at = (v: V, up = 1) => { const p = project(v); return { x: cx + p[0] * r * up, y: cy - p[1] * r * up, z: p[2] } }
    // sea
    const sea = g.createRadialGradient(cx - R * .35, cy - R * .45, R * .1, cx, cy, R); sea.addColorStop(0, '#f8f9fd'); sea.addColorStop(1, '#e9ecf5'); g.fillStyle = sea; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill()
    const wave = still() ? -9 : (t % 3.2) / 3.2 * 1.1, risk = clamp(1 - q.tone.x)
    for (let i = 0; i < land.length; i++) {
      const p = project(land[i]); if (p[2] < .02) continue; const n = line.near[i], hit = n.d < .12 && n.u <= ease && ease > 0 ? 1 - smooth(.05, .12, n.d) : 0; q.heat[i] += (hit - q.heat[i]) * Math.min(1, dt * 9)
      const alarm = risk * Math.max(0, 1 - Math.abs(fromHome[i] - wave) / .1) * (1 - wave / 1.1), hello = landed > 0 && landed < 1.3 && !still() ? Math.max(0, 1 - Math.abs(line.fromEnd[i] - landed * 1.15) / .13) * (1 - landed / 1.3) : 0, k = hello, z = r * (.0088 + .0062 * p[2]) * (1 + k * .55 + alarm * .8 - q.heat[i] * .62)
      g.fillStyle = css(alarm > .03 ? blend(REST, RISK, alarm) : blend(blend(WHITE, REST, .55 + p[2] * .6), blend(PALE, SAFE, hello), k * .8)); g.beginPath(); g.arc(cx + p[0] * r, cy - p[1] * r, z, 0, 7); g.fill()
    }
    // the tunnel: a river of particles. Every one keeps its own lane and its own speed, so it flows instead of blinking along
    for (const l of q.tunnels) {
      const head = l === now ? ease : inOut(clamp((l.age - HELLO) / DRAW)), tail = l.closing ? inOut(l.tail) : 0, cut = l.line.cut, seen = (p: { x: number; y: number; z: number }) => p.z > 0 || Math.hypot(p.x - cx, p.y - cy) > r
      const spotOn = (u: number, flat = 0) => { const f = clamp(u) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)), a = l.line.path[i], b = l.line.path[i + 1], m = f - i, p = at(a.v, mix(a.up, 1, flat)), o = at(b.v, mix(b.up, 1, flat)); return { x: mix(p.x, o.x, m), y: mix(p.y, o.y, m), z: mix(p.z, o.z, m), dx: o.x - p.x, dy: o.y - p.y } }
      const comet = (tip: number, way: number, size: number) => { for (let j = 22; j >= 0; j--) { const u = tip - way * j * .011; if (u < 0 || u > 1) continue; const p = spotOn(u); if (!seen(p)) continue; const k = 1 - j / 22; g.fillStyle = css(blend(PALE, SAFE, k), k * k); g.beginPath(); g.arc(p.x, p.y, R * size * (.25 + .75 * k), 0, 7); g.fill() } }
      if (l.age < HELLO && !l.closing && !calm()) { // the first message goes out and its answer comes back
        const u = l.age / HELLO; for (let j = 1; j < 44; j++) { const v = j / 44; if (v > inOut(clamp(u * 2))) break; const p = spotOn(v); if (!seen(p)) continue; g.fillStyle = css(PALE, .55); g.beginPath(); g.arc(p.x, p.y, R * .0052, 0, 7); g.fill() }
        u < .5 ? comet(inOut(u * 2), 1, .02) : comet(1 - inOut(u * 2 - 1), -1, .02); continue
      }
      if (head <= tail) continue
      // its shadow on the sea, which is what lifts it off the globe
      g.lineCap = 'round'; for (const [flat, w, a] of [[1, .05, .07], [0, .011, .3]]) { g.strokeStyle = css(SAFE, a); g.lineWidth = R * w; g.beginPath(); let pen = false; for (let j = 0; j <= STEPS; j++) { const p = spotOn(tail + (head - tail) * j / STEPS, flat); if (!seen(p)) { pen = false; continue } pen ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); pen = true } g.stroke() }
      for (const o of FLOW) {
        const u = (o.at + q.clock * o.pace) % 1; if (u > head || u < tail) continue; const p = spotOn(u); if (!seen(p)) continue
        // narrow at both ends and where it changes server, wide and loose in between
        const pinch = Math.min(1, u * 7, (1 - u) * 7, Math.abs(u - cut) * 9 + .36), n = Math.hypot(p.dx, p.dy) || 1, side = (o.lane + Math.sin(q.clock * o.sway + o.at * 40) * .18) * R * .054 * smooth(0, 1, pinch), front = head < 1 ? Math.max(0, 1 - (head - u) * 9) : 0, z = R * o.size * (.55 + .45 * Math.min(1, u * 14, (1 - u) * 14)) * (1 + front * .7)
        g.fillStyle = css(blend(SAFE, PALE, clamp(Math.abs(o.lane) * .95 - front)), 1 - Math.abs(o.lane) * .35); g.beginPath(); g.arc(p.x - p.dy / n * side, p.y + p.dx / n * side, z, 0, 7); g.fill()
      }
      // now and then a whole request goes by, and lands
      if (!still() && head === 1 && !l.closing) for (const k of [0, .5]) { const u = (q.clock * .34 + k) % 1.25; comet(Math.min(u, 1), 1, u > 1 ? .017 * (1 - (u - 1) * 4) : .017); if (u > 1) { const p = spotOn(1), w = (u - 1) * 4; if (p.z > 0) { g.strokeStyle = css(SAFE, .5 * (1 - w)); g.lineWidth = R * .011 * (1 - w) + .2; g.beginPath(); g.arc(p.x, p.y, R * (.035 + w * .085), 0, 7); g.stroke() } } }
      const v = at(l.line.via), on = clamp((head - cut) * 9) * clamp((cut - tail) * 9 + (l.closing ? 0 : 1)); if (v.z > 0 && on > .02) { g.fillStyle = '#fff'; g.strokeStyle = css(SAFE); g.lineWidth = R * .013; g.beginPath(); g.arc(v.x, v.y, R * .021 * on, 0, 7); g.fill(); g.stroke() }
    }
    // cities you can leave from
    q.over = -1; let best = 24; pins.forEach((c, i) => { const p = at(c.v); if (p.z > .08) { const d = Math.hypot(p.x - q.mx, p.y - q.my); if (d < best) { best = d; q.over = i } } }); if (canvas.current) canvas.current.style.cursor = q.drag ? 'grabbing' : q.over >= 0 ? 'pointer' : 'grab'
    const label = (text: string, x: number, y: number, a: number, on: boolean) => { g.font = `560 ${Math.max(11, R * .083)}px "Mona Sans Variable", sans-serif`; g.textBaseline = 'middle'; const m = g.measureText(text).width, ph = R * .165, left = x + m + R * .2 > w - 8, bx = left ? x - m - R * .19 : x + R * .055; g.globalAlpha = a; g.fillStyle = on ? css(INK) : '#fff'; g.shadowColor = 'rgba(13,16,40,.16)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.beginPath(); g.roundRect(bx, y - ph / 2, m + R * .135, ph, ph / 2); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = on ? '#fff' : css(INK); g.fillText(text, bx + R * .0675, y + 1); g.globalAlpha = 1 }
    pins.forEach((c, i) => { const p = at(c.v), s = q.pin[i], me = vpn && c.id === city; s.to = me ? (ease > .97 ? 1.35 : .2) : q.over === i ? 1 : 0; s.step(dt); if (p.z < .05) return; const z = R * (.024 + .014 * s.x); g.fillStyle = me ? css(SAFE) : '#fff'; g.strokeStyle = me ? '#fff' : css(INK); g.lineWidth = R * .013; g.beginPath(); g.arc(p.x, p.y, Math.max(.1, z), 0, 7); g.fill(); g.stroke(); const a = clamp(me ? s.x * 1.6 - 1 : s.x); if (a > .02) label(c.name, p.x, p.y, a, me) })
    const m = at(home); if (m.z > 0) { if (!still()) { const k = (t % 1.6) / 1.6; g.fillStyle = css(blend(RISK, SAFE, clamp(q.tone.x)), .28 * (1 - k)); g.beginPath(); g.arc(m.x, m.y, R * (.03 + k * .09), 0, 7); g.fill() } g.fillStyle = css(blend(RISK, SAFE, clamp(q.tone.x))); g.strokeStyle = '#fff'; g.lineWidth = R * .014; g.beginPath(); g.arc(m.x, m.y, R * .034, 0, 7); g.fill(); g.stroke(); if (risk > .02) label(HOME.name, m.x, m.y, risk, false) }
    return true
  })
  const face = (lon: number, lat: number) => { q.free = false; q.vx = q.vy = 0; q.lon.to = q.lon.x + ((((lon - q.lon.x + 180) % 360) + 360) % 360) - 180; q.lat.to = clamp(lat, -35, 45) }
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } const id = ++turnOf.current; const kept = q.tunnels.some((l) => !l.closing && l.age > HELLO); for (const l of q.tunnels) l.closing = true; setReady(false); if (vpn) { q.tunnels.push({ line, age: 0, tail: 0, closing: false, kept }); face(line.lon, line.lat * .8); snd.tick(1.2); after(calm() ? 0 : HELLO * 1000, () => { if (id !== turnOf.current) return; snd.hum(); setReady(true); setKeys(KEYS) }) } else { face(62, 20); snd.down() } wake() }, [vpn, city]) // eslint-disable-line
  // the keys are thrown away and made new every two minutes, as WireGuard does
  useEffect(() => { if (!ready || !vpn) return; const i = setInterval(() => { if (!held()) setKeys((k) => (k > 1 ? k - 1 : KEYS)) }, 1000); return () => clearInterval(i) }, [ready, vpn])
  return (
    <Card name="route" title="VPN" meta={<label><Swap>{!vpn ? 'Off' : ready ? 'Protected' : 'Agreeing on keys'}</Swap><button type="button" role="switch" aria-checked={vpn} aria-label="VPN" className="switch" onClick={() => setVpn(!vpn)}><i /></button></label>} data-on={vpn}>
      <canvas ref={canvas} className="globe" role="img" aria-label={vpn ? `Traffic leaves from ${here.name}` : `Traffic leaves from ${HOME.name}, unprotected`}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); q.drag = { x: e.clientX, y: e.clientY, moved: 0 }; q.vx = q.vy = 0; q.lon.to = q.lon.x; q.lat.to = q.lat.x; q.lon.v = q.lat.v = 0 }}
        onPointerMove={(e) => { const p = spot(e); q.mx = p.x; q.my = p.y; const d = q.drag; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y, k = 57 / q.box.R; d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy); if (d.moved < 4) return; q.free = true; q.lon.x -= dx * k; q.lat.x = clamp(q.lat.x + dy * k, -60, 70); q.vx = q.vx * .6 - dx * k * 60 * .4; q.vy = q.vy * .6 + dy * k * 60 * .4 }}
        onPointerUp={() => { const d = q.drag; q.drag = null; if (d && d.moved < 4) { q.vx = q.vy = 0; if (q.over >= 0) go(pins[q.over].id) } }} onPointerCancel={() => { q.drag = null }} onPointerLeave={() => { if (!q.drag) q.mx = -99 }} />
      <div className="side">
        <div className="big name"><Swap>{vpn ? here.name : HOME.name}</Swap></div><p className="soft"><i className="dot" data-on={vpn} /><Swap>{vpn ? `${here.ip}, your own is hidden` : `${HOME.ip}, visible to anyone`}</Swap></p><p className="soft keys-in">{vpn && ready ? <span>New keys in {Math.floor(keys / 60)}:{`${keys % 60}`.padStart(2, '0')}</span> : <Swap>{vpn ? 'Nothing leaves until they match' : 'Your provider sees every site'}</Swap>}</p>
        <div className="cities" role="radiogroup" aria-label="Leave from">{CITIES.map((c, i) => <button key={c.id} type="button" role="radio" aria-checked={vpn && city === c.id} tabIndex={(vpn ? city === c.id : !i) ? 0 : -1} onClick={() => (vpn && city === c.id ? setVpn(false) : go(c.id))}
          onKeyDown={(e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (i + d + CITIES.length) % CITIES.length; go(CITIES[n].id); (e.currentTarget.parentElement!.children[n] as HTMLElement).focus() }}>{vpn && city === c.id && <motion.i layoutId="city" transition={{ type: 'spring', visualDuration: .34, bounce: .12 }} />}<b>{c.name}</b><em>{c.ms} ms</em></button>)}</div>
      </div>
    </Card>
  )
}
