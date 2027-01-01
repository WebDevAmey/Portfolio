/** Shows a head from `heads.ts` as LEDs hanging in the air: a round, dim field behind, and the head standing out of it, round enough to turn all the way about. */
export const across = (disc: number) => { const n = Math.round(Math.min(43, Math.max(23, disc / 7))); return n + 1 - (n % 2) }
/** Rows are packed closer than columns, like a honeycomb. Five sheets: the field, the front and back of the head, and two shells inside that close the steep sides. */
export const leds = (n: number) => n * Math.ceil(n / 0.866) * 5

export const holoVert = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform int uKind, uPass; /* 0 solid shadow, 1 glow, 2 LEDs */ uniform float uT, uOn, uDisc, uSpan, uAcross; uniform vec2 uTilt; uniform vec3 uTap; uniform sampler2DArray uFace;
out vec4 vCol; out float vSoft;
const float PI = 3.14159265, TAU = 6.2831853;
float ease(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
float bell(float x) { return exp(-x * x); }
float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }
vec2 uv(vec2 p) { return vec2(p.x, -p.y) * .5 + .5; }
float high(vec2 p) { return textureLod(uFace, vec3(uv(p), 3.), 0.).r * 1.275; }
vec3 foil(float x) { return .55 + .45 * cos(TAU * (x + vec3(0., .33, .67))); }

void main() {
  int W = int(uAcross), H = int(ceil(uAcross / .866)), per = W * H, sheet = gl_VertexID / per, i = gl_VertexID - sheet * per; float pitch = 2. / uAcross, t = uT;
  vec2 g = vec2(float(i % W), float(i / W)), p = vec2((g.x - (uAcross - 1.) * .5 + (mod(g.y, 2.) - .5) * .5) * pitch, (g.y - float(H - 1) * .5) * pitch * .866), base = p;
  vec3 col = vec3(0), pos = vec3(p, -.42); float al = 0., s = 1., r = length(p), id = rnd(g + 3.), hot = 0.;
  float yaw = .62 * sin(t * .95), pitch3 = .1 * sin(t * .7 + 1.), roll = 0., face = 0., deep = 1.;

  // Nine ways for a hologram to change. 'face' is how far the second picture has taken over.
  if (uKind == 0) { float q = mod(t, 6.4); yaw = .42 * sin(t * .98) + TAU * ease((q - 3.) / 2.1); face = smoothstep(.2, .08, abs(q - 1.5)) + smoothstep(.18, .07, abs(q - 5.9)); } // an owl can look behind itself
  else if (uKind == 1) { yaw = .66 * sin(t * 1.05); } // a ribbed card: which picture you see depends on the angle
  else if (uKind == 3) { yaw *= .9; } // wrung like a cloth, from the chin up
  else if (uKind == 4) { yaw *= .8; }
  else if (uKind == 6) { roll = .07 * sin(t * 1.5); face = .5 + .5 * sin(r * 5. - t * 2.4); face *= smoothstep(.44, .56, r); pitch3 += .12 * sin(t * 1.5); }
  else if (uKind == 7) { yaw *= .75; roll = .1 * sin(t * 1.2); }
  else if (uKind == 8) { float q = mod(t, 6.); pitch3 = -TAU * ease((q - 2.6) / 1.9); yaw *= .6; face = step(3.55, q) * (1. - step(6., q)); if (q > 5.4) face = 1.; float q2 = mod(t, 12.); face = q2 > 3.55 && q2 < 9.55 ? 1. : 0.; } // head over heels, and it comes up smiling

  if (sheet == 0) { // the field
    float halo = bell((r - fract(t * .22) * 1.5) / .16) * .5; al = r < .985 ? 1. : 0.; s = .46 + .2 * halo; col = mix(vec3(.15, .14, .37), vec3(.34, .42, .98), halo); hot = 0.;
    mat3 far = ry(uTilt.x * .25) * rx(uTilt.y * .25); pos = far * vec3(p, -.62); if (uPass != 2) al = 0.;
  } else {
    vec2 q = p; float back = sheet == 2 || sheet == 4 ? -1. : 1., shell = sheet > 2 ? .5 : 1.;
    if (uKind == 7) { float arm = smoothstep(.1, -.75, p.y); q.x -= sin(t * 2.6 + p.y * 5.) * .13 * arm; q.y += .03 * sin(t * 2.6) * (1. - arm); }
    vec4 A = texture(uFace, vec3(uv(q), back > 0. ? 0. : 2.)), B = texture(uFace, vec3(uv(q), back > 0. ? 1. : 2.)); float h = high(q); float e = pitch * .75;
    vec3 n = normalize(vec3((high(q - vec2(e, 0)) - high(q + vec2(e, 0))) / (2. * e), (high(q - vec2(0, e)) - high(q + vec2(0, e))) / (2. * e), 1.1));
    if (back < 0.) { h = min(h, .5) * .8; }
    if (uKind == 1) { float strip = fract((p.x + 1.) * 4.); face = smoothstep(-.12, .12, sin(t * 1.05) - (strip - .5) * 1.1 + uTilt.x); }
    if (uKind == 2) { float q2 = t / 5.2, puff = pow(.5 + .5 * sin(t * 2.4), 3.); float ball = bell(length((p - vec2(0, -.5)) / vec2(.52, .3))); h += ball * puff * .6; float wave = fract(q2) * 2.; face = mod(floor(q2) + step(length(p - vec2(0, -.42)), wave * 1.6 - .2), 2.); hot = bell((length(p - vec2(0, -.42)) - wave * 1.6 + .2) / .07); s += ball * puff * .12; }
    if (uKind == 4) { float q2 = fract(t / 6.4), bar = q2 < .5 ? mix(1.25, -1.25, ease((q2 - .06) / .36)) : mix(-1.25, 1.25, ease((q2 - .56) / .36)); float seen = p.y > bar ? 1. : 0.; face = seen; hot = bell((p.y - bar) / .055); deep = 1. + .55 * bell((p.y - bar) / .16); }
    float loose = 0.; if (uKind == 5) { float q2 = t / 5.4, k = fract(q2); loose = sin(PI * ease((k - .52 - id * .1) / .36)); face = mod(floor(q2) + step(.7 + id * .1, k), 2.); }
    vec4 T = mix(A, B, clamp(face, 0., 1.)); al = step(.5, max(A.a, B.a)); if (sheet > 2 && (h > .46 || uKind == 5 && loose > .02)) al = 0.; col = T.rgb / max(T.a, .01); pos = vec3(p, h * back * deep * shell);
    if (uKind == 7) { float wash = .5 + .5 * sin(p.y * 3.2 + p.x * 1.4 + t * 1.9); vec3 a = A.rgb / max(A.a, .01), b = B.rgb / max(B.a, .01); col = mix(a, b, smoothstep(.3, .7, wash)); }
    if (uKind == 6 && r > .52) pos.z += .12 * sin(r * 9. - t * 3.6);
    if (uKind == 5) pos += vec3(normalize(p + .001) * (.34 + .28 * id) * (1. - .75 * r), (id - .4) * .6) * loose;
    if (uKind == 3) { float late = (p.y + 1.) * .09, q2 = (fract(t / 5.6) - .2 - late) / .36; yaw += TAU * ease(q2); float k = floor(t / 5.6) + step(.5, q2); col = mod(k, 2.) < .5 ? A.rgb / max(A.a, .01) : B.rgb / max(B.a, .01); }
    n.z *= back; mat3 m = ry(yaw + uTilt.x) * rx(pitch3 - uTilt.y) * rz(roll); pos = m * (pos * mix(1.1, .95, smoothstep(23., 37., uAcross))); n = m * n;
    float facing = mix(n.z, 1., loose); al *= smoothstep(-.05, .16, facing); // LEDs on the far side are hidden
    float light = .5 + .5 * clamp(dot(n, normalize(vec3(-.35, .5, .8))), 0., 1.), rim = pow(1. - clamp(facing, 0., 1.), 2.2);
    col = pow(max(col, 0.), vec3(1.25)) * (.62 + .5 * light); col = mix(col, foil(p.y * .45 + n.x * .5 + t * .08) * 1.05, rim * .8 * back * back); // the edge goes through the colours, like foil
    col *= .95 + .07 * sin(p.y * 26. - t * 5.); s *= .8 + .26 * light; pos.xy *= 1. + pos.z * .1;
  }
  // Tapping sends a ring through; switching on builds the picture upwards from a line of light.
  vec2 away = base - uTap.xy; float ring = bell((length(away) - uTap.z * 2.2) / .12) * exp(-uTap.z * 1.8); hot = max(hot, ring * .8); if (sheet > 0) pos.z += ring * .14;
  float on = ease(uOn), line = -1.15 + 2.4 * on; al *= step(base.y, line); if (on < .999 && (sheet == 1 || r < .985)) hot = max(hot, bell((base.y - line) / .07));
  col = mix(col, vec3(.86, .97, 1.), clamp(hot, 0., 1.)); s *= 1. + hot * .22;
  float R = (uPass == 0 ? .82 : .43 * s) * pitch * uDisc * .5; if (uPass == 0 && sheet != 1 && sheet != 2) al = 0.;
  vCol = vec4(col, uPass == 1 ? .05 : clamp(R * 1.7, 0., 1.)); vSoft = uPass == 1 ? -1. : uPass == 0 ? 0. : 1. / max(R + 1., 1.);
  gl_Position = al < .3 ? vec4(9, 9, 9, 1) : vec4(pos.xy / uSpan, clamp(-pos.z * .5 + (uPass == 0 ? .05 : 0.), -.99, .99), 1); gl_PointSize = uPass == 1 ? R * 8. : uPass == 0 ? R * 2. : (R + 1.) * 2.; if (uPass == 2) vCol.a *= smoothstep(.3, 1., al);
}`
export const holoFrag = `#version 300 es
precision highp float; in vec4 vCol; in float vSoft; out vec4 o;
void main() { float r = length(gl_PointCoord - .5) * 2.; if (vSoft == 0.) { if (r > 1.) discard; o = vec4(0); return; }
  float a = vSoft < 0. ? pow(max(0., 1. - r), 2.) : 1. - smoothstep(1. - vSoft * 1.5, 1. - vSoft * .5, r); if (a < .02) discard; vec3 c = vCol.rgb * (vSoft < 0. ? 1. : 1.12 - .3 * r * r); a *= vCol.a; o = vec4(min(c, 1.) * a, a); }`
