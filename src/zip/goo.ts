/** Draws the sticky body: one soft shape made of a rounded box, the strands it reaches out with, and a skin round every file it holds. Plain WebGL2, one rectangle. */
export type Strand = { ax: number; ay: number; bx: number; by: number; ra: number; rb: number; /** thickness lost in the middle */ thin: number; /** how far the middle hangs to one side */ bow: number }
export type Skin = { x: number; y: number; hw: number; hh: number; r: number; /** turned by, in radians */ turn: number }
/** Something moving about under the skin: a flat box seen only by the way it lifts the surface. */
export type Lump = { x: number; y: number; hw: number; hh: number; turn: number; lift: number }
export type Look = { x: number; y: number; hw: number; hh: number; r: number; /** the zip: how visible, how wide the mouth stands, where the slider is, from the top edge */ zip: number; mouth: number; slide: number; strands: Strand[]; skins: Skin[]; /** how many of the strands, from the first, are laces across the mouth: those stay thin and apart */ laces: number; lumps: Lump[] }
export const STRANDS = 40, SKINS = 10, LUMPS = 5
const F = `#version 300 es
precision highp float;out vec4 o;uniform vec2 size;uniform float px;uniform vec4 B;uniform vec4 Z;uniform float R;uniform int ns,nk,nl;uniform vec4 sa[${STRANDS}],sb[${STRANDS}],ka[${SKINS}];uniform vec2 kr[${SKINS}];uniform int nu;uniform vec4 ua[${LUMPS}];uniform vec2 ur[${LUMPS}];
float box(vec2 p,vec2 h,float r){r=min(r,min(h.x,h.y));vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float rise(vec2 p){float s=0.;for(int i=0;i<nu;i++){vec2 v=p-ua[i].xy;float c=cos(ur[i].y),z=sin(ur[i].y);s=max(s,ur[i].x*smoothstep(8.,-7.,box(vec2(c*v.x+z*v.y,c*v.y-z*v.x),ua[i].zw,9.)));}return s;}
float mouth(float y){float t=clamp((Z.z-y)/max(Z.w,1.),0.,1.);return Z.y*1.16*t*t/(t+.16);}
float field(vec2 p){
 vec2 q=p-B.xy;float d=box(q,B.zw,R);if(nu>0&&d>-14.)d-=rise(p)*4.5;
 if(Z.y>.2){float c=mouth(q.y+B.w)-abs(q.x)-max(0.,q.y+B.w-Z.z);d=-smin(-d,-c,10.);}
 float g=1e4,L=1e4;
 for(int i=0;i<ns;i++){vec2 a=sa[i].xy,b=sa[i].zw,v=b-a;float l=dot(v,v),t=clamp(dot(p-a,v)/max(l,1e-3),0.,1.),m=4.*t*(1.-t);vec2 n=vec2(-v.y,v.x)/max(sqrt(l),1e-3);t=clamp(dot(p-a-n*m*sb[i].w,v)/max(l,1e-3),0.,1.);m=4.*t*(1.-t);float e=length(p-a-v*t-n*m*sb[i].w)-max(mix(sb[i].x,sb[i].y,t)-sb[i].z*m,1.1);if(i<nl)L=smin(L,e,3.);else g=smin(g,e,7.);}
 for(int i=0;i<nk;i++){vec2 v=p-ka[i].xy;float c=cos(kr[i].y),z=sin(kr[i].y);g=smin(g,box(vec2(c*v.x+z*v.y,c*v.y-z*v.x),ka[i].zw,kr[i].x),16.);}
 return smin(smin(d,g,30.),L,11.);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,size.y*px-gl_FragCoord.y)/px;float d=field(p);
 if(d>26.){o=vec4(0);return;}
 vec2 e=vec2(.75,0);vec2 n=vec2(field(p+e.xy)-field(p-e.xy),field(p+e.yx)-field(p-e.yx))/1.5;float l=max(length(n),.25);
 float a=smoothstep(.6,-.6,d/l),sh=exp(-max(0.,field(p-vec2(0,7))+2.)*.15)*.16;
 float in_=-d/l;vec3 c=mix(vec3(.985,.70,.02),vec3(1.,.79,.10),smoothstep(0.,9.,in_));
 vec2 u=n/max(length(n),1e-3);float lit=smoothstep(.25,1.,-u.y)*smoothstep(1.2,3.5,in_)*smoothstep(9.5,4.5,in_);c=mix(c,vec3(1.,.95,.72),lit*.85);c=mix(c,vec3(.90,.52,.0),smoothstep(.2,1.,u.y)*smoothstep(8.,0.,in_)*.4);
 if(nu>0){vec2 g=vec2(rise(p+vec2(1.5,0))-rise(p-vec2(1.5,0)),rise(p+vec2(0,1.5))-rise(p-vec2(0,1.5)))*3.;float s=g.y+g.x*.45,m=smoothstep(1.,8.,in_);c=mix(c,vec3(1.,.93,.62),clamp(s,0.,1.)*.9*m);c=mix(c,vec3(.90,.56,.0),clamp(-s,0.,1.)*.75*m);}
 if(Z.x>.01){vec2 q=p-B.xy;float y=q.y+B.w,w=y<Z.z?mouth(y):0.,end=Z.w+10.;float on=smoothstep(5.,7.,y)*smoothstep(end,end-1.5,y)*Z.x;
  // the tape is a shallow groove with a round end; every tooth stands square to the lip it is sewn on
  float ax=abs(q.x),tp=box(vec2(max(ax-w,0.),y-Z.w*.5-4.),vec2(13.,Z.w*.5+7.),7.);c=mix(c,vec3(.965,.70,.03),smoothstep(.6,-.6,tp)*Z.x);c=mix(c,vec3(.88,.56,.0),smoothstep(1.6,0.,abs(tp+.8))*step(tp,.4)*Z.x*.35);
  float sl=y<Z.z?(mouth(y+.5)-mouth(y-.5)):0.;
  for(int s=-1;s<2;s+=2){float o=q.x*float(s)-w,yy=mod(y+sl*o+(s>0?5.:0.),10.)-5.;float t=box(vec2(o-3.6,yy),vec2(5.2,1.75),1.75);c=mix(c,vec3(.10,.09,.075),smoothstep(.6,-.6,t)*on);}}
 o=vec4(c*a+vec3(.30,.20,.04)*sh*(1.-a),a+sh*(1.-a));}`
export function goo(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null
  const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0,1);}'], [gl.FRAGMENT_SHADER, F]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h) ?? 'shader'); gl.attachShader(p, h) }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p) ?? 'program'); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray())
  const u = (n: string) => gl.getUniformLocation(p, n), at = { size: u('size'), px: u('px'), B: u('B'), Z: u('Z'), R: u('R'), ns: u('ns'), nk: u('nk'), sa: u('sa'), sb: u('sb'), ka: u('ka'), kr: u('kr'), nl: u('nl'), nu: u('nu'), ua: u('ua'), ur: u('ur') }, sa = new Float32Array(STRANDS * 4), sb = new Float32Array(STRANDS * 4), ka = new Float32Array(SKINS * 4), kr = new Float32Array(SKINS * 2), ua = new Float32Array(LUMPS * 4), ur = new Float32Array(LUMPS * 2); let w = 1, h = 1, d = 1
  return {
    size(nw: number, nh: number) { w = nw; h = nh; d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d) },
    draw(k: Look, track: number) {
      if (gl.isContextLost()) return; const ns = Math.min(STRANDS, k.strands.length), nk = Math.min(SKINS, k.skins.length)
      for (let i = 0; i < ns; i++) { const s = k.strands[i]; sa.set([s.ax, s.ay, s.bx, s.by], i * 4); sb.set([s.ra, s.rb, s.thin, s.bow], i * 4) } for (let i = 0; i < nk; i++) { const s = k.skins[i]; ka.set([s.x, s.y, s.hw, s.hh], i * 4); kr[i * 2] = s.r; kr[i * 2 + 1] = s.turn }
      const nu = Math.min(LUMPS, k.lumps.length); for (let i = 0; i < nu; i++) { const s = k.lumps[i]; ua.set([s.x, s.y, s.hw, s.hh], i * 4); ur[i * 2] = s.lift; ur[i * 2 + 1] = s.turn } gl.uniform1i(at.nu, nu); gl.uniform1i(at.nl, k.laces); gl.uniform4fv(at.ua, ua); gl.uniform2fv(at.ur, ur)
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(at.size, w, h); gl.uniform1f(at.px, d); gl.uniform4f(at.B, k.x, k.y, k.hw, k.hh); gl.uniform1f(at.R, k.r); gl.uniform4f(at.Z, k.zip, k.mouth, k.slide, track); gl.uniform1i(at.ns, ns); gl.uniform1i(at.nk, nk); gl.uniform4fv(at.sa, sa); gl.uniform4fv(at.sb, sb); gl.uniform4fv(at.ka, ka); gl.uniform2fv(at.kr, kr); gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
