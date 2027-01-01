import { Spring, ease, type Kind } from '../types'
import { noise, rub, tone } from '../sound'
/** One soap bubble. It bulges toward your finger, bursts from the exact point you press, and is blown again. */
export const soap: Kind = {
  id: 'soap', label: 'Send', done: 'Sent', size: 24,
  make() {
    let hole = -1, blow = 1, wait = 0, wob = 0; const size = new Spring(1, 120, 9), d = Array.from({ length: 8 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0 }))
    return {
      move(s, dx, dy) { if (!s.calm) wob = Math.min(1, wob + Math.hypot(dx, dy) * .02); rub(() => tone(2100, 2500, .04, .008), 160) },
      down(s) { if (!s.on) { tone(500, 640, .1, .08); if (!s.calm) wob = 1 } },
      up(s, i) {
        if (!i || s.on) return; s.set(true); wait = 1.5; if (s.calm) return
        hole = 1; s.a[1] = s.x; s.a[2] = s.y; noise(2600, .8, .06, .35); tone(900, 2400, .05, .22); tone(1300, 1900, .3, .05, .12)
        d.forEach((o, k) => { const an = k / 8 * 6.283 + Math.random() * .5, v = 130 + Math.random() * 190; o.x = s.x * .4 + Math.cos(an) * 105; o.y = s.y * .4 + Math.sin(an) * 32; o.vx = Math.cos(an) * v; o.vy = Math.sin(an) * v - 40; o.r = 1.6 + Math.random() * 2.6 })
      },
      step(s, dt) {
        const a = s.a; wob = ease(wob, 0, 1.6, dt); a[30] = wob; a[29] = s.down && !s.on ? 1 : 0
        if (hole >= 0) { hole += dt * 2300; if (hole > 420) { hole = -1; blow = 0 } }
        d.forEach((o) => { o.vy += 330 * dt; o.vx *= Math.exp(-2.4 * dt); o.x += o.vx * dt; o.y += o.vy * dt; if (hole < 0) o.r = ease(o.r, 0, 3.2, dt) })
        if (s.on && wait > 0 && (wait -= dt) <= 0) { s.set(false, 0, 0); if (s.calm) blow = 1; else { blow = 1; size.x = .12; size.v = 0; wob = 1; tone(260, 760, .32, .09) } }
        const busy = size.to(1, dt); a[0] = hole; a[28] = blow ? Math.max(.05, size.x) : 0; for (let k = 0; k < 8; k++) { a[3 + k * 3] = d[k].x; a[4 + k * 3] = d[k].y; a[5 + k * 3] = d[k].r > .3 ? d[k].r : 0 }
        return busy || hole >= 0 || s.on || wob > .01 || s.over || d.some((o) => o.r > .3)
      },
    }
  },
  frag: `
vec3 film(float t){return .5+.5*cos(6.2832*(t*vec3(1.,1.22,1.5)+vec3(.02,.3,.62)));}
void main(){vec2 p=at();float z=max(uA[28],.001),wb=uA[30];vec2 m=p-uP.xy;float lens=exp(-dot(m,m)/1500.);
 vec2 q=p/z;q-=normalize(m+.01)*lens*(uP.z*3.+uA[29]*4.);q.y+=sin(q.x*.045+uT*7.)*wb*2.6;q.x+=sin(q.y*.08-uT*6.)*wb*2.;
 float d=rr(q,B-1.,39.)*min(z,1.);vec2 g=gr(q,B-1.,39.);float show=uA[28]>0.?1.:0.;float keep=1.,ring=0.;
 if(uA[0]>=0.){float r=length(p-vec2(uA[1],uA[2]))+ns(p*.12)*14.;keep=ss(uA[0]-1.,uA[0]+1.,r);ring=ss(4.,0.,abs(r-uA[0]-2.));}
 vec4 sh=pm(vec3(.25,.3,.42),(.17*ss(12.,-8.,rr(p-vec2(0,15),(B-12.)*min(z,1.),28.*min(z,1.)))+.07*ss(30.,-20.,rr(p-vec2(0,20),(B-10.)*min(z,1.),30.*min(z,1.))))*show*keep);
 float x=clamp(1.+rr(q,B-1.,39.)/38.,0.,1.),fr=pow(x,3.4);vec2 s=g*pow(x,1.5);vec3 n=normalize(vec3(s,sqrt(max(.02,1.-dot(s,s)))));
 vec2 fl=q*vec2(.012,.02)+vec2(uT*.05,-uT*.03);float sw=ns(fl+1.9*vec2(ns(fl*1.5+uT*.06),ns(fl*1.3+5.-uT*.05)));sw=mix(sw,ns(fl*2.3+sw*2.5),.3);
 float th=.5+q.y*.006+sw*.95+x*x*.7+lens*uP.z*.5;vec3 c=film(th);c=mix(vec3(.94,.95,1.),c,.34+.4*x*x);
 float al=mix(.34,.9,fr);vec3 r=rf(n);float w1=box(r);vec3 r2=r;r2.y=-r2.y;r2.x*=1.2;float w2=box(r2)*.45;
 vec3 col=c*(.82+.3*x);col=mix(col,vec3(1),clamp(w1*.95+w2,0.,1.));al=clamp(al+w1*.75+w2*.5,0.,1.);al=mix(al,.95,ss(-2.6,-.6,d)*.55);col=mix(col,vec3(1),ring);al=max(al,ring*.9);
 vec4 b=pm(col,al*cov(d)*keep*show);
 float o=on(p);vec2 w=lab(q),w0=lab(p);vec4 ink=pm(vec3(.12,.13,.2),mix(w.r*cov(d)*show*keep,w0.g*ss(0.,.6,o),o));
 vec4 out_=ov(ink,ov(b,sh));
 for(int i=0;i<8;i++){float r=uA[5+i*3];if(r>.3){vec2 e=p-vec2(uA[3+i*3],uA[4+i*3]);float k=length(e)/r;float a=ss(1.15,.85,k);vec3 dc=mix(film(k*.7+float(i)*.2),vec3(1),ss(.5,.1,length(e/r+vec2(.3,.35))));out_=ov(pm(dc,a*(.35+.6*k*k)),out_);}}
 O=out_*ss(88.,78.,abs(p.y))*ss(172.,160.,abs(p.x));}`,
}
