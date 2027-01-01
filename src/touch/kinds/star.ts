import { Spring, clamp, ease, type Kind, type State } from '../types'
import { noise, rub, tone } from '../sound'
const N = 8, FALL = .5, GAP = .085, OFF = -31, ON = -51
/** Where each shooting star comes in, and the point its path bends around. */
const from = [[104, -44, 20, -36], [130, -18, 40, -38], [62, -46, 0, -30], [134, 8, 30, 34], [84, -46, 16, -34], [128, -30, 30, -44], [24, -48, -14, -30], [120, -40, 34, -30]]
const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319]
/** A night sky under glass. A press calls down shooting stars; each one adds light to the crystal star until it is full. */
export const star: Kind = {
  id: 'star', label: 'Star', done: 'Starred', grid: [N, 2], crisp: true, size: 25, shift: 17, doneShift: 17,
  make() {
    const size = new Spring(1, 340, 13); let run = -1, sx = OFF, fill = 0, goal = 0, hit = 0, flash = 0, ring = 0, turn = 0, wild = 0, word = 0, px = 0, py = 0, slosh = 0, leave = -1, got = 0
    const press = (s: State) => {
      if (run >= 0) return
      if (s.on) { s.set(false); return }
      if (s.calm) { s.set(true); return }
      run = got = 0; leave = -1; tone(1760, 700, .5, .05); noise(5200, 1.4, .5, .05)
    }
    return {
      move(s, dx, dy) { if (Math.hypot(dx, dy) > 5 && !s.calm) rub(() => tone(1900 + Math.random() * 900, 1800, .1, .01), 90) },
      down(s) { tone(900, 640, .06, .08); if (!s.calm) size.v -= 1.6 },
      up(s, i) { if (i) press(s) }, key: press,
      changed(s) { if (s.on) goal = 1; else { goal = 0; if (!s.calm) { leave = 0; size.v -= 2; tone(1047, 392, .32, .09); noise(4200, 1.5, .25, .05) } } },
      step(s, dt) {
        const f = s.field, A = s.a; f.fill(0)
        if (s.calm) { run = leave = -1; fill = goal = s.on ? 1 : 0; sx = s.on ? ON : OFF; hit = flash = ring = wild = px = py = slosh = 0; size.x = 1; size.v = 0 } else {
          const put = (i: number, u: number, w: number, back: boolean) => {
            const [ax, ay, bx, by] = from[i], at = (k: number) => { const q = back ? 1 - k : k, p = clamp(q), r = 1 - p; return [r * r * ax + 2 * r * p * bx + p * p * sx, r * r * ay + 2 * r * p * by] }, [hx, hy] = at(u), [tx, ty] = at(Math.max(0, u - .42)), c = i * 4
            f[c] = tx; f[c + 1] = ty; f[c + 2] = hx; f[c + 3] = hy; f[(N + i) * 4] = w
          }
          if (run >= 0) {
            run += dt; for (let i = 0; i < N; i++) {
              const u = (run - i * GAP) / FALL; if (u <= 0) continue; const k = u * (.45 + .55 * u); if (u < 1.22) put(i, Math.min(1.3, k), clamp(u * 5) * clamp((1.22 - u) / .22), false)
              if (u >= 1 && got === i) { got++; goal = got / N; hit = 1; slosh = 1; size.v += .7 + got * .12; tone(notes[i], notes[i], .34, .07); tone(notes[i] * 2, notes[i] * 2, .2, .025, .01) }
            }
            if (got === N && fill > .93) { run = -1; flash = ring = 1; wild = 1; size.v += 4.2; for (const [q, n] of [1047, 1319, 1568, 2093].entries()) tone(n, n, .9, .05, q * .03); s.set(true, sx, 0) }
          }
          if (leave >= 0) { leave += dt; let live = false; for (let i = 0; i < 4; i++) { const u = (leave - i * .05) / .55; if (u < 1) live = true; if (u > 0 && u < 1) put(i, 1 - (1 - u) * (1 - u), 1 - u, true) } if (!live) leave = -1 }
          fill = ease(fill, goal, goal ? 13 : 9, dt); sx = ease(sx, s.on ? ON : OFF, 10, dt); hit = ease(hit, 0, 9, dt); flash = ease(flash, 0, 2.6, dt); ring = ring > 0 ? Math.max(0, ring - dt / .85) : 0; slosh = ease(slosh, 0, 2.4, dt)
          wild = ease(wild, 0, 1.1, dt); turn += dt * (.16 + s.hover * .35 + (run >= 0 ? 1.1 : 0) + wild * 3); px = ease(px, s.over ? s.x * .035 : 0, 5, dt); py = ease(py, s.over ? s.y * .06 : 0, 5, dt); size.to(1, dt)
        }
        A[0] = sx; A[1] = flash; A[2] = fill; A[3] = ring; A[4] = size.x; A[5] = turn; A[6] = Math.min(1.4, s.hover * .35 + (run >= 0 ? got / N * .5 : 0) + wild + (s.on ? .22 : 0)); A[7] = hit; A[8] = px; A[9] = py; A[10] = slosh; word = s.calm ? (s.on ? 1 : 0) : ease(word, s.on ? 1 : 0, 13, dt); A[11] = word
        return !s.calm
      },
    }
  },
  frag: `
float st5(vec2 p,float r,float rf_){const vec2 k1=vec2(.809016994,-.587785252),k2=vec2(-.809016994,-.587785252);p.y=-p.y;p.x=abs(p.x);p-=2.*max(dot(k1,p),0.)*k1;p-=2.*max(dot(k2,p),0.)*k2;p.x=abs(p.x);p.y-=r;vec2 ba=rf_*vec2(-k1.y,k1.x)-vec2(0,1);float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);}
vec3 dots(vec2 p,float S,float need,float sz,float seed){vec2 g=floor(p/S),h=vec2(hs(g+seed),hs(g+seed+17.)),e=p-(g+.2+.6*h)*S;float m=hs(g+seed+41.);if(m<need)return vec3(0);float b=(m-need)/(1.-need),tw=.72+.28*sin(uT*(1.2+2.6*h.x)+h.y*40.);float l=length(e),r=sz*(.6+.7*b);
 float v=ss(r+.45,r-.35,l)*(.45+.55*b)+.22*b*exp(-l*1.1);return mix(vec3(.72,.82,1.),vec3(1.,.90,.76),step(.66,h.y))*v*tw;}
vec3 sky(vec2 p){vec2 k=vec2(uA[8],uA[9]);float E=uA[6];vec3 c=mix(vec3(.018,.026,.105),vec3(.070,.095,.30),ss(-42.,46.,p.y+p.x*.10));
 // the Milky Way, a soft band with darker dust in it
 vec2 b=p-k*.5;float ax=(b.x*.30+b.y*.95+3.),cl=fb(b*vec2(.020,.034)+2.),du=fb(b*vec2(.045,.07)+11.);float band=exp(-ax*ax/360.)*ss(.22,.72,cl);c+=band*mix(vec3(.13,.17,.46),vec3(.38,.22,.50),ss(.35,.7,du))*(.62+.30*E);c*=1.-.40*band*ss(.50,.72,du);
 // a small spiral galaxy
 vec2 q=p-vec2(88.,1.)-k;q=vec2(q.x*.906-q.y*.423,q.x*.423+q.y*.906);q.y/=.46;q/=1.+E*.20;float r=length(q)+.01,a=atan(q.y,q.x);float w=2.*a+5.2*log(r+2.)-uA[5]*1.5,arm=pow(max(.5+.5*cos(w),0.),1.7);float gr_=ns(q*.55+3.)*.6+ns(q*1.2)*.4;
 float disc=exp(-r/11.5)*ss(34.,18.,r);vec3 gc=mix(vec3(.62,.66,1.),vec3(.95,.55,.86),ss(.35,.7,ns(q*.16+5.)));c+=disc*(.10+arm*(.75+.7*gr_))*gc*(1.05+.75*E);c+=vec3(1.,.86,.62)*(exp(-r*r/17.)*.95+exp(-r/4.6)*.34)*(1.+.35*E);
 float sp=hs(floor(q*1.1+60.));c+=ss(.93,1.,sp)*arm*disc*1.5;
 c+=dots(p-k*.4,9.,.70,.34,3.)*.55;c+=dots(p-k*.9+40.,17.,.55,.55,31.)*.9;c+=dots(p-k*1.7+90.,34.,.52,.85,73.)*1.1;return c;}
void main(){vec2 p=at();p.y-=uP.w*1.4;float d=rr(p,B,40.);vec4 sh=shd(p,B-1.,40.,4.,vec3(.03,.04,.16));sh.rgb+=vec3(.25,.3,.9)*.10*ss(16.,-12.,rr(p-vec2(4,17),B-18.,22.))*(1.-sh.a);
 vec2 o0=vec2(uA[0],0);vec2 st=(p-o0)/uA[4];float R=18.6,sd=st5(st,R,.46),far=length(p-o0);vec3 c=sky(p);
 // light from the star on the sky around it, and the wave when it is full
 float fl=uA[2];vec3 Y=vec3(1.,.80,.22);c+=Y*fl*(.30*exp(-max(sd,0.)*.13)+.13*exp(-max(sd,0.)*.035));c+=vec3(1.,.92,.7)*uA[7]*.34*exp(-max(sd,0.)*.16);
 float rg=(1.-uA[3])*215.;if(uA[3]>0.){float e=far-rg;c+=vec3(1.,.86,.5)*uA[3]*uA[3]*(.55*exp(-e*e/26.)+.20*exp(-max(-e,0.)*.05)*ss(2.,-3.,e));c+=dots(p+7.,8.,.45,.6,5.)*exp(-e*e/260.)*uA[3]*1.4;}
 // shooting stars: a hot head, a tail that thins and cools
 for(int i=0;i<8;i++){float m=texelFetch(F,ivec2(i,1),0).r;if(m<=.01)continue;vec4 f=texelFetch(F,ivec2(i,0),0);vec2 v=f.zw-f.xy;float L2=max(dot(v,v),.01),t=clamp(dot(p-f.xy,v)/L2,0.,1.),l=length(p-f.xy-v*t);float wd=mix(.2,1.15,t*t);
  c+=m*t*t*mix(vec3(.42,.58,1.),vec3(1.,.93,.70),t*t)*(ss(wd+.55,wd-.35,l)*1.1+.30*exp(-l*.55));float hl=length(p-f.zw);c+=m*vec3(1.,.95,.80)*(ss(1.75,.7,hl)+.55*exp(-hl*.42));}
 // the crystal: ten cut faces, clear until the light rises inside it
 if(sd<1.){float a=atan(st.x,-st.y),n10=a/.62831853,id=floor(n10),fr=fract(n10);float dir=(id+.5)*.62831853;vec2 fn=vec2(sin(dir),-cos(dir));float odd=mod(id,2.);fn=normalize(fn+(odd<.5?1.:-1.)*vec2(cos(dir),sin(dir))*.75);
  vec3 n=normalize(vec3(fn*.72,1.));float li=dot(n,normalize(vec3(mix(vec2(-.45,-.75),(uP.xy-o0)/70.,uP.z*.45),.7)));float r=length(st);float ridge=r*sin(min(fr,1.-fr)*.62831853);
  vec3 g=sky(p+fn*9.)*1.25+vec3(.30,.40,.72)*(.10+.62*pow(clamp(li,0.,1.),3.))+vec3(.75,.86,1.)*.55*ss(.62,.98,li)*ss(R,2.,r);
  float sy=mix(17.6,-20.5,fl)+sin(st.x*.42+uT*8.)*1.5*uA[10]*ss(1.02,.80,fl)+sin(st.x*.23-uT*5.)*uA[10]*ss(1.02,.80,fl);float in_=ss(-.5,.6,st.y-sy);
  vec3 y=mix(vec3(.93,.50,.03),vec3(1.,.80,.13),ss(.25,.72,li));y=mix(y,vec3(1.,.95,.58),ss(.74,1.,li));y+=vec3(1.,.8,.4)*.16*ss(13.,0.,r);y+=.26*uA[7]+vec3(1.,.95,.8)*uA[1]*.65;
  g=mix(g,y,in_*.97);g+=vec3(1.,.95,.72)*.75*ss(1.7,.2,abs(st.y-sy))*ss(.0,.06,fl)*ss(1.,.93,fl);
  g+=mix(vec3(.70,.82,1.)*.42,vec3(1.,.97,.75)*.40,in_)*ss(.75,.1,ridge)*ss(R,4.,r);
  float ed=ss(-2.1,-.7,sd);g=mix(g,mix(vec3(.80,.89,1.),vec3(1.,.93,.55),in_)*(.62+.5*clamp(li,0.,1.)),ed*.80);c=mix(c,g,ss(.55,-.45,sd*uA[4]));}
 float o=uA[11],lo=3.6*(1.-abs(2.*o-1.));vec2 fd=vec2(ss(.55,.1,o),ss(.45,.9,o)),w=labl(p,lo)*fd,ws=labl(p-vec2(0,1.3),lo)*fd,wb=labl(p,3.);c*=1.-.42*mix(wb.r,wb.g,o);c=mix(c,c*.3,(ws.r+ws.g)*.6);c=mix(c,vec3(1.,.985,.96),min(w.r+w.g,1.));
 vec2 gp=abs(p-o0-vec2(5.,-7.));float gl=uA[1]*uA[1];c+=vec3(1.,.95,.78)*gl*(ss(30.,0.,gp.x)*exp(-gp.y*1.7)+ss(30.,0.,gp.y)*exp(-gp.x*1.7)+exp(-length(gp)*.25)*.6);
 float x=clamp(1.+d/26.,0.,1.);vec2 g=gr(p,B,40.);vec3 n=normalize(vec3(g*pow(x,2.4)*.95,sqrt(max(.05,1.-pow(x,4.8)*.9))));vec3 r=rf(n);c+=box(r)*vec3(.62,.70,.90)*.62;c=mix(c,vec3(.42,.50,.92),.34*pow(max(1.-n.z,0.),2.5));c+=vec3(.35,.45,1.)*.30*ss(-7.,-2.,d)*ss(1.,-2.,d)*ss(8.,40.,p.y);c*=1.-.35*ss(-1.6,0.,d);
 O=ov(pm(c,cov(d)),sh);}`,
}
