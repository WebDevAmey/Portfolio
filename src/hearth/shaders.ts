// How everything looks: wool, fur, knitting, card, eggshell, and the light on the page.
// The light (a soft sun and an open sky, a few samples each, every one with its own shadow map) follows the
// approach in Rohan Gotwal's MIT-licensed Fun UI loaders, github.com/Rohan27s/fun-ui. The rest is written for Hearth.
export const PLAIN = 0, FUR = 1, KNIT = 2, WOOD = 3, GLOSS = 4, PULP = 5, SHELL = 6, CORD = 7, YARN = 8, METAL = 9, FEATHER = 10, CLAY = 11
export const SUNS = 4, SKIES = 5, TILES = 3

const HEAD = /* glsl */ `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler3D;
uniform mat4 uVP; uniform mat4 uLights[${SUNS + SKIES}]; uniform vec3 uDir[${SUNS + SKIES}];
uniform vec3 uEye; uniform vec2 uScreen; uniform bool uCasting; uniform float uShell;
`
const LIGHT = /* glsl */ `
uniform sampler2DShadow uShadows;
const vec3 SUNC = vec3(1.0, .925, .80), SKYC = vec3(.92, .95, 1.0);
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
float edges() { vec2 e = gl_FragCoord.xy / uScreen; return smoothstep(0., .07, e.x) * smoothstep(1., .93, e.x) * smoothstep(0., .1, e.y) * smoothstep(1., .92, e.y); }
`
export const VS = /* glsl */ `${HEAD}${LIGHT}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in vec3 aRest; layout(location=4) in vec4 aCol;
layout(location=5) in vec4 iTurn; layout(location=6) in vec4 iPos; layout(location=7) in vec4 iSize; layout(location=8) in vec4 iCol; layout(location=9) in vec4 iMore;
uniform vec4 uDents[8];
out vec3 vPos, vNor, vRest, vObj; out vec2 vUv, vLight; out vec4 vCol; flat out int vMat; flat out vec4 vMore; flat out float vSeed;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vMat = int(iSize.w + .5);
  vec3 n = normalize(spin(iTurn, aNor / iSize.xyz)), p = spin(iTurn, aPos * iSize.xyz) + iPos.xyz;
  if (vMat == ${CORD} || vMat == ${KNIT}) for (int i = 0; i < 8; i++) if (uDents[i].w > 0.) { // paws sink in
    vec2 d = p.xy - uDents[i].xy; float g = uDents[i].w * exp(-dot(d, d) / (uDents[i].z * uDents[i].z)) * iMore.w;
    p.z -= g; n = normalize(n - vec3(2. * d / (uDents[i].z * uDents[i].z) * g, 0.));
  }
  float l = iPos.w * aCol.w;
  vec3 lay = vMat == ${FUR} || vMat == ${FEATHER} ? (dot(iMore.xyz, iMore.xyz) > 0. ? iMore.xyz : vec3(-1.1, 0., -.7)) : vec3(0.); lay = spin(iTurn, lay); lay -= n * dot(lay, n);
  p += (n + (lay + vec3(0., 0., -.3)) * uShell) * l * uShell;
  vPos = p; vNor = n; vRest = aRest * iSize.xyz + iCol.w * vec3(3.7, 5.1, 2.3); vObj = aPos; vUv = aUv; vCol = vec4(aCol.rgb * iCol.rgb, l); vMore = iMore; vSeed = iCol.w;
  // shadows on soft things are soft, so they are worked out per point, not per pixel
  vLight = vec2(1.); if (!uCasting && iPos.w > 0.) { vec3 q = p + n * .035; vLight = vec2(sunAt(q, .0065, 4, .2), skyAt(q, n, .03, 2, .6)); }
  else if (!uCasting && (vMat == ${CLAY} || vMat == ${SHELL})) { vec3 q = p + n * .02; vLight = vec2(sunAt(q, .006, 10, .2), skyAt(q, n, .03, 6, .6)); } // smooth things have enough points to do the same, with no grain
  gl_Position = uVP * vec4(p, 1.);
}`
export const FS = /* glsl */ `${HEAD}${LIGHT}${PIXEL}
in vec3 vPos, vNor, vRest, vObj; in vec2 vUv, vLight; in vec4 vCol; flat in int vMat; flat in vec4 vMore; flat in float vSeed;
uniform sampler3D uNoise; // lumps, strands, streaks, fine
uniform vec3 uTones[4]; uniform float uBand;
out vec4 color;
/** One stitch: two leaning strands that meet in a V. */
float stitch(vec2 u) { float x = fract(u.x) - .5, a = abs(x), d = (a - .25) / .245, y = fract(u.y + a * 1.5); return sqrt(max(0., 1. - d * d)) * (.12 + .88 * pow(sin(3.14159 * y), .7)); }
/** Where the shell breaks: even, soft teeth all the way round. */
float crack(vec3 o, float cut) { float a = atan(o.y, o.x) / 6.2832, w = abs(fract(a * 8. + vSeed) * 2. - 1.); return cut + .062 * (smoothstep(.06, .94, w) * .5 + w * .5 - .5); }
float rib(vec2 u) { float x = fract(u.x * .5) - .5; return .25 + .75 * pow(max(0., cos(x * 6.2832)), .6) * (.7 + .3 * sin(u.y * 6.2832)); }
float cord(vec2 u) { return pow(abs(sin(u.x * 3.14159)), .55); }
vec3 bump(vec3 n, float h, float hx, float hy, float k) {
  vec3 dx = dFdx(vPos), dy = dFdy(vPos), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
  return normalize(abs(det) * n - sign(det) * k * ((hx - h) * r1 + (hy - h) * r2));
}
float yarnH(vec3 r) { // a ball wound in many directions
  float h = 0.; vec3 d = normalize(r);
  for (int i = 0; i < 6; i++) { float f = float(i) + vSeed * 7.; vec3 ax = normalize(vec3(sin(f * 2.4), cos(f * 1.7), sin(f * 3.1 + 1.))); float lat = dot(d, ax), band = smoothstep(.62, .5, abs(lat + .25 * sin(f * 5.))); float t = pow(abs(sin(lat * vMore.x)), .7); h = mix(h, .35 + float(i) * .09 + .3 * t, band * step(.02, t)); }
  return h;
}
void main() {
  bool front = gl_FrontFacing;
  if (vMat == ${SHELL}) { // an egg, cut round its middle
    float a = atan(vObj.y, vObj.x) / 6.2832, z = crack(vObj, vMore.x);
    if (vMore.y > 0. && vObj.z < z) discard;
    if (vMore.y < 0. && vObj.z > z) discard;
  }
  if (uCasting) { color = vec4(1.); return; }
  vec3 V = normalize(uEye - vPos), N = normalize(vNor), n = N, base = vCol.rgb;
  float rough = .8, spec = .25, wrapK = .12, ao = 1., fuzz = 0., alpha = 1., env = 0.;
  vec4 big = texture(uNoise, vRest * .8);
  if (vMat == ${FUR} || vMat == ${FEATHER}) {
    float f = vMat == ${FUR} ? 5.2 : 2.6;
    vec4 a = texture(uNoise, vRest * f), b = texture(uNoise, vRest * f * 2.1 + .37);
    float high = clamp(a.g * .75 + b.g * .45 - .08 + (big.r - .5) * .35, 0., 1.);
    if (uShell > 0.) { alpha = smoothstep(uShell * .92 - .06, uShell * .92 + .10, high); if (alpha < .2 || vCol.w < .002) discard; }
    ao = mix(vCol.w < .004 ? .9 : .30, 1.12, sqrt(uShell)); base *= .86 + .28 * a.a; base = mix(base, base * vec3(1.12, 1.06, .96), uShell);
    n = normalize(n + (vec3(a.r, b.r, a.a) - .5) * .5 * step(.004, vCol.w)); wrapK = .38; fuzz = .30; spec = .06;
  } else if (vMat == ${KNIT}) {
    vec2 u = vUv * vMore.xy, ux = dFdx(vUv) * vMore.xy, uy = dFdy(vUv) * vMore.xy; bool r = vMore.z > .5;
    float far = smoothstep(.5, 1.1, max(length(ux), length(uy)));
    float h = r ? rib(u) : stitch(u), hx = r ? rib(u + ux) : stitch(u + ux), hy = r ? rib(u + uy) : stitch(u + uy);
    h = mix(h, .6, far); hx = mix(hx, .6, far); hy = mix(hy, .6, far);
    n = bump(n, h, hx, hy, .034);
    int tone = r ? 3 : int(mod(floor(u.y / uBand), 3.));
    vec4 fine = texture(uNoise, vRest * 7.);
    if (vMore.z < 1.5) base *= uTones[tone];
    if (uShell > 0.) { alpha = smoothstep(uShell * .8 + .05, uShell * .8 + .25, fine.g * h * 1.3) * .55; if (alpha < .1) discard; }
    ao = mix(.36, 1.08, smoothstep(0., .75, h)) * (.86 + .28 * fine.a); wrapK = .3; fuzz = .34; spec = .04;
  } else if (vMat == ${CORD}) {
    vec2 u = vec2(vPos.x * 11., 0.), ux = dFdx(u), uy = dFdy(u); float h = cord(u);
    n = bump(n, h, cord(u + ux), cord(u + uy), .018); vec4 fine = texture(uNoise, vRest * 5.);
    ao = mix(.5, 1.04, h) * (.88 + .24 * fine.a); wrapK = .2; fuzz = .16; spec = .03;
  } else if (vMat == ${WOOD}) {
    vec3 g = vRest * vec3(2.5, 2.5, .35) * vMore.x; float s = texture(uNoise, g).r, t = texture(uNoise, g * 3.).b;
    base *= mix(vec3(.72, .62, .52), vec3(1.1), smoothstep(.2, .75, s * .7 + t * .4)); rough = .45; spec = .5; env = .06;
  } else if (vMat == ${GLOSS}) { rough = .16; spec = 1.; env = vMore.x; wrapK = .1; }
  else if (vMat == ${METAL}) { rough = .28; spec = 1.6; env = .7; }
  else if (vMat == ${PULP}) {
    vec3 r1 = vRest * 1.7, r2 = vRest * 5.; float h = texture(uNoise, r1).r * .6 + texture(uNoise, r2).a * .4;
    float hx = texture(uNoise, r1 + dFdx(r1)).r * .6 + texture(uNoise, r2 + dFdx(r2)).a * .4, hy = texture(uNoise, r1 + dFdy(r1)).r * .6 + texture(uNoise, r2 + dFdy(r2)).a * .4;
    n = bump(n, h, hx, hy, .018); base *= .82 + .36 * h; float fleck = smoothstep(.80, .9, texture(uNoise, vRest * 2.7 + .5).g); base = mix(base, base * vec3(.62, .60, .6), fleck * .5); spec = .05; wrapK = .2; fuzz = .12;
  } else if (vMat == ${SHELL}) {
    float sp = smoothstep(.70, .82, texture(uNoise, vRest * 2.3 + vSeed).g) * vMore.z; base *= 1. - sp * vec3(.45, .55, .62);
    base *= .94 + .12 * texture(uNoise, vRest * 3.).a; rough = .5; spec = .45; env = .05; wrapK = .25;
    if (!front) { n = -n; N = -N; base = vec3(.92, .87, .78); spec = .1; env = 0.; }
    else { // the crack runs round before it opens
      float a = atan(vObj.y, vObj.x) / 6.2832, z = crack(vObj, vMore.x);
      float run = abs(fract(a + .25) - .5) * 2.; float line = smoothstep(.013, .004, abs(vObj.z - z)) * smoothstep(1. - vMore.w, 1.03 - vMore.w, run); base = mix(base, base * vec3(.42, .30, .24), line * .8);
    }
  } else if (vMat == ${YARN}) {
    vec3 r = vObj; float h = yarnH(r), hx = yarnH(r + dFdx(r)), hy = yarnH(r + dFdy(r)); n = bump(n, h, hx, hy, .05);
    vec4 fine = texture(uNoise, vRest * 6.); if (uShell > 0.) { alpha = smoothstep(uShell * .8 + .1, uShell * .8 + .3, fine.g * 1.1) * .5; if (alpha < .1) discard; }
    ao = mix(.35, 1.1, smoothstep(.3, 1., h)) * (.85 + .3 * fine.a); wrapK = .3; fuzz = .35; spec = .04;
  } else if (vMat == ${CLAY}) { rough = .55; spec = .18; wrapK = .3; }
  else { base *= .94 + .12 * big.a; spec *= vMore.x > 0. ? vMore.x : .4; wrapK = .25; }

  vec3 S = uDir[0]; bool hairy = vCol.w > .004; vec3 q = vPos + N * (hairy ? .035 : .014);
  float sun = vLight.x, sky = vLight.y; if (!hairy && vMat != ${CLAY} && vMat != ${SHELL}) { sun = sunAt(q, .0035, 5, shuffle()); sky = skyAt(q, N, .03, 3, shuffle()); }
  if (vMat == ${SHELL} && !front) { sun = .4; sky = .62; } // inside a shell the light is soft and even
  float nl = dot(n, S), lit = max((nl + wrapK) / (1. + wrapK), 0.) * mix(sun, 1., 0.); float rim = pow(clamp(1. - dot(N, V), 0., 1.), 2.4);
  vec3 bounce = vec3(1., .86, .70) * (.5 - .5 * n.z) * .16;
  vec3 c = base * ao * (SUNC * 1.02 * lit + SKYC * .60 * sky + bounce + .045);
  c += base * lit * lit * (1. - lit) * vec3(.20, .07, .02);                      // light soaks in at the edge of shadow
  c += mix(base, vec3(1.), .25) * fuzz * rim * (SUNC * sun * max(dot(N, S) + .5, 0.) * .8 + SKYC * sky * .45) * ao;
  vec3 H = normalize(S + V); float a2 = pow(rough, 4.), nh = max(dot(n, H), 0.), d = nh * nh * (a2 - 1.) + 1.;
  c += SUNC * sun * spec * min(a2 / (3.14159 * d * d) * .045 * max(nl, 0.) / max(dot(n, V), .2), 4.) * (vMat == ${METAL} ? base * 8. : vec3(1.));
  if (env > 0.) { // a window to the left and a pale room
    vec3 r = reflect(-V, n); float win = smoothstep(.80, .87, dot(r, normalize(vec3(-.55, -.42, .72)))), room = smoothstep(-.3, .9, r.z) * .35; float fr = .05 + .95 * pow(1. - max(dot(n, V), 0.), 5.);
    c = vMat == ${METAL} ? c * .5 + base * (room * 1.3 + win * 1.6 + .10) : c + (win * 1.25 + room * (fr + .03)) * env;
  }
  color = vec4(develop(c), 1.) * alpha * edges();
}`
/* The page has no colour of its own. It only darkens what is behind it, so the animals can stand on any background. */
export const PAGE_VS = /* glsl */ `${HEAD}
layout(location=0) in vec2 aPos; uniform vec4 uArea; out vec3 vPos;
void main() { vPos = vec3(mix(uArea.xy, uArea.zw, aPos), 0.); gl_Position = uVP * vec4(vPos, 1.); }`
export const PAGE_FS = /* glsl */ `${HEAD}${LIGHT}${PIXEL}
in vec3 vPos; uniform sampler2D uSoft; uniform bool uFirst; out vec4 color;
void main() {
  vec3 p = vPos + vec3(0., 0., .004);
  if (uFirst) { float s = 0.; for (int i = ${SUNS}; i < ${SUNS + SKIES}; i++) s += seen(i, p, .05, 14, shuffle()); color = vec4(s / ${SKIES}., sunAt(p, .02, 10, shuffle()), 0., 1.); return; }
  vec2 at = gl_FragCoord.xy / uScreen, px = 2.4 / vec2(textureSize(uSoft, 0)); vec2 soft = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) soft += texture(uSoft, at + vec2(i, j) * px).rg / 9.;
  float sun = soft.g > .002 && soft.g < .998 ? sunAt(p, .0045, 6, shuffle()) : soft.g;
  float lit = (.70 * sun + .34 * soft.r) / 1.04, dark = 1. - pow(clamp(lit, 0., 1.), .4545);
  color = vec4(vec3(.23, .13, .085), 1.) * dark * edges(); color += vec4(0., 0., 0., (shuffle() - .5) / 255.);
}`
