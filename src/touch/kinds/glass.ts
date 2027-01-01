import { Spring, clamp, ease, type Kind, type State } from '../types'
import { noise, rub, tone } from '../sound'
const END = 84, COINS = 12, PI = Math.PI
/** A solid glass bead in a frosted track. Paying flips it over into a gold coin, and the change comes flying out. */
export const glass: Kind = {
  id: 'glass', label: 'Slide to pay', done: 'Paid', shift: 22, size: 20, back: 3600, drag: 'pan-y', grid: [COINS, 1], crisp: true,
  make() {
    const x = new Spring(-END, 210, 21); let hold = false, off = 0, tick = 0, start = 0, up = 0, vy = 0, spin = 0, paid = -1, hops = 0, shine = 0, green = 0
    const c = Array.from({ length: COINS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0, r: 0, hit: false }))
    const pay = (s: State) => { if (s.on) return; s.set(true, END, 0); if (s.calm) { spin = 2 * PI; paid = 9; return } paid = 0; hops = 0; up = .01; vy = 300; tone(1400, 2300, .12, .07); tone(660, 660, .16, .08) }
    const ting = (v: number) => { tone(2093, 2093, .9, .13 * v); tone(3140, 3140, .7, .08 * v, .004); tone(5270, 5260, .5, .04 * v, .006); noise(7000, 4, .04, .1 * v) }
    return {
      down(s) { if (s.on) return; hold = true; start = s.x; off = Math.abs(s.x - x.x) < 46 ? s.x - x.x : 0; tone(2200, 1900, .05, .06) },
      up(s) { if (!hold) return; hold = false; if (x.x > END * .72) pay(s); else { if (Math.abs(s.x - start) < 5 && !s.calm) x.v = 620; noise(1500, 2, .06, .04) } },
      key(s) { if (s.on) s.set(false); else pay(s) },
      step(s, dt) {
        let b = true; if (hold) { const to = clamp(s.x - off, -END - 6, END + 6), was = x.x; x.x += (to - x.x) * (1 - Math.exp(-dt * 34)); x.v = clamp((x.x - was) / dt, -900, 900); const n = Math.floor((x.x + END) / 12); if (n !== tick) { tick = n; rub(() => tone(900 + n * 55, 800 + n * 55, .035, .035), 20) } if (x.x > END - 1.5) { hold = false; pay(s) } } else b = x.to(s.on ? END : -END, dt)
        if (s.calm && !hold) { x.x = s.on ? END : -END; x.v = 0; spin = s.on ? 2 * PI : 0 } if (x.x < -END) { x.x = -END; x.v *= -.3 }
        if (paid >= 0 && s.on && !s.calm) {
          paid += dt
          if (up > 0) { vy -= 1180 * dt; up += vy * dt; b = true; if (hops === 0) spin = Math.min(4 * PI, spin + dt * 4 * PI / .5)
            if (up <= 0) { hops++; ting(hops === 1 ? 1 : .4); if (hops === 1) { spin = 2 * PI; shine = 1; vy = 110; up = .01; c.forEach((o, i) => { const q = i / (COINS - 1); o.x = END - 8; o.y = -4; o.vx = -(50 + q * 330); o.vy = -(235 + Math.sin(i * 2.4) * 55); o.a = i; o.w = 9 + i % 4 * 4; o.r = 5.6 + i % 3 * 1.1; o.hit = false }) } else { up = 0; vy = 0 } } }
        } else if (!s.on) { up = ease(up, 0, 14, dt); if (up < .05) up = 0; spin = ease(spin, 0, 7, dt); if (spin < .01) spin = 0; else b = true; paid = -1 }
        c.forEach((o, i) => {
          if (o.r) { b = true; o.vy += 860 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * dt; if (!o.hit && o.vy > 0 && o.y > 31 - i % 4 * 5 && o.x > -112) { o.hit = true; o.vy *= -.46; o.vx *= .6; o.w *= 1.5; tone(3000 + i * 190, 3000 + i * 190, .22, .035); tone(4700 + i * 210, 4700, .14, .015) } if (o.hit) { o.r = Math.max(0, o.r - dt * (o.vy > 0 ? 17 : 2)); if (o.r < 1.2 || o.y > 80) o.r = 0 } }
          const k = i * 4; s.field[k] = o.x; s.field[k + 1] = o.y; s.field[k + 2] = o.a; s.field[k + 3] = o.r
        })
        if (shine > 0) { shine = Math.max(0, shine - dt / 1.1); b = true }
        s.a[0] = x.x; s.a[1] = clamp(x.v / 900, -1, 1); s.a[2] = up; s.a[3] = spin; s.a[4] = shine; const g = s.on ? 1 : 0; green = s.calm ? g : ease(green, g, 9, dt); if (Math.abs(green - g) < .004) green = g; else b = true; s.a[5] = green; return b
      },
    }
  },
  frag: `
vec3 bed(vec2 p){float d=rr(p,B-4.,36.);float o=on(p),f=mix(ss(uA[0]+6.,uA[0]-30.,p.x)*ss(-84.,-50.,uA[0]),1.,uA[5]);
 vec3 c=mix(vec3(.80,.82,.845),vec3(.93,.94,.95),ss(-40.,40.,p.y));vec3 gr_=mix(vec3(.04,.50,.35),vec3(.17,.70,.49),ss(-40.,40.,p.y));
 c=mix(c,gr_,max(o,f));c*=1.-.30*ss(-13.,0.,d)*ss(26.,-38.,p.y);
 vec2 w=lab(p);float run=ss(uA[0]-8.,uA[0]+8.,p.x);float gl=ss(28.,0.,abs(p.x-(mod(uT*90.,420.)-190.)+p.y*.3));
 float sw=uA[4]>0.?ss(34.,0.,abs(p.x-(84.-(1.-uA[4])*330.)+p.y*.4)):0.;c+=sw*.13*vec3(1.,.95,.75);
 c=mix(c,mix(vec3(.30,.32,.35),vec3(.62,.64,.67),gl*uP.z),w.r*(1.-o)*max(run,.0));c=mix(c,vec3(1),w.g*o);return c;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float mint(vec2 f){float k=min(seg(f,vec2(-.34,.04),vec2(-.10,.28)),seg(f,vec2(-.10,.28),vec2(.36,-.26)));float r=length(f);float an=atan(f.y,f.x);return ss(.13,.055,k)+ss(.80,.86,r)*ss(1.02,.97,r)+.55*ss(.05,.02,length(vec2(fract(an*28./6.28318)-.5,1.)*vec2(.16,0.)+vec2(0,r-.73)));}
vec3 au(float t){vec3 c=mix(vec3(.50,.34,.12),vec3(.91,.73,.38),ss(.0,.45,t));c=mix(c,vec3(1.,.90,.64),ss(.42,.76,t));return mix(c,vec3(1.,.97,.87),ss(.76,1.08,t));}
vec4 coin(vec2 e,float R,float a){float c=max(abs(cos(a)),.03),s=sin(a),h=R*.11*abs(s);vec2 ab=vec2(R,R*c);vec2 v=vec2(e.x,max(abs(e.y)-h,0.));float k=length(v/ab);float d=k<.6?-9.:(k-1.)*k/length(v/(ab*ab));float al=cov(d);if(al<=0.)return vec4(0);
 float tl=s*sign(cos(a));vec2 f=vec2(e.x,e.y+h*sign(s*cos(a)))/ab;float r=length(f),t;vec3 col;
 if(r<1.){float big=ss(10.,16.,R);vec2 z=vec2(.03,0);vec2 em=vec2(mint(f+z.xy)-mint(f-z.xy),mint(f+z.yx)-mint(f-z.yx))*big;if(big<.5)em=-f/max(r,.01)*(ss(.62,.72,r)-ss(.72,.82,r));
  // struck metal: a soft fan of light turns with the coin, the raised parts catch the lamp above
  float an=atan(f.y,f.x)+tl*1.6;float fan=.5+.5*cos(2.*(an-.95));fan=fan*fan*ss(.0,.5,r);
  t=.53+.30*(fan-.35)-.17*f.y-.07*f.x-.16*tl+(em.y*.52+em.x*.32);t-=.10*ss(.72,.79,r)*ss(.86,.80,r);t+=.12*ss(.90,.97,r)*(-f.y);
  float sw=uA[4]>0.?ss(.36,0.,abs(f.x+f.y*.5-((1.-uA[4])*7.-1.6))):0.;t+=sw*.42*big;col=au(clamp(t,.10,1.1));}
 else{float u=asin(clamp(e.x/R,-1.,1.));col=au(.16+.48*cos(u-.35)+.13*sin(u*R*1.7));}
 return vec4(clamp(col,0.,1.)*al,al);}
void main(){vec2 p=at();float d=rr(p,B,40.);vec4 sh=pm(vec3(.1,.11,.14),.13*ss(12.,-6.,rr(p-vec2(0,4),B,40.))+.08*ss(26.,-10.,rr(p-vec2(0,12),B-6.,34.)));
 vec3 c=bed(p);float w=clamp(-d/4.,0.,1.);vec3 rim=mix(vec3(.90,.905,.915),vec3(1.),ss(-30.,40.,p.y));rim-=.14*ss(.3,0.,w)*ss(-20.,40.,p.y);c=mix(rim,c,cov(d+4.));
 float turn=uA[3],gold=step(1.5708,turn),cq=mix(max(abs(cos(turn)),.05),1.,step(turn,.001)),upy=uA[2];
 float st=1.+abs(uA[1])*.2*(1.-gold);vec2 b=vec2(uA[0],-upy),e=p-b;float Rr=33.-gold*1.6+uP.w*1.2*(1.-gold)+upy*.05;vec2 el=e/vec2(st,cq/sqrt(st));float r=length(el)/Rr;
 vec2 se=(p-vec2(uA[0],0)-vec2(0,7.+upy*.22))/vec2(st,1.);float sr=length(se)/Rr;c*=1.-(.26-.0022*upy)*ss(1.22+upy*.012,.55-upy*.008,sr);c+=(1.-gold)*.22*ss(.62,.0,length((p-b-vec2(3,20))/vec2(st*1.2,.55))/Rr);
 c=mix(c,c*vec3(.30,.44,.40),gold*.62*ss(1.24+upy*.012,.90-upy*.012,length(p-vec2(uA[0],3.+upy*.25))/Rr)*(1.-upy*.012)*cov(d+4.));
 vec4 res=ov(pm(c,cov(d)),sh);
 if(gold<.5&&r<1.04){float z=sqrt(max(0.,1.-r*r));vec3 g;for(int i=0;i<3;i++){float k=float(i)*.035;float mg=mix(.62,1.6+k*4.,pow(r,2.6))+k;vec2 q=b+e*mg;q=clamp(q,-B+6.,B-6.);g[i]=bed(q)[i];}
  vec3 n=normalize(vec3(el/Rr,z+.02));g=g*vec3(.86,.90,.93);
  vec2 a=el-vec2(-1.+uA[1]*3.,0);float ch=max(min(max(abs(a.x-5.+abs(a.y))*.707,abs(a.y)-9.),99.),-99.);float ok=ss(1.75,1.05,ch)*(1.-on(p))*ss(-52.,-78.,uA[0]);g=mix(g,vec3(.10,.13,.17),ok*.88);
  g-=.34*ss(.84,1.,r)*vec3(.85,.7,.6)*(.55+.45*ss(-.6,.6,-n.y));g+=.5*ss(.7,.93,r)*ss(1.,.93,r)*ss(.15,.95,n.y);g+=box(rf(n))*.62;g+=.35*ss(.09,.02,abs(length(el/Rr-vec2(0,.05))-.86))*ss(-.2,-.8,n.y);
  res=ov(pm(g,cov((r-1.)*Rr*cq)),res);}
 if(gold>.5)res=ov(coin(e,Rr,turn),res);
 for(int i=0;i<12;i++){vec4 k=texelFetch(F,ivec2(i,0),0);if(k.w<1.)continue;vec2 q=p-k.xy;if(abs(q.x)>10.||abs(q.y)>10.)continue;float ro=float(i)*.7+k.z*.12;q=vec2(q.x*cos(ro)+q.y*sin(ro),q.y*cos(ro)-q.x*sin(ro));res=ov(coin(q,k.w,k.z),res);}
 float word=lab(p).g*on(p)*cov(d+4.);if(length(p-b)>Rr+1.)res.rgb=mix(res.rgb,vec3(1),word);O=res;}`,
}
