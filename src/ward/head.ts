import type { RGB } from './kit'
const VERT = `attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}`
/** A head as one smooth solid, seen only through the dots a face scanner throws on it. The dots are fixed to the skin, so they turn with the head. */
const FRAG = `precision highp float;varying vec2 v;uniform vec2 turn;uniform float px,wave,done,probe,time,unlock;uniform vec3 ink,safe,pale;uniform sampler2D got;
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float el(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
float cap(vec3 p,vec3 a,vec3 b,float r0,float r1){vec3 d=b-a,q=p-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r0,r1,h);}
float map(vec3 p){vec3 q=vec3(abs(p.x),p.y,p.z);
 float d=el(p-vec3(0.,.3,-.1),vec3(.6,.62,.7));
 d=sm(d,el(p-vec3(0.,-.18,.08),vec3(.475,.62,.54)),.22);
 d=sm(d,length(p-vec3(0.,-.72,.36))-.13,.2);
 d=sm(d,cap(q,vec3(.2,-.62,.22),vec3(.42,-.36,-.06),.1,.1),.18);
 d=sm(d,length(q-vec3(.27,-.1,.4))-.15,.16);
 d=sm(d,cap(q,vec3(.08,.23,.555),vec3(.34,.24,.42),.06,.055),.12);
 d=-sm(-d,length(q-vec3(.215,.09,.66))-.125,.12);
 d=sm(d,length(q-vec3(.205,.085,.445))-.115,.02);
 d=sm(d,cap(p,vec3(0.,.17,.55),vec3(0.,-.13,.705),.045,.07),.1);
 d=sm(d,length(p-vec3(0.,-.155,.7))-.075,.05);
 d=sm(d,length(q-vec3(.085,-.185,.615))-.05,.05);
 d=sm(d,el(q-vec3(.05,-.395,.555),vec3(.115,.04,.07)),.045);
 d=sm(d,el(p-vec3(0.,-.475,.55),vec3(.125,.048,.075)),.045);
 d=max(d,-(el(p-vec3(0.,-.43,.63),vec3(.15,.009,.08))));
 d=sm(d,el(q-vec3(.6,.02,-.1),vec3(.055,.17,.11)),.06);
 d=sm(d,cap(p,vec3(0.,-.5,-.18),vec3(0.,-1.5,-.3),.3,.34),.14);
 return d;}
vec3 nor(vec3 p){vec2 e=vec2(.004,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
mat3 rot(vec2 t){float a=cos(t.x),b=sin(t.x),c=cos(t.y),d=sin(t.y);return mat3(a,0.,-b,0.,1.,0.,b,0.,a)*mat3(1.,0.,0.,0.,c,d,0.,-d,c);}
void main(){mat3 R=rot(turn);vec3 ro=vec3(v*1.16+vec2(0.,-.1),3.),rd=vec3(0.,0.,-1.);ro=ro*R;rd=rd*R;float t=1.6,d=1.;for(int i=0;i<64;i++){d=map(ro+rd*t);if(d<.0015||t>4.8)break;t+=d*.9;}
 if(d>.012){gl_FragColor=vec4(0.);return;}
 vec3 p=ro+rd*t;if(probe>.5){float z=(p.z+1.)*.5;gl_FragColor=vec4(floor(z*255.)/255.,fract(z*255.),0.,1.);return;}
 vec3 n=nor(p),w=R*n;float key=clamp(dot(w,normalize(vec3(-.55,.65,.62))),0.,1.),rim=pow(1.-clamp(w.z,0.,1.),2.2),ao=clamp(.35+map(p+n*.16)/.16*.65,0.,1.);
 float shade=1.-(key*.95+.05)*ao;shade=clamp(shade*1.05+rim*.25,0.,1.);
 // which way the skin looks decides when it is read: a cheek is read once the head has turned to show it
 float side=length(n.xy),say=texture2D(got,vec2(atan(n.y,-n.x)/6.2831853+.0078,.5)).r,all=texture2D(got,vec2(.5,.5)).g,read=clamp(max(mix(smoothstep(0.,.9,all),say,smoothstep(.12,.42,side)),done),0.,1.);
 float N=21.;vec2 g=p.xy*N;float row=floor(g.y);g.x+=mod(row,2.)*.5;vec2 c=fract(g)-.5;float face=smoothstep(-.1,.35,n.z);
 float ring=exp(-pow((length(p.xy-vec2(0.,-.1))-wave)*6.5,2.));
 // depth, shown as height lines that climb towards the nose
 float line=pow(.5+.5*sin(p.z*34.-time*2.6),3.)*face*read*(1.-done*.75);
 float edge=read*(1.-read)*4.*(1.-done);
 float r=mix(.09,.47,pow(shade,.85))*mix(.55,1.,face);r=mix(r,mix(.12,.36,pow(shade,.9))+line*.15,read);r=mix(r,.08+shade*.15,done*(1.-unlock));r+=ring*.17+edge*.16;
 // hold the dot round on the screen where the skin slopes away
 float soft=N*px*1.3/max(.25,w.z),a=1.-smoothstep(r-soft,r+soft,length(c));
 float fade=smoothstep(-1.24,-.86,v.y*1.16-.1);
 vec3 col=mix(ink,safe,clamp(read*1.4+ring,0.,1.));col=mix(col,pale,clamp(edge*.6+line*.1+done*(1.-unlock)*.42,0.,1.));gl_FragColor=vec4(col,1.)*a*fade;}`
export type Look = { turn: [number, number]; wave: number; done: number; /** how far each of the 64 directions has been read, 0 to 1 */ got: Float32Array; time: number; unlock: number; ink: RGB; safe: RGB; pale: RGB }
export const DIRS = 64, VIEW = 1.16, LOW = .1
/** Draws into its own small canvas, which the card then copies. Returns null where there is no WebGL. */
export function head() {
  const c = document.createElement('canvas'), gl = c.getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }); if (!gl) return null
  const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
  gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); const at = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  const u = (n: string) => gl.getUniformLocation(p, n), U = { turn: u('turn'), px: u('px'), wave: u('wave'), done: u('done'), probe: u('probe'), time: u('time'), unlock: u('unlock'), pale: u('pale'), ink: u('ink'), safe: u('safe') }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const px = new Uint8Array(DIRS * 4)
  /** Looks at the head straight on once and reads back how far forward each part of the skin is. */
  const measure = (at: readonly (readonly [number, number])[]) => {
    const S = 128, out = new Uint8Array(S * S * 4); c.width = c.height = S; gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(U.probe, 1); gl.uniform2f(U.turn, 0, 0); gl.uniform1f(U.px, 2 * VIEW / S); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.uniform1f(U.probe, 0)
    const deep = (x: number, y: number) => { const i = (Math.round(((y + LOW) / VIEW + 1) / 2 * S - .5) * S + Math.round((x / VIEW + 1) / 2 * S - .5)) * 4; return out[i + 3] ? (out[i] + out[i + 1] / 255) / 255 * 2 - 1 : 0 }
    return at.map(([x, y]) => { const e = .03, z = deep(x, y), nx = -(deep(x + e, y) - deep(x - e, y)) / (2 * e), ny = -(deep(x, y + e) - deep(x, y - e)) / (2 * e), l = Math.hypot(nx, ny, 1); return { p: [x, y, z] as const, n: [nx / l, ny / l, 1 / l] as const } })
  }
  return { canvas: c, measure, free: () => gl.getExtension('WEBGL_lose_context')?.loseContext(), draw(size: number, l: Look) {
    if (c.width !== size) { c.width = c.height = size } gl.viewport(0, 0, size, size); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(U.turn, ...l.turn); gl.uniform1f(U.px, 2.32 / size); gl.uniform1f(U.wave, l.wave); gl.uniform1f(U.done, l.done); gl.uniform1f(U.time, l.time % 1000); gl.uniform1f(U.unlock, l.unlock); let sum = 0; for (const v of l.got) sum += Math.min(1, Math.max(0, v)); for (let i = 0; i < DIRS; i++) { px[i * 4] = Math.min(1, Math.max(0, l.got[i])) * 255; px[i * 4 + 1] = sum / DIRS * 255; px[i * 4 + 3] = 255 } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, DIRS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.uniform3f(U.pale, ...(l.pale.map((x) => x / 255) as RGB)); gl.uniform3f(U.ink, ...(l.ink.map((x) => x / 255) as RGB)); gl.uniform3f(U.safe, ...(l.safe.map((x) => x / 255) as RGB)); gl.drawArrays(gl.TRIANGLES, 0, 3)
  } }
}
