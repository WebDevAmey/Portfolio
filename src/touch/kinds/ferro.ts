import { HX, Spring, clamp, ease, type Kind } from '../types'
import { noise, rub, tone } from '../sound'
const N = 62, RATE = 46, L = -76, R = 46
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t) % 60).padStart(2, '0')}`
/** Ferrofluid. Your pointer is the magnet. While recording, the spikes become the waveform: it enters beside the timer and runs left into the red dot. */
export const ferro: Kind = {
  id: 'ferro', label: 'Record', mid: 'Saved 0:00', done: '0:00', clock: true, size: 22, shift: 9, doneShift: 82, grid: [N, 1],
  make() {
    let mx = 0, my = 0, time = 0, shown = 0, rec = 0, saved = 0, fade = 0, loud = 0, voice = 0; const amp = new Spring(0, 300, 12), past = new Float32Array(240); let head = 0, tick = 0, flow = 0
    return {
      move(s, dx, dy) { const q = Math.hypot(dx, dy); loud = Math.min(1, loud + q * .03); if (q > 3) rub(() => tone(70 + Math.random() * 40, 60, .07, .07, 0, 'triangle'), 60) },
      down() { tone(90, 48, .2, .4); noise(1800, 3, .07, .08) },
      up(s, i) { if (!i) return; if (!s.calm) amp.v += 26; tone(s.on ? 440 : 330, s.on ? 294 : 494, .16, .13); s.set(!s.on) },
      changed(s) {
        if (s.on) { time = shown = 0; saved = 0; s.write('0:00', 'Saved 0:00'); s.tell('Recording') } else { saved = 1.7; s.write(clock(time), `Saved ${clock(time)}`); s.tell(`Saved ${clock(time)}`); tone(660, 660, .12, .08, .16); tone(990, 990, .22, .07, .25) }
      },
      step(s, dt) {
        const k = amp.x < .08 ? 60 : 15; mx = ease(mx, s.x, k, dt); my = ease(my, s.y, k, dt)
        if (s.on) { time += dt; const n = Math.floor(time); if (n !== shown) { shown = n; s.write(clock(n)) } }
        loud = ease(loud, 0, 3.4, dt); const v = s.t, talk = .42 + .58 * Math.abs(Math.sin(v * 1.15 + .5)) ** .8, syl = .22 + .78 * Math.abs(Math.sin(v * 4.4 + Math.sin(v * 1.7)))
        voice = s.on && !s.calm ? clamp(talk * syl + loud * (.5 + .5 * Math.abs(Math.sin(v * 13)))) : 0
        for (tick += dt * RATE; tick >= 1; tick--) { head = (head + 1) % past.length; past[head] = voice }
        for (let i = 0; i < N; i++) { const x = i / (N - 1) * HX * 2 - HX, age = (R - x) / (R - L) * 86; let q = 0; if (age >= 0) { const f = age + tick, a = Math.floor(f), g = f - a, n = past.length; q = past[(head - a + n * 2) % n] * (1 - g) + past[(head - a - 1 + n * 2) % n] * g } s.field[i * 4] = q * clamp((x - L + 8) / 16) * clamp((R + 4 - x) / 10) }
        const target = s.on ? 1 : 0; rec = s.calm ? target : ease(rec, target, s.on ? 5 : 8, dt)
        const after = saved; if (saved > 0) { saved -= dt; if (saved <= 0) { saved = 0; if (!s.on) s.tell('Record') } } const want = saved > 0 && !s.on ? 1 : 0; fade = s.calm ? want : ease(fade, want, 11, dt); if (Math.abs(fade - want) < .004) fade = want
        const b = amp.to(s.calm ? 0 : s.down ? 1.25 : s.over ? (s.on ? .5 : .72) : 0, dt); s.a[0] = mx; s.a[1] = my; s.a[2] = Math.max(0, amp.x); s.a[3] = rec; s.a[4] = fade; flow = (flow + dt * rec * RATE * (R - L) / 86) % 11.4; s.a[5] = flow
        return b || s.on || after > 0 || fade !== want || Math.abs(rec - target) > .003 || past.some((q) => q > .01)
      },
    }
  },
  frag: `
float am(vec2 c,float wave){vec2 e=c-vec2(uA[0],uA[1]);float R=uA[3];float keep=min(ss(1.,9.,rr(c,vec2(76.,9.),8.))+R*(1.-max(uA[4],0.)),1.);keep=mix(.06,1.,keep);float right=mix(1.,.05,R*ss(48.,58.,c.x)*ss(20.,10.,abs(c.y)));float left=mix(1.,.1,R*ss(-78.,-86.,c.x)*ss(20.,10.,abs(c.y)));
 float m=uA[2]*exp(-dot(e,e)/1900.)*keep*right*left;float v=texture(F,vec2(c.x/248.+.5,.5)).r;float w=clamp(v*1.5-abs(c.y)/27.,0.,1.15)*R*wave;return max(m,w);}
float edge(vec2 p){float d=rr(p,B-3.,37.);vec2 q=abs(p);float s=q.x<84.?q.x:84.+37.*atan(q.x-84.,max(q.y,.001));float a=am(p*.94,0.);return d-a*12.*pow(abs(cos(s*3.14159/15.6)),5.)-a*1.5;}
float H(vec2 p){float d=edge(p);float x=clamp(-d/30.,0.,1.);float h=30.*sqrt(max(0.,1.-(1.-x)*(1.-x)))*.62;
 vec2 S=vec2(mix(15.6,11.4,uA[3]),mix(13.5,12.,uA[3]));float best=0.;p.x+=uA[5]*uA[3];vec2 g=p/S;float r0=floor(g.y+.5);for(int k=-1;k<=1;k++){float r=r0+float(k);float o=mod(r,2.)*.5;vec2 c=vec2((floor(g.x-o+.5)+o)*S.x,r*S.y);float l=length(p-c)/mix(9.2,7.4,uA[3]);float a=am(c-vec2(uA[5]*uA[3],0),1.);best=max(best,a*max(exp(-l*2.9)*25.-2.1,0.));}
 return h+best*ss(0.,9.,-d);}
void main(){vec2 p=at();vec4 sh=shd(p,B-2.,38.,4.,vec3(.02));float d=edge(p),e=.55;float h=H(p);vec2 s=-vec2(H(p+vec2(e,0))-H(p-vec2(e,0)),H(p+vec2(0,e))-H(p-vec2(0,e)))/(2.*e);
 vec3 n=normalize(vec3(s,1.));vec3 r=reflect(normalize(vec3(p*vec2(.0012,.003),-1.)),n);
 vec3 c=vec3(.016,.017,.022);float fr=.055+.5*pow(1.-n.z,3.);c+=room(r)*fr*.75;c+=box(r)*vec3(.78,.84,.95)*.85;c+=.26*pow(max(0.,dot(r,normalize(vec3(.5,.75,.35)))),9.)*vec3(.5,.55,.75);
 float o=on(p);vec2 q=p+s*1.7;vec3 w=lab3(q);float tx=mix(w.r*(1.-uA[3]),w.g*ss(.55,1.,uA[3]),max(o,ss(.0,.3,uA[3])))*(1.-uA[4])+w.b*uA[4]*ss(.45,.05,uA[3]);c=mix(c,vec3(.97),clamp(tx,0.,1.));
 vec3 red=vec3(1.,.21,.18);float dx=mix(-46.,-94.,uA[3]);vec2 dq=q-vec2(dx,0.);float eat=texture(F,vec2(-70./248.+.5,.5)).r*uA[3];float R=5.4+eat*2.2+.5*uA[3]*sin(uT*5.);float dt=ss(R+.6,R-.4,length(dq))*(1.-uA[4]);
 c+=red*uA[3]*(.20+eat*.3)*ss(34.,5.,length(p-vec2(dx,0)))*(1.-dt)*(.25+.75*ss(.98,.6,n.z)+.3);c=mix(c,red+.25*ss(3.,0.,length(dq+vec2(1.6,2.))),dt);
 O=ov(pm(c,cov(d)),sh);}`,
}
