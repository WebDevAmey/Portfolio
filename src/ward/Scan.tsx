import { ArrowCounterClockwise, Scan as ScanIcon, Trash, X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { bytes, sha256 } from './sha'
import { same, Snake, type Cell } from './snake'
import { Act, bayer, blend, buzz, calm, Card, clamp, css, Live, mix, Num, rgb, RISK, smooth, snd, spot, Spring, still, Swap, useAfter, useCanvas, useLoop } from './kit'

const COLS = 32, ROWS = 20, FILES = 48216
/** Where the three bad files sit on the disk, and what they are. */
const FOUND = [{ id: 0, c: 8, r: 13, file: 'invoice.pdf.exe', kind: 'Trojan' }, { id: 1, c: 18, r: 5, file: 'free-fonts.pkg', kind: 'Adware' }, { id: 2, c: 26, r: 14, file: 'mouse-helper', kind: 'Spyware' }].map((f) => ({ ...f, /** the fingerprint a scanner looks up, here of the name */ hash: [...bytes(sha256(new TextEncoder().encode(f.file)).out)].slice(0, 5).map((b) => b.toString(16).padStart(2, '0')).join('') }))
const PATHS = ['Applications', 'Documents', 'Downloads', 'Mail', 'Photos', 'Library', 'Startup items', 'Browser add-ons']
const DEEP = rgb('#2a3ae6'), PALE = rgb('#aab6ff')
const noise = (c: number, r: number) => { const s = Math.sin(c * 12.99 + r * 78.23) * 43758.55; return s - Math.floor(s) }
/** Files come in folders, so brightness changes in patches and not dot by dot. */
const field = Array.from({ length: COLS * ROWS }, (_, i) => { const c = i % COLS, r = (i / COLS) | 0; return clamp(.5 + .34 * Math.sin(c * .42 + Math.sin(r * .5) * 1.4) * Math.cos(r * .46 - c * .13) + (noise(c, r) - .5) * .5) })
/** Where it wanders while it waits for you. */
const ROUND: Cell[] = [{ c: 13, r: 17 }, { c: 22, r: 10 }, { c: 13, r: 2 }, { c: 3, r: 8 }], KEYS: Record<string, Cell> = { ArrowRight: { c: 1, r: 0 }, ArrowDown: { c: 0, r: 1 }, ArrowLeft: { c: -1, r: 0 }, ArrowUp: { c: 0, r: -1 } }
type Stage = 'rest' | 'scan' | 'found' | 'clean'

/** Drawn in the same rounded dots as the disk. Pale at the head, deep blue at the tail; what it ate goes down as a red lump that turns blue. */
function drawSnake(g: CanvasRenderingContext2D, z: Snake, cw: number, ch: number, t: number, prey: Cell | null) {
  const n = Math.max(1, Math.floor(z.len)), dot = (c: number, r: number, s: number) => { const e = s * cw; g.beginPath(); g.roundRect((c + .5) * cw - e / 2, (r + .5) * ch - e / 2, e, e, e * .3); g.fill() }
  for (let k = n; k >= 1; k--) { const p = z.at(k * .94), u = k / z.len, lump = z.lumps.reduce((m, x) => Math.max(m, 1 - Math.abs(x - k) / 1.3), 0), done = clamp(Math.max(0, ...z.lumps) / z.len); g.fillStyle = css(blend(blend([255, 255, 255], rgb('#6f80ff'), u), blend(RISK, PALE, done), clamp(lump * 1.3))); dot(p.c, p.r, mix(1.24, .7, u ** 1.7) + clamp(lump) * .62) }
  const h = z.at(0), a = z.dir, b = { c: -a.r, r: a.c }, d = prey ? Math.hypot(prey.c - h.c, prey.r - h.r) : 99, open = clamp(1 - (d - 1) / 3.6), chew = z.lumps.length && z.lumps[z.lumps.length - 1] < 4 ? .5 + .5 * Math.sin(t * 34) : 0, gape = Math.max(open, chew * .35)
  // two jaws that part as it gets close
  g.fillStyle = '#fff'; dot(h.c - a.c * .1, h.r - a.r * .1, 1.6); for (const s of [-1, 1]) dot(h.c + a.c * (.52 + gape * .16) + b.c * s * (.3 + gape * .5), h.r + a.r * (.52 + gape * .16) + b.r * s * (.3 + gape * .5), .84)
  if (!prey && (t % 2.7) < .3) { const l = Math.sin((t % 2.7) / .3 * Math.PI); g.fillStyle = css(PALE); for (const k of [.9, 1.3]) if (l > k - .7) dot(h.c + a.c * (k + .3), h.r + a.r * (k + .3), .3); for (const s of [-1, 1]) if (l > .7) dot(h.c + a.c * 1.9 + b.c * s * .3, h.r + a.r * 1.9 + b.r * s * .3, .28) }
  const shut = (t % 3.9) < .12 ? .12 : 1; g.fillStyle = '#0b0f2a'; for (const s of [-1, 1]) { const e = cw * .34, x = (h.c + .5 + a.c * .16 + b.c * s * .4) * cw, y = (h.r + .5 + a.r * .16 + b.r * s * .4) * ch; g.fillRect(x - e / 2, y - e * shut / 2, e, e * shut) }
}

export function Scan() {
  const [stage, setStage] = useState<Stage>('rest'), [seen, setSeen] = useState(0), [left, setLeft] = useState<number[]>([]), [path, setPath] = useState(''), [open, setOpen] = useState(false), [hunt, setHunt] = useState<number[]>([]), after = useAfter()
  const s = useRef({ p: 0, slow: 0, found: 0, hover: -1, clock: 0, snake: null as Snake | null, hunt: [] as number[], left: [] as number[], pace: 5, round: 0, leaving: false, steer: 0, crumbs: [] as { x: number; y: number; vx: number; vy: number; life: number; red: boolean }[] }), lid = useRef(new Spring(0, 90, 15)), mac = useRef<HTMLDivElement>(null), top = useRef<HTMLDivElement>(null), shade = useRef<HTMLDivElement>(null), glow = useRef<HTMLElement>(null), drag = useRef({ on: false, y: 0, from: 0, moved: false, v: 0, at: 0 })
  const cells = useMemo(() => Array.from({ length: COLS * ROWS }, () => ({ x: new Spring(0, 210, 17), y: new Spring(0, 210, 17), size: new Spring(.3, 230, 17), red: 0, lit: 0, trail: 0 })), []), gone = useRef(FOUND.map(() => 9)), live = useRef(stage); live.current = stage

  const [canvas, wake] = useCanvas((g, w, h, dt) => {
    const q = s.current, cw = w / COLS, ch = h / ROWS, beam = q.p * (COLS + 6) - 3, scanning = live.current === 'scan'; let on = scanning || left.length > 0
    // everything that beats uses this clock, so it stands still on Pause unless you started something
    if (!still() || scanning || q.hunt.length || q.leaving || q.steer > 0) q.clock += dt; const t = q.clock
    const z = q.snake; if (z) {
      on = true; const goal = (): Cell | null => (q.steer > 0 ? null : q.hunt.length ? FOUND[q.hunt[0]] : q.leaving ? { c: COLS - 1, r: clamp(z.cells[0].r, 0, ROWS - 1) } : ROUND[q.round]); q.steer = Math.max(0, q.steer - dt)
      // it wanders slowly, and gets faster the longer it hunts
      q.pace = mix(q.pace, q.leaving ? 24 : q.hunt.length ? 17 : q.steer > 0 ? 9 : 7, 1 - Math.exp(-dt * 3.4))
      if (!still() || q.hunt.length || q.leaving || q.steer > 0) z.step(dt, q.pace, goal, () => (q.hunt.length ? q.left.filter((id) => id !== q.hunt[0]) : q.left).flatMap((id) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => ({ c: FOUND[id].c + a, r: FOUND[id].r + b })))), (p) => {
        if (z.inside(p)) cells[p.r * COLS + p.c].trail = 1; const bad = FOUND.find((f) => q.left.includes(f.id) && same(f, p)); if (bad) bite.current(bad.id); else if (same(p, ROUND[q.round])) q.round = (q.round + 1) % ROUND.length
      })
      if (q.leaving && z.out) q.snake = null
    }
    const near = z && z.at(0), body = z ? Array.from({ length: Math.ceil(z.len) }, (_, k) => z.at(k)) : []
    for (let k = 0; k < 3; k++) if (gone.current[k] < 9) { gone.current[k] += dt; on = true }
    for (let i = 0; i < cells.length; i++) {
      const o = cells[i], c = i % COLS, r = (i / COLS) | 0, bad = FOUND.findIndex((f) => f.c === c && f.r === r), hot = bad >= 0 && left.includes(bad), done = c < beam || live.current === 'found' || live.current === 'clean'
      let dx = 0, dy = 0, wave = 0, sick = 0
      for (const f of FOUND) {
        const ax = c - f.c, ay = r - f.r, d = Math.hypot(ax, ay) || 1, since = gone.current[f.id]
        // a bad file shoulders its neighbours aside; when it is removed they close over it
        if (left.includes(f.id) && d < 3.4) { const fear = near ? clamp(1 - Math.hypot(near.c - f.c, near.r - f.r) / 7) : 0, push = (q.hover === f.id ? .62 : .42) * (1 - fear * .5) * (1 - d / 3.4) * (1 + .22 * Math.sin(t * 5 + f.id)); dx += ax / d * push; dy += ay / d * push }
        // and it tries to spread: red seeps into the cells round it, one dot at a time
        if (left.includes(f.id) && d < 4.2) sick = Math.max(sick, clamp((2.7 + Math.sin(t * 2.1 + f.id * 2) * .7 - d) / 2.4) > bayer(c, r) ? .8 : 0)
        if (since < .22 && d < 5) { dx -= ax / d * .5 * (1 - d / 5); dy -= ay / d * .5 * (1 - d / 5) }
        wave = Math.max(wave, (1 - smooth(0, 2.4, Math.abs(d - since * 26))) * clamp(1 - since / 1.1))
      }
      const lamp = scanning ? Math.max(0, 1 - Math.abs(c + .5 - beam) / 2.6) : 0
      o.x.to = dx; o.y.to = dy; o.size.to = hot ? 1.5 + (q.hover === bad ? .5 : .14 * Math.sin(t * 5 + bad)) : done ? .34 + field[i] * .5 + wave * .3 : .22 + lamp * (.3 + .55 * noise(c + Math.floor(t * 22), r))
      // the snake pushes the dots beside it away and leaves a lit path behind; a bad file shakes when it comes close
      let under = 1; for (let k = 0; k < body.length; k++) { const b = body[k], ax = c - b.c, ay = r - b.r, d = Math.hypot(ax, ay); if (d < 1.9) { under = Math.min(under, smooth(.4, mix(1.5, .9, k / body.length), d)); dx += ax / (d || 1) * (1.9 - d) * .16; dy += ay / (d || 1) * (1.9 - d) * .16 } } o.x.to = dx; o.y.to = dy
      if (hot && near) { const d = Math.hypot(near.c - c, near.r - r), fear = clamp(1 - d / 7); o.x.to += (c - near.c) / (d || 1) * fear * .5 + Math.sin(t * 61) * fear * .2; o.y.to += (r - near.r) / (d || 1) * fear * .5 + Math.sin(t * 53) * fear * .2; o.size.to *= 1 - fear * .28 } else o.size.to *= under
      if (o.trail > 0) { o.trail = Math.max(0, o.trail - dt * 1.5); o.size.to += o.trail * .22; on = true }
      for (const v of [o.x, o.y, o.size]) if (v.step(dt)) on = true
      const lit = done ? 1 : 0; o.lit += (lit - o.lit) * Math.min(1, dt * 7); if (Math.abs(lit - o.lit) > .01) on = true
      const ill = hot ? 1 : sick; o.red += (ill - o.red) * Math.min(1, dt * 7); if (Math.abs(ill - o.red) > .01) on = true
      const base = blend(rgb('#2b3160'), blend(DEEP, PALE, field[i] * field[i] * .9), o.lit), col = blend(blend(base, [255, 255, 255], Math.max(lamp * .85, wave * .8, o.trail * .55)), RISK, o.red), z = Math.max(0, o.size.x) * cw * .82
      g.fillStyle = css(col); g.beginPath(); g.roundRect((c + .5 + o.x.x) * cw - z / 2, (r + .5 + o.y.x) * ch - z / 2, z, z, z * .3); g.fill()
    }
    // the beam and the light it leaves behind, printed as dots
    if (scanning) { const x = beam * cw, u = cw / 3; for (let i = 0; i < 26; i++) { const k = 1 - i / 26, px = x - i * u; if (px < 0 || px > w) continue; g.fillStyle = `rgba(196,206,255,${.2 + k * .5})`; for (let j = 0; j * u < h; j++) if (bayer(Math.round(px / u), j) < k * k * .55) g.fillRect(Math.round(px / u) * u, j * u, u * .6, u * .6) } g.fillStyle = '#fff'; g.fillRect(x - 1, 0, 2, h) }
    if (z) drawSnake(g, z, cw, ch, t, q.hunt.length ? FOUND[q.hunt[0]] : null)
    for (const k of q.crumbs) { k.x += k.vx * dt; k.y += k.vy * dt; k.vx *= Math.exp(-dt * 4); k.vy *= Math.exp(-dt * 4); k.life -= dt * 2.1; const s = cw * .42 * clamp(k.life * 1.5); if (s > .1) { g.fillStyle = css(k.red ? RISK : [255, 255, 255]); g.fillRect((k.x + .5) * cw - s / 2, (k.y + .5) * ch - s / 2, s, s) } } q.crumbs = q.crumbs.filter((k) => k.life > 0); if (q.crumbs.length) on = true
    // with less motion there is no snake: a removed file is boxed in, then the box shuts on nothing
    if (calm()) for (const f of FOUND) { const s = gone.current[f.id]; if (s > .5) continue; const k = 1 - (1 - clamp(s / .42)) ** 3, z = mix(5.2, .3, k) * cw, x = (f.c + .5) * cw, y = (f.r + .5) * ch, a = z * .34; g.strokeStyle = `rgba(255,255,255,${1 - smooth(.3, .5, s)})`; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + i * z / 2, y + j * (z / 2 - a)); g.lineTo(x + i * z / 2, y + j * z / 2); g.lineTo(x + i * (z / 2 - a), y + j * z / 2) } g.stroke() }
    if (glow.current) { glow.current.style.opacity = scanning ? '1' : '0'; glow.current.style.transform = `translateX(${(q.p * 130 - 55).toFixed(1)}%)` }
    return on
  })
  useEffect(() => { wake() }, [left, stage, wake])

  /** The snake slides in from the left and wanders until you point it at something. */
  const call = () => { const q = s.current; if (q.snake && !q.leaving) return; q.snake = new Snake(COLS, ROWS, 9); q.leaving = false; q.round = 0; q.pace = 14; snd.hum(); wake() }
  const bite = useRef((_: number) => {}); bite.current = (id) => {
    const q = s.current, f = FOUND[id], d = q.snake!.dir; q.snake!.eat(); gone.current[id] = 0; q.hunt = q.hunt.filter((x) => x !== id); q.left = q.left.filter((x) => x !== id); setHunt(q.hunt); setLeft(q.left); snd.key(); after(70, snd.thock); buzz(16)
    for (let i = 0; i < 12; i++) { const a = Math.atan2(d.r, d.c) + (Math.random() - .5) * 2.6, v = 6 + Math.random() * 14; q.crumbs.push({ x: f.c, y: f.r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .6 + Math.random() * .5, red: i % 3 > 0 }) }
    if (!q.left.length && live.current === 'found') { q.leaving = true; after(620, () => { live.current = 'clean'; setStage('clean'); snd.good() }) }
  }
  /** One lid angle drives everything: the lid, how high the camera looks from, and the light on the screen. */
  const pose = (dt: number) => {
    const on = drag.current.on ? false : lid.current.step(dt), a = lid.current.x
    top.current!.style.transform = `translateY(-.22em) rotateX(${(-90 + a * 101).toFixed(2)}deg)`; mac.current!.style.transform = `translateY(${mix(-3.6, 0, a).toFixed(2)}em) rotateX(${mix(-37, -17, clamp(a)).toFixed(2)}deg)`
    shade.current!.style.opacity = clamp(1 - smooth(.35, .95, a)).toFixed(3); return on
  }, wakeLid = useLoop(pose)
  useEffect(() => { pose(0); wakeLid() }, []) // eslint-disable-line
  const swing = (to: number, v = 0) => { const was = lid.current.to; lid.current.to = to; lid.current.v += v; setOpen(to > 0); if (was !== to) to ? snd.hum() : after(190, snd.slam); wakeLid() }

  const run = useLoop((dt) => {
    const q = s.current; if (live.current !== 'scan' || lid.current.x < .55) return live.current === 'scan'
    // the beam slows down where it finds something, so you see it notice
    q.slow = Math.max(0, q.slow - dt); q.p = Math.min(1, q.p + dt / (calm() ? 1.2 : q.slow > 0 ? 34 : 4.4)); const beam = q.p * (COLS + 6) - 3
    const next = FOUND[q.found]; if (next && beam > next.c + .5) { q.found++; q.slow = .5; snd.found(); buzz([12, 50, 12]); q.left = [...q.left, next.id]; setLeft(q.left) }
    setSeen(Math.round(FILES * q.p ** 1.15)); setPath(PATHS[Math.min(PATHS.length - 1, Math.floor(q.p * PATHS.length))])
    if (q.p >= 1) { live.current = 'found'; setStage('found'); if (!calm()) call(); return false } return true
  })
  const start = () => { Object.assign(s.current, { snake: null, hunt: [], left: [], crumbs: [], leaving: false }); setHunt([]); s.current.p = 0; s.current.found = 0; s.current.slow = 0; setLeft([]); setSeen(0); setPath(PATHS[0]); live.current = 'scan'; setStage('scan'); if (!lid.current.to) swing(1); after(lid.current.x > .6 ? 0 : 420, run) }
  const remove = (id: number) => { if (!left.includes(id)) return; if (!calm()) { const q = s.current; if (q.hunt.includes(id)) return; q.hunt = [...q.hunt, id]; setHunt(q.hunt); snd.tick(1.2); buzz(8); if (live.current === 'found') call(); return } const rest = left.filter((x) => x !== id); gone.current[id] = 0; s.current.left = rest; setLeft(rest); snd.thock(); buzz(14); if (!rest.length && live.current === 'found') after(420, () => { live.current = 'clean'; setStage('clean'); snd.good() }) }
  /** Nearest first, the way a hungry snake would. */
  const removeAll = () => { const h = s.current.snake?.at(0) ?? { c: 0, r: 9 }; if (calm()) return removeCalm(); [...left].sort((a, b) => Math.hypot(FOUND[a].c - h.c, FOUND[a].r - h.r) - Math.hypot(FOUND[b].c - h.c, FOUND[b].r - h.r)).forEach(remove) }
  const removeCalm = () => left.forEach((id, i) => after(i * 170, () => { gone.current[id] = 0; setLeft((l) => l.filter((x) => x !== id)); snd.thock(); if (i === left.length - 1) after(420, () => { live.current = 'clean'; setStage('clean'); snd.good() }) }))
  const reset = () => { live.current = 'rest'; setStage('rest'); Object.assign(s.current, { p: 0, snake: null, hunt: [], left: [], crumbs: [], leaving: false }); setSeen(0); setHunt([]); setLeft([]); swing(0) }
  const settle = (to: 0 | 1, v = 0) => { swing(to, v); if (to && live.current === 'rest') start(); else if (to && live.current === 'scan') run() }

  const sub = stage === 'rest' ? 'files to check' : stage === 'scan' ? `Checking ${path}` : stage === 'found' ? hunt.length ? `Eating ${FOUND[hunt[0]].file}` : `files checked, ${left.length} ${left.length === 1 ? 'threat' : 'threats'}` : 'files checked, all safe'
  return (
    <Card name="scan" title="Mac scan" meta={<Swap>{stage === 'rest' ? 'Last scan 9 days ago' : stage === 'scan' ? 'Scanning' : 'Just now'}</Swap>} data-risk={left.length > 0}>
      <div className="split">
        <div className="side">
          <div className="big">{stage === 'scan' ? <Live text={seen.toLocaleString('en-US')} /> : <Num text={(stage === 'rest' ? FILES : seen).toLocaleString('en-US')} />}</div><p className="soft"><Swap>{sub}</Swap></p>
          <ul className="found"><AnimatePresence initial={false}>{FOUND.filter((f) => left.includes(f.id)).map((f) => (
            <motion.li key={f.id} initial={{ opacity: 0, x: 26, filter: 'blur(4px)' }} animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, x: 26, height: 0, filter: 'blur(4px)' }} transition={{ type: 'spring', visualDuration: .34, bounce: 0 }}>
              <button type="button" data-next={hunt.includes(f.id)} onClick={() => remove(f.id)} aria-label={`Remove ${f.file}, ${f.kind}`} onPointerEnter={() => { s.current.hover = f.id }} onPointerLeave={() => { s.current.hover = -1 }}><i /><b>{f.file}</b><em>{f.kind}</em><X weight="bold" /></button>
            </motion.li>))}</AnimatePresence></ul>
          <div className="foot"><Act label={stage === 'found' && left.length ? 'Remove all' : 'Scan this Mac'} icon={stage === 'found' ? <Trash weight="bold" /> : <ScanIcon weight="bold" />} busy={stage === 'scan' || (stage === 'found' && (!left.length || hunt.length === left.length))} done={stage === 'clean' && 'All clear'} undo={{ label: 'Scan again', icon: <ArrowCounterClockwise weight="bold" />, onAct: reset }} onAct={() => (stage === 'found' ? removeAll() : start())} /></div>
        </div>
        <div className="desk" role="button" tabIndex={0} aria-label={open ? `Close the lid${stage === 'found' && !calm() ? '. Arrow keys steer the snake' : ''}` : 'Open the lid to scan'} aria-pressed={open}
          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); settle(open ? 0 : 1) } const way = KEYS[e.key], q = s.current; if (e.target === e.currentTarget && way && q.snake && !q.leaving) { e.preventDefault(); q.snake.want = way; q.steer = 2.4; wake() } }}
          onPointerDown={(e) => { if (e.button || (e.target as Element).closest('.bug')) return; e.currentTarget.setPointerCapture(e.pointerId); lid.current.v = 0; Object.assign(drag.current, { on: true, y: e.clientY, from: lid.current.x, moved: false, v: 0, at: performance.now() }) }}
          onPointerMove={(e) => { const d = drag.current; if (!d.on) return; const { h } = spot(e), dy = (d.y - e.clientY) / (h * .62); if (Math.abs(d.y - e.clientY) > 4) d.moved = true; if (!d.moved) return; const raw = d.from + dy, to = raw > 1 ? 1 + (raw - 1) * .18 : Math.max(0, raw), n = performance.now(); d.v = mix(d.v, (to - lid.current.x) / Math.max(.004, (n - d.at) / 1000), .5); d.at = n; lid.current.x = to; pose(0) }}
          onPointerUp={() => { const d = drag.current; if (!d.on) return; d.on = false; if (!d.moved) return settle(open ? 0 : 1); const v = clamp(d.v, -9, 9); settle(lid.current.x + v * .14 > .5 ? 1 : 0, v * .4) }}
          onPointerCancel={() => { drag.current.on = false; settle(open ? 1 : 0) }}>
          <div className="mac" ref={mac}>
            <div className="base"><div className="keys">{[14, 14, 13, 12, 8].map((n, r) => <span key={r}>{Array.from({ length: n }, (_, k) => <i key={k} style={{ flex: r === 4 && k === 3 ? 5 : (r === 2 && (k === 0 || k === 12)) || (r === 3 && (k === 0 || k === 11)) ? 1.7 : 1 }} />)}</span>)}<em ref={glow} /></div><div className="pad" /></div>
            <div className="lip" />
            <div className="lid" ref={top}>
              <div className="screen"><canvas ref={canvas} aria-hidden />
                {FOUND.map((f) => left.includes(f.id) && <button key={f.id} type="button" className="bug" tabIndex={-1} aria-hidden style={{ left: `${(f.c + .5) / COLS * 100}%`, top: `${(f.r + .5) / ROWS * 100}%` }} onClick={(e) => { e.stopPropagation(); remove(f.id) }} onPointerEnter={() => { s.current.hover = f.id }} onPointerLeave={() => { s.current.hover = -1 }}><span>{f.kind}<em>{f.hash}</em></span></button>)}
                <div className="shade" ref={shade} />
              </div>
              <div className="back"><svg viewBox="0 0 24 24" aria-hidden><path d="M12 2.6 20 5.8v5.9c0 4.7-3.2 8.2-8 9.9-4.800-1.700-8-5.200-8-9.900V5.800z" /></svg></div><div className="rim" /><div className="hinge" />
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
