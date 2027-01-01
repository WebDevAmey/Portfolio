/** Draws the thread: a soft shadow, then twisted silk, then the needle. Everything is one ribbon of triangles, so later parts pass over earlier ones. */
const VS = `attribute vec2 p;attribute vec2 n;attribute vec3 q;uniform vec2 size;uniform float half_;uniform vec2 shift;varying vec2 N;varying vec3 Q;
void main(){N=n;Q=q;vec2 c=(p+n*q.x*half_+shift)/size*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}`
const SHADOW = `precision highp float;varying vec2 N;varying vec3 Q;uniform float k;uniform float len;
void main(){float e=smoothstep(0.,26.,Q.y)*smoothstep(0.,26.,len-Q.y);gl_FragColor=vec4(0.,0.,0.,.2*k*e*exp(-Q.x*Q.x*4.2)*(1.-Q.x*Q.x));}`
const SILK = `precision highp float;varying vec2 N;varying vec3 Q;uniform float r;uniform float len;uniform float dpr;uniform float flood;uniform float top;uniform float dye;uniform float slide;uniform vec3 was;uniform vec3 now;
float h1(float x){return fract(sin(x*127.1)*43758.5);}
float ns(float x){float i=floor(x),f=fract(x);return mix(h1(i),h1(i+1.),f*f*(3.-2.*f));}
void main(){
  float v=Q.x*1.5,s=Q.y,px=1./(r*dpr),a=abs(v);
  float end=min(s,len-s)/r;if(end<1.)a=length(vec2(v,1.-end));
  float cv=clamp(v,-1.,1.),ang=asin(cv),u=(s+slide)/(r*1.55)+ang*.62,f=fract(u)-.5,id=floor(u);
  float ridge=cos(f*3.1416),edge=.955+.045*ridge;
  float body=1.-smoothstep(edge-px,edge+px,a);
  vec2 T=vec2(N.y,-N.x);
  vec3 n=normalize(vec3(N*cv+T*sin(f*3.1416)*.62,sqrt(max(0.,1.-cv*cv))*.9+.12));
  vec3 L=normalize(vec3(-.42,-.72,.62)),H=normalize(L+vec3(0.,0.,1.));
  float fib=ns(f*22.+id*7.3+ang*3.)*.5+ns(f*47.+id*3.1)*.5;
  float d=max(0.,dot(n,L)),groove=smoothstep(.02,.62,ridge),along=dot(n,H);
  float yy=top-gl_FragCoord.y/dpr;
  vec3 silk=mix(was,now,smoothstep(dye-.05,dye,1.-Q.z+0.)),base=mix(silk,vec3(.985,.965,.93),smoothstep(-.5,.5,yy-flood));
  float lum=dot(base,vec3(.3,.6,.1));
  float sh=(.52+.95*d)*mix(.68,1.,groove)*(.86+.24*fib),vivid=smoothstep(.76,.9,max(base.r,max(base.g,base.b)))*step(lum,.86);
  vec3 c=mix(base*sh,pow(base,vec3(1.+1.1*max(0.,1.-sh)))*mix(sh,1.,.62),vivid);
  c+=mix(base,vec3(1.),.55)*(pow(max(0.,along),18.)*.62*(.55+.7*fib)*groove)*mix(1.,.25,lum);
  float fr=.16*pow(1.-smoothstep(.9,1.5,a),2.);
  gl_FragColor=vec4(c,1.)*body+vec4(0.,0.,0.,fr)*(1.-body);
}`
const NVS = `attribute vec2 c;uniform vec2 size,at,dir;uniform vec2 box;uniform vec2 shift;varying vec2 P;
void main(){P=vec2(mix(-16.,box.x+16.,c.x*.5+.5),c.y*box.y);vec2 w=at+shift+dir*P.x+vec2(-dir.y,dir.x)*P.y;w=w/size*2.-1.;gl_Position=vec4(w.x,-w.y,0.,1.);}`
const NEEDLE = `precision highp float;varying vec2 P;uniform vec2 dir;uniform vec2 box;uniform float dpr;uniform float r;uniform float shade;
float seg(vec2 p,float a,float b){p.x-=clamp(p.x,a,b);return length(p);}
void main(){float L=box.x,x=P.x/L;
  float w=r*.62*(1.-smoothstep(.45,1.,x)*.94)*mix(1.,1.16,smoothstep(.3,.02,x));
  float d=x>1.?length(P-vec2(L,0.)):x<0.?length(P+vec2(0.,0.))-w:abs(P.y)-w;
  float eye=seg(P,r*.35,r*2.1)-r*.24;
  if(shade>0.){float g=1.-smoothstep(-2.,9.,d);gl_FragColor=vec4(0.,0.,0.,shade*g*step(0.,x+.1));return;}
  float a=(1.-smoothstep(-.5,.5,d*dpr))*smoothstep(-.5,.5,eye*dpr);
  float v=clamp(P.y/max(w,.3),-1.,1.);vec2 n2=vec2(-dir.y,dir.x)*v;float z=sqrt(1.-v*v),l=dot(vec3(n2,z),normalize(vec3(-.42,-.72,.62)));
  float m=.2+.5*max(0.,l)+.75*pow(max(0.,l),14.)+.3*smoothstep(.55,1.,-l+.35);
  vec3 steel=vec3(.86,.88,.92)*m,gold=vec3(1.,.74,.32)*(m*1.02+.05);
  vec3 c=mix(gold,steel,smoothstep(.2,.24,x));c*=mix(.55,1.,smoothstep(0.,1.6,eye));
  gl_FragColor=vec4(c,1.)*a;}`

export type Look = { size: [number, number]; r: number; len: number; flood: number; dye: number; was: number[]; now: number[]; slide: number; needle: number; tip: { x: number; y: number; dx: number; dy: number } }
export function renderer(canvas: HTMLCanvasElement, max: number) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' }); if (!gl) return null
  const mm = gl.getExtension('EXT_blend_minmax'); if (!mm) return null
  const prog = (v: string, f: string) => {
    const p = gl.createProgram()!; for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(p, s) }
    gl.linkProgram(p); const seen = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n: string) => { if (!seen.has(n)) seen.set(n, gl.getUniformLocation(p, n)); return seen.get(n)! }, a: (n: string) => gl.getAttribLocation(p, n) }
  }
  const shadow = prog(VS, SHADOW), silk = prog(VS, SILK), needle = prog(NVS, NEEDLE)
  const data = new Float32Array(max * 2 * 7), ribbon = gl.createBuffer()!, quad = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, ribbon); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  let dpr = 1
  const strip = (g: ReturnType<typeof prog>, n: number) => { gl.useProgram(g.p); gl.bindBuffer(gl.ARRAY_BUFFER, ribbon); let o = 0; for (const [k, c] of [['p', 2], ['n', 2], ['q', 3]] as const) { const l = g.a(k); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 28, o) } o += c * 4 } return () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2) }
  return {
    data,
    resize(w: number, h: number) { dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height) },
    draw(n: number, k: Look) {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST)
      gl.bindBuffer(gl.ARRAY_BUFFER, ribbon); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * 14))
      gl.blendEquation(mm.MAX_EXT); gl.blendFunc(gl.ONE, gl.ONE)
      let go = strip(shadow, n); gl.uniform2f(shadow.u('size'), ...k.size); gl.uniform1f(shadow.u('half_'), k.r * 3); gl.uniform2f(shadow.u('shift'), k.r * 0.35, k.r * 1.5); gl.uniform1f(shadow.u('k'), 1); gl.uniform1f(shadow.u('len'), k.len); go()
      const pin = (shade: number) => {
        gl.useProgram(needle.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); const l = needle.a('c'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0)
        gl.uniform2f(needle.u('size'), ...k.size); gl.uniform2f(needle.u('at'), k.tip.x, k.tip.y); gl.uniform2f(needle.u('dir'), k.tip.dx, k.tip.dy); gl.uniform2f(needle.u('box'), k.needle, 16); gl.uniform1f(needle.u('dpr'), dpr); gl.uniform1f(needle.u('r'), k.r); gl.uniform1f(needle.u('shade'), shade); gl.uniform2f(needle.u('shift'), shade ? k.r * 0.35 : 0, shade ? k.r * 1.3 : 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      pin(0.15)
      gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      go = strip(silk, n); gl.uniform2f(silk.u('size'), ...k.size); gl.uniform1f(silk.u('half_'), k.r * 1.5); gl.uniform2f(silk.u('shift'), 0, 0); gl.uniform1f(silk.u('r'), k.r); gl.uniform1f(silk.u('len'), k.len); gl.uniform1f(silk.u('dpr'), dpr); gl.uniform1f(silk.u('top'), k.size[1]); gl.uniform1f(silk.u('flood'), k.flood); gl.uniform1f(silk.u('dye'), k.dye); gl.uniform1f(silk.u('slide'), k.slide); gl.uniform3fv(silk.u('was'), k.was); gl.uniform3fv(silk.u('now'), k.now); go()
      pin(0)
    },
  }
}
