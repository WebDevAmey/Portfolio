/** The barista's hand. Small letters join into one line, capitals stand alone, dots and crosses come last, the way people write. Baseline 0, small letters reach -14, tall ones -32. */
type P = [number, number]
const pts = (s: string) => s.split(' ').map((p) => p.split(',').map(Number) as P)
const SMALL: Record<string, string> = {
  a: '12,-12 7,-14 1,-9 1,-3 5,0 10,-4 13,-13 12,-4 14,0 18,-3', b: '0,-3 6,-16 7,-30 4,-32 2,-22 2,-4 6,0 11,-4 11,-10 8,-12 12,-10 17,-11', c: '11,-11 7,-14 2,-9 2,-3 6,0 12,-3', d: '12,-12 7,-14 1,-9 1,-3 5,0 10,-5 14,-32 12,-6 14,0 18,-3',
  e: '1,-5 8,-8 9,-13 5,-14 2,-8 3,-2 7,0 13,-3', f: '0,-3 8,-18 10,-30 6,-32 4,-18 2,3 1,12 5,12 6,3 5,-2 13,-4', g: '12,-12 7,-14 1,-9 1,-3 5,0 10,-5 13,-13 12,2 8,13 3,12 6,4 17,-3', h: '0,-3 6,-18 7,-31 4,-31 2,-14 1,0 3,-9 8,-14 11,-11 10,-3 12,0 17,-3',
  i: '0,-3 4,-13 3,-3 5,0 10,-3|7,-21 7.6,-20', j: '0,-3 5,-13 4,4 1,13 -3,11 1,3 10,-3|8,-21 8.6,-20', k: '0,-3 6,-18 7,-31 4,-31 2,-14 1,0 3,-8 9,-14 10,-10 4,-7 8,-2 11,0 16,-3', l: '0,-3 6,-17 8,-30 5,-32 2,-18 2,-4 5,0 10,-3',
  m: '0,-3 3,-13 2,0 4,-9 8,-14 10,-10 9,0 11,-9 15,-14 18,-10 17,-3 19,0 24,-3', n: '0,-3 3,-13 2,0 4,-9 9,-14 12,-10 11,-3 13,0 18,-3', o: '8,-14 2,-10 1,-3 5,0 10,-4 11,-11 7,-14 10,-10 16,-11', p: '0,-3 4,-13 2,14 4,-6 8,-14 13,-10 12,-3 7,0 5,-2 11,0 17,-3',
  q: '12,-12 7,-14 1,-9 1,-3 5,0 10,-5 13,-13 12,6 12,14 15,7 19,-3', r: '0,-3 4,-15 6,-12 11,-13 9,-4 11,0 15,-3', s: '0,-3 6,-14 7,-10 10,-4 6,0 2,-2 8,0 14,-3', t: '0,-3 6,-18 7,-26 4,-10 4,-3 7,0 12,-3|0,-17 6,-18 13,-18.5', u: '0,-3 3,-13 2,-4 5,0 10,-4 13,-13 12,-4 14,0 18,-3',
  v: '0,-3 3,-13 4,-4 7,0 11,-6 12,-14 17,-12', w: '0,-3 3,-13 3,-3 6,0 10,-4 11,-12 11,-3 14,0 18,-5 18,-14 23,-12', x: '0,-4 4,-13 7,-7 10,0 15,-3|11,-13 6,-6 1,0', y: '0,-3 3,-13 3,-5 6,-1 11,-5 13,-13 12,3 8,13 3,12 6,4 17,-3', z: '1,-11 6,-14 10,-12 3,-1 8,0 9,5 5,13 2,10 6,3 15,-3',
}
const TALL: Record<string, string> = {
  A: '0,12 5,-3 10,-18 10,-18 14,-3 19,12|3,3 10,2 16,2', B: '1,-18 1,-3 1,12|1,-17 10,-17 13,-11 8,-5 2,-4 2,-4 12,-2 15,5 10,11 1,12', C: '19,-12 12,-18 3,-10 0,2 6,12 19,8', D: '1,-18 1,-3 1,12|1,-17 12,-15 18,-4 14,8 1,12', E: '15,-17 2,-17 2,-17 1,-3 1,11 1,11 15,11|2,-3 7,-4 12,-4', F: '15,-17 2,-17 2,-17 1,-3 1,12|2,-3 7,-4 12,-4', G: '18,-12 12,-18 3,-10 0,2 6,12 16,9 18,1 18,1 10,1',
  H: '1,-18 1,12|16,-18 16,12|1,-2 8,-3 16,-3', I: '1,-18 1,-3 1,12', J: '13,-18 13,0 11,10 5,12 0,7', K: '1,-18 1,-3 0,12|16,-18 8,-8 1,-2 1,-2 9,4 17,12', L: '1,-18 1,-3 1,11 1,11 14,11', M: '0,12 2,-18 2,-18 10,3 10,3 19,-18 19,-18 21,12', N: '0,12 1,-18 1,-18 16,12 16,12 16,-18', O: '11,-18 2,-10 0,2 6,12 16,9 20,-3 17,-14 11,-18', P: '1,-18 1,-3 1,12|1,-17 11,-17 15,-10 10,-3 1,-2',
  Q: '11,-18 2,-10 0,2 6,12 16,9 20,-3 17,-14 11,-18|12,4 21,14', R: '1,-18 1,-3 1,12|1,-17 11,-17 14,-10 9,-4 2,-3 2,-3 9,4 16,12', S: '15,-13 9,-18 2,-14 3,-7 11,-2 15,5 9,12 0,9', T: '0,-17 10,-17 20,-18|10,-17 10,-3 10,12', U: '0,-18 0,2 4,11 11,11 16,3 17,-18', V: '0,-18 8,12 8,12 17,-18', W: '0,-18 6,12 6,12 12,-8 12,-8 18,12 18,12 25,-18', X: '0,-18 16,12|16,-18 0,12', Y: '0,-18 8,-4 8,-4 8,12|16,-18 8,-4', Z: '0,-17 16,-17 16,-17 0,11 0,11 17,11',
}
const MARK: Record<string, string> = { '-': '1,-7 9,-8', "'": '3,-32 1,-25', '.': '1,-1 1.6,0' }
const LEAN = 0.2
export type Dot = { x: number; y: number; /** 0 to 1 along the whole line. */ at: number; pen: boolean; /** How thick the marker is here. */ w: number }
/** Letters this hand knows; anything else is lettered with a font instead. */
export const known = (s: string) => [...s].every((c) => c === ' ' || c in SMALL || c in TALL || c in MARK)
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'")

/** Writes a line, centred on 0, in the hand's own units. */
export function write(line: string): { dots: Dot[]; width: number } {
  const strokes: P[][] = []; let x = 0, joined: P[] | null = null, late: P[][] = []
  const end = () => { if (joined) strokes.push(joined); strokes.push(...late); joined = null; late = [] }
  for (const c of line) {
    if (c === ' ') { end(); x += 10; continue }
    const small = SMALL[c], raw = (small ?? TALL[c] ?? MARK[c]).split('|').map(pts), g = TALL[c] ? raw.map((s) => s.map(([a, b]) => [a * 1.08, (b - 12) * 1.06] as P)) : raw, put = g.map((s) => s.map(([a, b]) => [a + x, b] as P))
    if (small) { joined = joined ? [...joined, ...(put[0][0][1] > -6 ? put[0].slice(1) : put[0])] : put[0]; late.push(...put.slice(1)); x += Math.max(...g[0].map((p) => p[0])) }
    else { end(); strokes.push(...put); x += Math.max(...g.flat().map((p) => p[0])) + (MARK[c] ? 3 : 2.5) }
  }
  end(); const raw: Omit<Dot, 'at'>[] = [], at: number[] = []; let len = 0
  const add = (a: number, b: number, pen: boolean) => { const px = a - b * LEAN, l = raw[raw.length - 1]; let w = 3.4; if (l) { const d = Math.hypot(px - l.x, b - l.y); len += d * (pen ? 1 : 0.45); const down = d ? (b - l.y) / d : 0; w = l.w + (3.35 + 0.75 * down - l.w) * 0.22 } raw.push({ x: px, y: b, pen, w: pen ? w : 3.4 }); at.push(len) }
  strokes.forEach((s, n) => {
    if (n) { const p = strokes[n - 1][strokes[n - 1].length - 1], [bx, by] = s[0]; for (let i = 1; i < 7; i++) add(p[0] + ((bx - p[0]) * i) / 6, p[1] + ((by - p[1]) * i) / 6, false) }
    for (let i = 0; i < s.length - 1; i++) { const a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(s.length - 1, i + 2)]; if (b[0] === c[0] && b[1] === c[1]) continue
      for (let k = 0; k < 9; k++) { const u = k / 9, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3); add(f(0), f(1), k > 0 || i > 0) } }
    const e = s[s.length - 1]; add(e[0], e[1], true)
  })
  const xs = raw.filter((d) => d.pen).map((d) => d.x), lo = Math.min(...xs), hi = Math.max(...xs)
  return { dots: raw.map((d, i) => ({ ...d, x: d.x - (lo + hi) / 2, at: len ? at[i] / len : 1 })), width: hi - lo + 4 }
}

const famous: Record<string, string[]> = { kate: ['Cate', 'Kayt', 'Cake'], sarah: ['Sahra', 'Cera', 'Farah'], brian: ['Bryan', 'Brain', 'Ryan'], chris: ['Kris', 'Christ', 'Crisp'], mike: ['Myke', 'Mick', 'Mic'], emma: ['Ema', 'Emu', 'Gemma'], john: ['Jon', 'Jhon', 'Joan'], anna: ['Ana', 'Hannah', 'Banana'] }
const slips: [RegExp, string][] = [[/ph/, 'f'], [/ck/, 'k'], [/^k/, 'c'], [/^c(?!h)/, 'k'], [/^j/, 'g'], [/ey$|ie$/, 'y'], [/y$/, 'ie'], [/ee/, 'ea'], [/([b-df-hj-np-tv-z])\1/, '$1'], [/i/, 'y'], [/a$/, 'ah'], [/y/, 'i'], [/z/, 's'], [/s$/, 'z'], [/e$/, ''], [/([aeiou])([lnmt])/, '$1$2$2'], [/([aeiou])([b-df-hj-np-tv-z])/, '$2$1'], [/([aeiou])$/, '$1h'], [/([aeiou])/, '$1$1'], [/$/, 'e']]
/** What the barista heard instead: always three, never the real one. */
export function misheard(name: string): string[] {
  const key = name.toLowerCase(); if (famous[key]) return famous[key]
  const out: string[] = []; for (const [a, b] of slips) { const s = key.replace(a, b); if (s !== key && s.length > 1 && !out.some((o) => o.toLowerCase() === s)) out.push(s.replace(/(^|[\s'-])(\p{L})/gu, (_, p, l) => p + l.toUpperCase())); if (out.length === 3) break }
  return out
}
