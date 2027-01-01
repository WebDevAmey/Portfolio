import { HX, HY, Waves, clamp, ease, type Kind } from '../types'
import { noise, rub, tone } from '../sound'
const N = 124, M = 40, gx = (x: number) => (x + HX) / 2, gy = (y: number) => (y + HY) / 2, TAU = Math.PI * 2
const turn = (a: number) => a - TAU * Math.round(a / TAU)
/** A small pond that never stands still. The goldfish come to your pointer, bolt when you press, and circle the label while it syncs. */
export const water: Kind = {
  id: 'water', label: 'Sync now', done: 'Synced', grid: [N, M], back: 3400,
  make() {
    const w = new Waves(N, M, 5200, 1.7, 14); let drop = 0, puff = 0, lap = 0, squeak = 0
    const fish = [[-84, 12, .2], [42, -24, 3.4], [-28, 24, .1]].map(([x, y, a], i) => ({ x, y, a, v: 14, ph: i * 2.1, tx: -x, ty: -y, fear: 0, next: 1 + i, amp: .5 }))
    const duck = { x: 90, y: -4, vx: 0, vy: 0, a: 2.7, w: 0 }
    return {
      move(s, dx, dy) { if (s.calm) return; const v = Math.min(14, Math.hypot(dx, dy)); w.push(gx(s.x), gy(s.y), s.down ? 4 : 2.6, -v * (s.down ? 7 : 3.4)); if (v > 4) rub(() => noise(700 + Math.random() * 500, 3, .09, .05), 80); if (Math.hypot(s.x - duck.x, s.y - duck.y) < 17) { duck.vx += dx * 5; duck.vy += dy * 5; duck.w += dx * .12 } },
      down(s) {
        if (!s.calm) { w.push(gx(s.x), gy(s.y), 4.5, -150); for (const f of fish) if (Math.hypot(f.x - s.x, f.y - s.y) < 90) { f.fear = 1; const a = Math.atan2(f.y - s.y, f.x - s.x); f.tx = clamp(f.x + Math.cos(a) * 120, -100, 100); f.ty = clamp(f.y + Math.sin(a) * 50, -26, 26); f.next = 1 } }
        if (Math.hypot(s.x - duck.x, s.y - duck.y) < 16) { squeak = 1; tone(1250, 1900, .07, .12, 0, 'triangle'); tone(1700, 1050, .1, .1, .08, 'triangle') } else tone(420, 170, .09, .22)
      },
      up(s, i) { if (!s.calm) { w.push(gx(s.x), gy(s.y), 3.6, 330); drop = .09 } if (i) { tone(300, 1150, .11, .28, .02); tone(700, 1500, .07, .1, .1); s.set(!s.on) } },
      step(s, dt) {
        if (s.down && !s.calm) w.push(gx(s.x), gy(s.y), 5, -26 * dt * 60 * .22)
        if (drop > 0 && (drop -= dt) <= 0) w.push(gx(s.x), gy(s.y), 2.6, -210)
        if (!s.calm && (puff -= dt) <= 0) { puff = .3 + Math.random() * .4; w.push(Math.random() * N, Math.random() * M, 7, (Math.random() - .5) * 26) }
        w.step(dt); const { u } = w, f = s.field, A = s.a
        for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const c = j * N + i, l = u[j * N + Math.max(0, i - 1)], r = u[j * N + Math.min(N - 1, i + 1)], a = u[Math.max(0, j - 1) * N + i], b = u[Math.min(M - 1, j + 1) * N + i]; f[c * 4] = u[c]; f[c * 4 + 1] = r - l; f[c * 4 + 2] = b - a; f[c * 4 + 3] = l + r + a + b - 4 * u[c] }
        if (!s.calm) {
          lap += dt * 2.5
          fish.forEach((o, i) => {
            let go = 15 + i * 2, bend = 2.2; o.next -= dt; o.fear = ease(o.fear, 0, 2.2, dt)
            if (s.on && o.fear < .35) { const a = lap + i * TAU / 3; o.tx = Math.cos(a) * 82; o.ty = Math.sin(a) * 25; go = clamp(Math.hypot(o.tx - o.x, o.ty - o.y) * 6, 40, 210); bend = 13 }
            else if (o.fear > .2) { go = 30 + 170 * o.fear; bend = 14 }
            else if (s.over) { const a = s.t * .8 + i * TAU / 3; o.tx = clamp(s.x + Math.cos(a) * 24, -102, 102); o.ty = clamp(s.y + Math.sin(a) * 18, -26, 26); go = clamp(Math.hypot(o.tx - o.x, o.ty - o.y) * 1.3, 12, 64); bend = 4.5 }
            else if (o.next <= 0 || Math.hypot(o.tx - o.x, o.ty - o.y) < 14) { o.next = 4 + Math.random() * 3; o.tx = (o.x > 0 ? -1 : 1) * (45 + Math.random() * 55); o.ty = (i === 1 ? -1 : i === 2 ? 1 : Math.random() < .5 ? -1 : 1) * (17 + Math.random() * 9) }
            for (const n of fish) if (n !== o) { const ex = o.x - n.x, ey = o.y - n.y, l = Math.hypot(ex, ey) + .1; if (l < 26) { const k = (26 - l) * 1.5 * dt; o.x += ex / l * k; o.y += ey / l * k } }
            const d = turn(Math.atan2(o.ty - o.y, o.tx - o.x) - o.a); o.a += clamp(d * bend, -bend, bend) * dt; o.v = ease(o.v, go * (.55 + .45 * Math.cos(clamp(d, -1.5, 1.5))), 5, dt)
            o.x = clamp(o.x + Math.cos(o.a) * o.v * dt, -106, 106); o.y = clamp(o.y + Math.sin(o.a) * o.v * dt, -29, 29); o.ph += (4 + o.v * .17) * dt; o.amp = ease(o.amp, .45 + Math.min(.75, o.v * .008 + Math.abs(d) * .3), 5, dt)
            if (o.v > 60) w.push(gx(o.x), gy(o.y), 2.4, -o.v * dt * 2.2)
          })
          const c = clamp(Math.round(gy(duck.y)), 1, M - 2) * N + clamp(Math.round(gx(duck.x)), 1, N - 2)
          duck.vx += (-(f[c * 4 + 1]) * 260 + (90 - duck.x) * 5) * dt; duck.vy += (-(f[c * 4 + 2]) * 260 + (-4 + Math.sin(s.t * .5) * 9 - duck.y) * 5) * dt; duck.w += (f[c * 4 + 1] * 9 - f[c * 4 + 2] * 6 + (2.7 + Math.sin(s.t * .37) * .6 - duck.a) * 5) * dt
          const k = Math.exp(-2.4 * dt); duck.vx *= k; duck.vy *= k; duck.w *= k; duck.x += duck.vx * dt; duck.y += duck.vy * dt; duck.a += duck.w * dt; if (duck.x > 104 || duck.x < 64) { duck.x = clamp(duck.x, 64, 104); duck.vx *= -.4 } if (Math.abs(duck.y) > 22) { duck.y = clamp(duck.y, -22, 22); duck.vy *= -.4 }
          A[16] = clamp(u[c], -1.5, 1.5)
        }
        squeak = ease(squeak, 0, 7, dt); fish.forEach((o, i) => { A[i * 4] = o.x; A[i * 4 + 1] = o.y; A[i * 4 + 2] = o.a; A[i * 4 + 3] = o.ph; A[17 + i] = o.amp }); A[12] = duck.x; A[13] = duck.y; A[14] = duck.a; A[15] = squeak
        return !s.calm || squeak > .01
      },
    }
  },
  frag: `
float rid(vec2 p){float n=ns(p)*.7+ns(p*1.7+3.)*.3;return 1.-min(1.,abs(n-.5)*4.4);}
float caus(vec2 p,float t){vec2 w=vec2(ns(p*.03+t*.3),ns(p*.03+7.-t*.25))*26.;float a=rid((p+w)*.052+t*.22),b=rid((p-w.yx)*.047-t*.19+11.);return pow(max(a,b),5.)*.55+pow(a*b,3.)*.9;}
vec2 loc(vec2 e,float a){return vec2(e.x*cos(a)+e.y*sin(a),e.y*cos(a)-e.x*sin(a));}
float fw(float u){float t=(u+9.)/20.;return t<=0.||t>=1.?-1.:9.2*pow(t,.6)*pow(1.-t,.46);}
vec2 fl(vec2 q,int i){vec2 l=loc(q-vec2(uA[i*4],uA[i*4+1]),uA[i*4+2])/1.22;l.y-=sin(l.x*.2+uA[i*4+3])*uA[17+i]*4.4*ss(9.,-18.,l.x);return l;}
float fishS(vec2 q,int i){vec2 l=fl(q,i);return max(ss(3.,-3.,abs(l.y)-fw(l.x)-1.)*ss(-12.,-7.,l.x),.7*ss(3.,-2.,abs(l.y)-mix(1.,7.,clamp((-6.-l.x)/12.,0.,1.)))*ss(-5.,-8.,l.x)*ss(-20.,-14.,l.x));}
vec3 fish(vec3 c,vec2 q,int i){vec2 l=fl(q,i);if(abs(l.x)>24.||abs(l.y)>13.)return c;float av=abs(l.y),id=float(i);
 vec3 org=i==1?vec3(1.,.36,.12):i==2?vec3(1.,.62,.14):vec3(1.,.47,.1);
 float t=clamp((-6.-l.x)/12.,0.,1.),tw=mix(1.,7.4,pow(t,.8));float tail=ss(.7,-.5,av-tw)*ss(-5.5,-7.5,l.x)*ss(-19.5,-18.3,l.x-4.6*(1.-min(av/6.5,1.)));
 c=mix(c,mix(org,vec3(1.,.86,.62),t*.65)*(.86+.2*sin(l.y*2.6)*t),tail*mix(.95,.62,t));
 vec2 f=vec2(l.x-1.5,av-5.4);f=loc(f,2.55+.18*sin(uA[i*4+3]*.8));float fin=ss(1.15,.8,length(f/vec2(4.6,2.)));c=mix(c,mix(org,vec3(1.,.88,.66),.55),fin*.72);
 float w=fw(l.x),b=ss(.45,-.55,av-w);if(b>0.){float k=clamp(av/max(w,.1),0.,1.);vec3 o=mix(org*1.08,org*vec3(.84,.62,.5),k*k);
  float pt=ns(vec2(l.x*.19+id*9.,l.y*.24+id*4.));o=mix(o,vec3(1.,.97,.9)*(1.-.2*k*k),ss(i==1?.46:.66,i==1?.54:.72,pt));
  o*=1.-.07*ss(.2,.8,sin(l.x*2.4)*sin(l.y*2.4+l.x));o+=.42*ss(1.5,.2,length(vec2((l.x-3.)*.16,l.y+1.5)));o=mix(o,org*.72,ss(1.,.3,av)*ss(-8.,-5.,l.x)*ss(4.,0.,l.x)*.55);
  o=mix(o,vec3(.06,.05,.07),ss(1.25,.75,length(vec2(l.x-7.4,av-2.75))));o+=.9*ss(.55,.2,length(vec2(l.x-7.8,av-2.5)));c=mix(c,o,b);}
 return c;}
vec4 duck(vec2 p){float sq=uA[15];vec2 l=loc(p-vec2(uA[12],uA[13]),uA[14])/(1.12+uA[16]*.05);l*=vec2(1.-.1*sq,1.+.12*sq);
 float bd=length(l/vec2(12.4,9.6))-1.,td=length((l+vec2(11.6,0))/vec2(4.6,3.4))-1.,hd=length(l-vec2(5.8,0))-6.6;
 float bk=length((l-vec2(12.6,0))/vec2(4.2,3.1+sq))-1.;float a=ss(.05,-.05,min(bd,td));a=max(a,ss(.4,-.4,hd));vec3 Y=vec3(1.,.86,.20);
 vec2 g=vec2(l.x/153.,l.y/92.)*12.;vec3 n=normalize(vec3(loc(g,-uA[14]),.8));vec3 c=Y*(.80+.26*dot(n,normalize(vec3(-.3,-.8,.6))));
 c*=1.-.22*ss(.7,0.,abs(length((vec2(l.x+2.6,abs(l.y)-5.4))/vec2(6.2,3.1))-1.)*3.2)*ss(5.,-1.,l.x);
 c*=1.-.30*ss(3.4,0.,hd)*ss(-.2,.4,hd);float h=ss(.4,-.4,hd);vec2 hg=(l-vec2(5.8,0))/6.6;vec3 hn=normalize(vec3(loc(hg,-uA[14]),.75));c=mix(c,Y*(.86+.3*dot(hn,normalize(vec3(-.3,-.8,.6))))+vec3(0,.02,.04),h);
 float b=ss(.12,-.12,bk);c=mix(c,vec3(1.,.46,.10)*(.92+.2*ss(1.4,.0,abs(l.y))),b);a=max(a,b);
 c=mix(c,vec3(.10,.07,.06),ss(1.35,.85,length(vec2(l.x-8.4,abs(l.y)-3.5))));c+=ss(.6,.2,length(vec2(l.x-8.9,abs(l.y)-3.2)));
 vec2 hl=p-vec2(uA[12],uA[13])-loc(vec2(5.8,0),-uA[14])+vec2(1.6,2.7);c+=.75*ss(1.9,.5,length(hl*vec2(.75,1.2)));return vec4(clamp(c,0.,1.),a);}
void main(){vec2 p=at();p.y-=uP.w*1.5;float d=rr(p,B,28.),i=rr(p,B-5.,23.);
 vec4 sh=shd(p,B,28.,4.,vec3(.05,.22,.3));sh.rgb+=vec3(.35,.8,.85)*.16*ss(16.,-10.,rr(p-vec2(4,17),B-18.,20.))*(1.-sh.a);
 vec4 f=fld(p);vec2 g=f.yz*.42;vec2 q=p+g*13.+vec2(sin(p.y*.09+uT*1.3),cos(p.x*.06-uT*1.1))*.7;
 float e=ss(-13.,0.,i);vec2 ng=gr(p,B-5.,23.);
 float ca=min(caus(q+vec2(260.,210.)+vec2(uT*5.,0.),uT+3.),1.);
 vec3 c=mix(vec3(.72,.95,.96),vec3(.26,.74,.86),ss(-46.,52.,q.y+q.x*.12));
 float fs=0.;for(int k=0;k<3;k++)fs=max(fs,fishS(q-vec2(3.5,8.),k));vec2 dl=loc(p-vec2(uA[12],uA[13])-vec2(4,9),uA[14]);fs=max(fs,ss(1.35,.55,length(dl/vec2(13.,10.))));
 c+=ca*.20*vec3(.75,1.,.95)*(1.-fs*.7);c=mix(c,c*vec3(.42,.66,.74),fs*.75);
 for(int k=0;k<3;k++)c=fish(c,q,k);
 c+=ca*.05;c+=clamp(-f.w*.62,-.16,.5)*vec3(.9,1.,.92);
 float o=on(p);vec2 tq=p+g*9.+(q-p-g*13.)*.6,lt=lab(tq),ls=lab(tq-vec2(.6,1.6));
 c=mix(c,c*.72,mix(ls.r,ls.g,o)*.35);c=mix(c,vec3(.02,.22,.34),mix(lt.r,lt.g,o));
 vec3 n=normalize(vec3(-g*1.7-ng*e*e*.75,1.));vec3 r=rf(n);float fr=.05+.6*pow(1.-n.z,1.5);
 c=mix(c,room(r),fr);c+=box(r)*.46;c-=ss(-7.,0.,i)*.12*vec3(1.,.6,.4)*ss(.3,-1.,-p.y/30.);
 float dr=length(loc(p-vec2(uA[12],uA[13]),uA[14])/vec2(14.2,11.4));c+=.22*ss(.12,.0,abs(dr-1.06-.04*sin(uT*3.)));vec4 dk=duck(p);c=mix(c,dk.rgb,dk.a);
 // the glass wall around the water
 vec3 gl=mix(vec3(.86,.96,.97),vec3(.55,.8,.86),ss(-40.,40.,p.y));float w=clamp(-d/5.,0.,1.);gl+=.4*ss(.0,.35,w)*ss(.7,.35,w)*ss(20.,-40.,p.y);gl-=.22*ss(.35,0.,w);gl+=.35*ss(.75,1.,w)*ss(0.,40.,p.y);
 c=mix(gl,c,cov(i));O=ov(pm(c,cov(d)),sh);}`,
}
