// How everything looks: lacquered tin, gold, fish skin, crayon wax, its paper, a pillow, and the page, which can be a sheet of paper or the sea.
// The light (a soft sun and an open sky, a few samples each, every one with its own shadow map) follows the
// approach in Rohan Gotwal's MIT-licensed Fun UI loaders, github.com/Rohan27s/fun-ui. The rest is written for Quest.
export const PLAIN = 0, FUR = 1, KNIT = 2, GOLD = 3, GLOSS = 4, LACQUER = 5, SKIN = 6, LID = 7, WAXY = 8, PAPER = 9, WAX = 10, EYE = 11, LINE = 12, BUBBLE = 13, COTTON = 14
export const SUNS = 4, SKIES = 5, TILES = 3

const HEAD = /* glsl */ `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler3D;
uniform mat4 uVP; uniform mat4 uLights[${SUNS + SKIES}]; uniform vec3 uDir[${SUNS + SKIES}];
uniform vec3 uEye; uniform vec2 uScreen; uniform bool uCasting; uniform float uShell;
`
const LIGHT = /* glsl */ `
uniform sampler2DShadow uShadows;
const vec3 SUNC = vec3(1.0, .94, .84), SKYC = vec3(.93, .96, 1.0);
float seen(int i, vec3 p, float soft, int looks, float spin) {
  vec3 c = (uLights[i] * vec4(p, 1.)).xyz * .5 + .5;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .492) return 1.;
  vec2 tile = vec2(i % ${TILES}, i / ${TILES});
  float s = 0., a0 = 6.2832 * fract(spin + float(i) * .618);
  for (int k = 0; k < looks; k++) {
    float a = a0 + float(k) * 2.39996;
    vec2 o = vec2(cos(a), sin(a) * 1.65) * sqrt((float(k) + .5) / float(looks)) * soft;
    s += texture(uShadows, vec3((tile + clamp(c.xy + o, .003, .997)) / ${TILES}., c.z - .0012));
  }
  return s / float(looks);
}
float sunAt(vec3 p, float soft, int looks, float spin) { float s = 0.; for (int i = 0; i < ${SUNS}; i++) s += seen(i, p, soft, looks, spin); return s / ${SUNS}.; }
float skyAt(vec3 p, vec3 n, float soft, int looks, float spin) {
  float s = 0., w = 0.;
  for (int i = ${SUNS}; i < ${SUNS + SKIES}; i++) { float k = max(dot(n, uDir[i]) + .15, 0.); s += k * seen(i, p, soft, looks, spin); w += k; }
  return s / ${SKIES}. * 1.35 + (1. - smoothstep(0., .4, w)) * .1;
}
vec3 develop(vec3 c) {
  float p = max(c.r, max(c.g, c.b));
  if (p > .76) { float q = 1. - .0576 / (p - .52); c = mix(c * q / p, vec3(q), 1. - 1. / (.12 * (p - q) + 1.)); }
  return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
`
const PIXEL = /* glsl */ `
float shuffle() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }
float edges() { vec2 e = gl_FragCoord.xy / uScreen; return smoothstep(0., .05, e.x) * smoothstep(1., .95, e.x) * smoothstep(0., .07, e.y) * smoothstep(1., .95, e.y); }
`
export const VS = /* glsl */ `${HEAD}${LIGHT}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in vec3 aRest; layout(location=4) in vec4 aCol;
layout(location=5) in vec4 iTurn; layout(location=6) in vec4 iPos; layout(location=7) in vec4 iSize; layout(location=8) in vec4 iCol; layout(location=9) in vec4 iMore;
uniform vec4 uDents[8], uBumps[8];
out vec3 vPos, vNor, vRest, vObj; out vec2 vUv, vLight; out vec4 vCol; flat out int vMat; flat out vec4 vMore; flat out float vSeed; out float vUp;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
/** A sheet that is flat up to iMore.x and rolled up after that. iMore: where the roll is, how long, how thick, how tight. */
vec3 rolled(float s, float w) {
  float f = iMore.x, t = iMore.z, r0 = iMore.w, up = 0., level = 0.;
  if (vMat == ${LID}) {
    float lies = smoothstep(.02, .30, s) * smoothstep(0., .30, f - s), side = smoothstep(2.98, 2.70, abs(w));
    level = .10 * smoothstep(0., .34, min(s, f)) * side;
    for (int i = 0; i < 8; i++) { float d = (w - uBumps[i].x) / uBumps[i].y; up += uBumps[i].z * exp(-d * d * d * d) * smoothstep(1.35, .55, s); }
    up *= lies;
    up -= .05 * smoothstep(iMore.y - .16, iMore.y, s) * lies;
  }
  if (s <= f) return vec3(s, w, up + level);
  float R = sqrt(r0 * r0 + (iMore.y - f) * t / 3.14159), r = sqrt(r0 * r0 + max(iMore.y - s, 0.) * t / 3.14159), a = 6.28318 * (R - r) / t;
  return vec3(f + r * sin(a), w, level + R - r * cos(a) + .004);
}
void main() {
  vMat = int(iSize.w + .5); vMore = iMore; vSeed = iCol.w; vUv = aUv; vObj = aPos; vUp = 0.; vLight = vec2(1.);
  if (vMat == ${LINE}) { // from iTurn.xyz to iPos.xyz, as thick as iTurn.w and iMore.x
    vec3 z = normalize(iPos.xyz - iTurn.xyz + vec3(0., 0., 1e-5)), x = normalize(cross(abs(z.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), z)), y = cross(z, x), d = x * aPos.x + y * aPos.y + z * aPos.z;
    vPos = mix(iTurn.xyz, iPos.xyz, aUv.x) + d * mix(iTurn.w, iMore.x, aUv.x); vNor = d; vRest = vPos; vCol = vec4(iCol.rgb, 0.); gl_Position = uVP * vec4(vPos, 1.); return;
  }
  vec3 q = aPos, m = aNor;
  if (vMat == ${LID} || vMat == ${WAX}) {
    q = rolled(aPos.x, aPos.y); vec3 a = rolled(aPos.x + .004, aPos.y) - rolled(aPos.x - .004, aPos.y), b = rolled(aPos.x, aPos.y + .004) - rolled(aPos.x, aPos.y - .004);
    m = normalize(cross(a, b)); vUp = aPos.x - iMore.x;
  }
  vec3 n = normalize(spin(iTurn, m / iSize.xyz)), p = spin(iTurn, q * iSize.xyz) + iPos.xyz;
  if (vMat == ${COTTON}) for (int i = 0; i < 8; i++) if (uDents[i].w > 0.) { // heads sink in
    vec2 d = p.xy - uDents[i].xy; float g = uDents[i].w * exp(-dot(d, d) / (uDents[i].z * uDents[i].z)) * smoothstep(0., .1, aPos.z);
    p.z -= g; n = normalize(n + vec3(2. * d / (uDents[i].z * uDents[i].z) * g, 0.) * vec3(-1., -1., 1.));
  }
  float l = iPos.w * aCol.w;
  p += (n + vec3(0., 0., -.3) * uShell) * l * uShell;
  vPos = p; vNor = n; vRest = aRest * iSize.xyz; vCol = vec4(aCol.rgb * iCol.rgb, l);
  if (!uCasting && iPos.w > 0.) { vec3 k = p + n * .035; vLight = vec2(sunAt(k, .0065, 4, .2), skyAt(k, n, .03, 2, .6)); }
  gl_Position = uVP * vec4(p, 1.);
}`
export const FS = /* glsl */ `${HEAD}${LIGHT}${PIXEL}
in vec3 vPos, vNor, vRest, vObj; in vec2 vUv, vLight; in vec4 vCol; flat in int vMat; flat in vec4 vMore; flat in float vSeed; in float vUp;
uniform sampler3D uNoise; // lumps, strands, streaks, fine
uniform vec3 uTones[4]; uniform vec4 uDraw; // how many strokes in, how far each goes, half the length and half the height of the bar
uniform vec3 uPage; uniform vec2 uGhost; // what the wax leaves behind when it has gone, and from where
out vec4 color;
float stitch(vec2 u) { float x = fract(u.x) - .5, a = abs(x), d = (a - .25) / .245, y = fract(u.y + a * 1.5); return sqrt(max(0., 1. - d * d)) * (.12 + .88 * pow(sin(3.14159 * y), .7)); }
/** Leans the surface by a height that is known here and one pixel across and up. */
vec3 bump(vec3 n, float h, float hx, float hy, float k) {
  vec3 dx = dFdx(vPos), dy = dFdy(vPos), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
  return normalize(abs(det) * n - sign(det) * k * ((hx - h) * r1 + (hy - h) * r2));
}
/** The room, for things that shine: a big window to the left, a strip light behind, a pale ceiling, the page below. */
vec3 room(vec3 r, float soft) {
  float w = smoothstep(.70 - soft, .84 + soft * .4, dot(r, normalize(vec3(-.55, -.30, .78)))), strip = smoothstep(.13 + soft * .5, .04, abs(r.y - .62)) * smoothstep(-.1, .3, r.z);
  vec3 c = mix(uPage * .62, vec3(.50, .52, .55), smoothstep(-.25, .35, r.z)); c = mix(c, vec3(.88, .89, .90), smoothstep(.45, 1., r.z));
  return c + w * vec3(1.9, 1.8, 1.65) * (1. - soft * .7) + strip * .75 * (1. - soft * .8);
}
/** Quilting, pressed into the tin: puffed diamonds with a button where the seams meet. */
float quilt(vec2 p) {
  vec2 u = vec2(p.x + p.y, p.x - p.y) / .36, f = abs(fract(u) - .5), e = .5 - f; float seam = min(e.x, e.y), c = length(e);
  return smoothstep(0., .30, seam) * .8 + smoothstep(.13, .07, c) * .55;
}
/** Paper, close up: what the wax catches on. */
float tooth(vec2 p) { return texture(uNoise, vec3(p * 2.6, .31)).a * .45 + texture(uNoise, vec3(p * 1.15, .7)).a * .30 + texture(uNoise, vec3(p * 2.1, .13)).g * .35; }
/** How much wax is on the page at p, scribbled up and down. x is the wax, y how recently. */
vec2 scribble(vec2 p) {
  float A = uDraw.w, dx = uDraw.y, best = 0., fresh = 0.;
  float lump = texture(uNoise, vec3(p * .35, .5)).r - .5;
  for (int k = -2; k <= 2; k++) {
    float n0 = floor((p.x + uDraw.z) / dx) + float(k);
    float up = mod(n0, 2.) < .5 ? 1. : -1., y = clamp((p.y / A * up + 1.) * .5, 0., 1.), at = n0 + y;         // the moment the tip passes here
    float x = -uDraw.z + (n0 + y) * dx + .022 * sin(n0 * 12.9 + p.y * 3.) + lump * .03, d = abs(p.x - x);
    if (at > uDraw.x || n0 < 0.) continue;
    float press = .80 + .20 * sin(n0 * 7.7), w = dx * (.78 + .12 * sin(n0 * 3.1)), c = smoothstep(w, w * .35, d) * press;
    if (c > best) fresh = uDraw.x - at;
    best = max(best, c) + min(best, c) * .22;
  }
  return vec2(best, fresh);
}
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  if (vPos.z < -.002 && vMat != ${WAX}) discard; // whatever is under the page is out of sight
  bool sheet = vMat == ${LID} || vMat == ${WAX};
  if (vMat == ${WAX} && (uShell > 0. && !uCasting ? vUp > 0. : vUp <= 0.)) discard; // what lies flat is painted later
  if (vMat == ${BUBBLE} && (uShell < 1. || uCasting)) discard;
  if (vMat == ${PAPER}) { // torn off below, a bit further every time. vObj.z is how far down from the top, below 0
    float a = atan(vObj.y, vObj.x), tear = vMore.x + .05 * sin(a * 3. + vMore.x * 9.) + .035 * sin(a * 7. - vMore.x * 23.) + .03 * (texture(uNoise, vec3(a * .5, vMore.x * .3, .2)).a - .5);
    if (vRest.z < -tear) discard;
  }
  if (uCasting) { color = vec4(1.); return; }
  vec3 V = normalize(uEye - vPos), N = normalize(vNor), n, base = vCol.rgb; bool under = sheet && dot(N, V) < 0.; if (under) N = -N; n = N;
  float rough = .8, spec = .25, wrapK = .12, ao = 1., fuzz = 0., alpha = 1., env = 0., glow = .20; vec3 metal = vec3(0.);
  vec4 big = texture(uNoise, vRest * .8);
  if (vMat == ${EYE}) {
    vec3 at = normalize(vObj), to = normalize(vMore.xyz); float lid = vSeed;
    float c = dot(at, to), iris = smoothstep(vMore.w - .02, vMore.w + .02, c);
    vec3 brown = mix(vec3(.010, .008, .009), vec3(.13, .060, .028), smoothstep(.15, -.7, at.z - to.z * .5));
    base = mix(vec3(.93, .91, .88), brown, iris);
    vec3 S = uDir[0], q = vPos + N * .012; float sun = sunAt(q, .004, 4, shuffle()), sky = skyAt(q, N, .03, 2, shuffle());
    vec3 c1 = base * (SUNC * .75 * max((dot(N, S) + .3) / 1.3, 0.) * mix(.4, 1., sun) + SKYC * .5 * sky + .10);
    vec3 r = reflect(-V, N); c1 += smoothstep(.885, .915, dot(r, normalize(vec3(-.60, -.10, .80)))) * 2.2 + smoothstep(.968, .982, dot(r, normalize(vec3(.50, -.86, .10)))) * .9;
    float over = at.z - (1.06 - 2.12 * lid); vec3 skin = vCol.rgb * (SUNC * .85 * max((dot(N, S) + .4) / 1.4, 0.) * mix(.5, 1., sun) + SKYC * .5 * sky + .09);
    float shut = smoothstep(-.03, .03, over) * step(.01, lid); c1 *= 1. - .45 * smoothstep(-.32, 0., over) * step(.01, lid); c1 = mix(c1, skin, shut);
    c1 = mix(c1, vec3(.02, .014, .014), (1. - smoothstep(.035, .085, abs(over))) * smoothstep(.04, .16, lid));
    color = vec4(develop(c1), 1.) * edges(); return;
  }
  if (vMat == ${BUBBLE}) {
    float f = pow(1. - max(dot(N, V), 0.), 2.); vec3 r = reflect(-V, N); float w = smoothstep(.90, .94, dot(r, normalize(vec3(-.6, -.2, .75)))) + .5 * smoothstep(.97, .985, dot(r, normalize(vec3(.5, -.8, .2))));
    vec3 tint = .6 + .4 * cos(6.2832 * (f * 1.3 + vObj.z * .3 + vec3(0., .33, .67))); float a = clamp(.10 + f * .62 + w, 0., 1.);
    color = vec4(mix(tint, vec3(1.), .45 + .55 * min(w, 1.)) * a, a) * edges(); return;
  }
  if (vMat == ${FUR}) {
    vec4 a = texture(uNoise, vRest * 4.2), b = texture(uNoise, vRest * 8.9 + .37); float high = clamp(a.g * .75 + b.g * .45 - .08 + (big.r - .5) * .35, 0., 1.);
    if (uShell > 0.) { alpha = smoothstep(uShell * .92 - .06, uShell * .92 + .10, high); if (alpha < .2 || vCol.w < .002) discard; }
    ao = mix(.42, 1.12, sqrt(uShell)); wrapK = .38; fuzz = .30; spec = .05; glow = .3;
  } else if (vMat == ${KNIT}) {
    vec2 u = vUv * vMore.xy, ux = dFdx(vUv) * vMore.xy, uy = dFdy(vUv) * vMore.xy; float far = smoothstep(.5, 1.1, max(length(ux), length(uy)));
    float h = mix(stitch(u), .6, far), hx = mix(stitch(u + ux), .6, far), hy = mix(stitch(u + uy), .6, far);
    n = bump(n, h, hx, hy, .026); base = mix(uTones[0], uTones[1], step(.5, fract(floor(u.y / vMore.z) * .5)));
    ao = mix(.45, 1.08, smoothstep(0., .75, h)); wrapK = .3; fuzz = .3; spec = .04;
  } else if (vMat == ${GOLD} || (vMat == ${LID} && under)) {
    if (vMat == ${LID}) base = vec3(.86, .60, .24);
    vec3 br = vMat == ${LID} ? vec3(vRest.x * 9., vRest.y * .5, .4) : vRest * vec3(.5, 5., 5.);
    n = normalize(n + (texture(uNoise, br).b - .5) * .10 * vec3(.3, 1., .3)); vec3 r = reflect(-V, n); float f = .85 + .15 * pow(1. - max(dot(n, V), 0.), 4.);
    metal = base * (room(r, .35) * .72 + .10) * f; rough = .34; spec = 0.; base *= .42;
  } else if (vMat == ${LACQUER} || vMat == ${LID}) {
    vec3 cream = vec3(.90, .80, .64); float fine = 1.;
    if (vMat == ${LID}) {
      vec2 p = vRest.xy, px = dFdx(p), py = dFdy(p); float hem = smoothstep(vMore.y - .235, vMore.y - .225, p.x), h = quilt(p), hx = quilt(p + px), hy = quilt(p + py);
      float k = 1. - smoothstep(vMore.y - .30, vMore.y - .24, p.x); n = bump(n, h * k, hx * k, hy * k, .040); base = mix(base, cream, hem);
      base = mix(base, base * vec3(.62, .50, .50), smoothstep(.16, .0, quilt(p)) * k * .55); ao = mix(1., mix(.62, 1.04, smoothstep(0., .5, h)), k);
      float dash = step(.35, fract(p.y * 13.)) * smoothstep(.012, .006, abs(p.x - vMore.y + .055)); base = mix(base, uTones[2], dash * .8);
    } else {
      float z = vObj.z, bead = exp(-pow((z - .12) / .022, 2.)) + exp(-pow((z - .52) / .022, 2.)); n = normalize(n + vec3(0., 0., -((z - .12) * exp(-pow((z - .12) / .022, 2.)) + (z - .52) * exp(-pow((z - .52) / .022, 2.))) * -34.));
      float u = vUv.x / .182, k = abs(fract(u) - .5), arch = z - .235 - .085 * sqrt(max(0., 1. - k * k * 4.)); // a row of scales round the side
      float scale_ = smoothstep(.013, .006, abs(arch)) * step(.2, z); float row2 = z - .277 - .085 * sqrt(max(0., 1. - pow(abs(fract(u + .5) - .5), 2.) * 4.)); scale_ = max(scale_, smoothstep(.013, .006, abs(row2)) * step(.0, arch) );
      base = mix(base, cream, scale_ * .85); base = mix(base, uTones[2], bead * .0);
    }
    rough = .22; spec = .5; env = .34; wrapK = .12;
  } else if (vMat == ${SKIN}) {
    // small scales on the coloured back, smooth in front
    float back = 1. - vCol.a; vec2 u = vec2(atan(vRest.y, -vRest.z) * 5.5, vRest.x * 15.); u.x += .5 * mod(floor(u.y), 2.); vec2 f = fract(u) - vec2(.5, 0.); float sc = smoothstep(.52, .30, length(f * vec2(1., .8)));
    float dark = smoothstep(.55, .12, max(base.r, base.g)); base *= 1. + (sc - .6) * .30 * dark;
    float rim = pow(1. - max(dot(N, V), 0.), 2.); base += dark * rim * (.5 + .5 * cos(6.2832 * (rim * .9 + vRest.x * .5 + vec3(.45, .15, .0)))) * vec3(.10, .22, .26);
    rough = .34; spec = .75; env = .10; wrapK = .34; glow = .26;
  } else if (vMat == ${WAXY}) {
    float s = texture(uNoise, vRest * vec3(1.4, 1.4, .5)).r; base *= .90 + .20 * s; n = normalize(n + (texture(uNoise, vRest * 2.2).rga - .5) * .10); rough = .42; spec = .55; env = .05; wrapK = .34; glow = .42;
  } else if (vMat == ${PAPER}) {
    float a = atan(vObj.y, vObj.x), z = -vRest.z, tear = vMore.x + .05 * sin(a * 3. + vMore.x * 9.) + .035 * sin(a * 7. - vMore.x * 23.) + .03 * (texture(uNoise, vec3(a * .5, vMore.x * .3, .2)).a - .5);
    vec3 ink = vCol.rgb * vec3(.86, .22, .19); float wave = .022 * sin(a * 8.);
    float lines = smoothstep(.022, .014, abs(z - .12)) + smoothstep(.012, .006, abs(z - .185 - wave * .0)) + smoothstep(.024, .016, abs(z - .98 - wave)) + smoothstep(.024, .016, abs(z - 1.10 - wave)) + smoothstep(.012, .006, abs(z - .90));
    base = mix(base, ink, clamp(lines, 0., 1.) * .92); float fibre = texture(uNoise, vec3(a * 1.2, z * 1.5, .6)).a; base *= .93 + .13 * fibre;
    base = mix(base, vec3(.93, .89, .82), smoothstep(.040, .022, tear - z)); // the torn edge is white inside
    float seam = smoothstep(.02, .0, abs(a - 2.2)) * .35; ao = 1. - seam; rough = .7; spec = .16; wrapK = .24; glow = .25;
  } else if (vMat == ${COTTON}) {
    float weave = texture(uNoise, vRest * 5.).a; vec4 l = texture(uNoise, vec3(vRest.xy * .55, .2)); n = normalize(n + vec3(l.r - .5, l.g * .3 - .1, 0.) * .35); base *= .93 + .10 * weave; float s = abs(fract(vRest.x / .24) - .5); base = mix(base, uTones[2], smoothstep(.055, .035, s) * .55); wrapK = .35; fuzz = .15; spec = .03;
  } else if (vMat == ${GLOSS}) { rough = .16; spec = 1.; env = vMore.x; wrapK = .2; }
  else if (vMat == ${LINE}) { spec = .3; rough = .4; }
  else if (vMat != ${WAX}) { base *= .96 + .08 * big.a; spec *= vMore.x > 0. ? vMore.x : .4; wrapK = .30; }
  if (vMat == ${WAX}) {
    vec2 p = vRest.xy - vec2(uDraw.z, 0.); float d = box(p, uDraw.zw, uDraw.w), t = tooth(p);
    if (uShell > 0.) { // on the paper: the pencil outline, then the wax
      if (uShell < 1.) discard;
      vec2 s = scribble(p); float wob = .010 * (texture(uNoise, vec3(p * .22, .9)).r - .5) * 4.; float over = .018 + .03 * (texture(uNoise, vec3(p * .5, .4)).r - .5);
      float wax = s.x * smoothstep(over + .010, over - .012, d), cover = smoothstep(.0, .34, wax * 1.30 - t * .60); cover *= smoothstep(.02, .2, wax) * step(vSeed, .5);
      float pale = step(.5, vSeed) * uGhost.x * step(uGhost.y, vRest.x) * smoothstep(.01, -.01, d) * (.55 + .45 * t); // what is left after the wax has gone
      float line = smoothstep(.015, .006, abs(d + wob)) * .9 + smoothstep(.011, .004, abs(d + .013 - wob * 1.7)) * .45; line *= smoothstep(.95, .35, t) * .62 * step(.5, vSeed);
      n = normalize(vec3((texture(uNoise, vec3(p * 2.6 + .01, .31)).a - texture(uNoise, vec3(p * 2.6 - .01, .31)).a) * .5, s.x * .25 * sin(p.x * 60.), 1.));
      vec3 S = uDir[0], q = vPos + vec3(0., 0., .012); float sun = sunAt(q, .0045, 5, shuffle()), sky = skyAt(q, vec3(0., 0., 1.), .04, 3, shuffle());
      vec3 lit = SUNC * .86 * max(dot(n, S), 0.) * sun / S.z + SKYC * .34 * sky + .03; vec3 thick = base * mix(1.10, .74, smoothstep(.5, 1.5, wax));
      vec3 H = normalize(S + V); vec3 c = thick * lit + SUNC * sun * pow(max(dot(n, H), 0.), 26.) * .10;
      vec3 pencil = vec3(.105, .085, .080) * (lit * .6 + .3);
      float a = cover + (1. - cover) * pale * .5, o = line * (1. - cover * .75); vec3 mixed = mix(develop(mix(base * lit, c, cover / max(a, 1e-3))), develop(pencil), o / max(a + o * (1. - a), 1e-3)); a = a + o * (1. - a);
      color = vec4(mixed, 1.) * a * edges(); return;
    }
    if (d > .02) discard;
    float s = texture(uNoise, vec3(vRest.xy * vec2(1.2, .5), .3)).r; base *= under ? .80 + .2 * s : .95 + .12 * s; base = mix(base, base * .7, .3 * smoothstep(.2, .5, abs(fract(vRest.x / .1) - .5))); n = normalize(n + (texture(uNoise, vRest * 2.5).rga - .5) * .14); rough = .44; spec = .5; env = .04; wrapK = .34; glow = .42;
  }

  vec3 S = uDir[0]; bool hairy = vCol.w > .004; vec3 q = vPos + N * .014;
  float sun = vLight.x, sky = vLight.y; if (!hairy) { sun = sunAt(q, .0040, 5, shuffle()); sky = skyAt(q, N, .035, 3, shuffle()); }
  float nl = dot(n, S), lit = max((nl + wrapK) / (1. + wrapK), 0.) * sun, rim = pow(clamp(1. - dot(N, V), 0., 1.), 2.4);
  vec3 bounce = uPage * (.5 - .5 * n.z) * .22;
  // in the shade warm colours go warmer and cool ones cooler, so nothing turns grey
  vec3 deep = base * mix(vec3(.62, .74, 1.), vec3(1.06, .76, .60), smoothstep(-.1, .25, base.r - base.b)), body = mix(deep, base, smoothstep(0., .7, lit * .8 + sky * .2));
  vec3 c = body * ao * (SUNC * 1.0 * lit + SKYC * .58 * sky + bounce + .05);
  c += base * lit * (1. - lit) * vec3(1., .55, .42) * glow;                      // light soaks in at the edge of shadow
  c += mix(base, vec3(1.), .25) * fuzz * rim * (SUNC * sun * max(dot(N, S) + .5, 0.) * .8 + SKYC * sky * .45) * ao;
  vec3 H = normalize(S + V); float a2 = pow(rough, 4.), nh = max(dot(n, H), 0.), d = nh * nh * (a2 - 1.) + 1.;
  c += SUNC * sun * spec * min(a2 / (3.14159 * d * d) * .045 * max(nl, 0.) / max(dot(n, V), .2), 4.);
  if (dot(metal, metal) > 0.) c += metal * (.45 + .55 * sky) * mix(.72, 1., sun);
  if (env > 0.) { float fr = .05 + .95 * pow(1. - max(dot(n, V), 0.), 5.); c += room(reflect(-V, n), .12) * (fr * .55 + .045) * env * 2.2 * mix(.35, 1., min(sky, 1.)); }
  color = vec4(develop(c), 1.) * alpha * edges();
}`
/* The page has no colour of its own. It only darkens and lightens what is behind it, so everyone can stand on any background.
   When it is the sea, rings run across it and it closes round whatever comes up. */
export const PAGE_VS = /* glsl */ `${HEAD}
layout(location=0) in vec2 aPos; uniform vec4 uArea; out vec3 vPos;
void main() { vPos = vec3(mix(uArea.xy, uArea.zw, aPos), 0.); gl_Position = uVP * vec4(vPos, 1.); }`
export const PAGE_FS = /* glsl */ `${HEAD}${LIGHT}${PIXEL}
in vec3 vPos; uniform sampler2D uSoft; uniform bool uFirst; uniform vec4 uRings[12]; uniform vec3 uShade; uniform float uSea, uTime; out vec4 color;
/** Slope of the water here. A ring is x, y, how old, how strong; a strength below 0 is something standing in it. */
vec2 water(vec2 p) {
  vec2 s = vec2(0.);
  for (int i = 0; i < 12; i++) {
    vec4 r = uRings[i]; if (r.w == 0.) continue; vec2 d = p - r.xy; float l = length(d) + 1e-4;
    if (r.w > 0.) { float at = .12 + r.z * 1.25, w = .10 + r.z * .10, x = (l - at) / w; s += d / l * r.w * exp(-x * x * .5) * sin(x * 3.2) * exp(-r.z * 1.7); }
    else { float x = (l - r.z) ; s += d / l * r.w * -.8 * exp(-abs(x) * 9.) * sin(x * 26. - uTime * 5.); }
  }
  if (uSea > 0.) { // the tin sits in it, and rocks it
    vec2 q = abs(p) - vec2(2.55, .44); float d = length(max(q, 0.)) - .42; vec2 g = normalize(max(q, 0.) + 1e-4) * sign(p);
    if (d > -.05) s += g * uSea * exp(-max(d, 0.) * 7.) * sin(d * 24. - uTime * 3.4) * .16 - g * exp(-max(d, 0.) * 22.) * .22;
  }
  return s + step(.001, uSea) * .012 * vec2(sin(p.x * 2.1 + p.y * 1.3 + uTime * .9), cos(p.y * 2.7 - p.x * .8 + uTime * .7));
}
void main() {
  vec2 w = uSea > 0. ? water(vPos.xy) : vec2(0.);
  vec3 p = vPos + vec3(0., 0., .004);
  if (uFirst) { float s = 0.; for (int i = ${SUNS}; i < ${SUNS + SKIES}; i++) s += seen(i, p, .05, 14, shuffle()); color = vec4(s / ${SKIES}., sunAt(p, .02, 10, shuffle()), 0., 1.); return; }
  p.xy += w * .22; // shadows on water bend with it
  vec2 at = gl_FragCoord.xy / uScreen + w * .012, px = 2.4 / vec2(textureSize(uSoft, 0)); vec2 soft = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) soft += texture(uSoft, at + vec2(i, j) * px).rg / 9.;
  float sun = soft.g > .002 && soft.g < .998 ? sunAt(p, .0050, 7, shuffle()) : soft.g;
  float lit = (.70 * sun + .34 * soft.r) / 1.04, dark = 1. - pow(clamp(lit, 0., 1.), .4545);
  float lean = dot(w, vec2(-.55, -.62)); dark = clamp(dark + max(-lean, 0.) * .85, 0., 1.); float light = clamp(max(lean, 0.) * 1.9, 0., .95) * (.35 + .65 * sun);
  color = vec4(uShade, 1.) * dark * edges(); color = color * (1. - light * edges()) + light * edges(); color += vec4(0., 0., 0., (shuffle() - .5) / 255.);
}`
