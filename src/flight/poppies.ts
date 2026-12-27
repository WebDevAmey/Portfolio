import type { Garden, Tone } from './garden'
import { axes, type V3 } from './sim'
/** Draws the poppies as real surfaces: a lamp up on the left, its shadows, and light that shines through the petals. */
const N = `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
`
const VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 g; /* 0..1, 0..1 */
uniform vec2 uRoom; uniform vec4 uCam; uniform mat3 uLamp; uniform int uKind, uShadow;
uniform vec3 uHead, uFoot, uX, uY, uZ; uniform float uSize, uOpen, uNod, uSeed, uTime;
out vec3 vP, vN; out vec2 vUV; out float vS, vA; flat out float vId;
${N}
const float PI=3.14159265;
/* a petal: a fan of paper bent along its length. u across, v out from the middle */
vec3 petal(float u,float v,float id){
  float outer=step(1.5,id), sd=uSeed*7.+id*3.7, o=uOpen;
  float th=mod(id,2.)*PI+outer*PI*.5+uSeed+(h1(vec2(sd,1.))-.5)*.35;
  float len=pow(max(1.-pow(abs(u),3.4),0.),.40)*(1.+.085*(ns(vec2(u*2.6+sd,3.))-.5)+.035*(ns(vec2(u*9.+sd,7.))-.5))*(1.+outer*.05);
  float s=v*len, wide=mix(1.28,1.2,o), r=.035, y=0., a=0.; const int K=9;
  float cup=1.+.22*(h1(vec2(sd,5.))-.5);
  for(int i=0;i<K;i++){ float q=(float(i)+.5)/float(K)*s;
    float shut=1.18+1.05*q+outer*-.03, wideopen=.30+.98*cup*smoothstep(0.,.55,q)-1.02*smoothstep(.5,1.08,q)-outer*.10;
    a=mix(shut,wideopen,o); r+=cos(a)*s/float(K); y+=sin(a)*s/float(K); }
  r=max(r,.012); float ph=th+u*wide*mix(1.,1.02,s);
  /* folds left from the bud, and a loose ruffled rim */
  float fold=(ns(vec2(u*6.5+sd,s*1.6))-.5)*.085*s+(ns(vec2(u*11.+sd,s*3.2+sd))-.5)*.030*smoothstep(.15,.7,s);
  float rim=(ns(vec2(u*3.6+sd*1.7,2.))-.5)*.36*pow(s,3.)*mix(.35,1.,o)+(ns(vec2(u*11.+sd,9.))-.5)*.10*pow(s,5.)+.008*sin(uTime*1.7+u*4.+sd)*s*s;
  float d=fold+rim+outer*-.022-u*.018*s;
  vec3 dir=vec3(cos(ph),0,sin(ph)), n=vec3(-dir.x*sin(a),cos(a),-dir.z*sin(a));
  return (dir*r*mix(.80,1.,smoothstep(.1,.4,o))+vec3(0,y,0)+n*d)*mix(.60,1.,smoothstep(.08,.5,o));
}
vec3 stem(float t,out vec3 tan){
  float L=length(uHead-uFoot); vec3 a=uFoot, b=uFoot+vec3(0,-L*.42,0), d=uHead, c=uHead-uY*mix(L*.30,uSize*1.0,smoothstep(.0,.5,uNod));
  float k=1.-t; tan=3.*k*k*(b-a)+6.*k*t*(c-b)+3.*t*t*(d-c); tan=normalize(tan+1e-4);
  return k*k*k*a+3.*k*k*t*b+3.*k*t*t*c+t*t*t*d;
}
vec3 room(vec3 p){ return uHead+(uX*p.x+uY*p.y+uZ*p.z)*uSize; }
vec3 turn(vec3 n){ return normalize(uX*n.x+uY*n.y+uZ*n.z); }
void main(){
  float id=float(gl_InstanceID); vId=id; vA=1.; vUV=g; vS=g.y; vec3 p, n;
  if(uKind==0){
    float u=(g.x*2.-1.)*.995, v=max(g.y,.004), e=.012; vec3 q=petal(u,v,id), a=petal(u+(u>0.?-e:e),v,id), b=petal(u,v+(v>.5?-e:e),id);
    n=cross(a-q,b-q)*(u>0.?-1.:1.)*(v>.5?-1.:1.); n=turn(n+1e-9); p=room(q); vUV=vec2(u,v);
    vS=v*pow(max(1.-pow(abs(u),3.4),0.),.40);
  } else if(uKind==1){ /* the two halves of the husk: they split and drop */
    float sd=id*PI+uSeed+.6, off=smoothstep(.10,.42,uOpen), a=sd+(g.x-.5)*PI*1.02, k=g.y*PI*.94, w=.235*pow(sin(k),.85)*(1.-.10*cos(k)), y=.80*(.5-.5*cos(k))-.02;
    vec3 q=vec3(cos(a)*w,y,sin(a)*w); n=turn(normalize(vec3(cos(a)*sin(k),-.45*cos(k),sin(a)*sin(k))+1e-5));
    float tip=off*1.5; vec3 ax=vec3(cos(sd),0,sin(sd)); q=q*(1.-.35*off)+ax*off*.30; p=room(q)+vec3(sin(sd)*.3*off,1,0)*off*off*uSize*2.1; vA=1.-smoothstep(.45,.95,off);
  } else if(uKind==2){
    vec3 T, c=stem(g.y,T); float a=g.x*2.*PI, w=mix(3.1,2.0,g.y)*uSize/80.; vec3 s=normalize(cross(T,vec3(0,0,1))), b=cross(s,T); n=s*cos(a)+b*sin(a); p=c+n*w;
  } else if(uKind==3){ /* the fuzz on stem and bud */
    float r1=h1(vec2(id,uSeed)), r2=h1(vec2(uSeed+3.,id)), r3=h1(vec2(id*1.7,9.+uSeed)); vec3 T, c, dir; float L;
    bool bud=r3<.42*(1.-smoothstep(.10,.3,uOpen));
    if(bud){ float a=r1*2.*PI,k=acos(1.-2.*r2)*.94,w=.235*pow(sin(k),.85)*(1.-.10*cos(k)); c=room(vec3(cos(a)*w,.80*(.5-.5*cos(k))-.02,sin(a)*w)); dir=turn(normalize(vec3(cos(a)*sin(k),-.4*cos(k)+.25,sin(a)*sin(k)))); L=uSize*.115; }
    else { c=stem(1.-r1*r1*.75,T); float a=r2*2.*PI; vec3 s=normalize(cross(T,vec3(0,0,1))); dir=normalize(s*cos(a)+cross(s,T)*sin(a)+T*-.25); c+=dir*uSize*.024; L=uSize*.10; }
    L*=.6+.7*h1(vec2(id,5.)); vec3 sd=normalize(cross(dir,vec3(0,0,1))+1e-4); p=c+dir*L*g.y+sd*(g.x-.5)*.95*(1.-g.y*.75)+vec3(0,1,0)*g.y*g.y*L*.22; n=normalize(dir+vec3(0,0,.6)); vA=.85-.45*g.y;
  } else if(uKind==4){ /* seed pod with its crown */
    float a=g.x*2.*PI, k=g.y, w=k<.7?.105*pow(sin(min(k/.7,1.)*1.9+.12),.7):mix(.125,.0,pow((k-.7)/.3,1.5)), y=k<.7?k/.7*.235:.235+.022*sin((k-.7)/.3*PI*.5);
    w*=1.+.05*cos(a*9.)*step(k,.72)+.10*cos(a*9.)*step(.69,k)*(1.-k); p=room(vec3(cos(a)*w,y+.03,sin(a)*w)); n=turn(normalize(vec3(cos(a),k<.7?.15:2.6,sin(a)))); vUV=vec2(a,k);
  } else { /* stamens: 5 threads, 6 the pollen heads */
    float r1=h1(vec2(id,2.+uSeed)), r2=h1(vec2(4.+uSeed,id)), a=id*2.39996, ring=.5+.5*r1, sp=mix(.25,1.,uOpen);
    vec3 dir=vec3(cos(a),0,sin(a)); vec3 b=dir*.055+vec3(0,.03,0), tp=dir*(.12+.17*ring)*sp+vec3(0,.36-.15*ring+.06*r2,0);
    tp+=dir*.004*sin(uTime*2.+id); 
    if(uKind==5){ vec3 m=mix(b,tp,g.y)+dir*.03*sin(g.y*PI); vec3 T=normalize(tp-b); vec3 sd=normalize(cross(turn(T),vec3(0,0,1))+1e-4); p=room(m)+sd*(g.x-.5)*uSize*.011; n=normalize(vec3(0,-.4,.9)); }
    else { float u=g.x*2.*PI, v=g.y*PI; vec3 q=vec3(cos(u)*sin(v),cos(v),sin(u)*sin(v)); float w=r2*6.28; vec3 lx=vec3(cos(w),0.,sin(w)), lz=vec3(-sin(w),0,cos(w)); vec3 k=lx*q.x*.036+vec3(0,1,0)*q.y*.017+lz*q.z*.019; p=room(tp+k); n=turn(normalize(lx*q.x*.5+vec3(0,1,0)*q.y+lz*q.z)); }
    vUV=vec2(r1,r2);
  }
  vP=p; vN=n;
  if(uShadow==1){ vec3 l=p*uLamp; gl_Position=vec4(l.xy/520.,-l.z/900.,1); return; }
  float z=900./(900.-min(p.z,790.)); vec2 q=p.xy*z; float s=sin(uCam.w), c=cos(uCam.w); q=mat2(c,s,-s,c)*(q-uCam.xy)*uCam.z;
  gl_Position=vec4(q/uRoom*vec2(1,-1),-p.z/1000.,1);
}`
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
in vec3 vP, vN; in vec2 vUV; in float vS, vA; flat in float vId; out vec4 o;
uniform int uKind, uShadow; uniform mat3 uLamp; uniform sampler2DShadow uMap; uniform vec3 uDeep, uBody, uRim, uHead, uY; uniform float uSeed, uOpen, uSize, uShow;
uniform vec3 uFlyP; uniform mat3 uFly; uniform vec2 uFlyS; /* size, wings folded */
${N}
float shade(vec3 p,vec3 n){
  vec3 l=(p+n*3.4+uLamp[2]*1.6)*uLamp; vec3 c=vec3(l.xy/520.,-l.z/900.)*.5+.5; float a=h1(gl_FragCoord.xy)*6.283, s=0.;
  for(int i=0;i<18;i++){ float r=sqrt((float(i)+.5)/18.)*.0085, k=a+float(i)*2.4; s+=texture(uMap,vec3(c.xy+vec2(cos(k),sin(k))*r,c.z-.0026-r*.26)); }
  return s/18.;
}
/* the butterfly's own shadow on the petals */
float wings(vec3 p,vec3 L){
  if(uFlyS.x<.01) return 1.; vec3 d=uFlyP-p, u=uFly[2]; float k=dot(L,u); if(abs(k)<.05) return 1.; float t=dot(d,u)/k; if(t<0.) return 1.;
  vec3 h=p+L*t-uFlyP; vec2 q=vec2(abs(dot(h,uFly[0]))/max(uFlyS.y,.15),dot(h,uFly[1]))/(166.*uFlyS.x);
  float a=length((q-vec2(.52,-.26))/vec2(.50,.36)), b=length((q-vec2(.36,.36))/vec2(.36,.36)), w=.12+t*.004; return 1.-.62*(1.-smoothstep(1.-w,1.+w,min(a,b)))*exp(-t*.006);
}
/* bends the light with a height drawn in fine detail */
float skin(vec2 q,float sd,vec2 w){ float a=smoothstep(1.1,.25,w.x*30.), b=smoothstep(1.1,.25,w.x*70.), c=smoothstep(1.1,.25,w.x*13.);
  float t=smoothstep(.03,.4,q.y); return uSize*t*(.0075*a*ns(vec2(q.x*30.+sd,q.y*2.6))+.0035*b*ns(vec2(q.x*70.+sd,q.y*4.))+.026*c*ns(vec2(q.x*13.+sd,q.y*6.5+sd))); }
vec3 bump(vec3 n,vec2 q,float sd){ vec2 qx=dFdx(q), qy=dFdy(q), w=abs(qx)+abs(qy); float h=skin(q,sd,w), hx=skin(q+qx,sd,w)-h, hy=skin(q+qy,sd,w)-h;
  vec3 dx=dFdx(vP), dy=dFdy(vP), r1=cross(dy,n), r2=cross(n,dx); float d=dot(dx,r1); return normalize(abs(d)*n-sign(d)*(hx*r1+hy*r2)); }
void main(){
  if(uShadow==1){ if(vA<.5) discard; return; }
  vec3 L=uLamp[2], n=normalize(vN), V=normalize(vec3(-vP.xy*.4,900.-vP.z)); float back=1.;
  vec3 c, sky=vec3(1.0,.985,.97); float ao=1., thin=0., gloss=.0;
  if(uKind==0){
    if(dot(n,V)<0.){ n=-n; } 
    float inside=step(0.,dot(n,uY)+.12*(1.-uOpen)*-6.), u=vUV.x, s=vS, sd=uSeed*7.+vId*3.7;
    float fw=fwidth(u), vein=mix(.5,ns(vec2(u*30.+sd,s*2.6)),smoothstep(1.1,.25,fw*30.))*.6+mix(.5,ns(vec2(u*70.+sd,s*4.)),smoothstep(1.1,.25,fw*70.))*.4, crepe=abs(ns(vec2(u*13.+sd,s*6.5+sd))-.5)*2.;
    n=bump(n,vec2(u,s),sd);
    c=mix(uDeep,uBody,smoothstep(.04,.40,s)); c=mix(c,uRim,smoothstep(.55,1.05,s)*.75); c*=.93+.12*vein; c=mix(c,c*c,.18*(1.-crepe)*smoothstep(.1,.5,s));
    thin=.62+.3*smoothstep(.3,1.,s)-.14*vein; ao=mix(mix(.40,1.,smoothstep(.02,.72,s)),mix(.66,1.,smoothstep(0.,.5,s)),1.-inside); ao=mix(.86,ao,uOpen); gloss=.10;
  } else if(uKind==1){ c=mix(vec3(.17,.22,.07),vec3(.36,.40,.16),ns(vUV*vec2(9.,3.)+uSeed)); if(dot(n,V)<0.) n=-n; c=mix(c,uBody,.55*smoothstep(.47,.5,abs(vUV.x-.5))*smoothstep(.45,.9,vUV.y)); thin=.15; gloss=.08; }
  else if(uKind==2){ c=mix(vec3(.25,.31,.10),vec3(.38,.27,.13),smoothstep(.55,1.,vS)*.6+.25*ns(vec2(vS*30.,uSeed))); gloss=.14; }
  else if(uKind==3){ c=vec3(.62,.52,.33); thin=.8; }
  else if(uKind==4){ float k=vUV.y; c=mix(vec3(.20,.29,.08),vec3(.36,.45,.15),k); float ray=pow(.5+.5*cos(vUV.x*9.),6.); if(k>.7) c=mix(vec3(.38,.46,.15),vec3(.74,.66,.24),ray); ao=mix(.4,1.,smoothstep(0.,.7,k)); gloss=.16; }
  else if(uKind==5){ c=vec3(.88,.78,.34); ao=mix(.45,1.,vS); thin=.5; }
  else { c=mix(vec3(.93,.60,.07),vec3(1.,.82,.24),vUV.x); c*=.86+.3*h1(floor(vP.xy*2.5)); ao=.95; thin=.25; }
  float d=dot(n,L), sh=shade(vP,n)*wings(vP,L), lit=max((d+.12)/1.12,0.), through=max(-d+.25,0.)/1.25;
  /* light that bounced about inside the cup takes the colour of the petals */
  vec3 bounce=uKind==0?mix(vec3(1.),c*1.25,.55):vec3(1.);
  vec3 amb=c*(mix(.36,.62,.5-.5*n.y)+.12*max(n.z,0.))*ao*mix(bounce,vec3(1.),ao)*sky;
  vec3 e=amb+c*vec3(1.06,1.02,.95)*lit*mix(.10*thin,1.,sh)*.98;
  e+=c*mix(c,vec3(1.),.22)*through*thin*mix(.42,1.,sh)*1.05;
  float hv=max(dot(n,normalize(L+V)),0.); e+=gloss*sh*pow(hv,18.)*.55; e+=c*pow(1.-max(dot(n,V),0.),3.)*.16*ao;
  e=e*(1.+e*.12)/(1.+e*.30); e=pow(max(e,0.),vec3(1./2.2)); e+=(h1(gl_FragCoord.xy+3.)-.5)/200.;
  float a=vA*uShow; o=vec4(e*a,a);
}`
const lin = (h: string): V3 => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as V3
const TONE: Record<Tone, [V3, V3, V3]> = {
  coral: [lin('#e9b04a'), lin('#f0583a'), lin('#fb8a63')], apricot: [lin('#e8c257'), lin('#f99b4e'), lin('#ffc58c')],
  blush: [lin('#e6cf6a'), lin('#f8c3ae'), lin('#fddccb')], lemon: [lin('#c9cc4a'), lin('#fbd052'), lin('#ffe694')],
}
const MAP = 2048
export function poppies(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!g) return null
  const p = g.createProgram()!
  for (const [k, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const) { const s = g.createShader(k)!; g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) console.error(g.getShaderInfoLog(s)); g.attachShader(p, s); g.deleteShader(s) }
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return null
  const at = new Map<string, WebGLUniformLocation | null>(), u = (n: string) => { if (!at.has(n)) at.set(n, g.getUniformLocation(p, n)); return at.get(n)! }
  // one flat net of points, bent into every part of the plant
  const net = (nx: number, ny: number) => {
    const v: number[] = [], e: number[] = []; for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) v.push(x / nx, y / ny)
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x; e.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1) }
    const a = g.createVertexArray()!; g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(e), g.STATIC_DRAW); return { a, n: e.length }
  }
  const fine = net(72, 40), tube = net(12, 44), bead = net(8, 5), strip = net(1, 3), husk = net(20, 20)
  const map = g.createTexture(), box = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, map); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, MAP, MAP)
  for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL]]) g.texParameteri(g.TEXTURE_2D, a, b)
  g.bindFramebuffer(g.FRAMEBUFFER, box); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, map, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE)
  const l = Math.hypot(0.46, 0.74, 0.62), L: V3 = [-0.46 / l, -0.74 / l, 0.62 / l], lx: V3 = [Math.cos(0.4), 0, Math.sin(0.4)], dot = lx[0] * L[0] + lx[2] * L[2], X0: V3 = [lx[0] - L[0] * dot, -L[1] * dot, lx[2] - L[2] * dot], xl = Math.hypot(...X0), X = X0.map((v) => v / xl) as V3, Y: V3 = [L[1] * X[2] - L[2] * X[1], L[2] * X[0] - L[0] * X[2], L[0] * X[1] - L[1] * X[0]]
  const lamp = [...X, ...Y, ...L]; let clean = true
  return {
    draw(s: Garden, w: number, h: number, cam: number[], dpr: number, fly: { p: V3; f: V3; u: V3; s: number; fold: number } | null, time: number, show = 1) {
      if (!s.alive) { if (!clean) { g.bindFramebuffer(g.FRAMEBUFFER, null); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); clean = true } return }
      const W = Math.round(w * dpr), H = Math.round(h * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H } clean = false
      g.useProgram(p); g.uniform2f(u('uRoom'), w / 2, h / 2); g.uniform4f(u('uCam'), cam[0], cam[1], cam[2], cam[3]); g.uniformMatrix3fv(u('uLamp'), false, lamp); g.uniform1f(u('uTime'), time); g.uniform1f(u('uShow'), show); g.uniform1i(u('uMap'), 0)
      if (fly) { g.uniform3f(u('uFlyP'), ...fly.p); g.uniformMatrix3fv(u('uFly'), false, axes(fly.f, fly.u).flat()); g.uniform2f(u('uFlyS'), fly.s, Math.cos(fly.fold)) } else g.uniform2f(u('uFlyS'), 0, 1)
      g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL)
      for (const pass of [1, 0]) {
        g.uniform1i(u('uShadow'), pass); g.bindFramebuffer(g.FRAMEBUFFER, pass ? box : null); g.viewport(0, 0, pass ? MAP : W, pass ? MAP : H); g.bindTexture(g.TEXTURE_2D, pass ? null : map); g.clearColor(0, 0, 0, 0); g.clear(pass ? g.DEPTH_BUFFER_BIT : g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT)
        if (pass) g.disable(g.BLEND); else { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA) }
        for (const q of s.plants) {
          if (q.grow < 0.004) continue
          const [a, b, c] = axes(q.axis, [0.1, 0.2, 1]), t = TONE[q.tone] // b points down the stem
          g.uniform3f(u('uHead'), ...q.head); g.uniform3f(u('uFoot'), ...q.foot); g.uniform3f(u('uX'), ...a); g.uniform3f(u('uY'), -b[0], -b[1], -b[2]); g.uniform3f(u('uZ'), ...c)
          g.uniform1f(u('uSize'), q.size); g.uniform1f(u('uOpen'), q.open); g.uniform1f(u('uNod'), q.nod); g.uniform1f(u('uSeed'), q.seed); g.uniform3f(u('uDeep'), ...t[0]); g.uniform3f(u('uBody'), ...t[1]); g.uniform3f(u('uRim'), ...t[2])
          const part = (kind: number, m: { a: WebGLVertexArrayObject; n: number }, n: number) => { g.uniform1i(u('uKind'), kind); g.bindVertexArray(m.a); g.drawElementsInstanced(g.TRIANGLES, m.n, g.UNSIGNED_SHORT, 0, n) }
          part(2, tube, 1); part(0, fine, 4); part(4, tube, 1); part(6, bead, 116); if (!pass) part(5, strip, 116)
          if (!q.bare) part(1, husk, 2); if (!pass) part(3, strip, 760)
        }
      }
    },
    free() { g.deleteProgram(p); g.deleteTexture(map); g.deleteFramebuffer(box) },
  }
}
