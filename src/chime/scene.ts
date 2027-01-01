import type { Note } from './plate'
import type { Kind } from './sound'

export const SIZE = 400, THICK = 11
const KINDS: Kind[] = ['glass', 'brass', 'wood'], SAND = [[0.98, 0.76, 0.36], [0.13, 0.09, 0.1], [0.97, 0.92, 0.82]], CAST = [[0.1, 0.17, 0.62, 0.5], [0.2, 0.13, 0.08, 0.3], [0.14, 0.07, 0.09, 0.32]]
export type Look = { w: number; h: number; x: number; y: number; s: number; rx: number; ry: number; z: number; kind: Kind; sand: Kind; note: Note; mix: number; loud: number; t: number; finger: [number, number, number]; fade: number; grains: Float32Array }

/** A slab with rounded corners and softened edges. */
export function slab(w: number, h: number, d: number, r: number, b: number) {
  const at: number[] = [], nor: number[] = [], idx: number[] = [], ring: [number, number, number, number][] = []
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= 6; i++) { const a = ((a0 + i * 15) * Math.PI) / 180, nx = Math.cos(a), ny = Math.sin(a); ring.push([sx * (w / 2 - r) + nx * r, sy * (h / 2 - r) + ny * r, nx, ny]) }
  const m = ring.length, rows: [number, number, number][] = [] // inset, z, slope
  for (let i = 0; i <= 3; i++) { const a = (-90 + i * 30) * (Math.PI / 180); rows.push([b * (1 - Math.cos(a)), -d / 2 + b + b * Math.sin(a), a]) }
  for (let i = 0; i <= 3; i++) { const a = (i * 30 * Math.PI) / 180; rows.push([b * (1 - Math.cos(a)), d / 2 - b + b * Math.sin(a), a]) }
  for (const [e, z, a] of rows) for (const [x, y, nx, ny] of ring) { at.push(x - nx * e, y - ny * e, z); nor.push(nx * Math.cos(a), ny * Math.cos(a), Math.sin(a)) }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < m; i++) { const k = (i + 1) % m, a = j * m + i, c = j * m + k; idx.push(a, c, a + m, c, c + m, a + m) }
  for (const [j, z] of [[0, -1], [rows.length - 1, 1]]) { const c = at.length / 3; at.push(0, 0, (z * d) / 2); nor.push(0, 0, z); for (let i = 0; i < m; i++) idx.push(c, j * m + i, j * m + ((i + 1) % m)) }
  return { at, nor, idx }
}

const head = `#version 300 es
precision highp float;precision highp int;
uniform vec2 view;vec4 lens(vec3 p){float w=(1400.-p.z)/1400.;return vec4(p.x/(view.x*.5),-p.y/(view.y*.5),-p.z/3000.*w,w);}
`
const round = `float rr(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`
const castV = head + `in vec2 at;out vec2 p;uniform vec3 pos;uniform float s;void main(){p=at*420.;gl_Position=lens(vec3(p*s,0)+pos);}`
const castF = head + `in vec2 p;out vec4 o;uniform vec4 tint;uniform vec2 half_;uniform float far,fade;uniform int kind;` + round + `
void main(){vec2 a=p-vec2(5.+far*.16,12.+far*.3),b=p-vec2(16.+far*.3,40.+far*.6);float s1=7.+far*.2,s2=34.+far*.3;
 float d1=max(0.,rr(a,half_-3.,22.)),d2=max(0.,rr(b,half_-14.,30.));float k=.55*exp(-d1*d1/(s1*s1))+.5*exp(-d2*d2/(s2*s2));k=(k/(1.+far*.005))*tint.a;
 vec3 c=tint.rgb;if(kind==0){float glow=exp(-pow(rr(p-vec2(10.,24.),half_-8.,24.)/9.,2.));c=mix(c,vec3(.22,.42,1.),glow*.7);}
 k*=fade;o=vec4(c*k,k);}`
const plateV = head + `in vec3 at,nor;out vec3 l,n,w,ln;uniform vec3 pos;uniform mat3 rot;uniform float s;void main(){l=at;ln=nor;n=rot*nor;w=rot*at*s+pos;gl_Position=lens(w);}`
const plateF = head + `in vec3 l,n,w,ln;out vec4 o;uniform int kind;uniform float fade,loud,time,side,mixer;uniform vec2 mode;uniform vec3 finger;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.5+noise(p*2.03+7.)*.3+noise(p*4.1+3.)*.2;}
` + round + `
float room(vec3 r,float soft){vec2 q=r.xy/max(.12,r.z)*mat2(.95,.31,-.31,.95);float a=smoothstep(soft,-soft,rr(q-vec2(-.72,-.6),vec2(.42,.5),.1)),b=smoothstep(soft*1.6,-soft*1.6,rr(q-vec2(1.05,.2),vec2(.13,.95),.1));return step(0.,r.z)*(a+b*.55);}
float wave(vec2 u){u*=3.14159265;return cos(mixer)*cos(mode.x*u.x)*cos(mode.y*u.y)+sin(mixer)*cos(mode.y*u.x)*cos(mode.x*u.y);}
void main(){
 vec2 p=vec2(l.x,l.y*side);vec3 N=normalize(n),V=normalize(vec3(0,0,1400.)-w),L=normalize(vec3(-.42,-.62,.72));bool face=abs(ln.z)>.7;float edge=-rr(p,vec2(200.),22.);
 if(face&&loud>.004){vec2 u=p/400.+.5;float e=.01;vec2 g=vec2(wave(u+vec2(e,0.))-wave(u-vec2(e,0.)),wave(u+vec2(0.,e))-wave(u-vec2(0.,e)))/(2.*e*(mode.x+mode.y));N=normalize(N+vec3(g,0.)*loud*.035*sin(time*22.));}
 vec3 R=reflect(-V,N);R.xy+=face?p*vec2(.0030,.0026):vec2(0.);float d=max(0.,dot(N,L)),F;vec3 c;
 if(kind==0){ // cobalt glass: dark where it is deep, bright where light leaves it
  float out_=smoothstep(-260.,300.,p.x*.62+p.y);c=mix(vec3(.018,.035,.20),vec3(.03,.10,.47),out_*out_);
  c+=vec3(.05,.17,.66)*exp(-edge/13.)*(.25+.75*out_);c+=vec3(.30,.55,.95)*exp(-pow((edge-7.)/1.5,2.))*(.10+.5*out_);c*=.92+.16*fbm(p*.012);
  if(!face)c=mix(vec3(.05,.16,.72),vec3(.45,.72,1.),.25+.5*d);F=.05+.95*pow(1.-max(0.,dot(N,V)),5.);c+=F*room(R,.05)*1.5+.018*room(R,.7);}
 else if(kind==1){ // satin brass
  float b=noise(vec2(p.x*.012,p.y*2.6))*.6+noise(vec2(p.x*.035+9.,p.y*6.))*.4;float q=R.y*.8+R.x*.55+(b-.5)*.10;
  float key=exp(-pow((q+.42)*2.1,2.)),low=exp(-pow((q-.52)*3.4,2.)),dark=exp(-pow((q-.12)*2.6,2.));
  c=mix(vec3(.70,.505,.245),vec3(1.,.875,.60),clamp(key*.95+low*.42,0.,1.));c=mix(c,vec3(.52,.345,.15),dark*.42);c*=.93+.13*b;c+=vec3(.30,.24,.14)*exp(-pow((edge-2.2)/1.4,2.))*.7;if(!face){c=mix(vec3(.45,.30,.12),vec3(1.,.88,.60),d);}}
 else{ // rosewood
  float warp=fbm(p*vec2(.013,.0035))*7.;float ring=sin((p.x*.055+warp)*3.1)*.5+.5,pore=smoothstep(.62,.95,noise(p*vec2(1.1,.045)));
  c=mix(vec3(.20,.052,.045),vec3(.43,.150,.095),ring*.75+fbm(p*.05)*.25);c*=1.-.45*pore;c*=.90+.25*noise(p*vec2(.6,.02));c*=.55+.62*d;if(!face)c*=.8;F=.035+.9*pow(1.-max(0.,dot(N,V)),5.);c+=F*room(R,.22)*1.1;}
 if(!face)c+=pow(max(0.,dot(N,normalize(L+V))),40.)*.5;
 if(face){float r=length(p);if(r<17.){float sh=smoothstep(17.,9.,length(p-vec2(1.5,3.)));c*=1.-.5*sh;float a=smoothstep(11.6,10.8,r);vec3 sn=normalize(vec3(p/15.,1.));float k=dot(sn,L);vec3 br=mix(vec3(.36,.25,.12),vec3(1.,.88,.62),smoothstep(.35,.98,k));vec2 q=mat2(.86,.5,-.5,.86)*p;br*=mix(1.,.28+.4*smoothstep(-1.2,1.2,q.y),smoothstep(1.7,1.1,abs(q.y))*smoothstep(8.8,8.2,abs(q.x)));c=mix(c,br,a);}
  if(finger.z>.01){float f=length(p-finger.xy);c+=vec3(1.)*finger.z*(.30*exp(-pow((f-20.)/1.3,2.))+.10*exp(-f*f/420.));}}
 o=vec4(c,1.)*fade;}`
const grainV = head + `in vec4 g;out float own;out float seen;uniform vec3 pos;uniform mat3 rot;uniform float s,dot_,drop,loud;
void main(){own=g.w;float on=min(g.y,1.);vec3 q=vec3((g.x-.5)*400.,(on-.5)*400.,6.);vec3 w=rot*q*s+pos;
 if(drop>.5){w.xy+=vec2(.9+g.z*26.,1.3+g.z*48.)*s;seen=(1.-smoothstep(0.,.22,g.z))*step(g.y,1.);}
 else{w.z+=g.z*230.*s;w.y+=(g.y-on)*400.*s;seen=smoothstep(1.42,1.06,g.y)*mix(1.,.35,smoothstep(0.,.4,g.z))*smoothstep(.85,.35,g.z);}
 gl_Position=lens(w);gl_Position.z-=.002*gl_Position.w;gl_PointSize=dot_*(.72+.62*g.w)*(1400./(1400.-w.z))*(1.+g.z*.7);}`
const grainF = head + `in float own;in float seen;out vec4 o;uniform vec3 tint;uniform float drop,fade;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float a=smoothstep(1.,.55,r)*seen*fade;
 if(drop>.5){o=vec4(0.,0.,0.,a*.42);return;}float k=.62+.5*dot(vec3(q,sqrt(1.-r)),normalize(vec3(-.45,-.6,.65)));k*=.72+.5*fract(own*7.7);vec3 c=tint*k+vec3(1.,.95,.8)*step(.93,fract(own*13.1))*.35*step(.2,tint.r);o=vec4(c*a,a);}`

export function scene(canvas: HTMLCanvasElement, count: number) {
  const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: true }); if (!gl) return null
  const make = (v: string, f: string) => {
    const id = gl.createProgram()!; for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(id, s) }
    gl.bindAttribLocation(id, 0, v === grainV ? 'g' : 'at'); if (v === plateV) gl.bindAttribLocation(id, 1, 'nor'); gl.linkProgram(id); const u: Record<string, WebGLUniformLocation> = {}; for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(id, i)!.name; u[n] = gl.getUniformLocation(id, n)! } return { id, u }
  }
  const cast = make(castV, castF), plate = make(plateV, plateF), grain = make(grainV, grainF)
  const buf = (d: AllowSharedBufferSource, i: number, n: number, use: number = gl.STATIC_DRAW) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, use); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); return b }
  const quad = gl.createVertexArray()!; gl.bindVertexArray(quad); buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 0, 2)
  const m = slab(SIZE, SIZE, THICK, 22, 2.6), body = gl.createVertexArray()!; gl.bindVertexArray(body); buf(new Float32Array(m.at), 0, 3); buf(new Float32Array(m.nor), 1, 3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.idx), gl.STATIC_DRAW)
  const dots = gl.createVertexArray()!; gl.bindVertexArray(dots); const sand = buf(new Float32Array(count * 4), 0, 4, gl.DYNAMIC_DRAW)
  return {
    draw(k: Look) {
      const dpr = Math.min(2, devicePixelRatio || 1), cw = Math.round(k.w * dpr), ch = Math.round(k.h * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
      gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST)
      const r = Math.PI / 180, cx = Math.cos(k.rx * r), sx = Math.sin(k.rx * r), cy = Math.cos(k.ry * r), sy = Math.sin(k.ry * r), rot = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy], kind = KINDS.indexOf(k.kind), kk = KINDS.indexOf(k.sand), half = SIZE / 2
      const base = (u: Record<string, WebGLUniformLocation>) => { gl.uniform2f(u.view, k.w, k.h); gl.uniform3f(u.pos, k.x, k.y, k.z); gl.uniform1f(u.s, k.s); gl.uniform1f(u.fade, k.fade) }
      { const u = cast.u; gl.useProgram(cast.id); base(u); gl.uniform3f(u.pos, k.x, k.y, 0); gl.uniform2f(u.half_, half * Math.abs(cy), half * Math.abs(cx)); gl.uniform4fv(u.tint, CAST[kind]); gl.uniform1f(u.far, Math.abs(sx) * 90 + k.z * 0.4); gl.uniform1i(u.kind, kind); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      gl.enable(gl.DEPTH_TEST)
      { const u = plate.u; gl.useProgram(plate.id); base(u); gl.uniformMatrix3fv(u.rot, false, rot); gl.uniform1i(u.kind, kind); gl.uniform1f(u.loud, k.loud); gl.uniform1f(u.time, k.t); gl.uniform1f(u.side, cx < 0 ? -1 : 1); gl.uniform1f(u.mixer, k.mix); gl.uniform2f(u.mode, k.note.m, k.note.n); gl.uniform3f(u.finger, ...k.finger); gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, m.idx.length, gl.UNSIGNED_SHORT, 0) }
      gl.depthMask(false)
      { const u = grain.u; gl.useProgram(grain.id); base(u); gl.uniformMatrix3fv(u.rot, false, rot); gl.uniform3fv(u.tint, SAND[kk]); gl.uniform1f(u.dot_, Math.max(1, 2.1 * Math.sqrt(k.s) * Math.min(1, k.s * 2.2)) * dpr); gl.bindVertexArray(dots); gl.bindBuffer(gl.ARRAY_BUFFER, sand); gl.bufferData(gl.ARRAY_BUFFER, k.grains, gl.DYNAMIC_DRAW)
        for (const d of [1, 0]) { gl.uniform1f(u.drop, d); gl.drawArrays(gl.POINTS, 0, count) } }
      gl.depthMask(true)
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
export type Scene = NonNullable<ReturnType<typeof scene>>
