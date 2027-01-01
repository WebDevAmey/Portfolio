import { clamp, ease, type Kind, type State } from '../types'
import { noise, rub, tone } from '../sound'
const SPARKS = 7
/** Paper that burns away from your finger. Pressing again before it resets takes the delete back. */
export const paper: Kind = {
  id: 'paper', label: 'Delete', done: 'Deleted', back: 3000, size: 22,
  make() {
    let r = -30, mode = 0, x = 0, y = 0, fresh = 1, next = 0; const p = Array.from({ length: SPARKS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, l: 0 }))
    const press = (s: State) => {
      if (mode === 1) return; if (s.calm) { s.set(!s.on); return }
      if (s.on) { mode = -1; s.set(false); tone(260, 520, .3, .07); noise(1800, .8, .3, .06); return }
      if (fresh < .98 || mode) return; x = s.x; y = s.y; r = -30; mode = 1; s.tell('Deleting'); noise(2600, .7, .35, .2); tone(120, 70, .3, .14)
    }
    return {
      down(s) { noise(3400, 2, .035, .08); if (mode === 0 && !s.on) { x = s.x; y = s.y } },
      up(s, i) { if (i) press(s) }, key: press,
      changed(s) { if (s.calm) return; if (!s.on && mode !== -1) { fresh = 0; r = -30; mode = 0; noise(1500, .8, .2, .07) } },
      step(s, dt) {
        if (s.calm) { mode = 0; r = s.on ? 320 : -30; fresh = 1; for (const o of p) o.l = 0 }
        const end = 124 + Math.abs(x) + 62
        if (mode === 1) {
          r += (70 + Math.max(0, r) * 1.05) * dt; rub(() => noise(1400 + Math.random() * 3600, 3, .03 + Math.random() * .03, .13), 34)
          if ((next -= dt) <= 0) { const o = p.find((q) => q.l <= 0), a = Math.random() * 6.28, q = Math.max(4, r - 14); const ox = x + Math.cos(a) * q, oy = y + Math.sin(a) * q; if (o && Math.abs(ox) < 112 && Math.abs(oy) < 34) { o.x = ox; o.y = oy; o.vx = (Math.random() - .5) * 26; o.vy = -30 - Math.random() * 40; o.l = 1 } next = .05 }
          if (r >= end) { r = 320; mode = 0; tone(240, 110, .3, .16); s.set(true, 0, 0) }
        } else if (mode === -1) { if (r > end) r = end; r -= (90 + Math.max(0, r) * 2.4) * dt; if (r <= -30) { r = -30; mode = 0 } }
        fresh = s.calm ? 1 : ease(fresh, 1, 9, dt); if (fresh > .997) fresh = 1; let live = false; for (const o of p) if (o.l > 0) { o.l -= dt * 1.5; o.x += (o.vx + Math.sin(s.t * 14 + o.y) * 16) * dt; o.y += o.vy * dt; o.vy += 14 * dt; live = true }
        const a = s.a; a[0] = x; a[1] = y; a[2] = r; a[3] = mode; a[4] = fresh; p.forEach((o, i) => { a[5 + i * 3] = o.x; a[6 + i * 3] = o.y; a[7 + i * 3] = clamp(o.l) }); return mode !== 0 || fresh < 1 || live
      },
    }
  },
  frag: `
void main(){vec2 p=at();p.y-=uP.w*1.3;float d=rr(p,B,40.);vec4 sh=shd(p,B,40.,4.,vec3(.12,.10,.08));vec2 g=gr(p,B,40.);
 // the dark tray left behind
 float ash=fb(p*vec2(.09,.11)+4.);vec3 c=mix(vec3(.105,.098,.095),vec3(.185,.175,.17),ss(-40.,40.,p.y));c+=(ash-.5)*.045;c+=(hs(floor(p*2.6))-.5)*.022;c*=1.-.50*ss(-13.,0.,d)*ss(26.,-34.,p.y);
 float dn=lab(p).g;c=mix(c,vec3(.93,.915,.89),dn*ss(60.,150.,uA[2]-length(p)));
 // how long until the fire gets here
 float rough=(fb(p*.075)-.45)*46.+(ns(p*.33)-.5)*7.+(ns(p*.9)-.5)*1.;float f=uA[2]-length(p-uA[0]*vec2(1,0)-vec2(0,uA[1]))-rough;float hot=abs(uA[3]);
 // sheet: soft cotton paper with fibres and a slight pillow
 vec2 q=p-vec2((1.-uA[4])*262.,0);float dq=rr(q,B+.8,40.8);vec2 cu=vec2(0);float curl=ss(-15.,0.,f)*hot;
 float fib=ns(vec2(q.x*.9+q.y*.3,q.y*1.5))*.5+ns(q*2.3)*.5;vec3 s=mix(vec3(.992,.984,.962),vec3(.925,.910,.878),ss(-40.,40.,q.y));s+=(fib-.5)*.045;s+=ss(.80,.92,ns(vec2(q.x*.35+q.y*1.4,q.y*.6-q.x*.5)))*-.035;
 float x=clamp(1.+dq/11.,0.,1.);s+=-g.y*x*x*.07;s*=1.-.10*ss(-1.6,0.,dq);vec2 m=p-uP.xy;s*=1.-.07*uP.w*exp(-dot(m,m)/300.);
 float ink=lab(q).r;s=mix(s,vec3(.74,.10,.09),ink*(.90+.10*fib));
 // scorch creeps ahead of the flame
 float br=ss(-26.,-3.,f+(fib-.5)*7.);s=mix(s,s*vec3(.80,.56,.30),br*.75);s=mix(s,vec3(.11,.055,.03),ss(-8.,-.8,f));s+=.16*curl*(1.-br);
 float hole=ss(-.6,.6,f);c*=1.-.45*ss(9.,0.,f)*step(0.,f);
 vec3 fire=mix(vec3(1.,.20,.03),vec3(1.,.86,.42),ns(p*.35+vec2(0,uT*5.)));float gl=hot*(1.4*exp(-pow((f+1.1)/1.25,2.))+.30*exp(-max(f,0.)*.22)*step(0.,f)+.20*exp(-max(-f,0.)*.15)*step(f,0.));
 float in_=cov(dq);c=mix(c,s,in_*(1.-hole)*step(-900.,-uA[2]));c+=fire*gl*(.75+.35*ns(vec2(uT*9.,p.x*.1)))*step(uA[2],300.);
 c*=1.-.22*ss(6.,0.,dq)*step(0.,dq)*step(uA[4],.999);
 for(int i=0;i<7;i++){vec3 o=vec3(uA[5+i*3],uA[6+i*3],uA[7+i*3]);if(o.z>0.){float l=length(p-o.xy);c+=mix(vec3(1.,.28,.05),vec3(1.,.88,.5),o.z)*(ss(1.5,.3,l)+.35*exp(-l*.6))*o.z;}}
 c*=1.-.20*ss(-1.2,0.,d);O=ov(pm(c,cov(d)),sh);}`,
}
