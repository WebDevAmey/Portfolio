import { HX, HY, Waves, type Kind } from '../types'
import { noise, rub, tone } from '../sound'
const N = 31, M = 10
/** 310 ceramic tiles, each on its own spring. They dip under your finger, pass the wave on, and light up when connected. */
export const tiles: Kind = {
  id: 'tiles', label: 'Connect', done: 'Connected', grid: [N, M], crisp: true, size: 28,
  make() {
    const w = new Waves(N, M, 420, 5.5, 90), g = (x: number) => (x + HX) / 8 - .5, h = (y: number) => (y + HY) / 8 - .5; let cell = -1
    return {
      move(s, dx, dy) { if (s.calm) return; const c = Math.round(g(s.x)) + Math.round(h(s.y)) * N; w.push(g(s.x), h(s.y), 1.5, -Math.min(10, Math.hypot(dx, dy)) * (s.down ? 1.3 : .75)); if (c !== cell) { cell = c; rub(() => { noise(3400 + (c % 7) * 260, 9, .03, .07); tone(620 + (c % 5) * 60, 420, .03, .03) }, 24) } },
      down(s) { if (!s.calm) w.push(g(s.x), h(s.y), 2.4, -26); tone(330, 190, .06, .2); noise(2200, 4, .04, .16) },
      up(s, i) { if (!s.calm) w.push(g(s.x), h(s.y), 1.9, 44); if (!i) return; const on = !s.on; for (let q = 0; q < 9; q++) noise(2300 + q * 280, 9, .035, .09 - q * .007, q * .035); tone(on ? 392 : 523, on ? 392 : 523, .35, .07, .04); tone(on ? 587 : 349, on ? 587 : 349, .45, .07, .14); s.set(on) },
      step(s, dt) { if (s.down && !s.calm) w.push(g(s.x), h(s.y), 2, -4.4 * dt * 60); const b = w.step(dt); for (let c = 0; c < N * M; c++) s.field[c * 4] = w.u[c]; return b },
    }
  },
  frag: `
void main(){vec2 p=at();vec4 sh=shd(p,B,15.,5.,vec3(.03,.06,.22));float d=rr(p,B+3.,17.),di=rr(p,B,14.);
 vec3 c=vec3(.05,.10,.38);float lit=on(p);c+=lit*vec3(.1,.55,.6)*.9;
 int col=int(floor((p.x+B.x)/8.)),row=int(floor((p.y+B.y)/8.));bool got=false;
 if(col>=0&&col<31)for(int k=2;k>=-2&&!got;k--){int j=row+k;if(j<0||j>9)continue;float h=clamp(texelFetch(F,ivec2(col,j),0).r,-1.4,1.9)*4.4+2.;vec2 m=vec2(float(col)*8.+4.,float(j)*8.+4.)-B;
  vec2 e=p-m;float ex=e.x;vec2 t=e+vec2(0,h);float r=rr(t,vec2(3.95),.35);
  // is this tile part of the rounded outline?
  if(rr(m+t,B-.5,14.)>0.)continue;
  float slope=clamp((texelFetch(F,ivec2(col,min(j+1,9)),0).r-texelFetch(F,ivec2(col,max(j-1,0)),0).r)*.5,-1.,1.);float o=on(m);
  if(r<0.){vec2 g=gr(t,vec2(3.95),.35);float b=ss(-1.1,0.,r);vec3 n=normalize(vec3(g*b*.5,1.)+vec3((hs(vec2(col,j))-.5)*.05,slope*.55+(hs(vec2(j,col))-.5)*.05,0));
   float R=hs(vec2(col,j)*1.7);vec3 A=mix(vec3(.10,.25,.86),vec3(.15,.33,.95),R),Z=mix(vec3(.40,.93,.90),vec3(.60,.99,.93),R);vec3 k0=mix(A,Z,o);
   vec2 w=lab(m+t);float ink=mix(w.r,w.g,o);k0*=.72+.36*dot(n,normalize(vec3(-.2,-.6,.75)));k0+=vec3(.05,.08,.12)*h*.16;k0=mix(k0,mix(vec3(.97,.98,1.),vec3(.02,.17,.27),o),ss(.3,.7,ink));
   k0+=box(rf(normalize(n+vec3(0,-.13,0))))*.12*(1.-ink)+.13*ss(1.7,.5,length(t-vec2(-1.5,-2.1)));k0+=o*vec3(.08,.2,.18)*ss(4.,0.,length(t));c=k0;got=true;}
  else if(abs(ex)<3.85&&rr(p,B-.5,14.)<0.&&e.y>-h&&e.y<3.7){float y=(e.y+h)/(h+4.);c=mix(mix(vec3(.05,.12,.5),vec3(.02,.05,.24),y),mix(vec3(.12,.7,.72),vec3(.03,.36,.42),y),o);got=true;}
 }
 vec3 fr=mix(vec3(.13,.18,.42),vec3(.05,.07,.2),ss(-42.,42.,p.y));fr+=.35*ss(-1.4,-.4,d)*ss(10.,-42.,p.y);
 float m=cov(d);c=got?c:mix(fr,c,cov(di-1.));O=ov(pm(c,got?1.:m),sh);O.rgb+=lit*vec3(.1,.5,.5)*.16*ss(26.,0.,d)*(1.-O.a);}`,
}
