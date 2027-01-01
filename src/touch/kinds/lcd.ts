import { clamp, ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
const W = 155, H = 50, FLOOR = 38, FROM = 24, FLAG = 126, TIME = 1.5
const MAN = {
  a: ['....xxx..', '....xxx..', '....xxx..', '..xxxx...', '.x.xxxxx.', '.x.xx....', '...xxx...', '..xx.xx..', '.xx...x..', '.x....xx.'],
  b: ['....xxx..', '....xxx..', '....xxx..', '...xxx...', '..xxxxx..', '...xxx...', '...xxx...', '...xxx...', '..xx.x...', '.....xx..'],
  stand: ['...xxx...', '...xxx...', '...xxx...', '..xxxxx..', '.x.xxx.x.', '.x.xxx.x.', '...xxx...', '...x.x...', '...x.x...', '...x.xx..'],
  cheer: ['.x.xxx.x.', '.x.xxx.x.', '.x.xxx.x.', '..xxxxx..', '...xxx...', '...xxx...', '...xxx...', '..xx.xx..', '..x...x..', '.xx...xx.'],
}
/** An old liquid crystal screen. The runner is the progress bar: the line behind them is what has been saved. */
export const lcd: Kind = {
  id: 'lcd', label: 'Save', mid: 'Saving', done: 'Saved', back: 2400, grid: [W, H], size: 23,
  make() {
    let run = -1, x = FROM, raise = 0, word = 0, end = 0, at = 0, foot = 0, burst = -1; const want = new Float32Array(W * H)
    const begin = (s: State) => {
      if (run >= 0) return; if (s.on) { s.set(false); return } if (s.calm) { s.set(true); return }
      run = 0; foot = 0; s.tell('Saving'); tone(440, 660, .07, .07, 0, 'square')
    }
    return {
      down() { tone(210, 150, .05, .14, 0, 'triangle') },
      up(s, i) { if (i) begin(s) }, key: begin,
      changed(s) { burst = s.on && !s.calm ? 0 : -1 },
      step(s, dt) {
        if (s.calm) { run = -1; burst = -1; x = s.on ? FLAG - 5 : FROM; raise = end = s.on ? 1 : 0; word = 0 }
        if (run >= 0) {
          run += dt; const u = clamp(run / TIME); x = FROM + (FLAG - 5 - FROM) * (u < .12 ? u * u / .24 : (u - .06) / .94); at += dt * 13; const n = Math.floor(at)
          if (n !== foot) { foot = n; tone(n & 1 ? 262 : 330, n & 1 ? 262 : 330, .035, .035, 0, 'square') }
          if (u >= 1) { run = -1; s.set(true, 0, 0); for (const [i, f] of [659, 880, 1319].entries()) tone(f, f, .12, .08, i * .08, 'square'); noise(3000, 2, .04, .05) }
        } else if (!s.on) x = FROM
        if (burst >= 0) { burst += dt; if (burst > .5) burst = -1 }
        if (!s.calm) { raise = s.on ? ease(raise, 1, 11, dt) : 0; word = ease(word, run >= 0 ? 1 : 0, 18, dt); end = ease(end, s.on ? 1 : 0, 18, dt) }
        want.fill(0); const put = (a: number, b: number) => { a = Math.round(a); b = Math.round(b); if (a >= 0 && b >= 0 && a < W && b < H) want[b * W + a] = 1 }, pic = (r: string[], a: number, b: number) => r.forEach((q, j) => { for (let i = 0; i < q.length; i++) if (q[i] === 'x') put(a + i, b + j) })
        // a dotted line for what is left, a solid one for what is done
        for (let i = 14; i < W - 14; i++) if ((i <= x && (run >= 0 || s.on)) || s.on) { put(i, FLOOR); put(i, FLOOR + 1) } else if (i % 4 === 0) put(i, FLOOR)
        const hop = burst >= 0 ? Math.sin(clamp(burst / .34) * Math.PI) * 7 : 0, moving = run >= 0
        pic(moving ? (Math.floor(at) & 1 ? MAN.b : MAN.a) : hop > 1 ? MAN.cheer : MAN.stand, x - 4, FLOOR - 10 - hop)
        for (let y = FLOOR - 19; y < FLOOR; y++) put(FLAG + 3, y); const top = FLOOR - 8 - 11 * raise; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) if (i + Math.abs(j - 3) < 9) put(FLAG + 4 + i, top + j)
        if (burst >= 0) for (let i = 0; i < 7; i++) { const a = -Math.PI * (i + .5) / 7, r = 8 + burst * 22; if (burst < .3 || i & 1) put(FLAG + 6 + Math.cos(a) * r, FLOOR - 16 + Math.sin(a) * r * .8) }
        // liquid crystal takes a moment to turn
        let busy = false; for (let i = 0; i < want.length; i++) { const k = i * 4, v = s.field[k], d = want[i] - v; if (d) { const n = s.calm || Math.abs(d) < .01 ? want[i] : v + d * (1 - Math.exp(-(d > 0 ? 48 : 30) * dt)); s.field[k] = n; if (n !== want[i]) busy = true } }
        s.a[0] = word; s.a[1] = end; return run >= 0 || burst >= 0 || busy || Math.abs(end - (s.on ? 1 : 0)) > .004 || word > .004 || (s.on && raise < .996)
      },
    }
  },
  frag: `
const vec2 G=vec2(155.,50.);
float px(vec2 p){vec2 u=(p/(2.*B)+.5)*G-.5,i=floor(u),f=u-i;f=clamp((f-.5)*uD*1.45+.5,0.,1.);return texture(F,(i+f+.5)/G).r;}
float word(vec2 p,float l){p.y+=9.;float M=uA[0]*(1.-uA[1]),D=uA[1],S=(1.-uA[0])*(1.-uA[1]);vec3 a=textureLod(L,p/(2.*B)+.5,l).rgb;return clamp(a.r*ss(.25,1.,S)+a.b*ss(.25,1.,M)+a.g*ss(.25,1.,D),0.,1.);}
void main(){vec2 p=at();p.y-=uP.w*1.5;float d=rr(p,B,40.);vec4 sh=shd(p,B,40.,4.,vec3(.08,.09,.07));
 vec2 g=gr(p,B,40.);float w=clamp(-d/6.,0.,1.);vec3 c=mix(vec3(.955,.955,.94),vec3(.83,.83,.81),ss(-40.,40.,p.y));c+=(1.-w)*(-g.y*.10);c*=1.-.12*ss(-1.6,0.,d);
 float di=rr(p,B-6.,34.);vec3 s=mix(vec3(.775,.835,.700),vec3(.690,.760,.610),ss(-34.,34.,p.y));s+=.035*exp(-dot(p-vec2(-50.,-30.),p-vec2(-50.,-30.))/5200.);s+=(hs(floor(p*4.))-.5)*.012;
 vec2 cell=abs(fract((p/(2.*B)+.5)*G)-.5);float gap=ss(.36,.5,max(cell.x,cell.y));
 // the lit crystals float just above the backing, so they drop a soft shadow on it
 vec2 o=vec2(1.3,2.4);float sd=0.;for(int i=0;i<4;i++){float a=float(i)*1.571+.6;sd+=texture(F,(p-o+1.3*vec2(cos(a),sin(a)))/(2.*B)+.5).r;}sd=max(sd*.25,word(p-o,2.2));s*=1.-.17*sd;
 vec3 ink=vec3(.115,.150,.105);float v=px(p);s=mix(s,ink,v*(.93-.20*gap));s=mix(s,ink,word(p,0.)*.95);s*=1.-.025*gap*(1.-v);
 s*=1.-.42*ss(-5.,0.,di)*ss(30.,-34.,p.y)-.12*ss(-3.,0.,di);s+=vec3(1.)*.10*ss(6.,-6.,p.y+16.-p.x*.10)*ss(0.,-4.,di);
 c*=1.-.10*ss(2.,0.,di);c+=.35*ss(1.6,.3,di)*step(0.,di)*ss(-6.,34.,p.y);c=mix(c,s,cov(di));O=ov(pm(c,cov(d)),sh);}`,
}
