/** The Earth on paper: pale land, paler India, and a quiet sea with depth lines along every shore. */
const V = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
const F = `#version 300 es
precision highp float;uniform vec3 uS,uE,uN,uC;uniform vec2 uW;uniform float uD;uniform sampler2D uWorld,uNear;out vec4 o;
/** Degrees inland, below zero at sea, and whether this is India. Two pictures hold it: the whole world, and a fine one of South Asia laid over it. */
vec2 shore(vec3 P,float deg){vec2 g=vec2(atan(P.x,P.z),asin(clamp(P.y,-1.,1.)))*57.29578;float c=(textureLod(uWorld,vec2(g.x/360.+.5,.5-g.y/180.),log2(max(1.,deg*5.7))).r-.5)*6.,home=0.;
 vec2 b=vec2(g.x-60.,42.-g.y)/40.,e=smoothstep(vec2(0.),vec2(.04),b)*smoothstep(vec2(1.),vec2(.96),b);float k=e.x*e.y;
 if(k>0.){vec2 t=(textureLod(uNear,b,log2(max(1.,deg*51.2))).rg-.5)*.6;c=mix(c,t.r+sign(t.r)*max(0.,abs(c)-.3),k);home=smoothstep(-.02,.02,t.g)*k;}return vec2(c,home);}
void main(){
 vec2 px=vec2(gl_FragCoord.x/uD,uW.y-gl_FragCoord.y/uD),q=vec2(px.x-uS.x,uS.y-px.y)/uS.z;float r2=dot(q,q),r=sqrt(r2),edge=clamp((1.-r)*uS.z*uD+.5,0.,1.);
 if(edge<=0.){float g=.10*exp(-(length(q-vec2(0.,-.035))-1.)*15.);if(g<.004)discard;o=vec4(vec3(.30,.36,.40)*g,g);return;}
 float z=sqrt(max(0.,1.-r2));vec3 P=normalize(uE*q.x+uN*q.y+uC*z);float one=1./(uS.z*uD),w=one/max(z,.2),deg=one*57.29578,near=smoothstep(900.,2400.,uS.z);
 vec2 s=shore(P,deg);float line=deg/max(z,.35),land=smoothstep(-.8,.8,s.x/line);
 vec3 sea=mix(vec3(.898,.925,.936),vec3(.852,.889,.906),smoothstep(0.,2.6,-s.x));
 // Depth lines, a little further apart each time, only once the shore is close.
 float d=-s.x;for(int i=0;i<4;i++){float at=.16+float(i)*(.17+.05*float(i));sea=mix(sea,vec3(.955,.970,.975),(1.-smoothstep(.5,1.4,abs(d-at)/line))*near*(.75-.16*float(i)));}
 vec2 g=vec2(atan(P.x,P.z),asin(clamp(P.y,-1.,1.)))*5.729578;vec2 l=abs(fract(g+.5)-.5)/vec2(w*5.73/max(.15,sqrt(1.-P.y*P.y)),w*5.73);float grid=max(1.-smoothstep(.4,1.3,l.x),1.-smoothstep(.4,1.3,l.y))*step(abs(P.y),.985);
 sea=mix(sea,vec3(.94,.957,.963),grid*.8);
 vec3 soil=mix(vec3(.936,.937,.926),vec3(.980,.978,.966),s.y);soil=mix(soil,vec3(.99),smoothstep(.92,.97,abs(P.y))*.8);soil=mix(soil,soil*.972,grid*.8);
 vec3 c=mix(sea,soil,land);c=mix(c,vec3(.675,.716,.735),(1.-smoothstep(.35,1.25,abs(s.x)/line))*.85);
 c*=1.-.13*pow(1.-z,2.2);c+=.035*smoothstep(.5,1.,dot(normalize(vec3(q,z)),normalize(vec3(-.45,.6,.66))))*(1.-near);o=vec4(c*edge,edge);}`

export class Ground {
  private gl; private p!: WebGLProgram; private at = new Map<string, WebGLUniformLocation | null>(); ok = false; private left = 2
  constructor(private canvas: HTMLCanvasElement, private ready: () => void) {
    const gl = (this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })); if (!gl || gl.isContextLost()) return
    const p = (this.p = gl.createProgram()!); for (const [k, src] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]] as const) { const s = gl.createShader(k)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(String(gl.getShaderInfoLog(s))); gl.attachShader(p, s) } gl.linkProgram(p); gl.useProgram(p)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); this.chart('world', 0); this.chart('india', 1); gl.uniform1i(this.u('uWorld'), 0); gl.uniform1i(this.u('uNear'), 1)
  }
  private u(n: string) { if (!this.at.has(n)) this.at.set(n, this.gl!.getUniformLocation(this.p, n)); return this.at.get(n)! }
  /** A picture that holds distances, read as numbers, so it must not be touched on the way in. */
  private chart(n: string, k: number) { const i = new Image(); i.onload = () => { const gl = this.gl!; if (gl.isContextLost()) return; gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, k ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (!--this.left) { this.ok = true; this.ready() } }; i.src = `/payload/${n}.webp` }
  draw(W: number, H: number, D: number, x: number, y: number, r: number, e: number[], n: number[], c: number[]) { const gl = this.gl; if (!gl || !this.ok) return; gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(this.u('uS'), x, y, r); gl.uniform2f(this.u('uW'), W, H); gl.uniform1f(this.u('uD'), D); gl.uniform3fv(this.u('uE'), e); gl.uniform3fv(this.u('uN'), n); gl.uniform3fv(this.u('uC'), c); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  /** Gives the graphics memory back, but only once the canvas has really left the page. */
  stop() { setTimeout(() => { if (!this.canvas.isConnected) this.gl?.getExtension('WEBGL_lose_context')?.loseContext() }) }
}
