import { DiceFive, Eye, EyeSlash } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { blend, calm, Card, clamp, css, INK, mix, Num, rgb, RISK, REST, SAFE, smooth, snd, spot, Spring, Swap, useAfter, useCanvas, WHITE } from './kit'
import { dotAt, wide, wordAt } from './letters'
import { bytes, sha256, stretch, TIMES } from './sha'
import { bits, crack, invent } from './strength'

const COLS = 32, ROWS = 8, MID = rgb('#6f4bd8'), SALT = crypto.getRandomValues(new Uint8Array(16)), enc = new TextEncoder()
const bit = (w: number, c: number) => (w >>> (31 - c)) & 1
/** One stolen guess costs the plain hash once, or twice for each of the 600,000 rounds. */
const COST = TIMES * 2
/** Columns a second the change runs outwards, how long a tile keeps turning, and how long a letter flies. */
const RUN = 34, TURN = .46, FLY = .27
const grain = Float32Array.from({ length: 256 }, (_, i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s) })
type Letter = { c: string; x: number; to: number; age: number; out: boolean; /** thrown with many others, so smaller */ small: boolean }
/** Your password on its way through SHA-256. A letter flies up out of the field and lands in the tiles, and from that spot the change runs through all 256 of them.
 *  While a tile turns it shows the machine's real registers, round after round. If the password is a poor one, the thief then reads it straight back out of the hash. */
export function Password() {
  const [pw, setPw] = useState('sunshine1'), [show, setShow] = useState(true), [slow, setSlow] = useState(false), [turned, setTurned] = useState<number | null>(null), [running, setRunning] = useState(false), [told, setTold] = useState<'' | 'read' | 'safe'>(''), after = useAfter(), input = useRef<HTMLInputElement>(null), count = useRef<HTMLSpanElement>(null), mine = useRef(0)
  const q = useRef({ runs: [] as { a: number[]; e: number[] }[], t: 9, len: 1, slow: false, end: null as number[] | null, kept: null as number[] | null, was: new Uint8Array(256), now: new Uint8Array(256), set: new Uint8Array(256), lv: Array.from({ length: 256 }, () => new Spring(0, 420, 25)), heat: new Float32Array(256), flash: new Float32Array(256), landed: true, hits: [] as { x: number; age: number }[], from: 4, start: (): number => 4, next: 0, level: new Spring(0, 60, 15), mx: -9, my: -9, near: new Spring(0, 160, 22), air: [] as Letter[], old: '', word: '', weak: false, spy: -1, dealing: false, mode: '' as '' | 'read' | 'safe', shown: true }).current
  const b = bits(pw), c = crack(b, slow ? COST : 1); q.level.to = c.level; q.weak = !!pw && c.n === 0; q.shown = show; q.word = show ? pw : '•'.repeat(pw.length)
  const [canvas, wake] = useCanvas((g, w, full, dt) => {
    let on = q.level.step(dt); if (q.near.step(dt)) on = true
    const h = w / 4, cw = w / COLS, ch = h / ROWS, l = clamp(q.level.x), lit = l < .5 ? blend(RISK, MID, l * 2) : blend(MID, SAFE, l * 2 - 1), unit = Math.min(cw, ch)
    for (const k of q.hits) k.age += dt; q.hits = q.hits.filter((k) => k.age < 1.5); if (q.hits.length) on = true
    if (!q.landed) {
      on = true; q.t += dt; if (q.t >= q.next && q.next < q.len - .8) { q.hits.push({ x: q.from, age: 0 }); snd.tick(.7 + q.next * .2); q.from = COLS - 1 - q.from; q.next += q.slow ? .62 : 99 }
      const p = clamp(q.t / q.len); if (count.current) count.current.textContent = q.slow ? `Round ${Math.round(p * TIMES).toLocaleString('en-US')} of ${TIMES.toLocaleString('en-US')}` : `Round ${Math.round(p * 64)} of 64`
      if (q.t >= q.len) land()
    }
    // the thief: a light that passes once over the finished hash and tries every common password on it
    const beam = q.spy < 0 ? -9 : q.spy < 1.1 ? q.spy / 1.1 * (COLS + 4) - 2 : COLS + 9, long = Math.max(2.4, (wide(q.word) - COLS + 2) / 11 + 1.8), leave = 1.1 + long, back = q.spy < leave ? -9 : (q.spy - leave) / .7 * (COLS + 4) - 2
    if (q.spy >= 0) { on = true; q.spy += dt; if (q.spy > (q.weak ? leave + .7 : 1.1)) q.spy = -1 }
    const slide = wide(q.word) <= COLS ? Math.floor((COLS - wide(q.word)) / 2) : 1 - Math.floor(clamp((q.spy - 1.7) * 11, 0, wide(q.word) - COLS + 2))
    for (let i = 0; i < 256; i++) {
      const x = i % COLS, y = (i / COLS) | 0, s = q.lv[i]; let want = q.now[i], busy = 0
      if (!q.landed && q.t > 0) {
        const d = Math.hypot(x - q.start(), (7.5 - y) * 1.2), at = d / RUN, done = q.slow ? q.len - .5 + d * .012 : at + TURN + grain[i] * .16
        if (q.t < at) want = q.was[i]
        else if (q.t < done) { // turning: these are the real registers of this round
          const n = q.runs.length, step = Math.floor(q.t * 17 + grain[i]) / 17, k = clamp(step / q.len) * n, r = q.runs[Math.min(n - 1, Math.floor(k))], z = Math.min(64, Math.floor((k % 1) * 64)); want = bit(y < 4 ? r.a[3 + z - y] : r.e[3 + z - y + 4], x); busy = 1
        } else { want = bit(q.end![y], x); if (!q.set[i]) { q.set[i] = 1; if (want !== q.was[i]) q.flash[i] = 1 } }
        q.now[i] = want
      }
      const reading = q.weak && x < beam && !(x < back), mark = reading && wordAt(q.word, x - slide, y - 1); if (reading) want = mark ? 1 : 0
      s.to = want; if (s.step(dt)) on = true; q.heat[i] += (busy - q.heat[i]) * (1 - Math.exp(-dt * (busy ? 26 : 7))); if (q.heat[i] > .01) on = true; if (q.flash[i] > 0) { q.flash[i] = Math.max(0, q.flash[i] - dt * 2.4); on = true }
      // a letter that lands sends a ring through the tiles, as a stone does through water
      let lift = 0; for (const k of q.hits) { const d = Math.hypot(x - k.x, (7.5 - y) * 1.2) - k.age * RUN; lift += Math.exp(-d * d / 5) * Math.exp(-k.age * 1.5) }
      const near = Math.max(0, 1 - Math.hypot(x + .5 - q.mx / cw, y + .5 - q.my / ch) / 3.4) * q.near.x, light = q.spy >= 0 ? Math.max(0, 1 - Math.abs(x - (q.spy > leave && q.weak ? back : beam)) / 2.2) : 0, v = clamp(s.x, 0, 1.2), edge = 4 * clamp(v) * (1 - clamp(v)), dim = reading && !mark ? .55 : 1
      const z = unit * (.24 + v * .54 + near * .22 + lift * .2 + light * .2) * mix(1, dim, 1 - clamp(v)), zw = z * (1 - edge * .45), tint = reading ? RISK : blend(lit, INK, q.heat[i] * .92)
      g.fillStyle = css(blend(blend(REST, tint, clamp(v + light * .5)), WHITE, q.flash[i] ** 2 * .5)); g.beginPath(); g.roundRect((x + .5) * cw - zw / 2, (y + .5) * ch - z / 2 - (near * .3 + lift * .42) * ch, zw, z, zw * (.5 - .2 * clamp(v))); g.fill()
    }
    // letters in the air, in the same dots
    for (const k of q.air) {
      k.age += dt; if (k.age < 0) continue; const u = clamp(k.age / FLY), e = k.out ? u * u : 1 - (1 - u) ** 2, y0 = full - unit * 2.4, y1 = h - unit, y = k.out ? mix(y1, y0, e) : mix(y0, y1, e), x = mix(k.x, (k.to + .5) * cw, k.out ? 1 - e : smooth(0, 1, u)), a = k.out ? 1 - u * u : smooth(0, .2, u), wideness = unit * mix(.42, .92, k.out ? 1 - u : u) * (k.small ? .6 : 1)
      g.fillStyle = css(k.out ? REST : INK, a); for (let r = 0; r < 5; r++) for (let m = 0; m < 3; m++) if (dotAt(k.c, m, r)) { const drag = (r - 2) * (1 - u) * u * unit * .9; g.beginPath(); g.arc(x + (m - 1) * wideness, y + (r - 2) * wideness + drag, wideness * .4, 0, 7); g.fill() }
    } q.air = q.air.filter((k) => k.age < FLY); if (q.air.length) on = true
    return on
  })
  const land = () => {
    const end = q.end!; let diff = 0; q.landed = true; for (let i = 0; i < 256; i++) { const x = i % COLS, y = (i / COLS) | 0, v = bit(end[y], x); if (q.kept && bit(q.kept[y], x) !== v) diff++; q.now[i] = v }
    if (q.kept) setTurned(diff); q.kept = end; setRunning(false); snd.tick(1.3); const id = mine.current
    if (!calm() && q.word) after(620, () => { if (id !== mine.current || !q.landed) return; q.spy = 0; q.mode = q.weak ? 'read' : 'safe'; after(q.weak ? 500 : 900, () => { if (id === mine.current) { setTold(q.mode); q.mode === 'read' ? snd.found() : snd.good() } }); wake() })
  }
  const play = (text: string, slowly: boolean, end: number[]) => {
    const seed = slowly ? new Uint8Array([...enc.encode(text), ...SALT]) : enc.encode(text), runs = [sha256(seed)]; if (slowly) for (let i = 0; i < 2; i++) runs.push(sha256(bytes(runs[i].out)))
    q.runs = runs.map(({ a, e }) => ({ a: [...a], e: [...e] })); q.was.set(q.now); q.set.fill(0); q.t = q.air.length ? -FLY : 0; q.next = 0; q.len = slowly ? 2.5 : 1.55; q.end = end; q.slow = slowly; q.landed = false; q.spy = -1; const s = q.from; q.start = () => s; setRunning(true); setTold(''); if (calm()) land(); wake()
  }
  /** Where the text ends in the field, so a letter leaves from where it was typed. */
  const edge = (text: string) => { const el = input.current!, g = canvas.current!.getContext('2d')!, s = getComputedStyle(el), box = canvas.current!.getBoundingClientRect(), at = el.getBoundingClientRect(); g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return clamp(at.left - box.left + g.measureText(text).width, 8, at.right - box.left) }
  const toss = (text: string) => {
    const old = q.old; q.old = text; if (calm() || q.dealing) return; const up = text.length > old.length && text.startsWith(old), some = up ? [...text.slice(old.length)] : text.length < old.length && old.startsWith(text) ? [...old.slice(text.length)] : [...text]
    const out = text.length < old.length && old.startsWith(text), base = out || up ? (out ? text : old) : ''; some.slice(0, 16).forEach((c, i) => { const x = edge(base + some.slice(0, i).join('')) + 4, n = Math.min(16, some.length), to = n > 3 ? Math.round((i + .5) / n * (COLS - 2)) + 1 : clamp(Math.floor(x / (canvas.current!.clientWidth / COLS)), 1, COLS - 2); if (!i) q.from = to; q.air.push({ c: q.shown ? c : '•', x, to, age: -i * (n > 3 ? .034 : .024), out, small: n > 3 }) })
  }
  useEffect(() => {
    const id = ++mine.current; if (q.old !== pw) toss(pw); if (!slow) { play(pw, false, sha256(enc.encode(pw)).out); return }
    const t = setTimeout(() => void stretch(pw, SALT).then((end) => { if (id === mine.current) play(pw, true, end) }), 160); wake(); return () => clearTimeout(t)
  }, [pw, slow]) // eslint-disable-line
  useEffect(() => { wake() }, [c.level, show, wake])
  /** A new one spins into place letter by letter. */
  const deal = () => { const to = invent(); snd.key(); setShow(true); if (calm()) return setPw(to); const abc = 'abcdefghjkmnpqrstuvwxyz2345'; let k = 0; const step = () => { if (k >= to.length) { q.dealing = false; q.old = ''; setPw(to); return } k += 2; q.dealing = true; setPw(to.slice(0, Math.min(k, to.length - 1)) + Array.from({ length: Math.min(3, Math.max(1, to.length - k)) }, () => abc[Math.floor(Math.random() * 27)]).join('')); snd.tick(.8 + k * .03); after(44, step) }; step() }
  const pick = (to: boolean) => { if (to === slow) return; setTurned(null); q.from = to ? 28 : 3; setSlow(to); to ? snd.hum() : snd.tick() }
  return (
    <Card name="password" title="Password" meta={<Swap>{!pw ? 'Empty' : c.level < .5 ? 'Weak' : c.level < .95 ? 'Fair' : 'Strong'}</Swap>} data-level={c.level < .5 ? 'low' : c.level < .95 ? 'mid' : 'high'}>
      <div className="big">{c.n === null ? <span className="never">Never</span> : <Num text={c.n.toLocaleString('en-US')} unit={c.unit} />}</div>
      <p className="soft"><Swap>{c.n === null ? 'The Sun burns out first' : 'to guess it from a stolen list'}</Swap></p>
      <div className="hash" role="img" aria-label={`The hash of this password as 256 tiles${turned === null ? '' : `. ${turned} just changed`}${told === 'read' ? '. It was guessed at once' : ''}`} onPointerMove={(e) => { const p = spot(e); q.mx = p.x; q.my = p.y; q.near.to = 1; wake() }} onPointerLeave={() => { q.near.to = 0; wake() }}><canvas ref={canvas} /></div>
      <div className="hashed"><p className="soft tiny" data-told={told}>{running && <span ref={count} aria-hidden />}{!running && <Swap>{told === 'read' ? 'Guessed at once' : told === 'safe' ? 'No common guess fits' : turned !== null ? `${turned} of 256 bits changed` : slow ? 'Salted, 600,000 times' : 'SHA-256, one time'}</Swap>}</p>
        <div className="pair" role="radiogroup" aria-label="How the website stores it" onKeyDown={(e) => { if (!e.key.startsWith('Arrow')) return; e.preventDefault(); pick(!slow); e.currentTarget.querySelectorAll<HTMLElement>('button')[slow ? 0 : 1].focus() }}>{[false, true].map((v) => <button key={`${v}`} type="button" role="radio" aria-checked={slow === v} tabIndex={slow === v ? 0 : -1} onClick={() => pick(v)}>{slow === v && <motion.i layoutId="hash" transition={{ type: 'spring', visualDuration: .3, bounce: .14 }} />}{v ? 'Slow hash' : 'Fast'}</button>)}</div></div>
      <div className="type" onPointerDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); input.current!.focus() } }}>
        <input ref={input} aria-label="Try a password" type={show ? 'text' : 'password'} value={pw} maxLength={40} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Try a password" onChange={(e) => { setPw(e.target.value); snd.key() }} />
        <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => { setShow(!show); snd.tick() }}>{show ? <Eye /> : <EyeSlash />}</button><button type="button" aria-label="Make a strong one" title="Make a strong one" className="dice" onClick={deal}><DiceFive weight="fill" /></button>
      </div>
    </Card>
  )
}
