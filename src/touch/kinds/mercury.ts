import { HX, clamp, ease, type Kind, type State } from '../types'
import { noise, rub, tone } from '../sound'
const N = 64, DROPS = 5, NEED = 12, cell = (x: number) => (x + HX) / (HX * 2) * (N - 1)
/** Liquid metal in a steel tank. A press lets it all run out; then it drips back in, and every drop raises the level. */
export const mercury: Kind = {
  id: 'mercury', label: 'Download', mid: 'Downloading', done: 'Downloaded', back: 2600, grid: [N, 1],
  make() {
    const h = new Float32Array(N), v = new Float32Array(N), d = Array.from({ length: DROPS }, () => ({ x: 0, y: 0, r: 0, vy: 0 }))
    let run = -1, wob = 0, level = -58, hole = 0, hx = 0, sent = 0, got = 0, next = 0, fill = 0
    const push = (x: number, w: number, f: number) => { const c = cell(x); for (let i = 0; i < N; i++) v[i] += f * Math.exp(-((i - c) ** 2) / (w * w)) }
    const begin = (s: State) => {
      if (run >= 0) return; if (s.on) { s.set(false); return } if (s.calm) { s.set(true); return }
      run = 0; sent = got = fill = 0; next = .82; hx = clamp(s.x, -70, 70); s.tell('Downloading'); push(hx, 7, 160); tone(260, 70, .55, .26); for (let i = 0; i < 5; i++) tone(210 - i * 18, 120 - i * 8, .07, .14, .1 + i * .085)
    }
    return {
      move(s, dx, dy) { const q = Math.hypot(dx, dy); if (!s.calm) { wob = Math.min(1, wob + q * .012); if (run > .6) push(s.x, 4, dy * 2.5) } if (q > 6) rub(() => tone(1800 + Math.random() * 600, 1500, .05, .012)) },
      down() { tone(240, 150, .08, .18); wob = 1 },
      up(s, i) { wob = 1; if (i) begin(s) }, key: begin,
      changed(s) { if (!s.on) fill = 0 },
      step(s, dt) {
        const a = s.a; wob = ease(wob, 0, 2.6, dt); a[16] = wob; a[17] = s.calm ? 0 : 1
        if (run >= 0) {
          run += dt; hole = ease(hole, run < .62 ? 1 : 0, 9, dt)
          if (run < .7) { const g = clamp(run / .62); level = -44 + 104 * g * g * (1.6 - .6 * g) } else {
            if (level > 47) level = 47; fill = 1
            if (sent < NEED && (next -= dt) <= 0) { const o = d.find((q) => q.r === 0); if (o) { o.x = Math.sin(sent * 2.4 + 1) * (54 + sent * 2); o.y = -50; o.vy = 70; o.r = 5.6 + (sent * 7 % 4); sent++; next = .15 } }
            level = ease(level, 40 - 100 * (got / NEED), 6, dt)
            for (const o of d) if (o.r) { o.vy += 640 * dt; o.y += o.vy * dt; const c = clamp(Math.round(cell(o.x)), 0, N - 1); if (o.y > Math.min(level + h[c], 36)) { push(o.x, 3.4, 130); o.r = 0; got++; const n = got; tone(420 + n * 62, 760 + n * 84, .1, .12); tone(1400 + n * 90, 1200 + n * 90, .05, .03) } }
            if (got >= NEED && level < -52) { run = -1; wob = 1; for (const o of d) o.r = 0; noise(5200, 6, .2, .05); tone(880, 880, .5, .1); tone(1320, 1320, .6, .07, .06); s.set(true, 0, 0) }
          }
        } else { hole = ease(hole, 0, 9, dt); level = ease(level, -58, 6, dt) }
        const sub = Math.max(1, Math.round(dt * 240)), q = dt / sub, keep = Math.exp(-2.6 * q); let top = 0
        for (let k = 0; k < sub; k++) { for (let i = 0; i < N; i++) v[i] = (v[i] + ((h[Math.max(0, i - 1)] + h[Math.min(N - 1, i + 1)] - 2 * h[i]) * 2600 - h[i] * 60) * q) * keep; for (let i = 0; i < N; i++) h[i] = clamp(h[i] + v[i] * q, -16, 16) }
        for (let i = 0; i < N; i++) { s.field[i * 4] = h[i]; top = Math.max(top, Math.abs(h[i]), Math.abs(v[i]) * .05) }
        a[0] = level; a[1] = hole; a[2] = hx; a[18] = fill; d.forEach((o, i) => { a[3 + i * 3] = o.x; if (i < 4) { a[4 + i * 3] = o.y; a[5 + i * 3] = o.r } else { a[19] = o.y; a[20] = o.r } })
        if (top < .02 && run < 0) { h.fill(0); v.fill(0) }
        return run >= 0 || wob > .01 || top >= .02
      },
    }
  },
  frag: `
float smn(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float body(vec2 p){float w=uA[16]*uA[17]*ss(-40.,-56.,uA[0]);p.y+=sin(p.x*.05+uT*9.)*w*1.6;float cap=length(p-vec2(clamp(p.x,-84.,84.),0))-40.-w*1.2*sin(p.x*.09-uT*13.);
 float x=p.x-uA[2],S=uA[0]+texture(F,vec2(p.x/248.+.5,.5)).r-uA[1]*(9.-34.*exp(-x*x/800.));float d=-smn(-cap,p.y-S,11.);
 for(int i=0;i<5;i++){vec3 o=i<4?vec3(uA[3+i*3],uA[4+i*3],uA[5+i*3]):vec3(uA[15],uA[19],uA[20]);if(o.z>.3)d=smn(d,length((p-o.xy)*vec2(1.12,.92))-o.z,13.);}return d;}
vec3 steel(vec3 r){float y=r.y;vec3 c=mix(vec3(.98,.985,1.),vec3(.74,.77,.81),ss(-.8,-.1,y));c=mix(c,vec3(.66,.69,.74),ss(-.1,.3,y));c=mix(c,vec3(.20,.21,.25),ss(.34,.5,y));c=mix(c,vec3(.86,.88,.91),ss(.54,.82,y));c=mix(c,vec3(.5,.53,.57),ss(.86,1.,y));return c+box(r)*.4;}
void main(){vec2 p=at();float d0=rr(p,B,40.);vec4 sh=shd(p,B,40.,4.,vec3(.08,.09,.12));
 vec3 ch=mix(vec3(.12,.125,.14),vec3(.27,.28,.3),ss(-40.,40.,p.y));ch+=.03*(ns(vec2(p.x*.05,p.y*2.6))-.5);
 float w=clamp(-d0/4.,0.,1.);vec3 lip=mix(vec3(.95),vec3(.56,.58,.62),ss(-40.,40.,p.y));lip-=.35*ss(.28,0.,w);lip=mix(lip,vec3(.93),ss(.6,.95,w)*ss(-5.,38.,p.y));
 vec2 q=p*(1.+uP.w*.022);q=q*vec2(1.035,1.1);float b=body(q),e=.7;vec2 g=vec2(body(q+vec2(e,0))-body(q-vec2(e,0)),body(q+vec2(0,e))-body(q-vec2(0,e)))/(2.*e);
 float x=clamp(1.+b/34.,0.,1.);vec2 m=(q-uP.xy);float dent=exp(-dot(m,m)/380.)*(uP.z*.25+uP.w*1.25)*ss(-40.,-56.,uA[0]);
 float rp=sin(length(m)*.22-uT*15.)*exp(-length(m)*.02)*uA[16]*.32*uA[17]*ss(-40.,-56.,uA[0]);
 vec2 s=g*pow(x,1.7)*.98-m*.05*dent+normalize(m+.001)*rp;s+=vec2(ns(q*vec2(.02,.05))-.5,ns(q*vec2(.02,.06)+9.)-.5)*.16;
 vec3 n=normalize(vec3(s,sqrt(max(.03,1.-dot(s,s)))));vec3 c=steel(reflect(normalize(vec3(p*vec2(.0014,.0045),-1.)),n));c*=1.-.35*ss(-3.,0.,b);
 // the label rides on the metal; the tank wall behind it says Downloading
 float o=on(p),k=ss(1.,-7.,b);vec2 lq=q-s*2.5;vec3 a=lab3(lq),h=lab3(lq+vec2(0,-1.2));float ink=mix(mix(a.r,a.b,uA[18]),a.g,o)*k,hi=mix(mix(h.r,h.b,uA[18]),h.g,o)*k;c=mix(c,vec3(1),hi*.65);c=mix(c,vec3(.09,.1,.12),ink);
 float wt=lab3(q).b;ch=mix(ch,vec3(.86,.88,.91),wt*ss(-30.,20.,uA[0]+ss(.5,1.,uA[18])*99.));
 ch*=1.-.55*ss(9.,-2.,body(q-vec2(0,5.)));ch=mix(ch,ch*.45,ss(-14.,0.,d0)*ss(20.,-30.,p.y));
 ch=mix(ch,c,cov(b));ch+=.10*ss(-10.,-5.,d0)*ss(-4.,-6.,d0)*ss(-20.,-38.,p.y);ch=mix(lip,ch,cov(d0+4.));O=ov(pm(ch,cov(d0)),sh);}`,
}
