import { clamp, ease, type Kind, type State } from '../types'
import { noise, rub, tone } from '../sound'
const W = 186, H = 60, TIME = 1.45
/** Grows ice the way it really grows: needles that branch at sixty degrees until they meet, then the gaps fill in. */
export function grow(cx: number, cy: number, seed: number, out: Float32Array) {
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, n = W * H, T = new Float32Array(n).fill(1e6), R = new Float32Array(n), A = new Float32Array(n), S = Math.PI / 3
  type Tip = { x: number; y: number; a: number; left: number; gen: number; gap: number; age: number }
  let tips: Tip[] = []; const a0 = rnd() * S; for (let k = 0; k < 6; k++) tips.push({ x: cx, y: cy, a: a0 + k * S, left: 210, gen: 0, gap: 7, age: 0 })
  for (let t = 0; t < 230 && tips.length; t++) {
    const more: Tip[] = []
    tips = tips.filter((o) => {
      o.a += (rnd() - .5) * (o.gen ? .03 : .05); o.x += Math.cos(o.a); o.y += Math.sin(o.a); o.age++; const x = Math.round(o.x), y = Math.round(o.y); if (x < 0 || y < 0 || x >= W || y >= H || o.left-- <= 0) return false
      const c = y * W + x; if (T[c] < t - 3 && o.age > 2) return false; if (t < T[c]) { T[c] = t; A[c] = o.a } R[c] = Math.max(R[c], 1 - o.gen * .24)
      if (o.gen < 3 && --o.gap <= 0) { o.gap = 7 - o.gen + Math.floor(rnd() * 5); for (const q of [-1, 1]) if (rnd() > .12) more.push({ x: o.x, y: o.y, a: o.a + q * S, left: o.gen === 0 ? 14 + rnd() * 40 : 4 + rnd() * 11, gen: o.gen + 1, gap: 3, age: 0 }) }
      return true
    }); tips.push(...more); if (tips.length > 900) tips.length = 900
  }
  const near = (c: number, d: number, w: number) => { if (T[d] + w < T[c]) { T[c] = T[d] + w; A[c] = A[d] } }
  for (let k = 0; k < 3; k++) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x; if (x) near(c, c - 1, 5); if (y) { near(c, c - W, 5); if (x) near(c, c - W - 1, 7); if (x < W - 1) near(c, c - W + 1, 7) } } for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const c = y * W + x; if (x < W - 1) near(c, c + 1, 5); if (y < H - 1) { near(c, c + W, 5); if (x < W - 1) near(c, c + W + 1, 7); if (x) near(c, c + W - 1, 7) } } }
  let top = 1; for (const v of T) top = Math.max(top, v); for (let i = 0; i < n; i++) { out[i * 4] = T[i] / top; out[i * 4 + 1] = R[i]; out[i * 4 + 2] = Math.cos(A[i] * 2); out[i * 4 + 3] = Math.sin(A[i] * 2) }
}
/** Freezing a bank card. Frost branches out from your finger; pressing again thaws it back the same way. */
export const frost: Kind = {
  id: 'frost', label: 'Freeze card', mid: 'Freezing', done: 'Frozen', grid: [W, H],
  make() {
    let t = 0, mode = 0, word = 0, seed = 11, wet = 0, made = false, crack = 0, flip = 0
    const begin = (s: State) => {
      if (mode === 1) return; if (s.calm) { s.set(!s.on); return }
      if (s.on) { mode = -1; wet = 1; crack = 1; s.set(false); for (let i = 0; i < 4; i++) noise(5200 - i * 700, 6, .05, .16, i * .035); tone(1700, 900, .12, .05); return }
      seed += 97; grow(clamp((s.x + 124) / 248) * (W - 1), clamp((s.y + 40) / 80) * (H - 1), seed, s.field); made = true; mode = 1; t = 0; s.tell('Freezing'); tone(1500, 2300, .4, .03); noise(6500, 1, .5, .05)
    }
    return {
      down() { tone(330, 230, .06, .12, 0, 'triangle') },
      up(s, i) { if (i) begin(s) }, key: begin,
      step(s, dt) {
        if (!made) { grow(W / 2, H / 2, seed, s.field); made = true }
        if (s.calm) { mode = 0; t = s.on ? 1.12 : 0; word = wet = crack = 0; flip = s.on ? 1 : 0 }
        if (mode === 1) { t += dt / TIME * (.55 + t * .75); rub(() => { noise(4200 + Math.random() * 4200, 9, .025, .11); tone(2400 + Math.random() * 2200, 2200, .04, .018) }, 38); if (t >= 1.12) { t = 1.12; mode = 0; tone(1976, 1976, .5, .045); tone(2637, 2637, .7, .035, .06); s.set(true, 0, 0) } }
        else if (mode === -1) { t = Math.max(0, t - dt * (.55 + (1.12 - t) * 1.7)); rub(() => tone(700 + Math.random() * 500, 1200, .05, .03), 90); if (!t) mode = 0 }
        word = s.calm ? 0 : ease(word, mode === 1 ? 1 : 0, 14, dt); if (word < .004) word = 0; wet = ease(wet, 0, 2.4, dt); if (wet < .01) wet = 0; crack = ease(crack, 0, 6, dt); if (crack < .01) crack = 0
        const a = s.a; a[0] = t; a[1] = word; a[2] = wet; a[3] = crack; if (!s.calm) { flip = ease(flip, s.on ? 1 : 0, 13, dt); if (Math.abs(flip - (s.on ? 1 : 0)) < .004) flip = s.on ? 1 : 0 } a[4] = flip; return mode !== 0 || (flip > 0 && flip < 1) || word > 0 || wet > 0 || crack > 0
      },
    }
  },
  frag: `
void main(){vec2 p=at();p.y-=uP.w*1.5;float d=rr(p,B,40.);vec4 sh=shd(p,B,40.,4.,vec3(.03,.07,.20));vec2 g=gr(p,B,40.);
 vec2 jt=(vec2(ns(p*.55),ns(p*.55+31.))-.5)*1.5;vec4 f=fld(p+jt);float t=uA[0];float ice=ss(f.r-.012,f.r+.03,t-.02)*step(.001,t);float body=ss(f.r+.05,f.r+.34,t+.02);
 float e=.9;float r0=f.g;vec2 rg=vec2(fld(p+jt+vec2(e,0)).g-fld(p+jt-vec2(e,0)).g,fld(p+jt+vec2(0,e)).g-fld(p+jt-vec2(0,e)).g);
 // satin plastic of a bank card
 vec3 c=mix(vec3(.18,.36,.98),vec3(.09,.19,.76),ss(-40.,40.,p.y));c+=vec3(.25,.35,.45)*.18*exp(-pow((p.x+p.y*.7+40.)/46.,2.));c+=(hs(floor(p*3.))-.5)*.016;c*=1.+.10*uP.z*exp(-dot(p-uP.xy,p-uP.xy)/2600.);
 // frost: fine white feathers over a cloudy skin, each branch catching light its own way
 vec2 ax=f.ba;float fac=.5+.5*dot(ax,normalize(vec2(.6,-.8)+(uP.xy-p)*.004*uP.z));float grit=ns(p*1.5)*.7+hs(floor(p*2.6))*.3;
 vec3 sk=mix(vec3(.735,.865,.985),vec3(.875,.95,1.),fac*.55+grit*.30);sk+=.13*r0*(.5+fac*.7);float sl=dot(rg,normalize(vec2(-.45,-.9)));sk+=vec3(.13)*sl;sk-=vec3(.13,.08,.02)*max(-sl,0.);sk+=step(.992,hs(floor(p*1.9)+floor(uP.x*.12*uP.z)))*.25*fac;
 float cover=clamp(ice*(.60+.30*r0+.28*body*ss(.4,1.,t)),0.,.96);c=mix(c,sk,cover);
 float edge=ss(.055,.0,abs(f.r-t+.03))*step(.001,t)*step(t,1.05);c+=vec3(.75,.9,1.)*edge*.34*(.35+r0);
 // the word is white on plastic and deep blue on ice
 float wd=uA[1],fr=uA[4],wa=ss(.4,0.,wd)*ss(.45,0.,fr),wb=ss(.5,1.,wd),wc=ss(.4,0.,wd)*ss(.55,1.,fr);vec3 l0=lab3(p),l1=lab3(p-vec2(0,1.2));float ink=dot(l0,vec3(wa,wc,wb)),hi=dot(l1,vec3(wa,wc,wb)),ic=ss(.25,.55,cover);c=mix(c,vec3(1.),hi*.7*ic);c=mix(c,mix(vec3(1.),vec3(.05,.14,.42),ic),clamp(ink,0.,1.));
 // thaw: a fracture, then a wet shine
 if(uA[3]>.01){vec2 k=p/21.+ns(p*.05)*.6,ip=floor(k),fp=fract(k);float a1=9.,a2=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 v=vec2(i,j);vec2 h=v+vec2(hs(ip+v),hs(ip+v+7.))-fp;float q=length(h);if(q<a1){a2=a1;a1=q;}else a2=min(a2,q);}c+=vec3(.9,.97,1.)*ss(.07,.0,a2-a1)*uA[3]*.5;}
 float wt=uA[2]*(1.-ice)*ss(.42,.75,fb(p*.07+3.));c+=vec3(.6,.75,1.)*wt*.12;
 c*=1.-.20*ss(-2.,0.,d);float x=clamp(1.+d/16.,0.,1.);vec3 n=normalize(vec3(g*pow(x,2.4)*.95+rg*.22*ice,sqrt(max(.05,1.-pow(x,4.6)*.9))));c+=box(rf(n))*mix(.34,.26,cover);c+=vec3(.5,.7,1.)*.22*ss(-4.,-1.,d)*ss(.5,-1.2,d)*ss(4.,40.,p.y);
 O=ov(pm(c,cov(d)),sh);}`,
}
