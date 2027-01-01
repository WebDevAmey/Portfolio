/** The CRT set. Each loader is a disc of 17 by 17 lamps with an animal on it, and one way of changing it. */
export const ANIMALS = ['owl', 'fox', 'frog', 'cat', 'tiger', 'parrot', 'lion', 'octopus', 'panda'] as const
export type Animal = (typeof ANIMALS)[number]

type RGB = [number, number, number]
/** The whole palette. Lower case is a lamp that is almost off. */
export const HUE: Record<string, RGB> = {
  W: [240, 240, 232], Y: [255, 212, 0], O: [255, 128, 10], R: [255, 38, 38], C: [196, 14, 60], M: [255, 34, 140], P: [150, 44, 255], V: [84, 30, 200], B: [20, 92, 255], T: [0, 208, 255], G: [30, 214, 84], L: [178, 240, 40], N: [36, 24, 130], k: [52, 14, 46], '.': [34, 18, 92],
}
/** A quarter of the lamps lean to a neighbouring colour, which is what makes a flat area shimmer. */
const LEAN: Record<string, string> = { Y: 'O', O: 'R', R: 'C', C: 'R', M: 'C', P: 'V', B: 'T', T: 'B', G: 'L', L: 'G', V: 'P' }

export const SIDE = 17, C = 8
export const seed = (x: number, y: number, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s) }
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (x: number) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10) }
/** Goes 0, 1, 0 with a rest at both ends. */
const swing = (t: number, rest: number, move: number) => { const p = t % (2 * (rest + move)); return p < rest ? 0 : p < rest + move ? ease((p - rest) / move) : p < 2 * rest + move ? 1 : 1 - ease((p - 2 * rest - move) / move) }

/** Left halves, top to bottom; the last column is the middle, and the right half is a mirror. */
const FACE = {
  owl: '.........|...PP....|..PMPP.PP|.PMPPPPPP|.PPOOOPPP|PPOYYYOPP|POYYYYYOP|OYYYYYYYO|OYYYYYYYO|OYYYYYYYO|POYYYYYOO|PPOYYYOWW|.TPOOOPWO|.PTPTPTPO|..PTPTPTP|...TPTPTP|.....PTPT',
  fox: '.........|...OO....|..OMMO...|.OOMMO...|.OOMMOOOO|OOOOOOOOO|OOOOOOOOO|OkkkOOOOO|OkWkkOOOO|WOkkkkOOO|WWOOOOOOO|WWWWOOOOO|.WWWWWOOO|.WWWWWWOO|..WWWWWkk|...WWWWkk|.....WWWW',
  frog: '.........|...GGG...|..GWWWG..|.GWWkkWG.|.GWWkkWGG|GGGWWWGGG|GGGGGGGGG|LGGGGGGGG|LLGGGGkGG|LLLGGGGGG|kLGGGGGGG|GkkGGGGGG|.GGkkkkkk|.LLLLLLLL|..LLLLLLL|...LLLLLL|.....LLLL',
  cat: '.........|...PP....|..PMMP...|.PPMMMP..|.PPMMPPPP|PPPPPPPPP|PPPPPPPPP|PPYYYYPPP|PYYYYYYPP|PYYYYYYPP|PPYYYYPPP|TPPPPPPPM|.TTPPPPPM|.PPTPPPkP|..TTPPkPk|...PPPPPP|.....PPPP',
  tiger: '.....OOOk|...WOOOOk|..WkWOkOO|.OWWOOkkk|.OOOOOOOO|kkkOOOkkO|OOOWWWOOO|kkWYYYWOO|OOWYkYWOO|kkkWWWOOO|OOOOOOOOO|kkkWWWWRR|.OWWWWWWR|.kkkWWWWk|..OWWWWkk|...kkWWWW|.....WWWW',
  parrot: '.....RRRR|...RRRRRR|..RRRRRRR|.RRRRRRRR|.RWWWWRRR|RWWWWWWRO|RWWYYWWYY|RWYkkYWYY|RWYkkYWYY|RWWYYWYYY|BWWWWWYYY|BBWWWWOYY|.BBWWBOYY|.TBBBBkOY|..TBBBBkO|...TTBBBk|.....TTBB',
  lion: '         |         |         |         |     YYYY|   YYYYYY|   YYYYYY|   YkkYYY|   YWkYYO|   YYYYYO|   YYYYYO|   YYWWRR|   YWWWWR|    WWWkk|     WWWW|         |         ',
  octopus: '         |         |         |         |         |  WWW    | WWWWW   | WWkkW   | WWkkW   |  WWW    |         |         |         |         |         |         |         ',
  panda: '.........|...BB.WWW|..BBBWWWW|.BBBWWWWW|.BBWWWWWW|BWWWWWWWW|WWWkkkWWW|WWkkkkkWW|WWkkTkkWW|WkkkkkWWW|WkkkkWWWW|WWkkWWWkk|.WWWWWWWk|.WWWWWkWk|..WWWWWkk|...WWWWWW|.....WWWW',
}
const rows = Object.fromEntries(Object.entries(FACE).map(([k, v]) => [k, v.split('|')])) as Record<Animal, string[]>
const read = (a: Animal, x: number, y: number) => { const cx = Math.round(x), cy = Math.round(y); return cx < -C || cx > C || cy < -C || cy > C ? ' ' : rows[a][cy + C][C - Math.abs(cx)] }
/** The disc itself: rows of 7, 11, 13, 15, 15, 17 … lamps. */
export const inDisc = (x: number, y: number) => x * x + y * y <= 74
const swap = (k: string, map: Record<string, string>) => map[k] ?? k

const ARCTIC = { O: 'W', M: 'B', W: 'T' }, POISON = { G: 'M', L: 'P', W: 'Y' }, NIGHTCAT = { P: 'T', M: 'Y', Y: 'W', T: 'P', '.': 'N' }
const RINGS = ['T', 'B', 'P', 'M', 'O', 'Y'], MACAWS: Record<string, string>[] = [{}, { R: 'B', B: 'Y', T: 'O', O: 'T' }, { R: 'G', B: 'M', T: 'R', O: 'L' }, { R: 'P', B: 'T', T: 'W', O: 'M' }]

type Lamp = readonly [key: string, level: number]
type Paint = (x: number, y: number, t: number) => Lamp
export const paint: Record<Animal, Paint> = {
  // Iris: the lids meet, a ring of light runs out from between the eyes, and it looks the other way.
  owl(x, y, t) {
    const p = t % 6, q = p % 3, shut = q < 1.7 ? 0 : q < 2 ? ease((q - 1.7) / 0.3) : q < 2.35 ? 1 : 1 - ease((q - 2.35) / 0.4), ex = Math.abs(x) - 4, eye = Math.hypot(ex, y), ring = (q - 1.85) * 13, r = Math.hypot(x, y)
    const look = (p < 2.2 ? -1 : p < 5.2 ? 1 : -1) * 1.1
    let k = read('owl', x, y), v = 1
    if (eye < 3.7 && k !== 'P') { if (Math.abs(y) > 3.6 * (1 - shut) - 0.1) { k = Math.abs(y) < 0.6 ? 'Y' : 'O'; v = Math.abs(y) < 0.6 ? 1 : 0.55 } else if (Math.hypot(Math.abs(x) - 4 - look * Math.sign(x), y) < 1.5) { k = 'k'; v = 1 } }
    if (ring > 0 && ring < 11) { const e = Math.abs(r - ring); if (e < 0.8) return ['T', 1]; if (e < 1.7 && r < ring) return ['B', 0.9] }
    return [k, v]
  },
  // Wipe: a slanted bright edge crosses, and the red fox is an arctic one behind it.
  fox(x, y, t) { const e = -13 + 26 * swing(t, 0.95, 1.05), d = x + y * 0.55 - e, k = read('fox', x, y); return Math.abs(d) < 0.75 ? ['Y', 1] : d < 0 && d > -2.1 ? ['T', 0.95] : [d < 0 ? swap(k, ARCTIC) : k, 1] },
  // Croak: rings leave the mouth, and each ring leaves the other skin behind it.
  frog(x, y, t) {
    const T = 2.6, n = Math.floor(t / T), p = (t % T) / T, r = Math.hypot(x * 0.9, y - 4), ring = p * 19 - 3, skin = (r < ring ? n + 1 : n) % 2, puff = Math.sin(clamp(p * 3) * Math.PI)
    if (Math.abs(r - ring) < 0.7) return ['Y', 1]; if (r < ring && ring - r < 1.9) return ['T', 0.9]
    let k = read('frog', x, y); if (y >= 5 && Math.hypot(x / 1.5, y - 6) < puff * 3.4) k = Math.hypot(x / 1.5, y - 6) < puff * 1.8 ? 'W' : 'Y'
    return [skin ? swap(k, POISON) : k, 1]
  },
  // Split: two halves of one cat, and the seam slides from side to side.
  cat(x, y, t) {
    const seam = Math.sin(t * 1.25) * 5.4 + Math.sin(t * 2.5 + y * 0.5) * 0.5, right = x > seam, slit = 0.45 + 0.95 * (0.5 + 0.5 * Math.sin(t * 1.25 + (x > 0 ? Math.PI : 0)))
    let k = read('cat', x, y); if (k === 'Y' && Math.abs(Math.abs(x) - 4.5) < slit) k = 'k'
    return Math.abs(x - seam) < 0.6 ? ['Y', 1] : [right ? swap(k, NIGHTCAT) : k, 1]
  },
  // Scan: only the eyes in the dark, then a bar of light finds the rest of the tiger.
  tiger(x, y, t) {
    const T = 4.6, p = t % T, down = -11 + 22 * ease((p - 0.7) / 1.25), up = -11 + 22 * ease((p - 3.1) / 1.25), k = read('tiger', x, y), lit = y < down && y > up, edge = Math.min(Math.abs(y - down), Math.abs(y - up)), blink = p < 0.42 ? Math.abs(p - 0.21) / 0.21 : 1
    if (edge < 0.7) return ['T', 1]; if (edge < 1.6 && lit) return ['W', 0.85]
    if (lit) return [k, 1]; const eye = Math.hypot((Math.abs(x) - 4) / 1.35, y - 0.05)
    if (eye < 2.1) return Math.abs(y) > 2 * blink ? ['.', 0.8] : k === 'k' && y === 0 ? ['k', 1] : [eye < 1.6 ? 'Y' : 'R', 1]
    return [k === 'O' || k === 'W' ? 'N' : '.', 0.6]
  },
  // Shuffle: feathers change colour a few at a time, as a cloud passing over.
  parrot(x, y, t) {
    const k = read('parrot', x, y), s = t * 0.42 + seed(x, y) * 0.34 + 0.2 * Math.sin(x * 0.45 + y * 0.3 + t * 0.7), n = Math.floor(s), fresh = s - n
    const blink = t % 3.4 < 0.22 && Math.abs(y) <= 2 && Math.abs(Math.abs(x) - 4.5) < 2; if (blink) return ['W', y === 0 ? 0.35 : 0.9]
    return k === 'W' || k === 'k' || k === 'Y' ? [k, 1] : fresh < 0.07 ? ['W', 1] : [swap(k, MACAWS[((n % 4) + 4) % 4]), 1]
  },
  // Mane: the rays turn round a face that stays still.
  lion(x, y, t) {
    const k = read('lion', x, y); if (k !== ' ') { const nod = t % 4 < 0.26 && k === 'W' && y === 0; return [nod ? 'k' : k, 1] }
    const r = Math.hypot(x, y - 0.5), g = Math.atan2(y - 0.5, x), ray = 0.5 + 0.5 * Math.sin(g * 7 + t * 2.1 - r * 0.28), beat = 0.5 + 0.5 * Math.sin(r * 0.95 - t * 3.4)
    return ray > 0.66 ? [r > 7.4 ? 'O' : 'R', 0.8 + 0.2 * beat] : ray > 0.34 ? ['C', 0.65 + 0.35 * beat] : ['k', 0.9]
  },
  // Swirl: ink winds round behind the eyes, and the arms wave.
  octopus(x, y, t) {
    const bob = Math.round(Math.sin(t * 1.5) * 0.9), k = read('octopus', x, y - bob); if (k !== ' ') return [k, 1]
    const r = Math.hypot(x, y - bob), g = Math.atan2(y - bob, x)
    if (y > 4 + bob * 0.5) { const arm = Math.sin(x * 1.57 + Math.sin(t * 2.2 + y * 0.7) * 1.3); return arm > -0.1 ? (Math.floor(y + t * 2) % 3 === 0 ? ['W', 0.75] : ['M', 1]) : ['.', 0.8] }
    const w = ((g / (Math.PI * 2)) * 2 + r * 0.13 - t * 0.34) % 1, s = (w + 1) % 1; return s < 0.36 ? ['M', 1] : s < 0.5 ? ['P', 0.95] : s < 0.84 ? ['T', 0.95] : ['B', 1]
  },
  // Tunnel: coloured rings fall inward and the panda comes up out of the middle.
  panda(x, y, t) {
    const T = 5.4, p = t % T, open = p < 2.1 ? 1 : p < 3 ? 1 - ease((p - 2.1) / 0.9) : p < 4.2 ? 0 : ease((p - 4.2) / 1.2), size = 0.12 + 0.88 * open, r = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.72)
    if (r < 9.4 * open - (open < 1 ? 0.4 : -9)) return [read('panda', x / size, y / size) === ' ' ? 'N' : read('panda', x / size, y / size), 1]
    const s = r * 0.5 + t * 2.3, n = Math.floor(s), f = s - n; return f > 0.52 ? [RINGS[n % 6], 1] : ['.', 0.9]
  },
}

/** Keeps the light of every lamp, so a lamp fades out slowly the way phosphor does. */
export class Tube {
  static EDGE = 2; static SIZE = SIDE + 4
  private light = new Float32Array(Tube.SIZE ** 2 * 3); readonly bytes = new Uint8Array(Tube.SIZE ** 2 * 4)
  /** `on` opens the tube from a line, `hand` is a pointer in lamps, or null. */
  step(kind: Animal, t: number, dt: number, on: number, hand: { x: number; y: number } | null) {
    const { light, bytes } = this, up = 1 - Math.exp(-dt / 0.035), down = 1 - Math.exp(-dt / 0.12), tall = ease(on * 1.25 - 0.25) * 10, wide = ease(on * 3) * 10
    for (let y = -C; y <= C; y++) for (let x = -C; x <= C; x++) {
      if (!inDisc(x, y)) continue
      const i = (y + C + Tube.EDGE) * Tube.SIZE + x + C + Tube.EDGE; let r = 0, g = 0, b = 0
      if (Math.abs(y) <= tall && Math.abs(x) <= wide && on > 0.01) {
        const s = seed(x, y); let [k, v] = paint[kind](x, y, t); if (on < 0.98 && Math.abs(y) > tall - 1.2) { k = tall < 1.2 ? 'W' : 'T'; v = 1 }
        if (seed(x, y, 3) > 0.74) k = LEAN[k] ?? k; if (k !== 'W') v *= 0.72 + 0.28 * s; v *= 0.96 + 0.04 * Math.sin(t * 9 + s * 40)
        const h = HUE[k] ?? HUE['.'], near = hand ? Math.exp(-((x - hand.x) ** 2 + (y - hand.y) ** 2) / 7) : 0; r = h[0] * v; g = h[1] * v; b = h[2] * v
        if (near > 0.01) { r += (255 - r) * near * 0.55; g += (255 - g) * near * 0.55; b += (255 - b) * near * 0.55 }
      }
      for (let n = 0; n < 3; n++) { const c = n ? (n > 1 ? b : g) : r, j = i * 3 + n; light[j] += (c - light[j]) * (c > light[j] ? up : down); bytes[i * 4 + n] = light[j] }
      bytes[i * 4 + 3] = 255
    }
    return bytes
  }
}

export const tubeVert = `#version 300 es
out vec2 vP; uniform float uSpan; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = p * uSpan; gl_Position = vec4(p, 0, 1); }`
export const tubeFrag = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uTube; uniform float uCell; /* device pixels in one lamp */
const float SIDE = 17., SIZE = 21.;
vec3 at(vec2 c) { return texture(uTube, (c + 2.) / SIZE).rgb; }
float lamp(vec2 q, float soft) { float R = mix(.47, .385, smoothstep(4., 9., uCell)); return 1. - smoothstep(R - soft, R + soft, length(q)); }
void main() {
  vec2 c = (vec2(vP.x, -vP.y) * .5 + .5) * SIDE, id = floor(c), q = c - id - .5; float soft = clamp(.75 / uCell, .03, .3), fine = smoothstep(5., 9., uCell);
  vec3 me = all(greaterThanEqual(id, vec2(-1))) && all(lessThan(id, vec2(SIDE + 1.))) ? texelFetch(uTube, ivec2(id) + 2, 0).rgb : vec3(0);
  vec3 dot3 = vec3(lamp(q + vec2(.035, 0) * fine, soft), lamp(q, soft), lamp(q - vec2(.035, 0) * fine, soft)); // the three guns never meet exactly
  float cross2 = max(exp(-pow(q.x / .055, 2.)), exp(-pow(q.y / .055, 2.))); dot3 *= 1. - .5 * fine * cross2; dot3 *= 1. + .3 * fine * smoothstep(.1, .34, length(q));
  vec3 near = vec3(0), wide = vec3(0); float a = 0., b = 0.;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { vec2 d = vec2(x, y); float r = dot(d, d), g = exp(-r * .7), h = exp(-r * .16); near += at(c + d * .8) * g; wide += at(c + d * 1.7) * h; a += g; b += h; }
  vec3 l = me * dot3 * .98 + near / a * .13 + wide / b * .17; l = l / (1. + max(0., max(l.r, max(l.g, l.b)) - 1.)); float r = length(vP); l *= smoothstep(1.5, 1.05, r);
  o = vec4(l, max(l.r, max(l.g, l.b)));
}`
