import { Waves, ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
const W = 62, H = 20, STEP = .225, BEATS = 64, LEN = STEP * BEATS, hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
const BARS = [[41, 65, 69, 72, 76], [43, 67, 71, 74, 79], [40, 64, 67, 71, 74], [45, 64, 69, 72, 76], [41, 65, 69, 72, 77], [43, 67, 71, 74, 79], [36, 64, 67, 72, 76], [36, 67, 72, 76, 79]], RIFF = [[0, 2], [1], [3], [2], [1, 3], [0], [2], [3]]
/** Speaker cloth. The sound pushes it from behind, and a row of stitches counts through the song. */
export const cloth: Kind = {
  id: 'cloth', label: 'Play', done: 'Pause', grid: [W, H], size: 23,
  make() {
    const w = new Waves(W, H, 3400, 5.5, 260); let pos = 0, last = -1, word = 0
    const hit = (b: number, calm: boolean) => {
      const bar = BARS[Math.floor(b / 8) % 8], k = b % 8, push = (x: number, r: number, f: number) => { if (!calm) w.push(W / 2 + x, H / 2, r, f) }
      for (const i of RIFF[k]) { const f = hz(bar[i + 1]); tone(f, f, .5, .085, 0, 'triangle'); tone(f * 2, f * 2, .22, .022); push((i - 1.5) * 13, 3.4, 44) }
      if (k === 0 || k === 3 || k === 6) { const f = hz(bar[0]); tone(f, f, .42, .2); tone(f * 2, f * 2, .3, .05, 0, 'triangle') }
      if (k === 0 || k === 4) { tone(130, 46, .13, .28); push(0, 8, 120) } if (k === 2 || k === 6) noise(1900, .8, .1, .07); noise(8200, 1.5, .035, .03)
    }
    const press = (s: State) => s.set(!s.on)
    return {
      down(s) { tone(150, 85, .08, .28); if (!s.calm) w.push((s.x + 124) / 4, (s.y + 40) / 4, 3.4, -55) },
      up(s, i) { if (i) press(s) }, key: press,
      changed(s) { if (s.on) last = Math.ceil(pos / STEP - .001) - 1; else tone(220, 90, .16, .1, 0, 'triangle') },
      step(s, dt) {
        if (s.on) { pos += dt; const b = Math.floor(pos / STEP); if (pos >= LEN) { pos = 0; last = -1; s.set(false, 0, 0) } else if (b !== last) { last = b; hit(b, s.calm) } }
        const live = w.step(dt); if (!live || s.calm) { w.u.fill(0); w.v.fill(0) } for (let i = 0; i < w.u.length; i++) s.field[i * 4] = 3 * Math.tanh(w.u[i] / 3)
        word = s.calm ? (s.on ? 1 : 0) : ease(word, s.on ? 1 : 0, 15, dt); s.a[0] = word; s.a[1] = pos / LEN
        return s.on || live || Math.abs(word - (s.on ? 1 : 0)) > .004
      },
    }
  },
  frag: `
float Z(vec2 p){return fld(p).r;}
void main(){vec2 p=at();p.y-=uP.w*1.2;float d=rr(p,B,40.);vec4 sh=shd(p,B,40.,4.,vec3(.20,.06,.02));vec2 g=gr(p,B,40.);
 float e=2.6,z=Z(p);vec2 s=vec2(Z(p+vec2(e,0))-Z(p-vec2(e,0)),Z(p+vec2(0,e))-Z(p-vec2(0,e)))/(2.*e)*7.5;
 float x=clamp(1.+d/26.,0.,1.);s-=g*pow(x,2.4)*.85;vec2 q=p-(p*.010*z)+s*.8;
 // plain weave: threads go over and under each other
 float T=1.9;vec2 u=q/T,c0=floor(u),f=fract(u)-.5;float over=mod(c0.x+c0.y,2.);vec2 tn;float hgt;if(over<.5){tn=vec2(f.x*.55,f.y*1.5);hgt=cos(f.x*2.2)*sqrt(max(0.,1.-f.y*f.y*3.2));}else{tn=vec2(f.x*1.5,f.y*.55);hgt=cos(f.y*2.2)*sqrt(max(0.,1.-f.x*f.x*3.2));}
 float fine=min(1.,uD/1.8);tn*=fine;hgt=mix(.8,hgt,fine);float yarn=hs(over<.5?vec2(c0.y,3.):vec2(c0.x,9.));
 vec3 n=normalize(vec3(-s+tn*.34,1.));float li=dot(n,normalize(vec3(-.25,-.80,.75)));float sheen=pow(max(0.,dot(reflect(vec3(0,0,-1),n),normalize(vec3(-.15,-.75,.6)))),7.);
 vec3 c=mix(vec3(.60,.13,.03),vec3(.985,.385,.125),ss(.05,.95,li*.84+hgt*.16));c*=.94+.10*yarn;c+=vec3(1.,.70,.45)*sheen*.16;c*=1.-.16*(1.-hgt)*fine;
 c*=1.+.09*clamp(z,-2.,2.);
 // the word is printed on the cloth, so it moves with it
 float W=uA[0];vec2 t=q+vec2(0,2.);float win=ss(-15.,-11.,t.y)*ss(15.,11.,t.y);float ink=(lab(t+vec2(0,W*20.)).r*ss(.7,.15,W)+lab(t-vec2(0,(1.-W)*20.)).g*ss(.3,.85,W))*win;c=mix(c,vec3(1.,.965,.90)*(.86+.16*hgt)*(.86+.2*li),clamp(ink,0.,1.)*.97);
 // stitches: one for every beat of the song that has played
 float n0=24.,w0=5.2,sx=q.x+n0*w0*.5,k=floor(sx/w0);vec2 st=vec2(sx-(k+.5)*w0,q.y-24.5);if(k>=0.&&k<n0){float seen=ss(.08,.30,max(W,step(.0005,uA[1])));float a=length(vec2(max(abs(st.x)-1.25,0.),st.y))-.85;float done=step((k+.5)/n0,uA[1]);
  c*=1.-.28*seen*ss(1.5,-.5,length(vec2(max(abs(st.x)-1.25,0.),st.y-.9))-.8);c=mix(c,mix(c*.62,vec3(1.,.955,.87)*(1.05-.25*ss(-.6,.8,st.y)),done),cov(a)*seen);}
 // rolled edge
 float se=abs(d+4.6);c*=1.-.30*ss(1.3,.2,se);c+=vec3(1.,.6,.35)*.10*ss(1.4,.3,abs(d+3.1))*ss(20.,-30.,p.y);c*=1.-.30*ss(-1.8,0.,d);
 O=ov(pm(c,cov(d)),sh);}`,
}
