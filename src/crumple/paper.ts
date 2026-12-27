/** A sheet of paper drawn with WebGL: flat it is a button, held it is a ball. All sizes in px, y down, 0,0 in the middle. */
export const W = 236, H = 60, BALL = 19, CW = 300, CH = 260
export type Pose = { crumple: number; crease: number; fill: number; x: number; y: number; spin: number; squeeze: number; press: [number, number]; ball: number }
const VERT = `#version 300 es
layout(location=0) in vec2 at; layout(location=1) in vec3 ball; layout(location=2) in vec3 rnd;
uniform float uP,uSpin,uSq,uBall; uniform vec2 uC,uPress; out vec2 vAt; out vec3 vPos,vSoft; out float vK;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);} mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);} mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
void main(){
  float edge=abs(at.x)/${W / 2}.;
  float k=smoothstep(0.,1.,clamp(uP*1.62-(1.-edge)*.34-.22+rnd.y*.09,0.,1.)); // the ends come in first
  float near=exp(-dot(at-uPress,at-uPress)/2600.);
  float a=smoothstep(0.,.34,uP)*(.45+near)+uP*.7; // it buckles where it is held
  vec3 f=vec3(at.x*(1.-.42*uP*uP-.2*uP),at.y*(1.-.16*uP),0.);
  f+=vec3(rnd.x*5.,rnd.y*5.,rnd.z*15.)*a; f.z+=near*-8.*smoothstep(0.,.2,uP)+edge*edge*-26.*uP;
  vec3 bd=normalize(ball+vec3(rnd.z,rnd.x,rnd.y)*.34); vec3 b=rx(.75)*rz(.35)*bd*uBall*(1.+rnd.y*.17+rnd.x*.1+uSq*.1*rnd.x); // poles tipped out of sight b.xy*=1.-uSq*.05;
  mat3 turn=rz(uSpin)*ry(uSpin*.6*k)*rx(uSpin*.45*k); vec3 q=turn*mix(f,b,k); vec3 so=turn*mix(vec3(0,0,1),rx(.75)*rz(.35)*bd,k); vSoft=vec3(so.x,-so.y,so.z);
  vPos=vec3(q.x,-q.y,q.z); vAt=at; vK=k; float s=1./(1.-q.z/900.);
  vec2 o=(q.xy*s+uC)/vec2(${CW / 2}.,${CH / 2}.); gl_Position=vec4(o.x,-o.y,-q.z/200.,1.);
}`
const FRAG = `#version 300 es
precision highp float; in vec2 vAt; in vec3 vPos,vSoft; in float vK; uniform sampler2D uInk; uniform vec3 uPaper; uniform float uP,uCrease,uFill,uBall; out vec4 o;
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
vec3 facet(vec2 p){vec2 i=floor(p),f=fract(p);float d1=9.,d2=9.;vec2 id=vec2(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=h2(i+g),r=g+c-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;id=i+g;}else if(d<d2)d2=d;}return vec3(h2(id+7.)*2.-1.,sqrt(d2)-sqrt(d1));}
void main(){
  float rad=mix(${H / 2}.,3.,smoothstep(.12,.75,uP)); vec2 q=abs(vAt)-vec2(${W / 2}.,${H / 2}.)+rad; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;
  float w=fwidth(d),alpha=clamp(.5-d/w,0.,1.); if(alpha<.01)discard;
  vec3 g=normalize(cross(dFdx(vPos),dFdy(vPos))); g*=sign(g.z); bool back=!gl_FrontFacing;
  vec3 c1=facet(vAt/19.+3.),c2=facet(vAt/8.+11.);
  float cr=max(uCrease,smoothstep(0.,.4,uP))*(1.+vK*.7); vec2 tilt=(c1.xy*.2+c2.xy*.09)*cr;
  vec3 soft=normalize(vSoft); soft*=sign(soft.z+.001); vec3 n=normalize(mix(soft,g,.62)+vec3(tilt,0.));
  vec3 L=normalize(vec3(-.42,.66,.7)); float flat0=L.z,dl=max(dot(n,L),0.);
  float shade=mix(1.,.5+.5*pow(dl/flat0,1.15),clamp(cr*1.4+uP,0.,1.));
  float ridge=(1.-smoothstep(0.,.07,c1.z))*.5+(1.-smoothstep(0.,.09,c2.z))*.18;
  shade+=ridge*cr*(dl>.62?.13:-.1);
  float ao=mix(1.,smoothstep(-uBall*1.1,uBall*.75,vPos.z)*.55+.45,vK); shade*=ao*mix(1.,.86+.14*smoothstep(-uBall,uBall,vPos.y),vK);
  vec3 col=uPaper; if(back)col=mix(col,vec3(1),.32);
  float grain=(h2(floor(vAt*2.)).x-.5)*.018; col+=grain;
  float ink=back?0.:texture(uInk,vAt/vec2(${W}.,${H}.)+.5,-.8).a; col=mix(col,vec3(.09,.085,.07),ink*.94);
  col*=mix(1.,.8,step(vAt.x/${W}.+.5,uFill)*step(.001,uFill));
  float sh=clamp(shade,0.,1.); col*=mix(vec3(.62,.4,.2),vec3(1),smoothstep(.12,1.,sh)); col+=max(shade-1.,0.)*vec3(1.,.95,.8)*.55; // shade goes amber, never black
  float rim=smoothstep(-1.6,-.2,d)*(1.-smoothstep(.0,.3,uP)); col+=rim*.16*step(vAt.y,-8.)-rim*.1*step(8.,vAt.y);
  o=vec4(col*alpha,alpha);
}`
export function createPaper(canvas: HTMLCanvasElement, label: string, color: [number, number, number]) {
  const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: true })
  if (!gl) return null
  const dpr = Math.min(6, Math.max(2, devicePixelRatio)); canvas.width = CW * dpr; canvas.height = CH * dpr
  const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x }
  const p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null
  gl.useProgram(p)
  // an uneven grid, so the folds do not line up
  let seed = 5; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  const broad = Array.from({ length: 13 * 5 * 3 }, r), big = (u: number, w: number, c: number) => { const x = u * 11.99, y = w * 3.99, i = x | 0, j = y | 0, a = x - i, b = y - j, g = (m: number, n: number) => broad[(n * 13 + m) * 3 + c]; return a + b < 1 ? g(i, j) + (g(i + 1, j) - g(i, j)) * a + (g(i, j + 1) - g(i, j)) * b : g(i + 1, j + 1) + (g(i, j + 1) - g(i + 1, j + 1)) * (1 - a) + (g(i + 1, j) - g(i + 1, j + 1)) * (1 - b) }
  const nx = 36, ny = 12, v: number[] = [], idx: number[] = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const inx = i > 0 && i < nx, iny = j > 0 && j < ny, x = (i / nx - 0.5) * W + (inx ? r() * 1.8 : 0), y = (j / ny - 0.5) * H + (iny ? r() * 1.4 : 0), lon = (x / W) * Math.PI * 2.24, lat = (y / H) * Math.PI
    v.push(x, y, Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat), ...[0, 1, 2].map((c) => big(i / nx, j / ny, c) * 0.86 + r() * 0.2))
    if (i < nx && j < ny) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(...(r() > 0 ? [a, b, a + 1, a + 1, b, b + 1] : [a, b, b + 1, a, b + 1, a + 1])) }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  ([[0, 2, 0], [1, 3, 8], [2, 3, 20]] as const).forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o) })
  const ink = document.createElement('canvas'), write = () => {
    const s = 8, c = ink.getContext('2d')!; ink.width = W * s; ink.height = H * s; c.scale(s, s)
    c.font = `600 18px 'Mona Sans Variable', system-ui, sans-serif`; c.letterSpacing = '-0.2px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2 + 17, H / 2 + 1)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink); gl.generateMipmap(gl.TEXTURE_2D)
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); write()
  const U = Object.fromEntries(['uP', 'uSpin', 'uSq', 'uC', 'uPress', 'uPaper', 'uCrease', 'uFill', 'uBall'].map((n) => [n, gl.getUniformLocation(p, n)]))
  gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform3fv(U.uPaper, color)
  return {
    write,
    draw(q: Pose | null) {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!q) return
      gl.uniform1f(U.uP, q.crumple); gl.uniform1f(U.uSpin, q.spin); gl.uniform1f(U.uSq, q.squeeze); gl.uniform2f(U.uC, q.x, q.y); gl.uniform2fv(U.uPress, q.press); gl.uniform1f(U.uCrease, q.crease); gl.uniform1f(U.uFill, q.fill); gl.uniform1f(U.uBall, q.ball)
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0)
    },
    close() { gl.getExtension('WEBGL_lose_context') },
  }
}
