/** The space set. Every loader is one cloud of points; this shader says where each point is at any moment, so nothing is stored between frames. */
export const PLANETS = ['saturn', 'earth', 'eclipse', 'moon', 'sun', 'galaxy', 'blackhole', 'jupiter', 'nova'] as const
export type Planet = (typeof PLANETS)[number]

export const cloudVert = `#version 300 es
precision highp float; precision highp int;
uniform int uKind; uniform float uN, uT, uOn, uDot, uSpan; uniform vec2 uTilt; uniform sampler2D uLand;
out vec4 vCol; out float vGlow;
const float PI = 3.14159265, TAU = 6.2831853;

float rnd(int i, int k) { uint n = uint(i) * 1597334677u ^ uint(k) * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; n = (n ^ (n >> 13)) * 3266489917u; return float((n ^ (n >> 16)) >> 8) / 16777216.; }
mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }
vec3 fib(float i, float n) { float y = 1. - 2. * (i + .5) / n, r = sqrt(max(0., 1. - y * y)), a = i * 2.39996323; return vec3(cos(a) * r, y, sin(a) * r); }
float h3(ivec3 p) { return rnd(p.x + p.y * 157 + p.z * 1131, 9); }
float noise(vec3 p) { vec3 f = fract(p); ivec3 i = ivec3(floor(p)); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + ivec3(1,0,0)), f.x), mix(h3(i + ivec3(0,1,0)), h3(i + ivec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + ivec3(0,0,1)), h3(i + ivec3(1,0,1)), f.x), mix(h3(i + ivec3(0,1,1)), h3(i + ivec3(1,1,1)), f.x), f.y), f.z); }
float ease(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
/** Light told by how many points are lit, not by how bright they are: each point has its own threshold. */
float dither(float light, float th) { return smoothstep(th - .13, th + .13, light); }
vec3 hex(int c) { vec3 s = vec3(c >> 16, (c >> 8) & 255, c & 255) / 255.; return s; }

void main() {
  int i = gl_VertexID; float f = float(i), u = (f + .5) / uN, a = rnd(i, 1), b = rnd(i, 2), c = rnd(i, 3), d = rnd(i, 4), t = uT;
  vec3 p = vec3(0), col = vec3(1); float al = 0., sz = 1.; mat3 look = rx(uTilt.y) * ry(uTilt.x); bool spark = false;

  if (uKind == 0) { // Saturn
    mat3 m = look * rz(-.36 + .05 * sin(t * .5)) * rx(.4 + .1 * sin(t * .37)); vec3 L = normalize(vec3(-.62, .5, .6)); const float R = .55;
    float nb = floor(uN * .46);
    if (f < nb) { vec3 n = fib(f, nb), w = m * ry(t * .5) * n; p = w * R; float s = sin(n.y * 13. + sin(n.y * 5.) * 1.5);
      col = mix(hex(0xe8a24c), hex(0xffe9bd), .5 + .5 * s); al = dither(dot(w, L) * 1.05 + .1, c * .95) * smoothstep(-.02, .2, w.z) * .95; }
    else { float q = sqrt(mix(.49, 1.02, a)); if (q > .85 && q < .9) q += q > .875 ? .035 : -.035; float g = b * TAU + t * 1.15 * pow(.7 / q, 1.5);
      p = m * vec3(cos(g) * q, (c - .5) * .008, sin(g) * q); float bands = .5 + .5 * sin(q * 74.) * sin(q * 31. + 1.);
      al = (.28 + .72 * bands) * (q > .87 ? .62 : 1.); col = mix(hex(0xf3c98b), hex(0xffd6dc), smoothstep(.7, 1., q));
      float back = 1. - smoothstep(-.03, .03, p.z); al *= 1. - back * (1. - smoothstep(R - .02, R + .01, length(p.xy)));
      float away = dot(p, L); al *= 1. - .85 * step(away, 0.) * (1. - smoothstep(R - .05, R, length(p - L * away))); sz = .9; }
  } else if (uKind == 1) { // Earth
    vec3 n = fib(f, uN), w = look * rz(-.4) * rx(.16) * ry(t * .55) * n, L = normalize(vec3(-.5, .3, .8)); float day = dot(w, L), lat = asin(n.y) / PI;
    float land = smoothstep(.35, .65, texture(uLand, vec2(atan(n.x, n.z) / TAU + .5, .5 - lat)).r), rim = pow(1. - max(w.z, 0.), 3.); al = 0.;
    float cloud = smoothstep(.56, .7, noise(vec3(n.x * 3.4 + t * .12, n.y * 6., n.z * 3.4))); p = w * .86;
    vec3 ground = mix(hex(0x3ddc7f), hex(0xe9d27a), smoothstep(.16, .06, abs(lat - .1)) * .8); ground = mix(ground, vec3(.93, .98, 1), smoothstep(.36, .41, abs(lat)));
    col = mix(hex(0x1f6bff), ground, land); al = dither(day * 1.1 + .12, c) * mix(.62, 1., land);
    if (d < .5) { float k = cloud * smoothstep(-.05, .3, day); col = mix(col, vec3(1), k); al = max(al, k * .95); p = w * mix(.86, .885, k); }
    float night = smoothstep(.06, -.12, day); if (b > .8) { col = mix(col, hex(0xffb347), night * land); al = max(al, night * land * .8 * (.7 + .3 * sin(t * 3. + a * 40.))); }
    col = mix(col, hex(0x7cc4ff), rim * .75); al = max(al, rim * .75 * smoothstep(-.35, .5, day)); al *= smoothstep(-.02, .14, w.z);
  } else if (uKind == 2) { // Eclipse
    const float R = .56; float s = fract(t / 7.6) * 2. - 1., mx = sign(s) * 1.36 * pow(abs(s), 2.3), tot = 1. - smoothstep(.01, .2, abs(mx)); vec2 moon = vec2(mx, mx * .22);
    if (u < .3) { float q = sqrt(a) * R, g = b * TAU + t * .1; p = vec3(cos(g) * q, sin(g) * q, 0); col = mix(hex(0xfff6d8), hex(0xffc65c), pow(q / R, 3.)); al = .85; }
    else { float q = fract(b + t * .085 * (.5 + c)), g = a * TAU, arm = pow(noise(vec3(cos(g) * 2.6, sin(g) * 2.6, t * .22)), 1.6) * 1.5;
      float rr = R + .012 + q * q * (.1 + arm * .5); p = vec3(cos(g + q * .12) * rr, sin(g + q * .12) * rr, 0);
      col = mix(hex(0xffffff), hex(0x6fa8ff), smoothstep(0., .45, q)); if (c > .86) { col = hex(0xff4f8b); p.xy *= (R + .01 + .05 * pow(noise(vec3(cos(g) * 5., sin(g) * 5., t * .3)), 2.)) / rr; }
      al = mix(.06, 1., tot) * smoothstep(0., .04, q) * pow(1. - q, 1.3); }
    al *= smoothstep(R - .004, R + .012, length(p.xy - moon)); // the moon only takes light away
    if (i < 3) { float side = -sign(mx); p = vec3(side * R * .99, side * -.06, 0); spark = true; col = hex(0xfff4e0); al = 1.5 * exp(-pow((abs(mx) - .075) / .05, 2.)); sz = i == 0 ? 34. : 13.; }
    p = look * p;
  } else if (uKind == 3) { // Moon
    vec3 n = fib(f, uN), w = look * rz(.1) * ry(.35 * sin(t * .4)) * n; float th = t * .85 + 2.2; th += .6 * sin(th); float lum = .78; vec3 L = vec3(-sin(th), .12, -cos(th));
    float sea = smoothstep(.5, .62, noise(n * 1.9 + 4.)); lum -= sea * .42;
    for (int k = 0; k < 11; k++) { vec3 o = normalize(vec3(rnd(k, 21), rnd(k, 22), rnd(k, 23) * 1.3 + .15) * 2. - vec3(1, 1, .7)); float e = distance(n, o) / (.1 + .17 * rnd(k, 24)); lum += .55 * exp(-pow((e - 1.) / .16, 2.)) - .5 * smoothstep(.95, .6, e); }
    float day = dot(w, L); p = w * .82; al = dither(smoothstep(-.06, .3, day) * clamp(lum, .1, 1.) * 1.08, c * .96 + .04) * .95; col = mix(hex(0xc9d2e8), hex(0xfffaf0), clamp(lum, 0., 1.));
    float ash = .42 * step(.62, d) * (1. - smoothstep(-.1, .1, day)); if (ash > al) { al = ash; col = hex(0x6d86d8); } al *= smoothstep(0., .16, w.z);
  } else if (uKind == 4) { // Sun
    const float R = .66; float nb = floor(uN * .7);
    if (f < nb) { vec3 n = fib(f, nb), w = look * rz(.12) * ry(t * .32) * n; float g = noise(n * 5.5 + vec3(0, t * .55, 0)) * .65 + noise(n * 12. - t * .5) * .35, spot = smoothstep(.3, .22, noise(n * 2.6 + 9.));
      p = w * R * (1. + .014 * sin(t * 2. + g * 9.)); g -= spot * .3; col = mix(mix(hex(0xe2230f), hex(0xff8a1e), smoothstep(.25, .5, g)), hex(0xfff0a8), smoothstep(.5, .72, g));
      al = (.25 + .85 * smoothstep(.2, .62, g)) * smoothstep(-.02, .12, w.z); }
    else { int k = i % 6; float q = rnd(k, 31), age = fract(t * .13 + q), h = sin(age * PI), wide = .1 + .13 * rnd(k, 32), s = fract(a + t * .16), mid = float(k) / 6. * TAU + q * 1.1 + t * .05;
      float up = sin(s * PI) * h * (.07 + .33 * rnd(k, 33) * rnd(k, 33)), g = mid + (s - .5) * 2. * wide; vec2 o = vec2(cos(g), sin(g)) * (R - .01 + up); p = vec3(o + (vec2(b, c) - .5) * .05 * (.4 + h), 0.); al = h * .75 * (.4 + .6 * d); col = mix(hex(0xff3b1a), hex(0xffc04d), d * d);
      if (d > .72) { float e = fract(b + t * .2); p = vec3(vec2(cos(a * TAU), sin(a * TAU)) * (R + e * .3), 0.); al = .5 * (1. - e) * (1. - e); } }
  } else if (uKind == 5) { // Galaxy
    float q = .05 + .95 * pow(a, .62), side = float(i % 2) * PI, spread = (b + c + d - 1.5) * mix(1.5, .75, q), g = side - log(q / .05) * 1.75 + spread + t * .42; bool core = i % 6 == 0;
    if (core) { q = .24 * pow(b, 1.4); g = c * TAU + t * .7; } vec3 o = vec3(cos(g) * q, (rnd(i, 5) - .5) * (core ? .16 * (1. - q * 3.5) : .035), sin(g) * q);
    p = look * rz(.42) * rx(.86 + .08 * sin(t * .3)) * o; float arm = exp(-spread * spread * 3.); al = core ? .75 : (.2 + .8 * arm) * (1. - .45 * q) * (.75 + .25 * sin(t * 2.4 + d * 50.));
    col = core ? mix(hex(0xfff3d6), hex(0xffc58a), q * 4.) : mix(hex(0xb9d4ff), hex(0x6a4dff), smoothstep(.25, 1., q)); if (!core && c > .88 && arm > .4) { col = hex(0xff5fa2); al = 1.; sz = 1.25; }
  } else if (uKind == 6) { // Black hole
    mat3 m = look * rz(-.2) * rx(.2 + .05 * sin(t * .4)); const float S = .33;
    if (u < .07) { float g = a * TAU; float q = S + .012 + (b - .5) * .014; p = vec3(cos(g) * q, sin(g) * q, 0); col = hex(0xfff1da); al = .8; }
    else { float q = mix(.4, 1.02, pow(b, 1.35)), g = a * TAU + t * 1.5 * pow(.4 / q, 1.5) , sw = noise(vec3(cos(g - t * .5) * 2.4, sin(g - t * .5) * 2.4, q * 7.)); vec3 o = m * vec3(cos(g) * q, (c - .5) * .02, sin(g) * q); p = o;
      float behind = clamp(-o.z * 2.4, 0., 1.), e = .125 * behind * behind * (3. - 2. * behind), r = max(length(o.xy), .001), root = sqrt(r * r + 4. * e); bool under = c < .3; // light from behind the hole bends round it, over the top and under the bottom
      vec2 way = o.xy / r; if (under) { float r2 = (root - r) * .5; p.xy = -way * (S + .018 + r2 * .1); al = .75 * behind; } else { p.xy = way * (r + root) * .5; al = 1.; al *= mix(1., smoothstep(S - .02, S + .01, length(p.xy)), step(o.z, 0.)); }
      float side = -o.x / q; al *= (.25 + .95 * smoothstep(.3, .7, sw)) * (1. + .55 * side) * (1. - smoothstep(.72, 1.02, q) * .75); float hot = 1. - (q - .4) / .62 + side * .22;
      col = mix(mix(hex(0xb51f3f), hex(0xff7a24), smoothstep(.15, .55, hot)), hex(0xfff0cc), smoothstep(.6, 1.05, hot)); if (under) col = mix(col, hex(0xffd9a0), .4); al *= .9; }
  } else if (uKind == 7) { // Jupiter
    vec3 n = fib(f, uN); float lat = clamp(asin(n.y) + (d - .5) * .022, -1.57, 1.57), lon = atan(n.x, n.z) + (c - .5) * .07, sp = .5 + .09 * sin(lat * 9.); lon += t * sp; vec2 e = vec2(mod(lon - t * .5 + PI * .1 + PI, TAU) - PI, lat + .36); float o = length(e / vec2(.46, .2));
    float wave = noise(vec3(cos(lon - t * .42) * 3., lat * 9., sin(lon - t * .42) * 3.)) - .5, s = sin(lat * 10.5 + wave * 1.7 + exp(-o * o * .5) * 1.4); vec3 w = look * rz(-.09) * rx(.12) * vec3(sin(lon) * cos(lat), sin(lat), cos(lon) * cos(lat)); p = w * .84;
    col = mix(mix(hex(0xb4532e), hex(0xe89a5e), smoothstep(-.9, -.1, s)), hex(0xfff0db), smoothstep(-.05, .6, s)); col = mix(col, hex(0x8f9cc4), smoothstep(.85, 1.2, abs(lat)) * .7); float bright = mix(.6, 1.05, smoothstep(-.8, .6, s));
    float spot = smoothstep(1.02, .8, o), halo = exp(-pow((o - 1.22) / .16, 2.)); col = mix(col, vec3(1, .97, .9), halo * .9); col = mix(col, hex(0xff4526), spot); bright = max(bright, max(spot, halo) * 1.1);
    al = dither((dot(w, normalize(vec3(-.5, .35, .72))) * 1.15 + .2) * bright, c * .85) * smoothstep(-.02, .18, w.z) * .95;
  } else { // Nova: dust falls in, a star lights, and it lets everything go again
    float ph = fract(t / 6.4 + .62 - .05 * c), far = .45 + .57 * sqrt(b), q; const float K = .09;
    if (ph < .5) { float e = ph / .5; q = mix(far, K, e * e * e * (e * (e * 6. - 15.) + 10.)); } else if (ph < .56) q = K; else { float e = (ph - .56) / .44; q = mix(K, far, 1. - pow(1. - e, 3.4)); }
    vec3 n = normalize(vec3(a, rnd(i, 6), rnd(i, 7)) * 2. - 1. + .001); n = ry(t * .35 + 2.6 * (1. - q)) * n; n.y *= .82; p = look * rz(.35) * rx(.35) * n * q; float hot = smoothstep(.5, .1, q);
    col = mix(mix(hex(0x36c8ff), hex(0xff3f9e), smoothstep(-.2, .45, d - .35 + n.x * .4)), hex(0xfff4e6), hot * .9); al = mix(.72, .26, hot) * (.55 + .45 * smoothstep(-1., 1., n.z / .8));
    if (i < 2) { float star = smoothstep(.36, .52, ph) * (1. - smoothstep(.56, .86, ph)); p = vec3(0); spark = true; col = hex(0xffe3f0); al = star * .8; sz = i == 0 ? 60. : 22.; }
  }

  // Coming and going: points gather out of loose dust, each at its own moment.
  float on = ease((uOn * 1.45 - d * .45)); vec2 loose = vec2(cos(a * TAU + 1.5 * (1. - on)), sin(a * TAU + 1.5 * (1. - on))) * (.35 + b * .75); p.xy = mix(loose, p.xy, on); al *= on * on;
  vGlow = 0.; if (spark) vGlow = 1.; else if (i % 13 == 5) { vGlow = 1.; sz *= 15.; al *= .055; }
  vCol = vec4(col, al); gl_Position = al < .004 ? vec4(9, 9, 9, 1) : vec4(p.xy / uSpan, 0, 1); gl_PointSize = max(1.35, uDot * sz * (.86 + .3 * b));
}`

export const cloudFrag = `#version 300 es
precision highp float; in vec4 vCol; in float vGlow; out vec4 o;
void main() { float r = length(gl_PointCoord - .5) * 2.; float a = vGlow > .5 ? pow(max(0., 1. - r), 2.4) : 1. - smoothstep(.55, 1., r); a *= vCol.a; o = vec4(vCol.rgb * a, a); }`
