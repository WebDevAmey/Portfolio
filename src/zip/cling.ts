import { goo, SKINS, type Lump, type Skin, type Strand } from './goo'
import { speaker } from './sound'
/** The behaviour: a sticky body that reaches for the pointer, grabs files, swallows them, and closes itself with a zip. */
export const MANY = SKINS, REACH = 74, TEAR = 150, SNAP = 176, TRACK = 0.59
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export class Spring {
  v = 0; to: number
  constructor(public x: number, public k = 170, public c = 20) { this.to = x }
  step(dt: number, still = false) { if (still) { this.x = this.to; this.v = 0; return false } const n = Math.ceil(dt / 0.004), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h } if (Math.abs(this.to - this.x) < 2e-3 && Math.abs(this.v) < 2e-2) { this.x = this.to; this.v = 0; return false } return true }
  jump(x: number) { this.x = this.to = x; this.v = 0 }
}
/** How big the finished file is drawn: a side shrinks by the cube root, so it reads as smaller but never gets lost. */
export const shrink = (raw: number, small: number) => raw ? clamp(Math.cbrt(small / raw), 0.66, 1) : 1
/** The body sits a little low, to leave room for the title. */
export const middle = (h: number) => h / 2 + 22
/** Where the files wait: a row above the body and a row below it. */
export function homes(n: number, w: number, h: number) {
  const top = Math.ceil(n / 2), most = Math.max(1, top), side = Math.min(104, (w - 40) / most - 12), out: { x: number; y: number; r: number }[] = []
  for (let i = 0; i < n; i++) { const up = i < top, k = up ? top : n - top, j = up ? i : i - top, gap = Math.min(side + 40, (w - 32) / k), u = j - (k - 1) / 2; out.push({ x: w / 2 + u * gap + (up ? 0 : k === top ? Math.min(14, w / 90) : 0), y: middle(h) + (up ? -1 : 1) * (Math.min(122, h * 0.28) - Math.abs(u) * 4) + ((i * 7) % 3 - 1) * 4, r: (((i * 5) % 7) - 3) * 1.7 }) }
  return { side, at: out }
}
/** The point of a box nearest to p, and how far p is from the box. */
export const nearest = (p: number[], b: { x: number; y: number; hw: number; hh: number }, inset = 0) => { const x = clamp(p[0], b.x - Math.max(0, b.hw - inset), b.x + Math.max(0, b.hw - inset)), y = clamp(p[1], b.y - Math.max(0, b.hh - inset), b.y + Math.max(0, b.hh - inset)); return { x, y, d: Math.hypot(p[0] - x, p[1] - y) } }
/** Reads a value off a list of [time, value] points, easing from each one to the next. */
export const along = (c: number, k: [number, number][]) => { for (let i = 1; i < k.length; i++) if (c < k[i][0]) return mix(k[i - 1][1], k[i][1], smooth(k[i - 1][0], k[i][0], c)); return k[k.length - 1][1] }
/** Closing, start to end: the contents churn, strands lace the mouth and draw it in, three presses pack it down, and then the slider climbs slowly. The bag itself only ever gets smaller. */
export const CLIMB: [number, number][] = [[0, 0], [0.52, 0], [0.71, 0.42], [0.77, 0.46], [0.97, 1]]
export const PACKED: [number, number][] = [[0, 0], [0.29, 0.03], [0.35, 0.15], [0.38, 0.15], [0.43, 0.28], [0.46, 0.28], [0.52, 0.4], [0.97, 1]]
const PRESS: [number, number][] = [[0, 0], [0.29, 0], [0.34, 1], [0.38, 0.1], [0.42, 1], [0.46, 0.1], [0.51, 1], [0.6, 0]], CHURN: [number, number][] = [[0, 0.6], [0.08, 1], [0.32, 1], [0.6, 0.6], [0.92, 0]], DRAWN: [number, number][] = [[0, 0], [0.12, 0], [0.32, 0.45], [0.52, 0.62], [1, 0.8]], LACES = [0.04, 0.2, 0.36, 0.52], CLOSE = 3.9
export type Phase = 'open' | 'part' | 'work' | 'shut'
export type Parts = { body: HTMLElement; back: HTMLElement; slider: HTMLElement; pull: HTMLElement; tile: (id: number) => HTMLElement | null }
export type Hooks = { /** how far along, 0 to 1, and how many are in */ frame: (p: number, inside: number) => void; state: (p: Phase) => void; tookOut: (id: number) => void; calm: () => boolean; /** it is full and pressing everything together */ squeeze: (on: boolean) => void }
type Tile = { id: number; ar: number; x: Spring; y: Spring; r: Spring; s: Spring; a: Spring; b: Spring; skin: Spring; hold: boolean; in: boolean; reel: boolean; tear: number; wait: number; new: boolean; /** drawn behind the body, so it comes out of the mouth */ back: boolean }

export function cling(canvas: HTMLCanvasElement, parts: Parts, hooks: Hooks) {
  const view = goo(canvas); if (!view) return null
  const say = speaker(), body = { x: new Spring(0, 190, 13), y: new Spring(0, 190, 13), w: new Spring(150, 210, 12), h: new Spring(60, 210, 12), r: new Spring(30, 170, 22), zip: new Spring(0, 150, 24), slide: new Spring(1, 240, 22), swing: new Spring(0, 120, 6.5), flip: new Spring(0, 260, 17), squash: new Spring(0, 340, 13), mouth: new Spring(0, 170, 15) }
  let w = 1, h = 1, tiles: Tile[] = [], raf = 0, was = 0, now = 0, phase: Phase = 'open', total = 0, inside = 0, small = 1, hot = 0, held: { id: number; x: number; y: number; ox: number; oy: number } | null = null, tug: { x: number; y: number; dx: number; dy: number } | null = null, slid: number | null = null, closing: number | null = null, ticks = 0, mute = false, tries = 0, nap = 0, idle = 0, bait = 0
  const tip = { x: new Spring(0, 520, 30), y: new Spring(0, 520, 30), on: false, live: false, k: new Spring(0, 260, 20), px: 0, py: 0 }, bits: (Strand & { t: number })[] = [], later: { at: number; do: () => void }[] = []
  /** What rolls about inside: each drifts on its own path and turns as it goes. */
  const things = [[0.9, 1.3, 0, 15, 20, 1], [1.2, 0.8, 1.9, 19, 13, -1.3], [0.7, 1.1, 3.7, 13, 17, 0.8], [1.4, 0.9, 5.1, 16, 12, 1.5], [1, 1.5, 2.8, 12, 12, -0.9]], lift = new Spring(0, 120, 18), laces = LACES.map(() => new Spring(0, 150, 15)), peeks = [new Spring(0, 160, 15), new Spring(0, 160, 15)]; let full = false, churn = 0, packed = 0, beat = 0
  /** Loose while files go in, firm from the moment it is full, so the bag keeps its size. */
  const firm = (on: boolean) => { for (const s of [body.w, body.h]) { s.k = on ? 620 : 210; s.c = on ? 42 : 12 } }
  const after = (sec: number, f: () => void) => { later.push({ at: now + (hooks.calm() ? 0 : sec), do: f }); wake() }, set = (p: Phase) => { if (p !== phase) { phase = p; hooks.state(p) } }
  const box = () => ({ x: body.x.x, y: body.y.x, hw: Math.max(12, body.w.x / 2 * (1 - body.squash.x * 0.55)), hh: Math.max(12, body.h.x / 2 * (1 + body.squash.x)) })
  const pill = () => { firm(false); const m = Math.min(1, w / 520); body.w.to = (inside ? 118 + inside * 9 : 164) * mix(0.94, 1, m); body.h.to = inside ? 66 + inside * 3 : 64; body.r.to = 46; body.zip.to = 0; body.mouth.to = 0 }
  const block = () => { const k = phase === 'shut' ? small : 1; body.w.to = 136 * k; body.h.to = 164 * k; body.r.to = 32 * k; body.zip.to = 1 }
  const swallow = (t: Tile) => { t.in = true; t.back = false; t.reel = t.hold = false; inside = tiles.filter((q) => q.in).length; body.squash.v += 1.5; body.w.v += 190; body.x.v += clamp(t.x.v * 0.12, -90, 90); body.y.v += clamp(t.y.v * 0.12, -90, 90); say.gulp(inside); navigator.vibrate?.(8); pill(); if (tiles.every((q) => q.in)) { set('work'); after(0.24, seal) } else if (phase === 'open') set('part') }
  const seal = () => { full = true; packed = churn = 0; beat = 0; hooks.squeeze(true); block(); body.w.k = body.h.k = 230; body.w.c = body.h.c = 24; body.slide.jump(1); body.mouth.to = 38; say.push(0.8); after(0.3, () => { closing = 0; ticks = 0 }) }
  const sealed = () => { closing = null; full = false; hooks.squeeze(false); for (const s of [lift, ...laces, ...peeks]) s.jump(0); body.slide.jump(0); body.mouth.jump(0); set('shut'); block(); firm(true); body.w.v = body.h.v = 0; body.squash.jump(0); body.x.v = 0; body.y.v = 0; body.flip.to = 0; body.swing.v += 7; say.lock(); navigator.vibrate?.([10, 24, 16]) }
  const snap = (t: Tile) => { if (!t.hold) return; t.hold = false; const b = box(), n = nearest([t.x.x, t.y.x], b); t.a.x = 0.62; t.b.x = 0.38; t.a.to = t.b.to = 0; t.a.v = t.b.v = -2; t.skin.to = 0; body.x.v -= (t.x.x - n.x) * 1.1; body.y.v -= (t.y.x - n.y) * 1.1; say.snap() }
  const spit = (all = true) => { const l = tiles.filter((t) => t.in), hs = homes(tiles.length, w, h).at; let k = 0; for (const t of l) { const wait = 0.02 + 0.045 * k++, at = hs[tiles.indexOf(t)], b = box(); after(wait, () => { if (!t.in) return; t.in = false; t.new = false; t.x.jump(body.x.x); t.y.jump(body.y.x - b.hh * 0.3); const dx = at.x - t.x.x, dy = at.y - t.y.x, m = Math.hypot(dx, dy) || 1; t.x.v = dx / m * 900; t.y.v = dy / m * 900; t.s.jump(0.35); t.s.to = 1; t.back = dy < 0; t.hold = true; t.tear = m * 0.6; after(0.24, () => { if (!t.reel && held?.id !== t.id) snap(t) }); t.a.jump(1); t.b.jump(1); t.skin.jump(1); t.skin.to = 0.6; inside = tiles.filter((q) => q.in).length; body.squash.v -= 0.9; pill(); say.pop(k) }) } if (all) after(0.05 + 0.045 * k, () => { inside = 0; mute = false; pill(); set('open') }) }

  function step(dt: number) {
    now += dt; const q = hooks.calm(); let on = false; const go = (s: Spring) => { if (s.step(dt, q)) on = true }
    for (const l of later.filter((l) => l.at <= now)) { later.splice(later.indexOf(l), 1); l.do() } if (later.length) on = true
    const b = box()
    // the pointer: comes close and it sticks, goes too far and it tears
    if (tip.on && phase !== 'work') { const n = nearest([tip.px, tip.py], b); if (!tip.live && n.d < (hot ? REACH * 1.3 : REACH) && !held) { tip.live = true; tip.k.to = 1; tip.x.jump(n.x); tip.y.jump(n.y); say.touch() } else if (tip.live && (n.d > TEAR || held)) { tip.live = false; tip.k.to = 0; bits.push({ ax: tip.x.x, ay: tip.y.x, bx: mix(n.x, tip.x.x, 0.55), by: mix(n.y, tip.y.x, 0.55), ra: 4.5, rb: 1.5, thin: 0, bow: 6, t: 0 }); body.x.v -= (tip.px - n.x) * 1.6; body.y.v -= (tip.py - n.y) * 1.6; if (n.d < TEAR * 2) say.snap() } if (tip.live) { tip.x.to = tip.px; tip.y.to = tip.py } } else if (tip.live) { tip.live = false; tip.k.to = 0; if (tip.on) tip.k.v -= 6 }
    if (!tip.live) { tip.x.to = b.x; tip.y.to = b.y } for (const s of [tip.x, tip.y, tip.k]) go(s)
    const pull = tip.live && !q ? 0.13 : 0, tx = w / 2 + (tug ? tug.dx * 0.42 : (tip.px - w / 2) * pull), ty = middle(h) + (tug ? tug.dy * 0.42 : (tip.py - middle(h)) * pull)
    body.x.to = tx; body.y.to = ty + (phase === 'shut' ? -6 : 0)
    // full: it all happens inside a bag that keeps its size
    if (full) {
      on = true; if (closing !== null) closing += dt / CLOSE
      const c = clamp(closing ?? 0), g = along(c, CLIMB), press = along(c, PRESS), stir = along(c, CHURN), old = body.slide.x; packed = along(c, PACKED); churn += dt * (1.6 + stir * 3.4)
      const k = mix(1, small, packed) * (1 - press * 0.035), sway = Math.sin(churn * 1.7) * 1.6 * stir; body.w.to = 136 * k + sway; body.h.to = 164 * k - sway - press * 4; body.r.to = 32 * k; lift.to = stir; body.mouth.to = 38 * (1 - along(c, DRAWN)); body.r.c = 26
      if (closing !== null) { body.slide.jump(q ? 0 : 1 - g); body.swing.v += (body.slide.x - old) * 190 * dt * 60; body.flip.to = c > 0.5 ? 1 : 0 }
      laces.forEach((l, i) => { const live = c > 0.07 + i * 0.05; if (live && !l.to) { l.to = 1; say.touch() } }); peeks.forEach((p, i) => { p.to = Math.max(0, (0.36 + 0.3 * Math.sin(churn * 1.15 + i * 2.6)) * (1 - smooth(0.24, 0.5, c)) + 0.1 * (1 - smooth(0.6, 0.8, c))) })
      const at = c > 0.46 ? 3 : c > 0.38 ? 2 : c > 0.29 ? 1 : 0; if (at > beat) { beat = at; say.push(0.75); if (at === 3) say.air(); navigator.vibrate?.(10) }
      if (closing !== null && (c >= 0.98 || q)) sealed()
    }
    for (const s of [lift, ...laces, ...peeks]) go(s)
    if (slid !== null) { body.slide.to = slid; body.mouth.to = 34 * smooth(0, 0.35, slid); block() }
    const teeth = Math.floor(body.slide.x * 13); if (teeth !== ticks) { if (body.zip.to) say.tooth(clamp(Math.abs(body.slide.v) / 4 + 0.35)); ticks = teeth; navigator.vibrate?.(3) }
    for (const s of Object.values(body)) go(s)
    // a small nudge while nobody does anything: it feels for the nearest file and gives up. Three times at most.
    if (!q && phase === 'open' && !hot && !tip.on && tiles.length && tries < 3 && idle > 0 && now > idle) { idle = now + 6; tries++; bait = now + 0.5 } const luring = now < bait; if (luring) on = true
    const hs = homes(tiles.length, w, h)
    for (const t of tiles) {
      if (t.in) continue; const i = tiles.indexOf(t), at = hs.at[i], mine = held?.id === t.id, n = nearest([t.x.x, t.y.x], b), ux = (n.x - t.x.x) / (n.d || 1), uy = (n.y - t.y.x) / (n.d || 1); if (t.wait > 0) { t.wait -= dt; on = true; continue }
      const want = hot && !held ? hot : 0
      if (mine) { t.x.k = t.y.k = 900; t.x.c = t.y.c = 60; t.x.to = held!.x; t.y.to = held!.y; if (!t.hold && n.d < 84 && phase !== 'work') { t.hold = true; t.tear = SNAP; t.a.to = t.b.to = 1; t.skin.to = 1; say.touch() } }
      else if (t.reel) { t.x.k = t.y.k = 120; t.x.c = t.y.c = 11; t.x.to = b.x; t.y.to = b.y }
      else { t.x.k = t.y.k = 150; t.x.c = t.y.c = 15; const lean = (t.hold ? 14 : want * 9); t.x.to = at.x + ux * lean; t.y.to = at.y + uy * lean }
      if (t.hold && !t.reel && n.d > t.tear) snap(t)
      if (!t.hold) { t.a.to = want ? 0.42 * want + 0.06 * (i % 3) : luring && i === (tries * 2) % tiles.length ? 0.55 : 0; t.b.to = 0 }
      if (t.reel) { const near = clamp((n.d - 4) / 70); t.s.to = mix(0.3, 1, near); t.skin.to = 1; if (n.d < 9 || q) { swallow(t); continue } } else if (!mine) t.s.to = 1; else t.s.to = t.hold ? 1 : 1.07
      t.r.to = mine ? clamp(t.x.v * 0.01, -9, 9) : t.reel ? at.r * 2 : at.r
      for (const s of [t.x, t.y, t.r, t.s, t.a, t.b, t.skin]) go(s)
    }
    for (let i = bits.length - 1; i >= 0; i--) { const s = bits[i]; s.t += dt / 0.26; s.bx = mix(s.bx, s.ax, 1 - Math.exp(-dt * 18)); s.by = mix(s.by, s.ay, 1 - Math.exp(-dt * 18)); s.ra = 4.5 * (1 - s.t); s.ay += 60 * dt * s.t; if (s.t >= 1 || q) bits.splice(i, 1); on = true }
    if (!on && idle && tries < 3 && phase === 'open' && !q && !nap) nap = window.setTimeout(() => { nap = 0; now = Math.max(now, idle + 0.01); wake() }, Math.max(0, idle - now) * 1000)
    return on
  }
  function paint() {
    const b = box(), strands: Strand[] = [], skins: Skin[] = [], side = homes(tiles.length, w, h).side, wire = (tx: number, ty: number, a: number, e: number, joined: boolean, thick: number, seed: number) => {
      const n = nearest([tx, ty], b, 20), dx = tx - n.x, dy = ty - n.y, d = Math.hypot(dx, dy) || 1
      if (joined && a > 0.96) { const edge = nearest([tx, ty], b).d, thin = clamp(edge / TEAR); strands.push({ ax: n.x, ay: n.y, bx: tx, by: ty, ra: 17 * thick, rb: 12 * thick, thin: (thick < 1 ? 5.4 : 12.5) * thick * smooth(0, 0.85, thin), bow: 0 }); if (edge > (thick < 1 ? 58 : 26)) for (const s of [-1, 1]) { const m = nearest([n.x - dy / d * 34 * s, n.y + dx / d * 34 * s], b, 9); strands.push({ ax: m.x, ay: m.y, bx: tx + dy / d * -5 * s, by: ty + dx / d * 5 * s, ra: 5, rb: 1.8, thin: 1.8 + thin, bow: s * (seed % 2 ? 9 : 5) * (1 - thin) }) } return }
      if (a > 0.02) strands.push({ ax: n.x, ay: n.y, bx: n.x + dx * a, by: n.y + dy * a, ra: 17 * thick, rb: mix(7, 4, a) * thick, thin: 3 * a, bow: Math.sin(now * 9 + seed) * 5 * a })
      if (e > 0.02) strands.push({ ax: tx, ay: ty, bx: tx - dx * e, by: ty - dy * e, ra: 12, rb: 3, thin: 2, bow: -6 * e })
    }
    const k = tip.k.x; if (k > 0.02) { const n = nearest([tip.x.x, tip.y.x], b); if (n.d < 1) { const deep = Math.min(b.hw - Math.abs(tip.x.x - b.x), b.hh - Math.abs(tip.y.x - b.y)), r = 15 * k * (1 - smooth(3, 17, deep)); if (r > 0.5) strands.push({ ax: tip.x.x, ay: tip.y.x, bx: tip.x.x, by: tip.y.x + 0.1, ra: r, rb: r, thin: 0, bow: 0 }) } else wire(tip.x.x, tip.y.x, 1, 0, true, 0.78 * k, 1) }
    const show = [1, 0].map((i) => tiles[i % Math.max(1, tiles.length)]?.id).filter((id, i, l) => l.indexOf(id) === i)
    for (const t of tiles) { const el = parts.tile(t.id); if (!el) continue; const tw = side * Math.min(1, t.ar), th = side * Math.min(1, 1 / t.ar), fast = Math.hypot(t.x.v, t.y.v), stretch = t.reel ? clamp(fast / 3200, 0, 0.35) : 0, along = fast ? (t.y.v / fast) ** 2 : 0, sx = t.s.x * (1 + stretch * (1 - 1.5 * along)), sy = t.s.x * (1 + stretch * (1.5 * along - 0.5))
      el.style.width = `${tw.toFixed(1)}px`; el.style.height = `${th.toFixed(1)}px`; const j = full && t.in ? show.indexOf(t.id) : -1, out = j < 0 ? 0 : peeks[j].x
      if (out > 0.02) { const z = [56, 54][j] / side, lean = [5, -13][j]; el.style.zIndex = '0'; el.style.visibility = ''; (el.lastElementChild as HTMLElement).style.opacity = '0'; el.style.transform = `translate3d(${(b.x + [4, -13][j] * out - tw / 2).toFixed(2)}px,${(b.y - b.hh + th * z / 2 + 16 - out * [48, 58][j] - th / 2).toFixed(2)}px,0) rotate(${(lean + Math.sin(churn * 1.6 + j * 2) * 6).toFixed(2)}deg) scale(${z.toFixed(3)})`; continue }
      if (t.back && t.y.x < b.y - b.hh - 12) t.back = false; el.style.zIndex = t.back ? '0' : ''
      el.style.visibility = t.in || t.wait > 0 ? 'hidden' : ''; if (t.in || t.wait > 0) continue
      el.style.transform = `translate3d(${(t.x.x - tw / 2).toFixed(2)}px,${(t.y.x - th / 2).toFixed(2)}px,0) rotate(${t.r.x.toFixed(2)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`; (el.lastElementChild as HTMLElement).style.opacity = String(t.reel ? 1 - smooth(4, 74, nearest([t.x.x, t.y.x], b).d) : 0)
      wire(t.x.x, t.y.x, t.a.x, t.b.x, t.hold, 1, t.id); if (t.skin.x > 0.03) { const g = 5 * t.skin.x - 3; skins.push({ x: t.x.x, y: t.y.x, hw: tw / 2 * sx + g, hh: th / 2 * sy + g, r: 14, turn: t.r.x * Math.PI / 180 }) } }
    strands.push(...bits)
    const track = b.hh * 2 * TRACK, top = 12, y = top + body.slide.x * (track - top - 8), lumps: Lump[] = [], threads: Strand[] = []
    if (full) {
      // sticky strands shoot from lip to lip, catch, and shorten. The top one is thrown over whatever sticks out.
      const gap = Math.max(0, body.mouth.x), lip = (v: number) => { const t = clamp((y - v) / Math.max(1, track)); return gap * 1.16 * t * t / (t + 0.16) }
      laces.forEach((l, i) => { const v = 13 + LACES[i] * (track - 20); if (l.x < 0.02 || v > y - 12 || lip(v) < 2.5) return; const s = i % 2 ? -1 : 1, fat = clamp(1.7 + lip(v) * 0.16, 1.7, 5), slant = (i % 2 ? 7 : -5), w1 = lip(v) + 7, w2 = lip(v + slant) + 7, e = Math.min(1.04, l.x), taut = smooth(0.1, 0.34, clamp(closing ?? 0) - i * 0.03); threads.push({ ax: b.x - s * w1, ay: b.y - b.hh + v, bx: b.x + s * mix(-w1, w2, e), by: b.y - b.hh + v + slant * e, ra: fat, rb: fat * mix(0.55, 1, smooth(0.8, 1, e)), thin: fat * mix(0.6, 0.42, taut), bow: s * ((i ? 5 : -20) * (1 - taut) + Math.sin(churn * 2.3 + i * 1.7) * 1.6 * (1 - taut * 0.5)) }) })
      const k = b.hw / 68; if (lift.x > 0.02) things.forEach(([fx, fy, ph, hw, hh, sp]) => lumps.push({ x: b.x + Math.sin(churn * fx + ph) * b.hw * 0.6, y: b.y + b.hh * 0.14 + Math.cos(churn * fy + ph) * b.hh * 0.56, hw: hw * k, hh: hh * k, turn: churn * 0.45 * sp + ph, lift: lift.x * (0.75 + 0.25 * Math.sin(churn * 1.3 + ph)) }))
    }
    view!.draw({ ...b, r: body.r.x, zip: clamp(body.zip.x), mouth: Math.max(0, body.mouth.x) * clamp(body.zip.x), slide: y, strands: [...threads, ...strands], skins, laces: threads.length, lumps }, track)
    parts.body.style.transform = `translate3d(${(b.x - b.hw).toFixed(2)}px,${(b.y - b.hh).toFixed(2)}px,0)`; parts.body.style.width = `${(b.hw * 2).toFixed(1)}px`; parts.body.style.height = `${(b.hh * 2).toFixed(1)}px`
    parts.body.toggleAttribute('data-block', !!body.zip.to && !full); parts.body.toggleAttribute('data-mute', mute || full); parts.back.style.transform = `translate3d(${(b.x - Math.min(b.hw - 26, 46)).toFixed(2)}px,${(b.y - b.hh + 5).toFixed(2)}px,0)`; parts.back.style.width = `${(Math.min(b.hw - 26, 46) * 2).toFixed(1)}px`; parts.back.style.height = `${(b.hh * 1.5).toFixed(1)}px`; parts.back.style.opacity = body.mouth.x > 1 ? clamp(body.zip.x * 1.5 - 0.5).toFixed(2) : '0'; parts.slider.style.transform = `translate3d(${b.x.toFixed(2)}px,${(b.y - b.hh + y).toFixed(2)}px,0) scale(${mix(0.4, 1, clamp(body.zip.x)).toFixed(3)})`; parts.slider.style.opacity = clamp(body.zip.x * 1.6 - 0.6).toFixed(2); parts.pull.style.transform = `rotate(${clamp(body.swing.x * 26, -70, 70).toFixed(1)}deg) scaleY(${mix(1, -1, clamp(body.flip.x, -0.1, 1.1)).toFixed(3)})`
    const n = Math.max(1, tiles.length), fed = clamp(inside / n); hooks.frame(phase === 'shut' && slid === null ? 1 : full ? 0.5 + 0.5 * packed : body.zip.to ? 0.5 + 0.5 * (1 - clamp(body.slide.x)) : 0.5 * fed, inside)
  }
  let warm = 0; const heat = () => { if (raf) warm = window.setTimeout(heat, 500); else say.ready() }; warm = window.setTimeout(heat, 1600)
  const frame = (t: number) => { raf = 0; const dt = clamp((t - (was || t - 16.7)) / 1000, 0.0001, 0.034); was = t; const on = step(dt); paint(); if (on || held || tug || slid !== null || closing !== null) raf = requestAnimationFrame(frame); else was = 0 }
  function wake() { if (!raf) raf = requestAnimationFrame(frame) }
  const calmly = () => { idle = 0; tries = 3; clearTimeout(nap); nap = 0 }
  const api = {
    phase: () => phase, wake,
    size(nw: number, nh: number) { const first = w === 1; w = nw; h = nh; view.size(w, h); if (first) { body.x.jump(w / 2); body.y.jump(middle(h)); pill(); body.w.jump(body.w.to); body.h.jump(body.h.to); body.r.jump(body.r.to); idle = now + 3.2 } const l = homes(tiles.length, w, h).at; tiles.forEach((t, i) => { if (!first && !t.hold) { t.x.to = l[i].x; t.y.to = l[i].y } }); if (raf) cancelAnimationFrame(raf); raf = 0; paint(); wake() },
    /** Keeps the loose files the same as the list React has. */
    fill(list: { id: number; ar: number }[], n: number) { total = n; const show = list.slice(0, MANY), old = tiles; let k = 0; tiles = show.map((it) => old.find((t) => t.id === it.id) ?? ({ id: it.id, ar: it.ar, x: new Spring(0, 150, 15), y: new Spring(0, 150, 15), r: new Spring(0, 150, 12), s: new Spring(0.9, 240, 15), a: new Spring(0, 300, 21), b: new Spring(0, 300, 21), skin: new Spring(0, 260, 22), hold: false, in: phase === 'shut', reel: false, tear: SNAP, wait: 0.05 + 0.05 * k++, new: true, back: false })); const hs = homes(tiles.length, w, h).at; tiles.forEach((t, i) => { if (t.new) { t.new = false; t.x.jump(hs[i].x); t.y.jump(-90); t.s.to = 1 } }); inside = tiles.filter((t) => t.in).length; if (!tiles.length) { phase = 'open'; hooks.state('open'); body.slide.jump(1); closing = null } if (phase !== 'shut' && phase !== 'work') pill(); wake() },
    ratio(r: number) { small = r; if (phase === 'shut') block(); wake() },
    /** Grabs every loose file, reels them in one after another, then zips up. */
    run() { if (phase === 'work' || phase === 'shut' || !tiles.length) return; say.wake(); calmly(); hot = 0; set('work'); body.squash.v -= 3; const b = box(), l = tiles.filter((t) => !t.in).sort((p, q) => nearest([p.x.x, p.y.x], b).d - nearest([q.x.x, q.y.x], b).d); held = null; l.forEach((t, i) => { after(i * 0.03, () => { t.hold = true; t.tear = 1e9; t.a.to = t.b.to = 1; t.b.jump(1); t.a.v += 6; t.skin.to = 1; say.touch() }); after(0.26 + i * Math.min(0.12, 0.8 / l.length), () => { t.reel = true }) }); wake() },
    /** Sticks to one file and pulls it in. */
    feed(id: number) { const t = tiles.find((k) => k.id === id); if (!t || t.in || t.reel || phase === 'work' || phase === 'shut') return; say.wake(); say.touch(); calmly(); t.hold = true; t.tear = 1e9; t.a.to = t.b.to = 1; t.skin.to = 1; after(0.17, () => { t.reel = true }); wake() },
    /** Lets everything out again: the slider runs back down and the files spring out on their strands. */
    open() { if (phase === 'work' || (phase === 'open' && !inside)) return; say.wake(); const part = phase === 'part'; slid = null; set('work'); if (part) { spit(); return } mute = true; firm(false); body.flip.to = 0; body.slide.to = 1; body.mouth.to = 42; body.w.to = 142; body.h.to = 168; body.swing.v -= 10; say.air(); after(0.26, () => spit()) },
    /** A zip that was sent to you lands shut. */
    arrive() { phase = 'shut'; hooks.state('shut'); for (const t of tiles) t.in = true; inside = tiles.length; body.slide.jump(0); body.mouth.jump(0); block(); for (const s of [body.w, body.h, body.r, body.zip]) s.jump(s.to); body.y.jump(-120); body.y.to = middle(h); after(0.2, () => { body.squash.v -= 3; say.lock() }); wake() },
    saved() { body.squash.v -= 4.5; body.y.v -= 420; body.swing.v += 16; say.pop(5); wake() },
    hot(k: number) { if (phase === 'work' || phase === 'shut') k = 0; if (k > hot && k > 0) { calmly(); say.touch() } if (k > 0.9) body.squash.v -= 1.6; hot = k; wake() },
    pointer(x: number, y: number, on: boolean) { if (hooks.calm()) return; tip.on = on; if (on) { tip.px = x; tip.py = y } if (tug) { tug.dx = x - tug.x; tug.dy = y - tug.y } wake() },
    tug(x: number, y: number) { tug = { x, y, dx: 0, dy: 0 }; say.wake(); wake() }, letGo() { tug = null; wake() },
    take(id: number, x: number, y: number) { if (phase === 'work' || phase === 'shut') return false; const t = tiles.find((k) => k.id === id); if (!t || t.reel) return false; say.wake(); calmly(); held = { id, x: t.x.x, y: t.y.x, ox: t.x.x - x, oy: t.y.x - y }; wake(); return true },
    carry(x: number, y: number) { if (held) { held.x = x + held.ox; held.y = y + held.oy; wake() } },
    drop() { if (!held) return; const t = tiles.find((k) => k.id === held!.id); held = null; if (t) { if (t.hold) { t.reel = true; t.tear = 1e9 } else if (t.x.x < -8 || t.x.x > w + 8 || t.y.x < -8 || t.y.x > h + 8) hooks.tookOut(t.id) } wake() },
    slide(v: number | null) { if (phase !== 'shut') return; say.wake(); if (v === null) { const open = body.slide.x > 0.45; slid = null; if (open) api.open(); else { body.slide.to = 0; body.mouth.to = 0; say.lock() } } else slid = clamp(v); wake() },
    track: () => box().hh * 2 * TRACK - 20, total: () => total,
    free() { clearTimeout(warm); clearTimeout(nap); cancelAnimationFrame(raf); raf = 1; say.close(); view.free() },
  }
  return api
}
export type Cling = NonNullable<ReturnType<typeof cling>>
