import { HX, HY, clamp, type Kind } from '../types'
import { noise, rub, tone } from '../sound'
const N = 124, M = 40
/** Cold glass with breath on it. Wipe it to read the code; drops run down; it slowly mists over again. */
export const fog: Kind = {
  id: 'fog', label: 'Wipe to reveal', done: '4 0 7   9 2 6', grid: [N, M], size: 20, drag: 'none',
  make() {
    const f = new Float32Array(N * M).fill(1), run = Array.from({ length: 5 }, () => ({ x: 0, y: 99, r: 0, v: 0, w: 0 })); let left = 0, clear = -1, cx = 0, cy = 0, sum = 1, bead = 0, note = 1, first = true
    const wipe = (x: number, y: number, r: number, k = 1) => { const gx = (x + HX) / 2, gy = (y + HY) / 2; r /= 2; for (let j = Math.max(0, Math.floor(gy - r * 1.5)); j < Math.min(M, gy + r * 1.5); j++) for (let i = Math.max(0, Math.floor(gx - r * 1.5)); i < Math.min(N, gx + r * 1.5); i++) { const d = Math.hypot(i - gx, j - gy) / r, c = j * N + i; f[c] = Math.min(f[c], 1 - k * clamp((1.25 - d) / .45)) } }
    const drip = (x: number, y: number) => { const o = run[bead++ % 5]; o.x = x; o.y = y; o.r = 2.3 + Math.random() * 1.5; o.v = 0; o.w = .1 + Math.random() * .35 }
    const all = (s: { on: boolean; set(v: boolean, x?: number, y?: number): void; x: number; y: number }) => { if (s.on) return; clear = 0; cx = s.x; cy = s.y; left = 4.2; s.set(true); tone(740, 740, .3, .06); tone(1109, 1109, .45, .05, .08) }
    return {
      move(s, dx, dy) { if (!s.down || s.on) return; const l = Math.hypot(dx, dy), n = Math.ceil(l / 3); for (let q = 0; q <= n; q++) wipe(s.x - dx * q / (n || 1), s.y - dy * q / (n || 1), 14); if (Math.random() < l * .012) drip(s.x + (Math.random() - .5) * 14, s.y + 10); if (l > 1.5) rub(() => tone(1500 + dx * 12 + Math.random() * 120, 1650 + dx * 14, .07, .028, 0, 'triangle'), 55) },
      down(s) { if (!s.on) { wipe(s.x, s.y, 14); noise(1100, 1, .08, .08) } },
      up(s, i) { if (s.on) { left = .01; return } if (i && sum < .74) all(s) }, key(s) { if (s.on) left = .01; else all(s) },
      step(s, dt) {
        let b = first; first = false; if (clear >= 0) { clear += dt * (s.calm ? 3000 : 420); wipe(cx, cy, clear + 8); if (clear > 270) clear = -1; b = true }
        if (left > 0) { left -= dt; b = true; if (left <= 0) { s.set(false, 0, 0); noise(600, .5, .7, .05) } }
        sum = 0; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const c = j * N + i; if (!s.down && !s.on && f[c] < 1) { const e = Math.max(f[Math.max(0, i - 1) + j * N], f[Math.min(N - 1, i + 1) + j * N], f[Math.max(0, j - 1) * N + i], f[Math.min(M - 1, j + 1) * N + i]); f[c] = Math.min(1, f[c] + dt * (s.calm ? 4 : .16 + e * .5)); b = true } sum += f[c] } sum /= N * M
        if (s.down && !s.on && sum < .5) all(s)
        run.forEach((o, k) => { if (o.y < HY + 6 && o.r) { b = true; if ((o.w -= dt) < 0) { o.v += (90 - o.v * 1.4) * dt * (.5 + .5 * Math.sin(o.y * .5 + k)); o.v = Math.max(8, o.v); o.y += o.v * dt; o.x += Math.sin(o.y * .22 + k * 2) * dt * 5; wipe(o.x, o.y, o.r * 1.5, .85) } } s.a[k * 3] = o.x; s.a[k * 3 + 1] = o.y; s.a[k * 3 + 2] = o.r })
        note = s.on ? Math.max(0, note - dt * 6) : sum > .9 ? Math.min(1, note + dt * 1.6) : note; if (note < 1) b = true; s.a[20] = note
        for (let c = 0; c < N * M; c++) s.field[c * 4] = f[c]
        return b
      },
    }
  },
  frag: `
vec3 back(vec2 q,float l){vec3 c=mix(vec3(.07,.17,.25),vec3(.02,.07,.12),ss(-40.,40.,q.y));c+=vec3(.95,.55,.25)*.34*exp(-dot(q-vec2(82,26),q-vec2(82,26))/1500.);c+=vec3(.2,.55,.75)*.30*exp(-dot(q-vec2(-80,-20),q-vec2(-80,-20))/2200.);
 float v=ss(.55,.12,fld(q).r);float g=labl(q,l).g*v;c=mix(c,vec3(1.,.97,.9),g);c+=vec3(1.,.7,.35)*labl(q,4.5).g*.35*v;return c;}
void main(){vec2 p=at();p.y-=uP.w;float R=24.,d=rr(p,B,R);vec4 sh=shd(p,B,R,4.,vec3(.03,.07,.12));vec2 g=gr(p,B,R);
 float f=fld(p).r;float gn=ns(p*.75),bl=ns(p*.23+9.);float m=ss(.12,.62,f+((gn-.5)*.16+(bl-.5)*.16+(ns(p*.05)-.5)*.34)*ss(0.,.25,f)*ss(1.,.75,f));
 vec2 w=lab(p+(vec2(ns(p*.3),ns(p*.3+5.))-.5)*.9);m*=1.-w.r*uA[20]*.9;
 vec2 rv=vec2(0);float inb=0.;vec3 bc=vec3(0);
 vec3 clr=back(p,0.);
 // beads of water left behind on clean glass
 vec2 cell=floor(p/9.),fr=fract(p/9.)-.5;vec2 jt=vec2(hs(cell),hs(cell+4.))-.5;float br=.05+.13*hs(cell+8.);vec2 be=fr-jt*.6;float bb=length(be)/br;float wet=ss(.95,.2,f)*step(.62,hs(cell+2.))*ss(1.05,.9,bb)*(1.-on(p)*.35);
 if(wet>0.){vec3 v=back(p-be*46.,1.);v+=.55*ss(.5,.1,length(be/br+vec2(.3,.4)))+.2*ss(.3,1.,be.y/br);clr=mix(clr,v,wet);}
 vec3 mist=mix(vec3(.80,.86,.89),vec3(.66,.74,.79),ss(-40.,44.,p.y))+(gn-.5)*.06+(bl-.5)*.05;mist=mix(mist,back(p,5.)*1.4,.16);
 vec3 c=mix(clr,mist,m);
 float lip=ss(.12,.4,f)*ss(.75,.4,f);c+=lip*.10*(1.-w.r*uA[20]);
 for(int i=0;i<5;i++){float r=uA[i*3+2];vec2 e=p-vec2(uA[i*3],uA[i*3+1]);e.y*=e.y<0.?.62:1.;float l=length(e)/max(r,.1);if(r>.1&&l<1.1){vec3 v=back(p-e*5.,1.)*1.1+.6*ss(.5,.1,length(e/r+vec2(.3,.4)))+.28*ss(.2,1.,e.y/r)-.15*ss(.7,1.,l);c=mix(c,v,ss(1.05,.9,l));}}
 float x=clamp(1.+d/7.,0.,1.);vec3 n=normalize(vec3(g*x*x*1.1,1.));c+=box(rf(n))*.55;c+=.42*ss(-2.4,-1.2,d)*ss(-.2,-1.1,d)*ss(20.,-40.,p.y);c-=.25*ss(-1.6,0.,d);c+=.10*ss(16.,-2.,abs(p.x+p.y*.7+52.))*ss(8.,-34.,p.y);
 O=ov(pm(c,cov(d)),sh);}`,
}
