/** The bead set. A disc of beads seated like the seeds of a sunflower. Nothing lights up or goes out here: the beads travel, and each loader moves them by a different rule. */
export const BEADS = ['think', 'search', 'write', 'listen', 'upload', 'sync', 'secure', 'create', 'load'] as const
export type Bead = (typeof BEADS)[number]
/** What to say next to each one. */
export const DOING: Record<Bead, string> = { think: 'Thinking', search: 'Searching', write: 'Writing', listen: 'Listening', upload: 'Uploading', sync: 'Syncing', secure: 'Securing', create: 'Creating', load: 'Loading' }
/** Full rings of six, so the same beads can also sit in circles. Small loaders get fewer, larger beads. `disc` is in device pixels. */
export const count = (disc: number) => (disc < 44 ? 61 : disc < 90 ? 91 : disc < 170 ? 127 : 217)

export const beadVert = `#version 300 es
precision highp float; precision highp int;
uniform int uKind; uniform float uN, uT, uOn, uDisc, uSpan, uHalo; uniform vec3 uHand, uTap; /* x, y, and strength or age */
out vec4 vCol; out float vSoft;
const float PI = 3.14159265, TAU = 6.2831853, GOLD = 2.39996323;
float ease(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
float bell(float x) { return exp(-x * x); }
vec2 dir(float a) { return vec2(cos(a), sin(a)); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 hex(int c) { return vec3(c >> 16, (c >> 8) & 255, c & 255) / 255.; }
float voice(float t) { return pow(.5 + .5 * sin(t * 5.3) * sin(t * 1.9 + 1.), 1.7) * (.72 + .28 * sin(t * .8)); }
/** How far the edge of a shape is in direction a: circle, square, triangle, star. */
float edge(int k, float a) {
  if (k == 0) return .94; if (k == 3) { float m = abs(mod(a - PI * .5 + PI * .2, TAU * .2) - PI * .2) / (PI * .2); return mix(1.04, .56, pow(m, .8)); }
  float n = k == 1 ? 4. : 3., w = TAU / n, m = mod(a - PI * .5 + (k == 1 ? w * .5 : 0.), w) - w * .5; return (k == 1 ? .8 : .6) / cos(m); }

void main() {
  float f = float(gl_VertexID), u = (f + .5) / uN, r = sqrt(u) * .94, a = f * GOLD, t = uT, s = 1., m = u, hot = 0.; vec2 p = dir(a) * r; vec3 A, B, H = vec3(1);

  if (uKind == 0) { // Think: seeds sit 137.5 degrees apart. Change that by a hair and the disc unwinds into 13 arms, then 21; change it back and it closes.
    float q = mod(t, 9.2) / 4.6, w = ease(1. - abs(fract(q) * 2. - 1.) * 1.12), step1 = q < 1. ? TAU * 5. / 13. : TAU * 8. / 21.;
    a += (f - uN * .62) * (step1 - GOLD) * w + t * .32; p = dir(a) * r; s = mix(.94, .46 + .6 * r, w); m = mix(u, r, w); A = hex(0xfffbe0); B = hex(0xffc414);
  } else if (uKind == 1) { // Search: a magnifying glass that really magnifies, pushing the beads apart under it
    vec2 c = vec2(cos(t * 1.15), sin(t * 1.73 + .6)) * .46, d = p - c; float L = .52, l = length(d), k = 1. - clamp(l / L, 0., 1.); k = k * k * (3. - 2. * k);
    p += d * k * .62; s = mix(.36, 1.62, k); m = k; hot = k * k * .6; A = hex(0x2a63ff); B = hex(0x8fe3ff);
  } else if (uKind == 2) { // Write: beads drop onto the nearest line as the pen passes, and a gap between words stays open
    float T = 6.2, now = mod(t, T), row = clamp(floor((.94 - p.y) / 1.88 * 5.), 0., 4.), y = .752 - row * .376, half1 = sqrt(max(.05, .9 - y * y)), x = p.x / half1, key = row + clamp(x * .5 + .5, 0., 1.);
    float pen = now * 1.62 - .25, back = (now - 4.5) * 5.6 - .3, w = ease((pen - key) / .42) * (1. - ease((back - key) / 1.4)), tip = bell((pen - key - .12) / .1) * step(now, 3.9);
    float step1 = 1.78 / sqrt(uN), seat = round(p.x / step1) * step1; x = seat / half1; // even spacing, like type
    float gap = min(abs(x - (row == 1. ? -.35 : row == 3. ? .28 : row == 2. ? .5 : 5.)), abs(x - (row == 2. ? -.28 : 5.))); if (row == 4.) gap = min(gap, max(0., .42 - x) );
    p = mix(p, vec2(seat, y), w); s = mix(.42, .98 * step(.5 * step1 / half1, gap), w) + tip * .55; m = w; hot = tip; A = hex(0x5b56e8); B = hex(0xd9d6ff);
  } else if (uKind == 3) { // Listen: a voice leaves the middle and every bead rides it outwards
    float v = voice(t - r * .62), v2 = voice(t - r * .62 - .05); p *= 1. + (v - .35) * .17 * smoothstep(0., .35, r); s = .4 + .66 * v; m = v; hot = max(0., v - v2) * 1.6; A = hex(0xf0256f); B = hex(0xffb7cd);
  } else if (uKind == 4) { // Upload: arrowheads climb, and lift each bead a little on the way through
    float c = p.y + abs(p.x) * .85, q = fract(c * .72 - t * .52), k = bell((q - .5) / .17), lift = sin((q - .5) * TAU) * bell((q - .5) / .26); p.y += lift * -.075; 
    s = .34 + .7 * k; m = k; hot = k * smoothstep(.2, .9, p.y) * .5; A = hex(0x0f9d5c); B = hex(0xa9ffc6);
  } else if (uKind == 5) { // Sync: one disc parts into two, they go half way round each other and close again
    float q = t / 3.6, n = floor(q), e = q - n, part = pow(sin(PI * ease(e)), 2.), side = gl_VertexID % 2 == 0 ? 1. : -1.; vec2 way = dir(PI * (n + ease(e)) + .5);
    p = turn(t * .35) * p * mix(1., .52, part) + way * side * .5 * part; s = mix(.94, .7, part); m = side * .5 + .5; A = hex(0xff6b4a); B = hex(0x6fd3ff);
  } else if (uKind == 6) { // Secure: every ring tapers, so you see it turn; they stop one by one like a safe until the tapers line up, then light runs out through the channel
    float k = f < .5 ? 0. : floor((3. + sqrt(12. * f - 3.)) / 6.), K = floor((3. + sqrt(12. * (uN - 1.) - 3.)) / 6.), at = f - (1. + 3. * k * (k - 1.)), q = mod(t, 5.6) / 5.6;
    float spin = ease(q / (.3 + .34 * k / K)) * TAU * (mod(k, 2.) < .5 ? -1. : 1.), run = (q - .68) * 5.2; bool gap = at < .5 || f < .5;
    p = f < .5 ? vec2(0) : dir(PI * .5 + at / (6. * k) * TAU + spin) * k / K * .92; hot = gap ? bell((run - k / K) / .34) : 0.; float knock = bell((q - (.3 + .34 * k / K)) / .018);
    float sweep = f < .5 ? 0. : at / (6. * k); s = gap ? .34 + hot * .75 : .34 + .62 * sweep + knock * .14; m = gap ? 1. : sweep * sweep; hot = max(hot, knock * .35); A = hex(0x4d5a86); B = hex(0xe6ebf8); H = hex(0xffd66b);
  } else if (uKind == 7) { // Create: the same beads try one shape after another
    float q = t / 1.75, n = floor(q), e = ease(((q - n) - .28 - .16 * u) / .56); int k0 = int(mod(n, 4.)), k1 = int(mod(n + 1., 4.)); a = mod(a, TAU);
    float wide = mix(edge(k0, a), edge(k1, a), e) / .94, wave = sin(PI * e); p = turn(wave * (1. - r) * 1.1) * p * wide * (1. + wave * .05); s = .92 * mix(1., clamp(wide, .6, 1.1), .75) * (1. - .18 * wave);
    float c = fract(atan(p.y, p.x) / TAU + t * .09); A = mix(hex(0x8a5cff), hex(0xff5fa8), smoothstep(0., .4, c)); A = mix(A, hex(0xffa24c), smoothstep(.36, .68, c)); A = mix(A, hex(0x8a5cff), smoothstep(.7, 1., c)); B = mix(A, vec3(1), .25); hot = wave * .18;
  } else { // Load: the disc fills like a glass, the surface leans and settles, then it empties
    float q = mod(t, 5.4) / 5.4, level = smoothstep(0., .64, q) * (1. - smoothstep(.7, 1., q)), rush = bell((q - .32) / .2) + bell((q - .85) / .1);
    float top = mix(-1.12, 1.14, level) + (.035 + .1 * rush) * sin(p.x * 2.6 + t * 3.1) + .03 * sin(p.x * 5. - t * 2.3), under = smoothstep(-.07, .09, top - p.y), skin = bell((top - p.y - .04) / .1);
    p += vec2(sin(t * 1.7 + p.y * 5.), cos(t * 1.4 + p.x * 5.)) * .018 * under; p.y += skin * .045; s = mix(.32, .98, under) + skin * .2; m = clamp(under * (.35 + .65 * smoothstep(1., 0., top - p.y)), 0., 1.); hot = skin * .45; A = hex(0x12808f); B = hex(0x8ff5ea);
  }

  // A finger parts the beads softly; a tap sends one ring through them.
  vec2 h = p - uHand.xy; float hl = length(h) + .0001, near = bell(hl / .34) * uHand.z; p += h / hl * near * .13; s *= 1. + near * .22;
  vec2 g = p - uTap.xy; float gl2 = length(g) + .0001, ring = bell((gl2 - uTap.z * 2.3) / .17) * exp(-uTap.z * 1.9); p += g / gl2 * ring * .1; s *= 1. + ring * .5; hot = max(hot, ring * .6);
  // Coming and going: seeds are laid from the middle outwards, one golden turn after another.
  float on = ease(uOn * 1.6 - u * .6); p = turn((1. - on) * -1.3) * p * mix(.35, 1., on); s *= on;
  vec3 col = mix(mix(A, B, clamp(m, 0., 1.)), H, clamp(hot, 0., 1.));
  float R = .79 / sqrt(uN) * s * uDisc * .5; // radius in device pixels
  vSoft = uHalo > .5 ? -1. : 1. / max(R + 1., 1.); vCol = vec4(col, uHalo > .5 ? .075 * clamp(s, 0., 1.4) * (1. + hot) : clamp(R * 1.6, 0., 1.));
  gl_Position = vec4(p / uSpan, 0, 1); gl_PointSize = uHalo > .5 ? R * 7. : (R + 1.) * 2.; if (R < .05) gl_Position = vec4(9, 9, 9, 1);
}`
export const beadFrag = `#version 300 es
precision highp float; in vec4 vCol; in float vSoft; out vec4 o;
void main() { float r = length(gl_PointCoord - .5) * 2.; float a = vSoft < 0. ? pow(max(0., 1. - r), 2.) : 1. - smoothstep(1. - vSoft * 1.5, 1. - vSoft * .5, r); a *= vCol.a; o = vec4(vCol.rgb * a, a); }`
