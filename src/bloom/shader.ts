export const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`

export const FRAG = `
precision highp float;
#define N 12
uniform float uPx, uView, uW, uGlow, uSat, uCore, uShade;
uniform vec4 uP[N];    // angle, length, open, alpha
uniform vec3 uO[N];    // offset x, offset y, seed
uniform vec3 uA[N], uB[N], uC[N];
uniform vec3 uK0, uK1, uPtr;
uniform vec4 uD[14];

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
// Petal half-width along its length: narrow claw, broad shoulder, round tip.
float prof(float t){ return 1.5 * pow(t, .66) * sqrt(max(1. - pow(t, 3.4), 0.)); }

// Signed distance-ish to a petal edge (positive inside). uv = across, along.
float petal(vec2 p, vec4 P, vec3 O, out vec2 uv){
  vec2 q = p - O.xy;
  float s = sin(P.x), c = cos(P.x);
  float x = q.x*c - q.y*s, y = q.x*s + q.y*c;
  float L = .92 * P.y * mix(.46, 1., P.z);
  float W = uW * mix(.36, 1., P.z) * min(P.y, 1.1);
  x += .045 * sin(y*4. + O.z*6.) * y;               // no two petals sit quite straight
  float t = y / max(L, .001);
  uv = vec2(0., t);
  if (t <= 0.) return -length(q);
  if (t >= 1.) return -length(vec2(x, y - L));
  float w = W * prof(t);
  float e = .012;
  float k = W * (prof(min(t+e, 1.)) - prof(max(t-e, .0))) / (2.*e*L);
  uv.x = x / max(w, .0001);
  float ruffle = .006 * sin(t*26. + O.z*20.) * smoothstep(.45, .9, t);
  return (w + ruffle - abs(x)) / sqrt(1. + k*k);
}

// Smooth stand-in for the petal outline, used only for light and shadow around it.
float halo(vec2 p, vec4 P, vec3 O){
  vec2 q = p - O.xy;
  float s = sin(P.x), c = cos(P.x);
  float L = .92 * P.y * mix(.46, 1., P.z), W = uW * mix(.36, 1., P.z) * min(P.y, 1.1);
  vec2 rad = vec2(W*.97, L*.47) + .001;
  vec2 e = vec2(q.x*c - q.y*s, q.x*s + q.y*c - L*.55);
  float k0 = length(e/rad), k1 = length(e/(rad*rad));
  return -k0*(k0 - 1.)/max(k1, .001);
}

void over(inout vec3 col, inout float al, vec3 c, float a){
  float n = a + al*(1. - a);
  if (n > 0.) col = (c*a + col*al*(1. - a))/n;
  al = n;
}

void main(){
  vec2 p = (gl_FragCoord.xy / uPx * 2. - 1.) * uView;
  float aa = 1.4 * uView / uPx * 2.;
  float r = length(p);
  float th = atan(p.x, p.y);

  // Begin compositing from the petal behind this pixel, so the overlap runs
  // cleanly all the way round with no first or last petal.
  float best = 10.; int start = 0;
  for (int i=0;i<N;i++){
    float d = mod(uP[i].x - th + 3.14159265, 6.2831853);
    if (uP[i].y > .02 && d < best) { best = d; start = i; }
  }

  vec3 col = vec3(0.); float al = 0.;
  float field = -9., under = -9.;
  vec3 tint = vec3(0.); float tw = 0.;

  for (int pass=0; pass<2; pass++){
    for (int i=0;i<N;i++){
      if (pass==0 ? i < start : i >= start) continue;
      vec4 P = uP[i];
      if (P.y < .02 || P.w < .01) continue;
      vec3 O = uO[i];
      vec2 uv;
      float f = petal(p, P, O, uv);
      under = max(under, halo(p + vec2(-.010, .085), P, O) - (1.-P.w)*.4);
      float h = halo(p, P, O);
      field = max(field, h - (1.-P.w)*.4 - (1.-P.z)*.12);
      float near = exp(-max(-h, 0.)*9.) * P.w * P.z;
      tint += uB[i]*near; tw += near;

      // soft contact shadow on whatever is already behind
      float sh = exp(-max(-h, 0.)*17.) * P.w * smoothstep(.0, .2, uv.y);
      col *= mix(vec3(1.), uA[i]*.62 + .34, sh*.58);

      float a = smoothstep(-aa*.5, aa*.5, f) * P.w;
      if (a <= 0.) continue;
      float t = uv.y, u = clamp(uv.x, -1., 1.);
      vec3 A = uA[i], B = uB[i], C = uC[i];
      vec3 c = mix(A, B, smoothstep(.06, .46, t));
      c = mix(c, C, smoothstep(.44, 1.02, t) * .88);
      // cupped surface lit from upper left
      vec2 across = vec2(cos(P.x), -sin(P.x)), along = vec2(sin(P.x), cos(P.x));
      vec2 n = across*u*.85 + along*(t - .55)*.75;
      float lam = dot(n, normalize(vec2(-.55, .83)));
      c *= 1. + .20*lam;
      c += C * .16 * pow(max(lam, 0.), 2.);
      // silk: long fibres that fan from the throat, plus a midrib
      float fib = noise(vec2(u*11. + O.z*40., t*2.2)) * .6 + noise(vec2(u*27. + O.z*17., t*3.5)) * .4;
      c *= .95 + .15*fib;
      c = mix(c, A, .30 * exp(-u*u*120.) * (1. - smoothstep(.2, .85, t)));
      c = mix(c, C*1.04, smoothstep(.030, .0, f) * .45 * smoothstep(.3, .7, t));
      // light follows the pointer
      vec2 dp = p - uPtr.xy;
      c += (C*.5 + .1) * exp(-dot(dp, dp)*7.) * uPtr.z * .42;
      // closed petals are pale and a little green, like a bud
      vec3 bud = mix(vec3(.74, .84, .46), mix(C, vec3(1.), .42), smoothstep(.12, .62, t));
      c = mix(c, bud * (.97 + .09*lam + .05*fib), (1. - smoothstep(.0, .75, P.z)) * .92);
      c = mix(vec3(dot(c, vec3(.3,.59,.11)))*.72 + .26, c, uSat);
      over(col, al, c, a);
    }
  }

  // stamens and seed head
  float R = .135 * uCore;
  if (r < R*2.3 && uCore > .02) {
    col *= mix(vec3(1.), uK0*.4 + .38, exp(-max(r - R, 0.)*22.) * .75 * al);
    for (int i=0;i<18;i++){
      float fi = float(i), a = fi*.34907 + .4*hash(vec2(fi, 2.));
      float rr = R*(1.42 + .42*hash(vec2(fi, 7.)));
      vec2 d = vec2(sin(a), cos(a));
      float along = clamp(dot(p, d), 0., rr);
      float line = smoothstep(.0042+aa*.5, .0042-aa*.5, length(p - d*along));
      over(col, al, uK1*.86, line*.75);
      float an = smoothstep(.0145+aa*.5, .0145-aa*.5, length(p - d*rr));
      over(col, al, mix(uK1, vec3(1.), .25), an);
    }
    float m = smoothstep(R+aa*.5, R-aa*.5, r);
    vec3 k = uK0 * (1. + .5*dot(p/R, vec2(-.5,.7)));
    for (int i=0;i<44;i++){
      float fi = float(i) + .5, a = fi*2.399963, rr = R*.93*sqrt(fi/44.);
      vec2 s = vec2(sin(a), cos(a))*rr;
      float d = length(p - s), z = R*.105;
      k = mix(k, mix(uK0*1.25, uK1, .30 + .70*fi/44.) * (1. + .3*dot((p-s)/z, vec2(-.5,.7))), smoothstep(z+aa*.4, z-aa*.4, d));
    }
    k = mix(vec3(dot(k, vec3(.3,.59,.11)))*.8 + .16, k, uSat);
    over(col, al, k, m);
  }

  // premultiplied result: flower, then cast shadow and bloom under it
  vec3 T = tw > 0. ? tint/tw : uB[0];
  vec4 o = vec4(col*al, al);
  float g = exp(-max(-field, 0.)*6.5) * uGlow * 1.25 * smoothstep(uView, uView*.72, r);
  float sd = smoothstep(-.24, .12, under); sd *= sd * .30 * uShade;
  vec3 sc = T*T*.62;
  float ba = sd + g*(1. - sd);
  vec3 bc = sc*sd + mix(T, vec3(1.), .12)*g*(1. - sd);
  o += (1. - o.a) * vec4(bc, ba);

  for (int i=0;i<14;i++){
    if (uD[i].w < .01) continue;
    float d = length(p - uD[i].xy);
    float a = smoothstep(uD[i].z + aa, uD[i].z - aa, d) * uD[i].w;
    o = mix(o, vec4(mix(uK1, uB[0], step(.5, fract(float(i)*.37))), 1.), a);
  }
  o += (hash(gl_FragCoord.xy) - .5) / 255. * o.a;
  gl_FragColor = o;
}`
