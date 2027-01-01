import { Spring, clamp, ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
const COLS = 7, NUM = COLS * 2
const spots = Array.from({ length: NUM }, (_, i) => [(i % COLS - 3) * 33.4, i < COLS ? -25 : 25])
const beside = (i: number) => [i - 1, i + 1].filter((j) => j >= 0 && j < NUM && Math.floor(j / COLS) === Math.floor(i / COLS))
/** Bubble wrap over a delete. A burst bubble squeezes its air into its neighbours, so they swell and go off by themselves. The empty sheet scrunches up and drops out. */
export const wrap: Kind = {
  id: 'wrap', label: 'Pop to delete', done: 'Deleted', size: 21, drag: 'none',
  make() {
    const air = spots.map(() => new Spring(1, 380, 11)), popped = spots.map(() => false), fuse = spots.map(() => 0); let end = -1, left = 0, held = 0, run = 0, lay = 1, count = 0, crush = 0, by = 0, bv = 0, spin = 0, fell = false
    const pop = (s: State, i: number) => {
      if (popped[i] || s.on || end >= 0 || lay < 1) return; popped[i] = true; fuse[i] = 0; count++; if (s.calm) air[i].x = 0
      noise(1400 + Math.random() * 900, 1.1, .05, .55); tone(300 + count * 32, 110, .05, .4); navigator.vibrate?.(8)
      for (const j of beside(i)) if (!popped[j]) { air[j].v += 9; if (beside(j).every((k) => popped[k])) fuse[j] = s.calm ? .001 : .2 }
      if (count === NUM) { if (s.calm) { finish(s) } else end = 0 }
    }
    const finish = (s: State) => { crush = 1; fell = true; left = 2.2; tone(130, 52, .3, .4); noise(300, 1, .12, .2); s.set(true, 0, 0) }
    const hit = (x: number, y: number, r: number) => { let best = -1, d = r; spots.forEach(([a, b], i) => { const l = Math.hypot(Math.max(0, Math.abs(a - x) - 6), b - y); if (!popped[i] && l < d) { d = l; best = i } }); return best }
    return {
      down(s) { held = 0; const i = hit(s.x, s.y, 60); if (i >= 0) pop(s, i) },
      move(s, dx, dy) { if (!s.down) return; held = Math.max(0, held - Math.hypot(dx, dy) * .03); const n = Math.ceil(Math.hypot(dx, dy) / 8); for (let q = 0; q <= n; q++) { const i = hit(s.x - dx * q / (n || 1), s.y - dy * q / (n || 1), 13); if (i >= 0) pop(s, i) } },
      up() { held = 0 }, key(s) { const i = popped.indexOf(false); if (i >= 0) pop(s, i) },
      step(s, dt) {
        let b = false
        if (s.down && count && end < 0 && !s.on && !s.calm) { b = true; if ((held += dt) > .38 && (run -= dt) <= 0) { run = .075; let best = -1, d = 1e9; spots.forEach(([x, y], i) => { const l = Math.hypot(x - s.x, y - s.y); if (!popped[i] && l < d) { d = l; best = i } }); if (best >= 0) pop(s, best) } }
        fuse.forEach((f, i) => { if (f > 0) { b = true; if ((fuse[i] = f - dt) <= 0) pop(s, i) } })
        if (end >= 0) {
          b = true; const was = end; end += dt; if (was < .22 && end >= .22) for (let i = 0; i < 9; i++) noise(2200 + Math.random() * 3800, 2, .05, .13, i * .042 + Math.random() * .02)
          if (!fell) { crush = clamp((end - .2) / .46); if (end > .62 && !bv && !by) bv = -210; if (end > .62) { bv += 1050 * dt; by += bv * dt; spin += 7 * dt; if (bv > 150) finish(s) } }
        }
        if (left > 0) { b = true; if ((left -= dt) <= 0) { s.set(false, 0, 0); lay = 0; end = -1; crush = by = bv = spin = count = 0; fell = false; air.forEach((a) => { a.x = 0; a.v = 0 }); if (s.calm) lay = 1; noise(3000, 1, .5, .07) } }
        if (lay < 1 && left <= 0) { b = true; lay = Math.min(1, lay + dt / .62) } const edge = -136 + 272 * lay * lay * (3 - 2 * lay)
        air.forEach((a, i) => {
          if (popped[i] && lay > 0 && !count && left <= 0 && edge > spots[i][0] + 18) { popped[i] = false; if (s.calm) a.x = 1; else tone(240 + i % COLS * 42, 360 + i % COLS * 52, .07, .06) }
          const sw = popped[i] ? 0 : beside(i).filter((j) => popped[j]).length / beside(i).length, near = s.over && !popped[i] ? Math.exp(-((spots[i][0] - s.x) ** 2 + (spots[i][1] - s.y) ** 2) / 500) * .1 : 0
          a.k = popped[i] ? 1600 : 380; a.c = popped[i] ? 60 : 11; const shake = fuse[i] > 0 ? Math.sin(s.t * 90) * .05 : 0; b = a.to(popped[i] ? 0 : 1 + (lay < 1 || !count ? 0 : sw * .26) - near + shake, dt) || b; s.a[i] = Math.max(0, a.x)
        })
        s.a[14] = ease(s.a[14], crush, 40, dt); if (crush === 0) s.a[14] = 0; s.a[15] = by; s.a[16] = spin; s.a[17] = edge; s.a[18] = fell ? 1 : 0; s.a[19] = clamp((bv + 60) / 210); return b
      },
    }
  },
  frag: `
vec3 facet(vec2 p){vec2 i=floor(p),f=fract(p);float d1=9.,d2=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(hs(i+g),hs(i+g+31.));float d=length(g+o-f);if(d<d1){d2=d1;d1=d;id=i+g;}else d2=min(d2,d);}return vec3(hs(id+5.)-.5,hs(id+11.)-.5,d2-d1);}
vec3 tray(vec2 p){float i=rr(p,B-4.,19.);vec3 c=mix(vec3(.13,.135,.15),vec3(.24,.245,.26),ss(-40.,40.,p.y));c*=1.-.6*ss(-16.,0.,i)*ss(26.,-34.,p.y);c+=.016*(hs(floor(p*2.))-.5);float w=lab(p).g*on(p),h=lab(p-vec2(0,-1.1)).g*on(p);c-=h*.10;return mix(c,vec3(.95,.95,.96),w);}
void main(){vec2 p=at();vec4 sh=shd(p,B,22.,5.,vec3(.16,.02,.03));float d0=rr(p,B,22.);
 vec3 lip=mix(vec3(.96,.96,.95),vec3(.70,.70,.71),ss(-40.,40.,p.y));vec3 t=mix(lip,tray(p),cov(d0+3.));vec4 res=ov(pm(t,cov(d0)),sh);
 if(uA[18]<.5){float k=uA[14],kk=k*k*(3.-2.*k),drop=uA[19]*step(.99,k);vec2 c0=vec2(0,uA[15]);float ra=17.*(1.-.42*drop);
  vec2 e=p-c0;float an=uA[16]*kk;e=vec2(e.x*cos(an)+e.y*sin(an),e.y*cos(an)-e.x*sin(an));
  vec2 half_=mix(B,vec2(ra),kk);float cr0=ns(e*.17+3.)*.6+ns(e*.36+9.)*.4;float d=rr(e,half_,mix(22.,ra,kk))+(cr0-.5)*kk*5.;
  float un=ss(.6,-.6,p.x-uA[17]);float A=cov(d)*un;
  // the ball throws a shadow into the tray
  float sd=rr(p-c0-vec2(0,6.+abs(uA[15])*.5),half_,mix(22.,ra,kk));res.rgb*=1.-.5*kk*ss(8.,-4.,sd)*cov(d0)*(1.-drop*.5);
  if(A>0.){
   vec2 z=B/half_;vec2 q0=mix(e,e*z*.62,kk);vec3 F3=facet(e*mix(.05,.13,kk)+2.),F4=facet(e*mix(.09,.24,kk)+7.);vec2 wr=F3.xy+.4*F4.xy;q0+=wr*kk*46.;
   int bi=0;float bd=1e3;vec2 be=vec2(0);for(int i=0;i<14;i++){vec2 c=vec2(float(i%7)*33.4-100.2,i<7?-25.:25.);vec2 v=q0-c;v.x-=clamp(v.x,-5.2,5.2);float l=length(v);if(l<bd){bd=l;bi=i;be=v;}}
   float a=uA[bi],r=10.7*(1.+max(a-1.,0.)*.35),K=bd/r,in_=ss(1.03,.96,K),gone=1.-clamp(a,0.,1.);vec2 s=vec2(0),q=q0;
   float cr=ns(q0*.3+float(bi)*7.),wx=ns(q0*.3+vec2(.25,0)+float(bi)*7.)-cr,wy=ns(q0*.3+vec2(0,.25)+float(bi)*7.)-cr;float zz=0.;
   if(K<1.03){zz=sqrt(max(0.,1.-K*K));s=be/r*clamp(a,0.,1.35)*.92;q=q0-be*.4*zz*clamp(a,0.,1.2);s+=vec2(wx,wy)*3.6*gone*ss(1.,.6,K)*(1.-kk);q+=vec2(wx,wy)*7.*gone*(1.-kk);}else s=vec2(wx,wy)*.25;
   vec2 G=gr(e,half_,mix(22.,ra,kk));vec2 fc=wr*.95;s=mix(s,G*pow(clamp(1.+d/ra,0.,1.),1.6)*.85+fc*1.15,kk);
   float ro=ss(16.,0.,uA[17]-p.x)*step(p.x,uA[17])*step(uA[17],B.x+8.);s.x+=ro*.95*ss(0.,.6,ro);
   vec3 c=mix(vec3(.95,.22,.17),vec3(.80,.10,.09),ss(-40.,40.,q.y));float w=lab(q).r,ws=lab(q-vec2(0,1.4)).r;c=mix(c,c*.7,ws*.5);c=mix(c,vec3(1.,.98,.96),w*(1.-kk*.35));
   vec3 n=normalize(vec3(s,sqrt(max(.05,1.-min(dot(s,s),.95)))));vec3 Rr=rf(n);c=mix(c,vec3(1.,.9,.88),.07);float A1=clamp(a,0.,1.)*(1.-kk);
   float up=be.y/r;c+=in_*A1*(box(Rr)*.8+.34*ss(.72,.95,K)*ss(1.03,.94,K)*ss(0.,1.,up));c-=in_*A1*.24*ss(.78,1.,K)*ss(.4,-1.,up);c=mix(c,vec3(1.,.92,.9),in_*A1*.13*(1.-zz));c+=in_*max(a-1.,0.)*.5*(1.-K);
   c+=in_*gone*(1.-kk)*(.34*pow(max(0.,dot(Rr,normalize(vec3(-.4,-.6,.7)))),14.)+.09*ss(.02,.05,abs(wx)+abs(wy))-.07);c+=.2*ss(.05,0.,abs(K-1.04))*mix(.6,1.,gone)*(1.-kk);
   c=mix(c,c*(.62+.55*n.z)+box(Rr)*.55+.18*pow(max(0.,dot(Rr,normalize(vec3(-.4,-.6,.7)))),6.),kk);c+=kk*(.30*ss(.10,.0,F3.z)+.10*ss(.12,0.,F4.z))*vec3(1.,.8,.75);c+=ro*.18;
   c+=(1.-kk)*(ss(-5.,-1.,d)*.34*ss(20.,-40.,p.y)-ss(-6.,0.,d)*.2*ss(-20.,40.,p.y));c*=1.-drop*.45;
   res=ov(pm(c,A*(1.-ss(.8,1.,drop)*.6)),res);}}
 O=res;}`,
}
