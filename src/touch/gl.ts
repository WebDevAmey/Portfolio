import { CH, CW, HX, HY, type Kind } from './types'
const head = `#version 300 es
precision highp float;
uniform vec4 uP; uniform vec4 uS; uniform vec2 uO; uniform float uT,uD; uniform float uA[32]; uniform sampler2D F; uniform sampler2D L; out vec4 O;
const vec2 B=vec2(${HX}.,${HY}.);
vec2 at(){vec2 f=gl_FragCoord.xy/uD;return vec2(f.x-${CW / 2}.,${CH / 2}.-f.y);}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
vec2 gr(vec2 p,vec2 b,float r){vec2 e=vec2(.5,0);return vec2(rr(p+e.xy,b,r)-rr(p-e.xy,b,r),rr(p+e.yx,b,r)-rr(p-e.yx,b,r));}
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.03+7.)*.27+ns(p*4.1+3.)*.15+ns(p*8.3)*.08;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec2 lab(vec2 p){return texture(L,p/(2.*B)+.5).rg;}
vec2 labl(vec2 p,float l){return textureLod(L,p/(2.*B)+.5,l).rg;}
vec3 lab3(vec2 p){return texture(L,p/(2.*B)+.5).rgb;}
vec4 fld(vec2 p){return texture(F,p/(2.*B)+.5);}
float on(vec2 p){return mix(uO.x,uO.y,ss(uS.z,uS.z-12.,length(p-uS.xy)));}
// The room every button sits in: one wide softbox overhead, a thin strip on the left, a pale floor.
float box(vec3 r){return ss(-.32,-.42,r.y)*ss(-.93,-.8,r.y)*ss(.86,.74,abs(r.x))+.55*ss(-.7,-.76,r.x)*ss(-.92,-.86,r.x)*ss(.5,.3,abs(r.y));}
vec3 room(vec3 r){float u=-r.y*.5+.5;return mix(vec3(.34,.35,.37),vec3(.9,.92,.95),ss(.2,.75,u))+box(r)*vec3(.9);}
vec3 rf(vec3 n){return reflect(vec3(0,0,-1),n);}
float cov(float d){return ss(.5,-.5,d*max(uD,1.)/1.4);}
vec4 ov(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec4 pm(vec3 c,float a){return vec4(clamp(c,0.,1.)*a,a);}
vec4 shd(vec2 p,vec2 b,float r,float lift,vec3 c){float a=.34*ss(5.,-3.,rr(p-vec2(0,2.+lift*.3),b-1.,r))+.24*ss(15.+lift,-12.,rr(p-vec2(0,7.+lift),b-4.,r))+.10*ss(34.,-20.,rr(p-vec2(0,17.+lift),b-8.,r));return pm(c,min(a,.6));}
`
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
let gl: WebGL2RenderingContext | null | undefined, canvas: HTMLCanvasElement
const progs = new Map<string, Prog>()
export interface Skin { label: WebGLTexture; field: WebGLTexture }
function start() {
  if (gl !== undefined) return gl
  canvas = document.createElement('canvas'); gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' })
  if (!gl) return gl
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  return gl
}
function program(k: Kind) {
  const g = gl!, had = progs.get(k.id); if (had) return had
  const p = g.createProgram()!, add = (type: number, src: string) => { const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(`${k.id}: ${g.getShaderInfoLog(s)}`); g.attachShader(p, s) }
  add(g.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 a;void main(){gl_Position=vec4(a,0,1);}'); add(g.FRAGMENT_SHADER, head + k.frag); g.linkProgram(p)
  if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(`${k.id}: ${g.getProgramInfoLog(p)}`)
  const u: Prog['u'] = {}; for (const n of ['uP', 'uS', 'uO', 'uT', 'uD', 'uA', 'F', 'L']) u[n] = g.getUniformLocation(p, n)
  const made = { p, u }; progs.set(k.id, made); return made
}
/** The first label goes in the red channel, the second in the green, the third in the blue, so any material can bend each. */
function words(k: Kind, done = k.done, mid = k.mid ?? '') {
  const c = document.createElement('canvas'), z = 4; c.width = HX * 2 * z; c.height = HY * 2 * z
  const x = c.getContext('2d')!; x.scale(z, z); x.fillStyle = '#000'; x.fillRect(0, 0, HX * 2, HY * 2); x.globalCompositeOperation = 'lighter'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'
  x.font = `600 ${k.size ?? 21}px "Mona Sans Variable", system-ui, sans-serif`; x.letterSpacing = '-0.2px'
  const y = HY + (k.size ?? 21) * .345; x.fillStyle = '#f00'; x.fillText(k.ink ?? k.label, HX + (k.shift ?? 0), y); x.fillStyle = '#0f0'; const at = HX + (k.doneShift ?? 0)
  if (k.clock) { const w = [...done].map((ch): number => ch === ':' ? 7 : 13); let l = at - w.reduce((a, b) => a + b) / 2; [...done].forEach((ch, i) => { x.fillText(ch, l + w[i] / 2, y - (ch === ':' ? 1.2 : 0)); l += w[i] }) } else x.fillText(done, at, y)
  x.fillStyle = '#00f'; x.fillText(mid, HX, y); return c
}
export function skin(k: Kind): Skin | null {
  const g = start(); if (!g) return null; program(k)
  const tex = () => { const t = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t }
  const label = tex(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, words(k)); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
  const field = tex(), f = k.crisp ? g.NEAREST : g.LINEAR; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f)
  return { label, field }
}
export function write(k: Kind, sk: Skin, done: string, mid?: string) { const g = gl!; g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, sk.label); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, words(k, done, mid)); g.generateMipmap(g.TEXTURE_2D) }
export const free = (s: Skin) => { gl?.deleteTexture(s.label); gl?.deleteTexture(s.field) }
export interface Look { p: number[]; s: number[]; o: number[]; t: number; a: Float32Array; field: Float32Array }
export function draw(k: Kind, sk: Skin, l: Look, to: HTMLCanvasElement) {
  const g = gl!, { p, u } = program(k), w = to.width, h = to.height
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  g.viewport(0, 0, w, h); g.useProgram(p); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, sk.field)
  const [n, m] = k.grid ?? [1, 1]; g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, n, m, 0, g.RGBA, g.FLOAT, l.field)
  g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, sk.label)
  g.uniform1i(u.F, 0); g.uniform1i(u.L, 1); g.uniform4fv(u.uP, l.p); g.uniform4fv(u.uS, l.s); g.uniform2fv(u.uO, l.o); g.uniform1f(u.uT, l.t); g.uniform1f(u.uD, w / CW); g.uniform1fv(u.uA, l.a)
  g.drawArrays(g.TRIANGLES, 0, 3); const x = to.getContext('2d')!; x.clearRect(0, 0, w, h); x.drawImage(canvas, 0, 0)
}
