import { ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
const M = 7, NEED = 11, RISE = .95
/** Lamp wax. It melts to the floor, then pieces break away, float up and gather at the top until everything is there. */
export const wax: Kind = {
  id: 'wax', label: 'Upload', mid: 'Uploading', done: 'Uploaded', back: 2600,
  make() {
    let run = -1, floor = -60, top = -64, sent = 0, got = 0, next = 0, bump = 0, bx = 0, dent = 0; const b = Array.from({ length: M }, () => ({ x: 0, r: 0, t: 0, w: 0 }))
    const begin = (s: State) => {
      if (run >= 0) return; if (s.on) { s.set(false); return } if (s.calm) { s.set(true); return }
      run = 0; sent = got = 0; next = .62; top = -64; s.tell('Uploading'); tone(190, 88, .5, .22); noise(420, 1.2, .4, .05)
    }
    return {
      down() { tone(170, 120, .09, .2); dent = 1 },
      up(s, i) { if (i) begin(s) }, key: begin,
      step(s, dt) {
        if (s.calm) { run = -1; floor = -60; top = -64; for (const o of b) o.r = 0; bump = dent = 0 }
        if (run >= 0) {
          run += dt; const want = run < .55 ? 2 : 6 + 46 * sent / NEED; floor = ease(floor, want, run < .55 ? 7 : 5, dt); top = ease(top, got ? -44 + 104 * (got / NEED) ** .9 : -64, 5, dt)
          if (sent < NEED && (next -= dt) <= 0) { const o = b.find((q) => !q.r); if (o) { o.x = Math.sin(sent * 2.6 + .7) * (72 - sent * 2); o.r = 8.5 + (sent * 5 % 7) * .6; o.t = 0; o.w = sent; sent++; next = .19; tone(150 + sent * 14, 230 + sent * 20, .12, .09) } }
          for (const o of b) if (o.r) { o.t += dt / RISE; if (o.t >= 1) { bx = o.x; bump = 1; o.r = 0; got++; tone(300 + got * 38, 420 + got * 48, .16, .1); tone(150, 110, .1, .07) } }
          if (got >= NEED && top > 52) { run = -1; floor = -60; top = -64; bump = 0; tone(659, 659, .5, .09); tone(988, 988, .6, .07, .07); s.set(true, 0, 0) }
        }
        bump = ease(bump, 0, 5, dt); dent = ease(dent, 0, 5, dt); if (dent < .004) dent = 0; const a = s.a; a[0] = floor; a[1] = top; a[2] = bump; a[3] = bx; a[4] = run >= 0 ? 1 : 0; a[5] = dent
        b.forEach((o, i) => { const u = o.t, e = u * u * (3 - 2 * u), y = floor + 6 + (Math.min(top, -30) - 2 - floor) * (e * .75 + u * .25); a[6 + i * 3] = o.x + Math.sin(u * 5 + o.w) * 4; a[7 + i * 3] = y; a[8 + i * 3] = o.r * Math.min(1, u * 7) })
        return run >= 0 || dent > 0
      },
    }
  },
  frag: `
float smn(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float body(vec2 p){float cap=rr(p,B-3.,37.);float w=uA[4];float fl=uA[0]+w*(sin(p.x*.045+uT*1.7)*2.2+sin(p.x*.085-uT*1.2)*1.2)-p.y;float tp=p.y-uA[1]-w*(sin(p.x*.05-uT*1.5)*2.2+sin(p.x*.09+uT)*1.)-uA[2]*7.*exp(-pow((p.x-uA[3])/22.,2.));
 float d=min(fl,tp);for(int i=0;i<7;i++){vec3 o=vec3(uA[6+i*3],uA[7+i*3],uA[8+i*3]);if(o.z>.2)d=smn(d,length((p-o.xy)*vec2(1.06,.92))-o.z,15.);}return -smn(-cap,-d,7.);}
void main(){vec2 p=at();p.y-=uP.w*1.4;float d=rr(p,B,40.);vec4 sh=shd(p,B-1.,40.,4.,vec3(.25,.04,.08));vec2 g=gr(p,B,40.);
 float heat=ss(-46.,46.,p.y);
 // warm oil, lit by the lamp underneath
 vec3 c=mix(vec3(.23,.035,.13),vec3(.62,.10,.13),heat);c+=vec3(1.,.42,.12)*.42*exp(-pow((p.y-46.)/22.,2.));
 float e=.8,b=body(p);vec2 s=vec2(body(p+vec2(e,0))-body(p-vec2(e,0)),body(p+vec2(0,e))-body(p-vec2(0,e)))/(2.*e);
 c+=vec3(1.,.38,.18)*.36*exp(-max(b,0.)*.16);c*=1.-.25*ss(8.,0.,body(p-vec2(0,4.)))*step(0.,b);
 float x=clamp(1.+b/19.,0.,1.);vec2 m=p-uP.xy;float dn=exp(-dot(m,m)/420.)*(uP.w*.9+uA[5]*.35)*(1.-uA[4]);vec2 t=s*pow(x,2.)*.95-m*.045*dn;vec3 n=normalize(vec3(t,sqrt(max(.04,1.-dot(t,t)))));
 vec3 wx=mix(vec3(1.,.375,.43),vec3(1.,.60,.27),heat);wx*=.80+.25*dot(n,normalize(vec3(-.2,-.75,.7)));wx+=vec3(1.,.55,.25)*.20*x*x*(1.-abs(s.y)*.4);wx+=vec3(1.,.30,.20)*.12*(1.-x);
 float hl=pow(max(0.,dot(reflect(vec3(0,0,-1),n),normalize(vec3(-.12,-.72,.68)))),26.);wx+=vec3(1.,.93,.85)*hl*.55;
 // label: dark on wax, light on oil
 float o=on(p),w=uA[4];vec2 q=p-t*2.;vec3 a=lab3(q),h=lab3(q-vec2(0,1.1));float ik=mix(mix(a.r,a.b,w),a.g,o*(1.-w)),hi=mix(mix(h.r,h.b,w),h.g,o*(1.-w));wx=mix(wx,vec3(1.,.86,.72),hi*.45);wx=mix(wx,vec3(.30,.035,.09),ik);
 c=mix(c,vec3(1.,.93,.86),lab3(p).b*w);c=mix(c,wx,cov(b));
 c*=1.-.45*ss(-4.,0.,d);float xx=clamp(1.+d/20.,0.,1.);vec3 N=normalize(vec3(g*pow(xx,2.6)*.95,sqrt(max(.05,1.-pow(xx,5.)*.9))));c+=box(rf(N))*vec3(1.,.93,.9)*.42;c+=vec3(1.,.5,.25)*.35*ss(-6.,-1.5,d)*ss(.5,-1.5,d)*ss(4.,40.,p.y);
 O=ov(pm(c,cov(d)),sh);}`,
}
