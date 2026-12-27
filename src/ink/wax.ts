// One blob of sealing wax, lit per pixel. Everything is a height field; the stamp and monogram press into it.
const frag = `precision highp float;
varying vec2 v; uniform sampler2D mark; uniform float grow, press, heat, crack; uniform vec2 light;
float edge(float a){ return .74 + .035*sin(a*3.+1.1) + .026*sin(a*5.+2.7) + .014*sin(a*8.+.4); }
float inside(vec2 p){ return edge(atan(p.y,p.x))*grow - length(p); }
float high(vec2 p){
  float d = inside(p), r = length(p);
  float e = clamp(d/.24, 0., 1.), h = .2*sqrt(1.-(1.-e)*(1.-e));
  float dish = 1.-smoothstep(.485,.535,r);
  h = mix(h, mix(h + .035*exp(-pow((r-.57)/.05,2.)), .115, dish), press);
  h += texture2D(mark, p*vec2(.5,-.5)/.52*.5*2. + .5).r * .05 * press * dish;
  return h;
}
void main(){
  vec2 p = v; float j = .05*sin(v.y*9.) + .025*sin(v.y*23.+1.), side = v.x > j ? 1. : -1.;
  p.x -= side*crack*.09; p.y += side*crack*.03;
  if (crack > .001 && (p.x - j)*side < 0.) { gl_FragColor = vec4(0.); return; }
  float d = inside(p);
  float a = smoothstep(0., .018, d) * step(.02, grow);
  float sh = smoothstep(-.17, .06, inside(p - vec2(.02,-.06))) * .5 * smoothstep(.0,.3,grow);
  if (d < -.01) { gl_FragColor = vec4(0.,0.,0.,sh*.55); return; }
  float s = .008;
  vec3 n = normalize(vec3(high(p-vec2(s,0.))-high(p+vec2(s,0.)), high(p-vec2(0.,s))-high(p+vec2(0.,s)), s*1.5));
  vec3 L = normalize(vec3(light, 1.15)), H = normalize(L + vec3(0.,0.,1.));
  float dif = max(dot(n,L),0.), nh = max(dot(n,H),0.);
  vec3 cool = vec3(.30,.022,.05), hot = vec3(.50,.022,.05);
  vec3 base = mix(cool, hot, heat);
  float thin = 1.-clamp(d/.16,0.,1.);
  vec3 c = base*(.30 + .95*dif) + base*thin*.35*heat;
  c += mix(vec3(.55,.36,.36)*pow(nh,18.)*.42, vec3(1.,.93,.9)*pow(nh,85.)*1.15, heat);
  c += vec3(.9,.5,.5)*pow(1.-n.z,3.)*(.08+.12*heat);
  c = pow(c, vec3(.86));
  gl_FragColor = vec4(mix(vec3(0.), c, a), max(a, sh*.55*(1.-a))); gl_FragColor.rgb *= 1.;
}`
export type Wax = { grow: number; press: number; heat: number; crack: number; x: number; y: number }

export function makeWax(canvas: HTMLCanvasElement, letter: string) {
  const size = 420; canvas.width = canvas.height = size
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true }); if (!gl) return null
  const part = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s }
  const p = gl.createProgram()!; gl.attachShader(p, part(gl.VERTEX_SHADER, 'attribute vec2 q; varying vec2 v; void main(){ v=q; gl_Position=vec4(q,0.,1.); }')); gl.attachShader(p, part(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(p); gl.useProgram(p)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const q = gl.getAttribLocation(p, 'q'); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0)

  // the die: a letter inside a beaded ring
  const c = document.createElement('canvas'), n = 512, g = c.getContext('2d')!; c.width = c.height = n
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.fillStyle = g.strokeStyle = '#fff'; g.filter = 'blur(2.5px)'
  g.font = `500 ${n * 0.5}px ui-serif, 'Iowan Old Style', Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  const m = g.measureText(letter); g.fillText(letter, n / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, n / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2)
  g.lineWidth = 6; g.beginPath(); g.arc(n / 2, n / 2, n * 0.36, 0, 7); g.stroke()
  for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; g.beginPath(); g.arc(n / 2 + Math.cos(a) * n * 0.415, n / 2 + Math.sin(a) * n * 0.415, 6.5, 0, 7); g.fill() }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const u = (k: string) => gl.getUniformLocation(p, k), at = { grow: u('grow'), press: u('press'), heat: u('heat'), crack: u('crack'), light: u('light') }
  gl.viewport(0, 0, size, size)
  return (w: Wax) => { gl.uniform1f(at.grow, w.grow); gl.uniform1f(at.press, w.press); gl.uniform1f(at.heat, w.heat); gl.uniform1f(at.crack, w.crack); gl.uniform2f(at.light, w.x, w.y); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3) }
}
