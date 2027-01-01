import { Spring, clamp, smooth } from '../slide'
import { picture, say, type Kind } from './common'
const frag = picture(420, 220, `
vec3 night(vec2 p,float b){ // the street outside, out of focus
  vec3 c=mix(vec3(.035,.065,.13),vec3(.13,.15,.23),smoothstep(-42.,20.,p.y));c+=vec3(.42,.20,.07)*exp(-pow((p.y-34.)/22.,2.))*.6;
  for(int i=0;i<22;i++){float f=float(i);vec2 q=vec2(h1(f+3.)*350.-175.,mix(-22.,38.,pow(h1(f+50.),.6)));float r=(3.+7.*h1(f+7.));float l=length(p-q);float e=smoothstep(r+1.2+b*4.,r-1.-b*4.,l)*(.75+.45*smoothstep(r-2.5,r,l));vec3 t=mix(vec3(1.,.60,.24),vec3(1.,.84,.6),h1(f+90.));if(i%7==3)t=vec3(.95,.22,.16);if(i%7==5)t=vec3(.30,.78,.62);c+=t*e*(.12+.2*h1(f+21.))*(.9+.1*sin(time*.8+f));}
  return c;}
void pic(vec2 p){p.y-=Q[15];float rise=Q[10],hit=Q[13]>=0.?1.:0.,slip=max(Q[13],0.);
  vec2 M=vec2(Q[0],Q[1]);float wipe=Q[3],grow=Q[4],mt=Q[5],glow=Q[8];vec2 mp=vec2(Q[6],Q[7]);
  float d=pill(p,0.),A=cv(d);drop(p);vec2 n=pilln(p);float up=dot(n,LT);
  // painted wooden frame
  float gr=fbm(vec2(p.x*.05,p.y*1.1));vec3 fr=vec3(.90,.895,.87)*(.97+.06*gr);float bev=sat(1.+d/3.2);fr*=1.+.10*bev*sat(up)-.30*bev*sat(-up);float ig=pill(p,-6.5);fr*=1.-.32*smoothstep(-2.2,.2,ig)*0.+0.;fr*=1.-.22*sat(1.-(ig-0.)/2.4)*sat(up*.7+.5);lay(fr,A);
  float G=cv(ig);
  if(G>0.){
    // frost: ferns of ice, thickest where the glass is coldest
    vec2 fp=p;vec4 ic=texture(uB,fp/vec2(336,84)+.5,-.6);float fern=ic.r;float fx=texture(uB,(fp+vec2(.7,1.1))/vec2(336,84)+.5,-.4).r-texture(uB,(fp-vec2(.7,1.1))/vec2(336,84)+.5,-.4).r;
    float cr=fbm(p*.33+4.);
    // where the mitten has been
    float ed=wipe+16.*cos(clamp((p.y-Q[1]*.4)/42.,-1.,1.)*1.35)-13.+(ns(vec2(p.y*.55,2.))-.5)*7.;float w=smoothstep(3.,-4.,p.x-ed);float stay=smoothstep(-7.5-6.*ns(p*vec2(.12,.2)+8.),-3.5,ig);w*=1.-stay;
    // on the way back ice grows in from the edges, needle by needle
    float reach=1.35*grow-(-ig/36.)*.72-(fern<.01?.2:(1.-fern)*.42)-cr*.12;w*=1.-smoothstep(-.02,.06,reach)*step(.001,grow);
    float t=mask(p).r;float melt=mt*smoothstep(22.,4.,length(p-mp)+cr*9.-4.);float clr=max(w,max(smoothstep(.25,.75,t)*(1.-.0*w),melt*.85));
    // drops left behind
    vec2 off=vec2(0);float wet=0.,rim=0.;for(int k=0;k<2;k++){float cs=k==0?11.:6.;vec2 g=p/cs+float(k)*4.3;vec2 id=floor(g),f=(fract(g)-.5);float h=h2(id+float(k)*7.);vec2 o=(vec2(fract(h*13.),fract(h*29.))-.5)*.5;float r=(.10+.20*fract(h*57.))*step(k==0?.82:.86,h);vec2 v=f-o;v.x*=1.+.2*sin(v.y*9.);float l=length(v);if(r>0.&&l<r){off+=v/r*(l/r)*9.;wet=1.;rim=max(rim,smoothstep(.55,1.,l/r));}}
    float lane=floor(p.x/19.),lh=h1(lane+3.);float dx=lane*19.+9.5+(lh-.5)*10.+sin(p.y*.21+lh*9.)*1.4;float hd=-26.+58.*fract(lh*7.)*sat((wipe-dx-14.)/120.)+0.;float run=step(.62,lh)*smoothstep(1.35,.7,abs(p.x-dx))*step(p.y,hd)*step(-34.,p.y);float bead=step(.62,lh)*smoothstep(2.4,1.6,length((p-vec2(dx,hd))*vec2(1.15,.85)));wet=max(wet,bead);if(bead>0.)off+=(p-vec2(dx,hd))*3.;
    wet*=w;run*=w;off*=w;
    vec3 v=night(p-off*1.5,0.);float sn=snow(p*vec2(1.,1.),time*1.15,.5);v+=vec3(.8,.86,.95)*sn*.42;
    // a sign across the street, seen through the glass
    vec2 sp=p-off*.28;vec3 a3=mask(sp),b3=soft(sp,3.6),c3=soft(sp,5.2);float s0=mix(a3.g,a3.b,hit),g1=mix(b3.g,b3.b,hit),g2=mix(c3.g,c3.b,hit);v+=vec3(1.,.42,.13)*(g1*.42+g2*.75)*glow;v=mix(v,vec3(1.,.93,.80),s0*(.35+.65*glow));
    // someone outside
    if(rise>.003){vec2 sq=p-off*.4-vec2(60.,12.+(1.-rise)*80.);sq.y-=40.;sq=rot(Q[14])*sq;sq.y+=40.;vec4 sm=cel(uC,sq/.95,vec2(76,88),vec2(4,2),Q[11]);vec3 sc=sm.rgb/max(sm.a,.01);sc*=mix(vec3(.58,.70,.92),vec3(1.05,.86,.68),sat(.42-sq.x/70.)*(.45+.55*glow));v=mix(v,sc,sm.a);v+=vec3(.8,.86,.95)*snow(p+31.,time*1.4,.22)*.35*sm.a;}
    if(Q[12]>=0.&&hit<.5){float b=Q[12];vec2 bp=mix(vec2(42.,-11.),vec2(-94.,-2.),b)-vec2(0,38.*b*(1.-b));float br=mix(2.6,25.,b*b);vec2 e=(p-bp)/br;float l=length(e)+(ns(p*.35+b*20.)-.5)*.16;vec3 bc=mix(vec3(.52,.62,.78),vec3(1.,.985,.96),sat(.62-dot(e,vec2(.30,.62))))*(.92+.12*ns(p*.9));v=mix(v,bc,cv((l-1.)*br));}
    v+=vec3(.75,.85,1.)*(rim*.0+bead*.12+run*.05);v*=1.-.35*rim*w*.6;float hl=wet*smoothstep(.5,.0,length(fract(off*.12)-.5));
    float haze=.05+.16*exp(-max(ed-p.x,0.)/26.)+.10*ns(vec2(p.x*.03,p.y*.9))*exp(-max(ed-p.x,0.)/70.);v=mix(v,vec3(.62,.72,.82),haze*w*(1.-wet)*(1.-s0*.6));
    // the snowball bursts on the glass, sticks, then slides down
    if(hit>.5&&slip<1.){float ss=slip*slip*(3.-2.*slip);vec2 bc=vec2(-94.,-2.+ss*66.);vec2 e=(p-bc)/vec2(51.+4.*ss,31.+8.*ss);float an=atan(e.y,e.x);float lump=(fbm(p*.075+vec2(0,-ss*4.))-.5)*.62+.10*sin(an*7.+1.)+.07*sin(an*13.+4.);float f=length(e)+lump;float cvr=smoothstep(1.,.965,f);
      float top=smoothstep(4.,-4.,p.y-bc.y);float str=step(.52,ns(vec2(p.x*.16,3.)))*top*step(abs(e.x),.8)*smoothstep(.35,.62,ns(vec2(p.x*.5,p.y*.11))-ss*.35+.1)*step(-33.,p.y)*step(.02,ss);
      vec2 g=p/5.5;vec2 id=floor(g),h=fract(g)-.5;float hh=h2(id+3.);float dots=step(.62,hh)*cv((length(h-(vec2(fract(hh*31.),fract(hh*53.))-.5)*.5)-.30*fract(hh*17.))*5.5)*step(1.,f)*step(f,1.55)*(1.-smoothstep(.25,.8,ss));
      float hg=fbm(p*.11+vec2(0,-ss*6.))-fbm(p*.11+vec2(.10,.17)+vec2(0,-ss*6.));vec3 sc=mix(vec3(.66,.75,.87),vec3(1.,.99,.97),sat(.72+hg*3.4-e.y*.20-smoothstep(.75,1.,f)*.22));sc+=.35*pow(h2(floor(p*2.6)),40.);v=mix(v,vec3(.02,.04,.08),.35*smoothstep(1.16,.98,f)*(1.-cvr));v=mix(v,sc,max(cvr,max(dots,str*.72)));}
    vec3 bk=night(p,1.);vec3 ice=mix(vec3(.60,.715,.81),vec3(.965,.98,.995),sat(fern*.95+cr*.42-.06));ice*=1.+fx*.38;ice+=.5*pow(h2(floor(p*2.6)+floor(time*0.)),46.);ice=mix(ice,bk*1.5+.25,.10*(1.-fern));ice*=1.-.12*smoothstep(-10.,42.,p.y);
    // thick crust pushed up at the edge of the wipe, and round the written letters
    float ts=soft(p+vec2(.5,.9),1.4).r-soft(p-vec2(.5,.9),1.4).r;ice*=1.+ts*.35*(1.-t);float ridge=exp(-pow((p.x-ed-3.5)/3.2,2.))*(1.-stay)*step(-160.,wipe)*(1.-step(.001,grow));ice+=.12*ridge;
    vec3 under=mix(v,mix(vec3(.055,.115,.20),bk*.7,.35),smoothstep(.0,.6,t)*(1.-w));under=mix(under,mix(vec3(.42,.52,.62),v,.45),melt*(1.-w)*(1.-t));
    vec3 k=mix(ice,under,clr);
    // glass
    k+=vec3(.8,.9,1.)*.05*smoothstep(26.,0.,abs(p.x-p.y*.9-60.-mp.x*.06))*w;k*=1.-.55*pow(sat(1.+ig/7.),2.)*sat(up*.7+.45);
    // snow on the sill
    float sy=34.5-5.5*pow(sat(abs(p.x)/126.),3.)*0.-2.4*ns(vec2(p.x*.05,4.))-1.4*ns(vec2(p.x*.19,9.))+9.*smoothstep(100.,166.,abs(p.x))*-1.;float sa=smoothstep(-.8,.8,p.y-sy);vec3 sc=mix(vec3(.97,.98,1.),vec3(.66,.75,.85),sat((p.y-sy)/9.));k=mix(k,sc*(.96+.08*cr),sa);
    acc.rgb=mix(acc.rgb,k*A,G);}
  // the mitten
  vec2 z=vec2(104,132)*.80;vec2 q=rot(Q[2])*(p-M-vec2(0,34.))+vec2(0,34.);q/=vec2(1.+Q[9]*.06,1.-Q[9]*.04);float lf=1.-Q[9];
  lay(mix(vec3(.17,.14,.13),vec3(.05,.08,.14),A),shade(uA,q-vec2(3.+lf*3.,5.+lf*4.),z,4.4)*mix(.22,.42,A));lay(vec3(.05,.06,.10),shade(uA,q-vec2(1.5,2.5),z,2.)*.35*A);put(spr(uA,q,z));
}`)
/** A frozen window. A knitted mitten wipes it clear; let go too soon and the ice grows back. Wait a moment, and someone outside makes it a better deal. */
export const frost: Kind = {
  id: 'frost', words: ['Slide to reveal', 'Revealing', '20% off'], encore: '30% off', travel: 238, after: 40,
  look: { frag, w: 420, h: 220, sprites: ['mitten', 'frost', 'snowman'], art: () => {}, mask: [(c) => say(c, 'Slide to reveal', 34, -2, 28, 680), (c) => say(c, '20% off', -58, -1, 37, 720), (c) => say(c, '30% off', -58, -1, 37, 720)] },
  scene() {
    const y = new Spring(0), rot = new Spring(0.05), press = new Spring(0), grow = new Spring(0), melt = new Spring(0), glow = new Spring(0), rise = new Spring(0), sway = new Spring(0), jolt = new Spring(0); let wipe = -170, t = 0, show = 0, hit = false
    return {
      q: [], late: false, step(dt, s, hand, calm) {
        const x = -119 + s.u * 238, wiping = s.phase === 'held' || s.phase === 'going', over = s.phase === 'done' || s.phase === 'busy'; t += Math.abs(s.v) * dt
        if (wiping) { if (grow.to) { wipe = Math.min(wipe, x); grow.to = 0; grow.rest() } wipe = Math.max(wipe, s.u > 0.012 ? x : -170) } else if (over) wipe = Math.max(wipe, x); else grow.to = 1
        grow.step(dt, 9, 5.6); if (grow.to && grow.x > 0.985) { wipe = -170; grow.x = 1 }
        const work = clamp(Math.abs(s.v) * 0.6); y.to = wiping ? hand.my * 0.14 + Math.sin(t * 17) * 5 * work : over ? 4 : 0; y.step(dt, 170, 17); rot.to = 0.05 + clamp(-s.v * 0.085, -0.3, 0.3) + (s.phase === 'idle' ? hand.hover * -0.1 : 0) + (over ? 0.1 : 0); rot.step(dt, 150, 12.5); press.to = hand.press && s.phase === 'held' ? 1 : wiping ? 0.8 : 0; press.step(dt, 380, 26)
        melt.to = s.phase === 'idle' && hand.hover > 0.5 && hand.mx > -78 ? 1 : 0; melt.step(dt, melt.to ? 14 : 5, melt.to ? 7.5 : 4.6); glow.to = clamp((wipe + 90) / 120) * (over ? 1 : 0.72); if (grow.to) glow.to = 0; glow.step(dt, 60, 14)
        // the surprise: he stands up, winds his arm, throws, and the snow takes the old price with it
        if (s.phase === 'done') show = calm ? 99 : Math.min(show + dt, 9); else if (s.phase !== 'busy' && grow.x > 0.6) show = 0
        rise.to = show > 0.35 && (over || show > 0) ? 1 : 0; rise.step(dt, 130, 13); const arm = show < 1.15 ? 0 : show < 1.62 ? 3.4 * smooth(1.15, 1.55, show) : Math.min(7, 3.4 + (show - 1.62) * 15), ball = clamp((show - 1.7) / 0.34)
        if (ball >= 1 && !hit) { hit = true; if (!calm) { jolt.v = 95; rot.v += 1.6 } } if (show === 0) hit = false; this.late = hit; jolt.step(dt, 1100, 26); if (show > 1.6 && show < 1.7) sway.v -= dt * 9; sway.step(dt, 60, 5)
        if (calm) [rise, sway, jolt].forEach((k) => k.rest())
        if (calm) [y, rot, press, grow, melt, glow].forEach((k) => k.rest()); if (calm && grow.to) wipe = -170
        this.q = [x, y.x, rot.x, wipe, grow.to ? clamp(grow.x, 0.002, 1) : 0, clamp(melt.x), hand.mx, hand.my, clamp(glow.x) * (hit ? 1.12 : 1), press.x, Math.max(0, rise.x), clamp(arm, 0, 7), show > 1.7 ? ball : -1, hit ? clamp((show - 2.42) / 1.25) : -1, sway.x, jolt.x]
        return (s.phase === 'done' && show < 4) || !jolt.still(0.02) || ![y, rot, press, grow, melt, glow, rise, sway].every((k) => k.still(0.003))
      },
    }
  },
}
