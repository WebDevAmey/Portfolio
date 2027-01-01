import { Spring, clamp, smooth } from '../slide'
import { picture, say, type Kind } from './common'
type C = CanvasRenderingContext2D
/** One fir sprig with berries, drawn like a woodblock print. */
const sprig = (c: C, x: number, y: number, a: number, s: number, berries: boolean) => {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.strokeStyle = '#4d6b52'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(0, 10); c.quadraticCurveTo(1.2, 0, 0, -11); c.stroke(); c.lineWidth = 0.75
  for (let i = 0; i < 9; i++) { const t = 8 - i * 2.05, l = 6.4 - Math.abs(i - 3) * 0.55; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0.4, t); c.quadraticCurveTo(k * l * 0.5, t - 1.4, k * l, t - 4.2); c.stroke() } }
  if (berries) for (const [bx, by] of [[-2.2, 10.5], [1.8, 11.6], [0.2, 8.6]]) { c.fillStyle = '#8c1d2b'; c.beginPath(); c.arc(bx, by, 1.75, 0, 7); c.fill(); c.fillStyle = 'rgba(255,235,225,.75)'; c.beginPath(); c.arc(bx - 0.5, by - 0.6, 0.45, 0, 7); c.fill() } c.restore()
}
const star = (c: C, x: number, y: number, r: number) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, k = i % 2 ? r * 0.24 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) } c.fill() }
const spots: [number, number, number, number][] = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) { const h = Math.sin(r * 91.7 + i * 47.3) * 0.5; spots.push([-170 + i * 32 + (r % 2) * 16, -36 + r * 24, h * 1.5 + (i % 2 ? 0.5 : -0.5), 0.86 + h * 0.12]) }
const clear = (x: number, y: number) => !(x > -72 && x < 137 && Math.abs(y) < 23)
const frag = picture(700, 264, `
const vec3 GR=vec3(.035,.115,.085);
float hill(float x){return 25.+3.2*sin(x*.021+1.)+1.6*sin(x*.057)+ns(vec2(x*.4,1.))*.9;}
vec3 snowc(vec2 p,float y0){float d=p.y-y0;float n=fbm(p*.35);vec3 c=mix(vec3(.93,.95,.97),vec3(.50,.62,.66),sat(d/20.+.18-n*.25));c+=.35*pow(h2(floor(p*2.4)),42.)*step(.5,ns(p*.5));return c;}
void bulb(vec2 p,vec2 b,float on,float r,vec3 tint){float d=length(p-b);add(tint*on*(exp(-d*d/(r*r*.9))*1.1+.24*exp(-d/(r*2.6))+.03*exp(-d/(r*6.)))*(1.-.0*d));}
void fir(vec2 p,vec2 foot,float s,float g,float fog){if(g<.02)return;vec2 q=(p-foot)/s;q.y/=max(g,.05);q.x/=mix(.55,1.,sat(g));q.x+=q.y*q.y*.0009*(1.-g)*6.;vec4 c=spr(uB,q+vec2(0,57.),vec2(88,128));c.rgb=mix(c.rgb,vec3(.10,.22,.19)*c.a,fog);put(c*sat(g*6.));}
void pic(vec2 p){
  float open=Q[0],lx=Q[1],ly=Q[2],la=Q[3],lo=Q[4],lights=Q[8],peek=Q[9],press=Q[13],warm=lights;
  float tie=Q[20],off=Q[21];float d=pill(p,0.);drop(p);
  // the box: board covered in dark green linen, a night scene inside
  vec2 n=pilln(p);float weave=.5+.25*sin(p.x*3.1)+.25*sin(p.y*3.1);vec3 rim=vec3(.055,.17,.125)*(.8+.35*weave);rim*=.75+.65*sat(dot(n,LT)*.5+.5);lay(rim,cv(d));
  float in0=pill(p,-5.);float ina=cv(in0);
  vec3 sky=mix(vec3(.010,.036,.032),vec3(.045,.145,.12),smoothstep(-44.,30.,p.y));sky+=vec3(.16,.115,.05)*warm*exp(-dot((p-vec2(30,6))*vec2(.007,.022),(p-vec2(30,6))*vec2(.007,.022)))*1.1;
  for(int i=0;i<14;i++){float f=float(i);vec2 b=vec2(h1(f+2.)*330.-165.,h1(f+40.)*50.-36.);float r=2.5+5.*h1(f+9.);float e=smoothstep(r+1.,r-1.,length(p-b));sky+=vec3(1.,.72,.36)*e*.07*(.4+.6*h1(f*3.))*(.25+warm);}
  float far=hill(p.x*1.6+90.)-9.;sky=mix(sky,snowc(p,far)*vec3(.30,.44,.44),smoothstep(-.6,.6,p.y-far));
  acc.rgb=mix(acc.rgb,sky,ina);
  if(ina>0.){vec4 keep=acc;
    fir(p,vec2(-83,20),.36,Q[6],.5);fir(p,vec2(152,23),.40,Q[7]*.96,.5);fir(p,vec2(136,24),.27,Q[7],.62);
    float s=snow(p,time,.42)*Q[10];add(vec3(.55,.62,.62)*s*.5);
    // a string of lights along the top
    float wy=-31.+4.5*cos(p.x*6.2831853/56.);lay(vec3(.01,.02,.018),.75*smoothstep(.75,.2,abs(p.y-wy)*.93)*step(-92.,p.x));
    float wi=floor((p.x+4.)/16.);for(float k=-1.;k<=1.;k++){float i=wi+k,x=i*16.+4.;if(x<-90.||x>150.)continue;vec2 b=vec2(x,-28.4+4.5*cos(x*6.2831853/56.));float on=smoothstep(0.,.16,lights*1.25-(x+92.)/242.);on*=.82+.18*sin(time*2.3+i*2.4);lay(vec3(.42,.31,.16),smoothstep(1.9,1.2,length((p-b)*vec2(1.25,1.)))*.9);bulb(p,b,on,2.1,vec3(1.,.70,.32));}
    // the words, cut from brass
    vec2 tp=p;float t=mask(tp).g,h0=soft(tp-vec2(.7,1.3)*.6,1.).g,h9=soft(tp+vec2(.7,1.3)*.6,1.).g;lay(vec3(0,.012,.01),soft(tp-vec2(1.2,2.4),2.2).g*.75);float sh=.55+.45*sin(tp.x*.022+tp.y*.05-Q[14]*7.);vec3 br=mix(vec3(.62,.42,.17),vec3(1.,.86,.56),sat(.34+sh*.4+(h9-h0)*1.1+warm*.14));lay(br*(.72+.38*warm),t);
    
    float hy=hill(p.x);vec3 sn=snowc(p,hy);sn=mix(sn*vec3(.62,.76,.76),sn*vec3(1.05,.98,.86),warm*.75*exp(-abs(p.x+90.)*.006));float sa=smoothstep(-.7,.7,p.y-hy);lay(sn,sa);
    float bs=exp(-pow((p.x+116.)/20.,2.)-pow((p.y-34.)/3.4,2.))*sat(Q[5]);lay(vec3(.10,.2,.2),bs*.55);
    acc=mix(keep,acc,ina);
    float edge=sat(1.+in0/9.);dim(1.-ina*(.62*edge*edge*sat(dot(n,LT)*.6+.55)+.12*edge));}
  // the big tree stands taller than the box
  vec2 foot=vec2(-116,35.5);vec2 pk=(p-vec2(-73,30.5))/.60;float pg=Q[11];
  if(pg>.02){lay(vec3(.10,.2,.2),.5*pg*exp(-pow((p.x+73.)/19.,2.)-pow((p.y-31.)/3.,2.))*step(p.y,40.));pk.y/=max(pg,.05);pk.y+=24.;put(spr(uC,pk,vec2(84,60))*sat(pg*5.));}
  float tg=Q[5];if(tg>.02){vec2 q=(p-foot)/.90;q.y/=tg;q.x/=mix(.6,1.,sat(tg));q.x+=Q[15]*q.y*q.y*.0011;vec2 sp=q+vec2(0,57.);
    if(p.y>-46.)lay(vec3(0,.02,.015),shade(uB,sp-vec2(5.,4.),vec2(88,128),4.2)*.45*ina);vec4 c=spr(uB,sp,vec2(88,128));c.rgb*=mix(vec3(.90,.91,.87),vec3(1.12,1.02,.90),warm);put(c*sat(tg*6.));
    const vec2 B[8]=vec2[8](vec2(-6,-42),vec2(6,-55),vec2(-14,-31),vec2(16,-34),vec2(1,-28),vec2(-19,-17),vec2(3,-14),vec2(20,-19));for(int i=0;i<8;i++){float on=smoothstep(.25+float(i)*.07,.4+float(i)*.07,lights)*(.75+.25*sin(time*2.1+float(i)*1.9))*sat(tg*2.-1.);bulb(q,B[i]+vec2(0,2),on,1.7,vec3(1.,.74,.38));}
    float so=smoothstep(.85,1.,lights);vec2 sc=q-vec2(0,-110.);bulb(q,vec2(0,-110.),so*.55,5.,vec3(1.,.72,.34));float ray=max(exp(-abs(sc.x)*1.6)*exp(-abs(sc.y)*.13),exp(-abs(sc.y)*1.6)*exp(-abs(sc.x)*.13));add(vec3(1.,.85,.6)*ray*so*(.35+.12*sin(time*1.7)));}
  // the lid
  if(lo>.003){vec2 q=rot(la)*(p-vec2(lx,ly))/Q[12];float hgt=(1.-press)*1.;vec4 under=acc;
    float sd=pill(q-vec2(2.+Q[14]*3.,6.+3.*open*8.*min(1.,open*4.)*.0),0.);float in1=mix(cv(d),1.,.0);lay(vec3(0,.02,.015),.62*sat(1.-(sd+5.)/16.)*cv(d)*smoothstep(0.,.03,open+peek*.03)); if(open>.004)lay(vec3(.17,.13,.12),.32*pow(sat(1.-(pill(q-vec2(3,12),-7.)+9.)/27.),2.)*(1.-cv(d)));
    float ld=pill(q,1.2),A=cv(ld);vec2 ln=pilln(q);
    float fi=fbm(q*vec2(.9,1.2)),fo=ns(q*vec2(3.,.35))*.5+ns(q*vec2(.4,3.2)+5.)*.5;vec3 pa=vec3(.905,.858,.765)*(1.+(fi-.5)*.07+(fo-.5)*.05);pa*=1.-.10*step(.93,h2(floor(q*2.2)))*step(.6,ns(q*.3));
    // the folds of the wrapping paper: broad, nearly flat, with one crease near each end
    float fold=ns(q*vec2(.016,.034)+3.)-ns((q+vec2(2.5,5.))*vec2(.016,.034)+3.);pa*=1.+fold*.62;
    for(int i=0;i<2;i++){float cx=i==0?-150.+q.y*.32:148.-q.y*.27;float e=q.x-cx;pa*=1.+.13*exp(-pow((e+.7)/.7,2.))-.17*exp(-pow((e-.6)/.8,2.))+(i==0?-1.:1.)*.05*smoothstep(3.,-3.,e)*(i==0?1.:-1.);}
    vec4 ar=art(q);pa=mix(pa,ar.rgb/max(ar.a,.001)*(.94+.12*fi),ar.a*(.86+.1*fo));
    vec3 m=mask(q);float cutx=-100.+off*190.+off*off*90.;float lab=smoothstep(cutx-8.,cutx-26.,q.x),old=smoothstep(cutx+8.,cutx+26.,q.x);float t1=art(q+vec2(0,100)).a;float foil=m.b;float fx=.5+.5*sin((q.x-Q[16]*1.2)*.035+q.y*.06+fi*2.2);pa=mix(pa,mix(vec3(.50,.32,.12),vec3(1.,.87,.58),fx*fx),foil*.95);
    float le0=soft(q+vec2(.5,1.)*.55,1.).r,le1=soft(q-vec2(.5,1.)*.55,1.).r;pa*=1.-.30*sat(le1-le0)*(1.-m.r)*lab;pa+=.16*sat(le0-le1)*(1.-m.r)*lab;pa=mix(pa,vec3(.075,.165,.12)*(.92+.2*fo)*(1.+.5*(le1-le0)*lab),max(t1*old,m.r*lab));
    // rolled edge
    float ed=sat(1.+ld/5.5);float up=dot(ln,LT);pa*=1.+ed*ed*(.17*sat(up)-.40*sat(-up));pa+=.18*smoothstep(1.5,.2,abs(ld+1.6))*sat(up);pa*=1.-.05*smoothstep(-20.,42.,q.y);
    // under the bow: a gold paper seal with an arrow pressed into it
    {vec2 g=q-vec2(-112,0);float a=atan(g.y,g.x),r=length(g);float se=r-18.2-.75*cos(a*22.);pa*=1.-.40*sat(1.-(length(g-vec2(1.,2.))-18.)/4.)*step(0.,se);float hx=sin(g.x*.09+g.y*.13+fi*2.+(q.x-Q[16])*.02)*.5+.5;vec3 go=mix(vec3(.58,.38,.15),vec3(1.,.88,.60),sat(hx*.75+.12+dot(g,LT)*.012));go*=.96+.10*ns(g*2.4);
      float ring=abs(r-14.6);go*=1.-.30*smoothstep(.9,.1,abs(ring-.0))*1.;go+=.22*smoothstep(1.,.1,abs(r-13.6));vec2 v=vec2(g.x-2.6,abs(g.y));float ch=abs(dot(v,normalize(vec2(1.,1.)))+.0)-1.55;ch=max(ch,v.y-7.4);ch=max(ch,-(v.x+9.));vec2 v2=vec2(g.x-2.6+.7,abs(g.y+1.));float c2=max(abs(dot(v2,normalize(vec2(1.,1.))))-1.55,v2.y-7.4);go*=1.-.50*cv(ch);go+=vec3(1.,.9,.65)*.25*(1.-cv(ch))*cv(c2);
      go*=1.+.20*smoothstep(1.6,.2,abs(se+.9))*dot(normalize(g+1e-4),LT);pa=mix(pa,go,cv(se));}
    // velvet ribbon round the lid. let go, it slips off over both edges
    float gap=54.*smoothstep(.02,.34,off);
    float rx=q.x+112.;float rw=11.5;float slip=cv(gap-abs(q.y)-abs(rx)*.25*sign(gap))*step(.0,1.);float ra=cv(abs(rx)-rw)*slip;pa*=1.-.34*sat(1.-(abs(rx-1.6)-rw)/4.)*(1.-ra)*slip;float pile=h2(floor(q*3.2));float rc=rx/rw;vec3 ve=vec3(.44,.030,.060)*(.70+.34*pile+.30*smoothstep(.55,1.,abs(rc))+.22*exp(-pow((rc+.35)/.35,2.)));ve*=1.+ed*(.35*sat(up)-.5*sat(-up));ve*=1.-.25*smoothstep(.93,1.,abs(rc));pa=mix(pa,ve,ra);
    vec4 top=vec4(pa,1.)*A*lo;put(top);
    vec2 bz=vec2(184,140)*.86;const vec2 BG=vec2(6,5);float bf=tie*29.;float ff=off*off;float bo=lo*(1.-smoothstep(.62,1.,off));vec2 bp=q-vec2(-112.+off*190.+ff*30.,2.-34.*off+128.*ff);bp=rot(Q[17]-off*.55+sin(off*7.)*.10)*bp;bp.x=-bp.x;bp/=vec2(1.+Q[18]*.5,1.-Q[18]*.6);bp.y-=-6.+13.;bp/=1.;bp.y+=0.;
    float lift=4.+Q[19]*4.;lift+=off*16.;lay(vec3(.12,.03,.03),celshade(uA,bp-vec2(-lift*.7,lift*1.25),bz,BG,floor(bf+.5),3.2+off)*.55*bo*A);lay(vec3(.10,.02,.02),celshade(uA,bp-vec2(-1.,1.8),bz,BG,floor(bf+.5),1.6)*.4*bo*A*(1.-off));vec4 b=cel(uA,bp,bz,BG,bf);b.rgb*=.93+.12*Q[19];put(b*bo);
  }
}`, 130)
const LATCH = 92, TRAVEL = LATCH + 236
/** A present. Pull the ribbon and the bow comes undone; then the lid slides off and a small winter stands up inside. */
export const gift: Kind = {
  id: 'gift', words: ['Slide to open', 'Opening', 'Merry Christmas'], travel: TRAVEL, first: { px: LATCH, word: 'Pull the ribbon' }, after: 40,
  look: { frag, w: 700, h: 264, ox: 130, sprites: ['bow', 'tree', 'parcels'], art: (c) => { for (const [i, [x, y, a, s]] of spots.entries()) if (clear(x, y) && Math.abs(x + 112) > 17) sprig(c, x, y, a, s, i % 2 === 0); c.fillStyle = '#000'; say(c, 'Pull the ribbon', 40, 101, 26) }, mask: [(c) => say(c, 'Slide to open', 33, 1, 28), (c) => say(c, 'Merry Christmas', 42, 1, 24, 650), (c) => { for (const [i, [x, y]] of spots.entries()) { const sx = x + 16, sy = y + (i % 3) - 1; if (clear(sx, sy) && Math.abs(sx + 112) > 16) star(c, sx, sy, i % 2 ? 3.4 : 2.3) } }] },
  scene() {
    const big = new Spring(0), mid = new Spring(0), end = new Spring(0), box = new Spring(0), fly = new Spring(0), lights = new Spring(0), tilt = new Spring(0), squash = new Spring(0), sway = new Spring(0), peek = new Spring(0), tie = new Spring(0), off = new Spring(0); let was = 0, shine = 0
    return {
      q: [], step(dt, s, hand, calm) {
        const at = s.u * TRAVEL - LATCH, open = s.loose || at > 4, x = open ? at : Math.max(0, at), u = x / 236, sv = open ? (s.v * TRAVEL) / 236 : 0, edge = x - 168; tie.to = open ? 1 : clamp((s.u * TRAVEL) / LATCH + (s.phase === 'idle' ? hand.hover * 0.06 : 0)); tie.step(dt, 900, 56); off.to = open ? 1 : 0; off.step(dt, open ? 20 : 90, open ? 9 : 19)
        const gone = s.phase === 'done' || s.phase === 'busy'; fly.to = gone ? 1 : 0; fly.step(dt, gone ? 26 : 60, gone ? 10.2 : 15.5)
        const seen = (at: number) => clamp((edge - at) / 26) // each thing stands up once the lid has cleared it, and lies down before it returns
        big.to = Math.max(seen(-98), gone ? 1 : 0); mid.to = Math.max(seen(-44), gone ? 1 : 0); end.to = gone ? 1 : 0; box.to = Math.max(seen(-60), gone ? 1 : 0)
        big.step(dt, 170, 15.5); mid.step(dt, 210, 16); end.step(dt, 190, 15.5); box.step(dt, 220, 17); lights.to = gone ? 1 : 0; lights.step(dt, gone ? 7.5 : 60, gone ? 5.4 : 15)
        const a = clamp((s.v - was) * 0.02, -1, 1); was = s.v; tilt.to = clamp(-sv * 0.045, -0.16, 0.16) + (open ? 0 : clamp(tie.x * 2, 0, 1) * 0.07) + hand.hover * 0.03 * clamp(hand.mx / 160, -1, 1); tilt.step(dt, 220, 11); squash.to = hand.press * 0.075; squash.v += a * 0.6; squash.step(dt, 420, 19); sway.v += clamp(big.v, -6, 6) * dt * 0.8; sway.step(dt, 90, 5.5); peek.to = hand.hover * (s.phase === 'idle' && open ? 1 : 0); peek.step(dt, 200, 22); shine += dt
        if (calm) [big, mid, end, box, fly, lights, tilt, squash, sway, peek, tie, off].forEach((k) => k.rest())
        const f = Math.max(0, fly.x), lx = x + peek.x * 5 + f * 70, ly = f * f * 58
        this.q = [Math.max(u, 0), lx, ly, -f * 0.2, 1 - smooth(0.5, 1, f), Math.max(0, big.x), Math.max(0, mid.x), Math.max(0, end.x), clamp(lights.x), peek.x, clamp(lights.x * 1.4), Math.max(0, box.x), 1 - f * 0.03, hand.press, Math.min(1, Math.abs(sv) * 0.2), sway.x, hand.mx * hand.hover + x, tilt.x, squash.x, 1 - hand.press, clamp(tie.x), clamp(off.x)]
        return ![big, mid, end, box, tilt, squash, sway, peek, fly, lights, tie, off].every((k) => k.still(0.0015))
      },
    }
  },
}
