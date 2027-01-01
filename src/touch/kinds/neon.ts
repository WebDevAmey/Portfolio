import { clamp, ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
const COUNT = .72
/** A neon sign. It counts you in, the gas catches with a flicker, and then you are live. Press during the count to cancel. */
export const neon: Kind = {
  id: 'neon', label: 'Go live', mid: '3', done: 'Live', size: 27,
  make() {
    let run = -1, n = 0, lit = 0, ring = 0, word = 0, strike = -1, after = 0, flip = 0
    const press = (s: State) => {
      if (s.calm) { s.set(!s.on); return }
      if (s.on) { s.set(false); after = 1; tone(110, 60, .3, .2); noise(1200, 2, .05, .16); return }
      if (run >= 0) { run = -1; after = ring; s.tell('Cancelled'); tone(330, 165, .16, .12, 0, 'triangle'); return }
      run = 0; n = 0; strike = -1
    }
    return {
      down() { tone(240, 160, .05, .14, 0, 'triangle'); noise(3800, 4, .02, .1) },
      up(s, i) { if (i) press(s) }, key: press,
      step(s, dt) {
        if (s.calm) { run = strike = -1; lit = ring = s.on ? 1 : 0; word = after = 0; flip = ring }
        if (run >= 0) {
          run += dt; const k = Math.floor(run / COUNT) + 1; if (k !== n && k <= 3) { n = k; s.write('Live', String(4 - k)); s.tell(String(4 - k)); tone(523, 523, .13, .13); tone(1046, 1046, .08, .04) }
          const u = run / COUNT; ring = Math.min(1, (Math.floor(u) + clamp((u % 1) * 2.6) ** .6) / 3); lit = 1 - .45 * clamp((u % 1 - .55) / .45); if (run >= COUNT * 3) { run = -1; strike = 0; tone(784, 784, .5, .13); tone(1175, 1175, .6, .06); s.set(true, 0, 0) }
        } else if (strike >= 0) {
          strike += dt; const q = Math.floor(strike * 34), fl = [1.5, .15, 0, 1.2, .1, .9, 1.3, .2, .05, 1.1, .5, 1.25, .8, 1.1, .95, 1.05][q]; ring = lit = fl ?? 1; if (fl !== undefined && fl > 1 && q % 3 === 0) noise(3600, 5, .025, .12); if (fl === undefined) strike = -1
        } else if (s.on) { lit = 1 + .035 * Math.sin(s.t * 2.2); ring = 1 } else { lit = ease(lit, 0, 7, dt); ring = after ? 1 : 0; after = ease(after, 0, 6, dt); if (after < .01) { after = 0; ring = 0 } if (lit < .004) lit = 0 }
        word = s.calm ? 0 : ease(word, run >= 0 ? 1 : 0, 22, dt); if (word < .004) word = 0
        if (!s.calm) { flip = ease(flip, s.on ? 1 : 0, 16, dt); if (flip < .004) flip = 0 } const a = s.a; a[5] = flip; a[0] = lit; a[1] = run >= 0 || s.on ? ring : ring * after; a[2] = word; a[3] = run >= 0 ? ring : 1; a[4] = run >= 0 ? 1 - (run / COUNT) % 1 : 0
        return !s.calm && (s.on || run >= 0 || lit > 0 || after > 0 || word > 0 || flip > 0)
      },
    }
  },
  frag: `
float cap(vec2 p){float w=uA[2];vec3 a=lab3(p);vec3 b=lab3(p/(1.+.22*uA[4]));return a.r*ss(.35,.0,w)*ss(.45,.0,uA[5])+b.b*ss(.5,1.,w)+a.g*ss(.35,.0,w)*ss(.55,1.,uA[5]);}
float soft(vec2 p,float l){float w=uA[2];vec3 a=textureLod(L,clamp(p/(2.*B)+.5,0.,1.),l).rgb;return a.r*ss(.35,.0,w)*ss(.45,.0,uA[5])+a.b*ss(.5,1.,w)+a.g*ss(.35,.0,w)*ss(.55,1.,uA[5]);}
void main(){vec2 p=at();p.y-=uP.w*1.4;float d=rr(p,B,40.);vec4 sh=shd(p,B,40.,4.,vec3(.10,.03,.05));vec2 g=gr(p,B,40.);float E=uA[0],RG=uA[1];
 // painted back plate
 vec3 c=mix(vec3(.155,.125,.150),vec3(.090,.070,.092),ss(-40.,40.,p.y));c+=(ns(p*1.4)-.5)*.014;
 // glass tube running round the edge, filling with light from the bottom up
 float rd=abs(rr(p,B-9.,31.));float along=1.-clamp(abs(atan(p.x/2.6,p.y))/3.14159,0.,1.);float have=uA[3]>.999?1.:ss((1.-uA[3])-.02,(1.-uA[3])+.02,along);float wide=uA[3]>.999?1.:ss((1.-uA[3])-.16,(1.-uA[3])+.10,along);float R=2.1;
 vec3 red=vec3(1.,.13,.15),hot=vec3(1.,.80,.74);
 // soft light thrown on the plate
 float s1=soft(p,2.5),s2=soft(p,4.2),s3=soft(p,5.6);c+=red*E*(.62*s1+.85*s2+.80*s3);c+=red*RG*wide*(.42*exp(-max(rd-R,0.)*.24)+.12*exp(-max(rd-R,0.)*.07));
 // shadow of the tubes on the plate
 c*=1.-.40*ss(5.,0.,abs(rr(p-vec2(0,3.2),B-9.,31.)))*(1.-.7*RG);c*=1.-.45*soft(p-vec2(0,3.),1.6)*(1.-.7*min(E,1.));
 vec3 off=vec3(.80,.72,.74);float cr=sqrt(max(0.,1.-rd*rd/(R*R)));float up=rr(p,B-9.,31.);float gy=dot(g,vec2(-.3,-.9))*sign(up)*rd/R;vec3 tb=off*(.40+.30*cr+.34*max(gy,0.))+vec3(.55)*pow(max(0.,1.-abs(gy-.55)*3.),2.);
 vec3 on_=mix(red*1.05,hot,ss(.25,.95,cr)*.85);c=mix(c,mix(tb,on_*min(RG*1.1,1.15),clamp(RG*have,0.,1.)),ss(R+.45,R-.45,rd));
 // the word, bent from the same tube
 float a=cap(p),in_=soft(p,1.7);float ez=.7;vec2 wg=vec2(soft(p+vec2(ez,0),1.)-soft(p-vec2(ez,0),1.),soft(p+vec2(0,ez),1.)-soft(p-vec2(0,ez),1.));float wl=dot(wg,normalize(vec2(.3,.9)));vec3 wo=off*(.78+.55*wl)+.22*ss(.62,.95,in_);vec3 wi=mix(red*1.1,vec3(1.,.90,.86),ss(.38,.86,in_));c=mix(c,mix(wo,wi*min(.35+E*.75,1.15),clamp(E*1.4,0.,1.)),a);
 float x=clamp(1.+d/14.,0.,1.);vec3 n=normalize(vec3(g*pow(x,2.4)*.95,sqrt(max(.05,1.-pow(x,4.8)*.9))));c+=box(rf(n))*vec3(.85,.85,.95)*.42;c+=vec3(.8,.75,.9)*.035*ss(6.,-30.,p.y+p.x*.12)*ss(0.,-3.,d);c*=1.-.35*ss(-1.6,0.,d);c+=red*.16*RG*ss(-5.,-1.,d)*ss(.5,-1.,d);
 vec4 s=ov(pm(c,cov(d)),sh);float gl=.16*RG*exp(-max(d,0.)*.09)*ss(46.,8.,d)*(uA[3]>.999?1.:uA[3]);s.rgb+=red*gl*(1.-s.a)*.8;s.a=min(1.,s.a+gl*(1.-s.a)*.55);O=s;}`,
}
