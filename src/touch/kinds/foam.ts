import { Spring, clamp, ease, type Kind, type State } from '../types'
import { noise, rub, tone } from '../sound'
const BIG = 24.8, SMALL = 6.2, TIME = 1.55, size = (v: number) => `${v.toFixed(1)} MB`
/** Memory foam. It squeezes in from both sides while the file size counts down, and it keeps your fingerprint for a moment. */
export const foam: Kind = {
  id: 'foam', label: 'Compress', mid: size(BIG), done: 'Compressed', clock: false, back: 3000,
  make() {
    const w = new Spring(124, 170, 17); let run = -1, word = 0, dent = 0, dx = 0, dy = 0, shown = '', goal = 124, grip = 0
    const begin = (s: State) => {
      if (run >= 0) return; if (s.on) { s.set(false); return } if (s.calm) { s.write(size(SMALL), size(BIG)); s.set(true); s.tell(`Compressed to ${size(SMALL)}`); return }
      run = 0; shown = ''; s.tell('Compressing'); noise(500, .8, .5, .12); tone(150, 110, .3, .1)
    }
    return {
      down(s) { dx = s.x; dy = s.y; noise(700, 1, .09, .2); tone(120, 90, .08, .14) },
      up(s, i) { if (i) begin(s) }, key: begin,
      changed(s) { if (s.on) s.tell(`Compressed to ${size(SMALL)}`); else if (!s.calm) { noise(600, .8, .45, .09); tone(110, 190, .35, .09) } },
      step(s, dt) {
        if (s.calm) { run = -1; w.x = goal = s.on ? 86 : 124; w.v = 0; word = dent = grip = 0 }
        if (run >= 0) {
          run += dt; const u = clamp(run / TIME), k = Math.min(3, Math.floor(u * 4)), q = clamp((u * 4 - k) * 2.1), e = (k + 1 - (1 - q) ** 3) / 4; goal = 124 - 42 * e; const t = size(BIG - (BIG - SMALL) * e); if (t !== shown) { shown = t; s.write(size(SMALL), t) }
          if (q < 1) rub(() => { noise(380 + k * 120, 1.4, .07, .15); tone(170 - k * 12, 120, .06, .04) }, 60); if (u >= 1) { run = -1; goal = 86; tone(587, 587, .14, .1); tone(880, 880, .3, .09, .08); s.set(true, 0, 0) }
        } else goal = s.on ? 86 : 124
        const m = !s.calm && w.to(goal, dt); if (s.down) dent = ease(dent, 1, 22, dt); else dent = ease(dent, 0, 1.9, dt); if (dent < .006) dent = 0
        word = s.calm ? 0 : ease(word, run >= 0 ? 1 : 0, 16, dt); if (word < .004) word = 0; grip = ease(grip, run >= 0 ? 1 : 0, 8, dt); if (grip < .004) grip = 0
        const a = s.a; a[0] = w.x; a[1] = word; a[2] = dent; a[3] = dx; a[4] = dy; a[5] = clamp(w.v / 200, -1, 1); a[6] = grip; return run >= 0 || m || dent > 0 || word > 0 || grip > 0
      },
    }
  },
  frag: `
void main(){vec2 p=at();p.y-=uP.w*.8;float hw=uA[0],k=clamp((124.-hw)/42.,0.,1.1);vec2 b=vec2(hw,40.+k*2.6);
 // squeezed sides bulge a little
 float d=rr(p,b,min(b.y,40.));vec4 sh=shd(p,b,40.,3.,vec3(.22,.14,.02));vec2 g=gr(p,b,min(b.y,40.));vec2 q=vec2(p.x*124./hw,p.y*40./b.y);
 vec2 m=q-vec2(uA[3],uA[4]);float dd=dot(m,m);float dn=uA[2]*exp(-dd/330.);
 // folds gather as it gets shorter
 float fo=q.x*.155+ns(vec2(q.x*.02,step(0.,q.y)*9.))*3.+q.y*.006;float cz=pow(.5+.5*cos(fo*2.),3.);float cs=-sin(fo*2.)*(.5+.5*cos(fo*2.));float mask=k*ss(13.,36.,abs(q.y))*ss(0.,-5.,d);
 float x=clamp(1.+d/24.,0.,1.);vec2 s=g*pow(x,2.2)*.80;s.x+=cs*mask*.62;s-=m*.055*dn;
 // open cells of two sizes
 vec2 u=q/2.7,iu=floor(u);float ce=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 v=iu+vec2(i,j);vec2 h=v+.2+.6*vec2(hs(v),hs(v+19.))-u;ce=min(ce,length(h)/(.42+.5*hs(v+37.)));}
 float pit=ss(.62,.22,ce);vec2 u2=q/6.5,i2=floor(u2);vec2 h2=i2+.25+.5*vec2(hs(i2+5.),hs(i2+8.))-u2;float big=ss(.24,.10,length(h2))*step(.80,hs(i2+71.));pit=max(pit*.62,big*.9);
 vec3 n=normalize(vec3(s+(vec2(ns(q*.7),ns(q*.7+40.))-.5)*.16,1.));float li=dot(n,normalize(vec3(-.28,-.78,.72)));
 vec3 c=mix(vec3(.74,.43,.05),vec3(1.,.835,.36),ss(.12,.92,li));c+=vec3(1.,.95,.7)*.10*ss(.85,1.,li);c*=1.-.17*pit;c+=vec3(1.,.9,.6)*.05*ss(.62,.9,ce)*ss(1.3,.95,ce);c*=1.-vec3(.10,.22,.34)*cz*mask;c*=1.-.16*dn;c*=1.-.07*k;
 float wd=uA[1],o=on(p);vec2 lq=q+s*1.2*vec2(1,1);vec3 a=lab3(lq);vec3 fl=lab3(p+s*.8);float ink=a.r*(1.-wd)*(1.-o)+fl.b*wd+fl.g*(1.-wd)*o;vec3 hi=lab3(p-vec2(0,1.2)+s*.8);float hk=lab3(lq-vec2(0,1.2)).r*(1.-wd)*(1.-o)+hi.b*wd+hi.g*(1.-wd)*o;
 c=mix(c,vec3(1.,.94,.68),hk*.45);c=mix(c,vec3(.27,.15,.02),clamp(ink,0.,1.)*(1.-.08*pit));c*=1.-.24*ss(-1.8,0.,d);
 O=ov(pm(c,cov(d)),sh);}`,
}
