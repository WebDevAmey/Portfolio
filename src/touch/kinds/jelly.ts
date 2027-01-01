import { Spring, clamp, ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
/** A block of jelly that cannot wait to go. Press it and it crouches, leaps and flips over; pull it first and it leaps higher. */
export const jelly: Kind = {
  id: 'jelly', label: 'Get started', ink: 'Get started  →', done: 'Let’s go!', back: 2400,
  make() {
    const x = new Spring(0, 260, 5.2), y = new Spring(0, 300, 5.6), q = new Spring(0, 330, 6.2); let gx = 0, gy = 0, far = 0, calm = false
    let crouch = 0, fly = -1, time = 0, high = 0, side = 0, goal = 0, mine = false; const d = Array.from({ length: 5 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0 }))
    const leap = (to: number, pull: number, wait: number) => { goal = to; crouch = wait; high = 30 + Math.min(1, pull / 40) * 10; time = Math.sqrt(8 * high / 1150) }
    const go = (s: State, wait: number) => { if (fly >= 0 || crouch > 0) return; if (s.calm) { s.set(!s.on); return } leap(s.on ? 0 : 1, far, wait) }
    return {
      down(s) { if (fly >= 0) return; gx = s.x; gy = s.y; far = 0; calm = s.calm; tone(130, 85, .14, .3) },
      move(s, dx, dy) { if (s.down) far = Math.max(far, Math.hypot(s.x - gx, s.y - gy)); else if (!s.calm && fly < 0) { gx = s.x; gy = s.y; x.v += dx * 1.3; y.v += dy * 1.3 } },
      up(s, i) { calm = s.calm; if (i || far > 12) go(s, .05); else if (!calm) q.v -= 5 },
      key(s) { calm = s.calm; gx = gy = far = 0; go(s, .16) },
      changed(s) { if (s.calm) side = s.on ? 1 : 0; else if (!mine) leap(s.on ? 1 : 0, 0, .14) },
      step(s, dt) {
        const lim = (v: number, m: number) => m * Math.tanh(v / m); let b = false, lift = 0, turn = 0
        if (s.down && !calm && fly < 0) { x.x = lim(s.x - gx, 44); y.x = lim(s.y - gy, 34); x.v = y.v = 0; q.to(1, dt); b = true } else { b = x.to(0, dt) || b; b = y.to(0, dt) || b; if (crouch > 0) { q.x = ease(q.x, 1.5, 22, dt); q.v = 0; b = true } else b = q.to(fly >= 0 ? -1.15 * Math.cos(clamp(fly / time) * Math.PI) ** 2 : 0, dt) || b }
        if (crouch > 0 && !s.down && (crouch -= dt) <= 0) { fly = 0; q.v = -20; x.v *= .3; y.v = 0; tone(120, 520, .2, .26); noise(700, 1, .1, .08) }
        if (fly >= 0) {
          fly += dt; const u = clamp(fly / time); lift = 4 * high * u * (1 - u); turn = Math.PI * (u * u * (3 - 2 * u)); b = true
          if (u >= .5 && side !== goal) { side = goal; mine = true; s.set(goal === 1, 0, 0); mine = false }
          if (u >= 1) { fly = -1; turn = lift = 0; q.x = .2; q.v = 27; x.v = (gx >= 0 ? 1 : -1) * 60; tone(150, 70, .16, .38); tone(320, 150, .1, .12, .02); noise(420, .8, .1, .16); d.forEach((o, i) => { const g = i < 2 ? -1 : 1; o.x = g * (96 + i * 5); o.y = 26; o.vx = g * (60 + i * 26); o.vy = -(120 + i % 3 * 55); o.r = 3.4 + i % 3 * 1.3 }) }
        }
        d.forEach((o, i) => { if (o.r) { b = true; o.vx += ((o.x > 0 ? 100 : -100) - o.x) * 40 * dt; o.vy += 620 * dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.vy > 0 && o.y > 24) { o.r = 0; q.v += 1.4 } } s.a[8 + i * 3] = o.x; s.a[9 + i * 3] = o.y; s.a[10 + i * 3] = o.r })
        x.v = clamp(x.v, -900, 900); y.v = clamp(y.v, -900, 900)
        s.a[0] = gx; s.a[1] = gy; s.a[2] = x.x; s.a[3] = y.x; s.a[4] = calm ? 0 : q.x; s.a[5] = lift; s.a[6] = turn; s.a[7] = side; return b
      },
    }
  },
  frag: `
vec2 un(vec2 p){vec2 g=vec2(uA[0],uA[1]),u=vec2(uA[2],uA[3]);vec2 e=p-g-u*.6;float w=exp(-dot(e,e)/5200.);p-=u*(.28+.72*w);float k=uA[4]*.07;p/=vec2(1.+k,1.-k*1.5);p.y-=uA[4]*2.;return p;}
float smn(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
void main(){vec2 p=at(),fp=p+vec2(0,uA[5]),q=un(fp);float co=abs(cos(uA[6])),si=sin(uA[6]);vec2 b=vec2(B.x-si*3.,40.*co+15.*si);float R=min(30.,b.y);float d=rr(q,b,R);vec2 g=gr(q,b,R);
 for(int i=0;i<5;i++){vec3 o=vec3(uA[8+i*3],uA[9+i*3],uA[10+i*3]);if(o.z<.3)continue;vec2 e=p-o.xy;float l=length(e)-o.z;float m=smn(d,l,12.);g=mix(g,e/max(length(e),.01),ss(0.,8.,d-l));d=m;}
 float x=clamp(1.+d/min(27.,b.y),0.,1.);
 vec2 sq=un(p-vec2(0,3.));float ai=uA[5]/40.;vec4 sh=shd(sq,b*vec2(1.-ai*.10,1.),R,6.+uA[5]*.18,vec3(.42,.02,.18))*(1.-ai*.45);sh=mix(sh,pm(vec3(.45,.05,.2),.34*ss(20.,-26.,rr(sq-vec2(0,14.+uA[5]*.2),b*vec2(1.-ai*.10,1.)-6.,R-4.))),ss(0.,.35,ai))*ss(88.,66.,p.y);float ca=ss(12.,-22.,rr(sq-vec2(5,19),b-vec2(26,min(18.,b.y-4.)),min(18.,b.y-4.)));sh.rgb+=vec3(1.,.32,.55)*ca*.33*(1.-ai);
 vec2 u=vec2(uA[2],uA[3]);vec2 m=fp-vec2(uA[0],uA[1])-u;float dn=exp(-dot(m,m)/520.)*max(uA[4],0.)*(1.-ss(0.,4.,uA[5]));vec2 s0=g*pow(x,1.9)*.97,s=s0-m*.026*dn;vec2 wv=.03*vec2(ns(q*.05)-.5,ns(q*.05+4.)-.5);s0+=wv;s+=wv;vec3 n0=normalize(vec3(s0-m*.006*dn,sqrt(max(.03,1.-dot(s0,s0)))));vec3 n=normalize(vec3(s,sqrt(max(.03,1.-dot(s,s)))));
 float dep=1.-x*x;vec2 in_=q+s*-7.;in_.y/=max(co,.12);
 vec3 c=mix(vec3(1.,.36,.56),vec3(.95,.13,.42),dep);c=mix(c,vec3(.78,.03,.30),ss(.62,1.,x)*ss(14.,-30.,q.y)*.75);
 c+=vec3(1.,.52,.55)*.62*pow(x,2.)*ss(-6.,40.,q.y/max(b.y,1.)*40.);c+=vec3(1.,.5,.6)*.16*ss(50.,-10.,length((q-vec2(26.,30.))*vec2(.45,1.)));c-=dn*vec3(.16,.10,.10);c+=dn*vec3(.3,.22,.24)*ss(-4.,16.,m.y);c+=si*vec3(.05,.16,.13)*.7;
 for(int i=0;i<13;i++){float a=hs(vec2(i,3)),z=hs(vec2(i,8)),r=1.1+2.7*hs(vec2(i,5))*hs(vec2(i,1));vec2 o=(vec2(a,z)*2.-1.)*(B-vec2(16,11));vec2 e=in_-o-s*(3.+6.*a);float l=length(e)/r;if(l<1.&&x<.55){c=mix(c,c*.84+.1*vec3(1.,.6,.7),.8);c+=.5*ss(.55,.1,length(e/r+vec2(.3,.4)));c+=.24*ss(.6,1.,l)*ss(-.2,.8,e.y/r);}}
 float o=uA[7],tk=ss(.14,.4,co);vec2 w=lab(in_),wd=lab(in_-vec2(.8,3.));c=mix(c,vec3(.62,.0,.22),mix(wd.r,wd.g,o)*.42*tk);c=mix(c,vec3(1.,.985,.98),mix(w.r,w.g,o)*tk);
 vec3 r=rf(n0);c+=box(r)*.82;c=mix(c,vec3(1.,.8,.86),.35*pow(1.-n.z,3.));
 O=ov(pm(c,cov(d)),sh);}`,
}
