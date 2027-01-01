/** The CRT animals again, same faces and same moves, on two other screens: a wall of cubes that turn over, and a panel of LEDs. */
import { ANIMALS, C, HUE, inDisc, paint, seed, Tube, type Animal } from './animals'

export type Block = `block-${Animal}`; export type Led = `led-${Animal}`; export type Tile = Block | Led
export const BLOCKS = ANIMALS.map((a) => `block-${a}` as const), LEDS = ANIMALS.map((a) => `led-${a}` as const)
const S = Tube.SIZE, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }

/** Which way a cube rolls: 0 right, 1 left, 2 down, 3 up. It follows the way the picture itself travels. */
const outward = (x: number, y: number) => (Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 1) : y > 0 ? 2 : 3)
const ROLL: Record<Animal, (x: number, y: number) => number> = {
  owl: outward, fox: () => 0, frog: (x, y) => outward(x, y - 4), cat: (x) => (x > 0 ? 1 : 0), tiger: () => 2, parrot: (x, y) => Math.floor(seed(x, y, 5) * 4),
  lion: (x, y) => [2, 3, 1, 0][outward(x, y)], octopus: (x, y) => [2, 3, 1, 0][outward(x, y)], panda: (x, y) => [1, 0, 3, 2][outward(x, y)],
}

/** Remembers, for every cell, the colour it shows, the colour it is changing to, and how far along it is. */
export class Wall {
  /** Three pictures side by side: the old colour and the turn, the new colour and the direction, the light given off and the size. */
  readonly bytes = new Uint8Array(S * S * 3 * 4); private from = new Float32Array(S * S * 3); private to = new Float32Array(S * S * 3); private turn = new Float32Array(S * S).fill(-1); private key: string[] = []; private rung = new Float32Array(S * S).fill(9); private lift = new Float32Array(S * S)
  step(kind: Tile, t: number, dt: number, on: number, hand: { x: number; y: number } | null, ring: readonly [number, number, number]) {
    const block = kind.startsWith('block'), animal = kind.slice(block ? 6 : 4) as Animal, time = t * (animal === 'panda' ? 0.58 : block ? 0.8 : 1), long = block ? 0.36 : 0.2, { bytes, from, to, turn, key, rung, lift } = this
    for (let y = -C; y <= C; y++) for (let x = -C; x <= C; x++) {
      if (!inDisc(x, y)) continue
      const i = (y + C + Tube.EDGE) * S + x + C + Tube.EDGE, j = i * 3, r = Math.hypot(x, y), [k, v] = paint[animal](x, y, time), h = HUE[k] ?? HUE['.'], shade = v * (0.93 + 0.07 * seed(x, y))
      // A tap runs out as a ring, and every cell it passes changes once.
      const far = Math.hypot(x - ring[0] * 8.5, y - ring[1] * 8.5), hit = ring[2] * 24 > far && rung[i] * 24 <= far && ring[2] < 1.2; rung[i] = ring[2]
      if (turn[i] < 0 && !key[i]) { key[i] = k; for (let n = 0; n < 3; n++) from[j + n] = to[j + n] = h[n] * shade }
      // A colour that only flies past is left out; a cell could not keep up with it.
      else if (turn[i] < 0 && (hit || (k !== key[i] && paint[animal](x, y, time + 0.1)[0] === k))) { turn[i] = 0; key[i] = k }
      if (key[i] === k) for (let n = 0; n < 3; n++) { to[j + n] = h[n] * shade; if (turn[i] < 0) from[j + n] = to[j + n] }
      if (turn[i] >= 0) { turn[i] += dt / (long * (0.9 + 0.2 * seed(x, y, 7))); if (turn[i] >= 1) { turn[i] = -1; for (let n = 0; n < 3; n++) from[j + n] = to[j + n] } }
      const a = turn[i] < 0 ? 0 : ease(turn[i]), near = hand ? Math.exp(-((x - hand.x) ** 2 + (y - hand.y) ** 2) / 6) : 0; lift[i] += (near - lift[i]) * (1 - Math.exp(-dt / 0.09))
      const born = clamp((on * 1.7 - (r / 9) * 0.7)), size = born >= 1 ? 1 : 1 - (1 - born) ** 3, row = Math.floor(i / S) * S * 3, col = i % S, A = (row + col) * 4, B = A + S * 4, L = B + S * 4
      for (let n = 0; n < 3; n++) { const f = from[j + n], g = to[j + n], up = lift[i] * 0.35, lit = (f + (g - f) * a) * size * (1 + lift[i] * 0.3); bytes[A + n] = f + (255 - f) * up; bytes[B + n] = g + (255 - g) * up; bytes[L + n] = Math.min(255, lit) }
      bytes[A + 3] = a * 255; bytes[B + 3] = ROLL[animal](x, y) * 64 + 32; bytes[L + 3] = size * (0.85 + 0.15 * lift[i]) * 255
    }
    return bytes
  }
}

export const wallFrag = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uWall; uniform float uCell; /* device pixels in one cell */ uniform bool uLed;
const float SIDE = 17., SIZE = 21.;
vec3 glow(vec2 c) { return texture(uWall, vec2((clamp(c.x + 2., .5, SIZE - .5) + SIZE * 2.) / (SIZE * 3.), (c.y + 2.) / SIZE)).rgb; }
float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
/** One side of a cube. 'p' runs from -1 to 1 over it, 'n' is where it faces. */
vec3 side(vec3 c, vec2 p, vec3 n) {
  vec2 e = sign(p) * smoothstep(.62, 1., abs(p)); n = normalize(n + vec3(e, 0.) * .75); // softened edges catch the light
  float d = max(dot(n, normalize(vec3(-.42, -.62, .8))), 0.), s = pow(max(dot(n, normalize(vec3(-.3, -.5, 1.4))), 0.), 40.);
  return c * (.3 + .86 * d) + (.05 + .13 * max(c.r, max(c.g, c.b))) * s;
}
void main() {
  vec2 c = (vec2(vP.x, -vP.y) * .5 + .5) * SIDE, id = floor(c), q = c - id - .5; float soft = clamp(.7 / uCell, .02, .3), fine = smoothstep(4., 10., uCell);
  vec4 A = vec4(0), B = vec4(0), L = vec4(0); if (all(greaterThanEqual(id, vec2(-1))) && all(lessThan(id, vec2(SIDE + 1.)))) { ivec2 at = ivec2(id) + 2; A = texelFetch(uWall, at, 0); B = texelFetch(uWall, at + ivec2(21, 0), 0); L = texelFetch(uWall, at + ivec2(42, 0), 0); }
  vec3 near = vec3(0), wide = vec3(0); float a = 0., b = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 d = vec2(x, y); float g = exp(-dot(d, d) * .9); near += glow(c + d) * g; a += g; } // each reading already blends four cells
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 d = vec2(x, y) * 2. - 3.; float h = exp(-dot(d, d) * .06); wide += glow(c + d) * h; b += h; } near /= a; wide /= b;
  vec3 col = vec3(0); float seen = 0.;
  if (L.a > .01) {
    if (uLed) { // a round lens in a dark square housing; a change goes down to a point and comes back
      float swap = 1. - 2. * abs(A.a - .5); swap = A.a > 0. && A.a < 1. ? swap : 0.; vec3 k = A.a < .5 ? A.rgb : B.rgb; float lum = max(k.r, max(k.g, k.b)), R = mix(.2, .4, smoothstep(.1, .8, lum)) * L.a / .85 * (1. - .72 * swap); R = mix(max(R, .3), R, fine) * mix(1.14, 1., fine);
      float r = length(q), dome = 1. - smoothstep(R - soft, R + soft, r), house = (1. - smoothstep(-soft, soft, box(q, vec2(.455), .11))) * fine;
      col = vec3(.028, .028, .036) * house * L.a; float f = r / max(R, .01); vec3 lit = k * (1.06 - .36 * f * f) + vec3(.62) * lum * lum * exp(-f * f * 5.) * fine;
      lit += .22 * lum * fine * exp(-dot(q + R * .42, q + R * .42) / (R * R * .05)); col = mix(col, lit, dome); col += near * .1 * house * (1. - dome);
    } else { // a cube rolling a quarter turn: up to two of its sides can be seen
      int way = int(B.a * 255. / 64.); bool tall = way > 1; float sg = way == 0 || way == 2 ? 1. : -1., u = (tall ? q.y : q.x) * sg, v = tall ? q.x : q.y, th = A.a * 1.5707963, cs = cos(th), sn = sin(th), h = mix(.485, .425, fine) * L.a / .85 * (1. - .2 * sn * cs * 2.);
      vec2 nu = tall ? vec2(0, sg) : vec2(sg, 0); float x = (u - h * sn) / max(cs, .001), z = (u + h * cs) / max(sn, .001); bool first = abs(x) <= h && cs > .02; float w = first ? x : z, deep = first ? -x * sn + h * cs : h * sn + z * cs; deep = deep / h - 1.;
      if (abs(w) <= h + soft / max(first ? cs : sn, .2)) { float hv = h * (1. + .16 * deep), e = box(vec2(w * (first ? cs : sn), v), vec2(h * (first ? cs : sn), hv), min(.09, h * (first ? cs : sn) * .5)); vec2 p = vec2(w / h, v / hv); p = tall ? vec2(p.y, p.x * sg) : vec2(p.x * sg, p.y);
        vec3 n = first ? vec3(nu * sn, cs) : vec3(-nu * cs, sn); seen = 1. - smoothstep(-soft, soft, e); col = side(first ? A.rgb : B.rgb, mix(vec2(0), p, fine), n) * seen; }
      col += near * .16 * (1. - seen);
    }
  }
  col += near * (uLed ? .07 : .04) + wide * (uLed ? .15 : .1); col = col / (1. + max(0., max(col.r, max(col.g, col.b)) - 1.)); col *= smoothstep(1.5, 1.05, length(vP));
  o = vec4(col, max(col.r, max(col.g, col.b)));
}`
