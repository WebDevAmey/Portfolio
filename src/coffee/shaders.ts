import { MAIN } from '../brand/shaders'
/** Three views of one café: a cup from above, a paper cup from the side, a glass on the table. Each button is the saucer, the sleeve or the table, and Q[12] says how far it has opened. */
export const W = 560, H = 460
const HELP = `
void shade(vec2 p,vec2 b,float r){float d=rr(p-vec2(0,12),b-6.,r);lay(vec3(.01,.05,.04),.50*pow(sat(1.-(d+9.)/28.),2.));float e=rr(p-vec2(0,2),b,r);lay(vec3(.01,.04,.03),.5*sat(1.-(e+1.)/4.));}
vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
float star(vec2 p,float r){float a=atan(p.x,-p.y),n=6.28318/5.;a=mod(a+n*.5,n)-n*.5;vec2 q=length(p)*vec2(cos(a),abs(sin(a)));vec2 A=vec2(r,0.),e=r*.42*vec2(cos(n*.5),sin(n*.5))-A,w=q-A;vec2 b=w-e*sat(dot(w,e)/dot(e,e));return length(b)*sign(e.y*w.x-e.x*w.y);}
void badge(inout vec3 k,vec2 p,float r,float a){float d=length(p)-r;k=mix(k,vec3(.0,.40,.27)*(1.06-.14*p.y/r),cv(d)*a);k=mix(k,vec3(.98,.97,.94),cv(abs(d+r*.13)-r*.022)*a*.9);k=mix(k,vec3(.98,.97,.94),cv(star(p,r*.56))*a);}
vec3 steel(float n){float cy=sqrt(max(0.,1.-n*n));vec3 m=mix(vec3(.30,.34,.335),vec3(.80,.83,.82),smoothstep(.1,.95,cy));m-=.24*exp(-pow((n-.12)/.18,2.));m+=.40*exp(-pow((n+.48)/.13,2.))+.18*exp(-pow((n-.60)/.09,2.));m+=vec3(.0,.05,.035)*exp(-pow((n-.1)/.3,2.));return m;}
float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a,w=p-a;return length(w-e*sat(dot(w,e)/dot(e,e)));}
/* the milk pitcher, spout at 0,0 */
float belly(float y){return mix(17.5,25.5,smoothstep(2.,44.,y))-1.8*smoothstep(46.,62.,y);}
float jug(vec2 q){float b=rr(vec2((q.x-31.)*24./belly(q.y),q.y-31.),vec2(24,31),7.);float lip=max(max(-q.y,q.x-20.),dot(q-vec2(0.,1.),normalize(vec2(-15.,16.))));return min(b,max(lip,q.y-22.));}
void pitcher(vec2 p,vec2 sp,float an,float sh){if(sh<.01)return;const float Z=1.16;vec2 q=rot(p-sp,an)/Z;
  vec2 g=q-vec2(57.,27.);float hr=rr(g,vec2(14.,19.),12.),hd=max(abs(hr+3.)-3.,50.-q.x);lay(steel(clamp((hr+3.)/3.,-1.,1.))*.92,cv(hd*Z)*sh);
  float md=jug(q),n=clamp((q.x-31.)/belly(q.y),-1.,1.);vec3 m=steel(n);if(q.x<16.)m=mix(m,vec3(.88,.90,.89)-.30*sat((q.y-2.)/16.),smoothstep(16.,8.,q.x));m*=1.05-.20*sat(q.y/62.);m+=.30*sat(1.-abs(q.y-2.6)/1.3)-.14*sat(1.-abs(q.y-5.)/1.6)-.10*sat(1.-abs(q.y-56.)/1.2);badge(m,q-vec2(31.,33.),11.,1.);m*=mix(1.,.70,sat((md+1.9)/1.9));lay(m,cv(md*Z)*sh);}
/* a stream that thins as it speeds up */
void stream(vec2 p,vec2 a,vec2 b,float f,vec3 c){if(f<.01)return;float v=sat((p.y-a.y)/max(b.y-a.y,1.)),x=mix(a.x,b.x,1.-(1.-v)*(1.-v));float w=mix(3.3,1.9,sqrt(v))*mix(.45,1.,f)+.25*sin(p.y*.19-time*22.)*v;float e=max(abs(p.x-x)-w,max(a.y-p.y-1.,p.y-b.y));float n=(p.x-x)/w;lay(c*(1.02-.20*n*n-.10*n),cv(e)*smoothstep(0.,.2,f));}
void steam(vec2 p,vec2 at,float s,float a){vec2 u=(p-at)/s;if(a<.01||u.y>0.)return;float r=-u.y;u.x+=(fbm(vec2(u.y*1.6+time*.55,3.))-.5)*1.1*r;float w=exp(-pow(u.x/(.16+.24*r),2.)),n=fbm(vec2(u.x*3.2,u.y*1.7+time*.8));lay(vec3(1.),a*.42*w*smoothstep(.34,.78,n)*smoothstep(0.,.25,r)*smoothstep(1.5,.5,r));}
`
const M = (b: string) => MAIN(HELP + b, W, H)
const f = (n: number) => n.toFixed(4)

/** The pour, one push of milk after another. Each push shoves the earlier ones outward, which is all a real rosetta is. Cup radius = 1, y down. */
export type Push = { y: number; r: number; milk: 0 | 1; a: number; b: number }
export const PUSHES: Push[] = (() => {
  const out: Push[] = []; let t = 0; const add = (y: number, r: number, milk: 0 | 1, pause = 0) => { const d = milk ? r * r + 0.006 : 0.006; out.push({ y, r, milk, a: t, b: t + d }); t += d + pause }
  for (const [r, m] of [[0.17, 1], [0.12, 0], [0.12, 1], [0.09, 0]] as const) add(0.3, r, m)
  for (let i = 0; i < 7; i++) { const k = i / 6, y = 0.3 - 1.06 * k ** 0.9; add(y, 0.108 * (1 - 0.25 * k), 0); add(y, 0.176 - 0.048 * k, 1, 0.004) }
  return out.map((p) => ({ ...p, a: p.a / t, b: p.b / t }))
})()
const N = PUSHES.length, list = (k: (p: Push) => number) => PUSHES.map((p) => f(k(p))).join(',')

/** Q: 4 play, 5 stirred away, 6-7 spout, 8 tilt, 9 pitcher, 10 stream, 11 and 0 where it lands, 12 open, 13 milk poured, 14 pulled through */
export const POUR = M(`
const float PY[${N}]=float[${N}](${list((p) => p.y)}),PR[${N}]=float[${N}](${list((p) => p.r)}),PM[${N}]=float[${N}](${list((p) => p.milk)}),PA[${N}]=float[${N}](${list((p) => p.a)}),PB[${N}]=float[${N}](${list((p) => p.b)});
float bub(vec2 g,float n){vec2 i=floor(g),c=fract(g)-.5-(vec2(h2(i+3.),h2(i+7.))-.5)*.5;float r=.09+.17*h2(i+1.),d=length(c);return step(h2(i),n)*(smoothstep(r+.05,r-.03,d)-1.3*smoothstep(r*.5,0.,length(c+r*.35)));}
/* runs the pour backwards to find where this bit of coffee came from */
float milk(vec2 u,float T,float pull,float aa,out vec2 src,out float thin){
  vec2 P=vec2(u.x+.012*sin(u.x*7.+u.y*3.)+.010*sin(u.y*9.-u.x*4.),u.y+.010*sin(u.x*8.+1.));P.x/=1.56;P.y=P.y*1.04+.05;
  float yb=mix(-1.05,1.45,pull),w=smoothstep(-1.,-.84,P.y)*sat((1.1-P.y)*4.)*smoothstep(yb,yb-.42,P.y);P.y-=w*(.24*exp(-abs(P.x)/.058)+.16*exp(-pow(P.x/.45,2.)));
  float done=0.,col=0.;thin=0.;
  for(int k=${N - 1};k>=0;k--){float g=sat((T-PA[k])/(PB[k]-PA[k]));if(g<=0.)continue;float r=PR[k]*sqrt(g);vec2 c=vec2(0.,PY[k]),e=P-c;float d=length(e)+1e-5,a=sat(.5-(d-r)/aa),fr=(1.-done)*a;col+=fr*PM[k];thin+=fr*PM[k]*(smoothstep(.030,.0,r-d)*.55+(k<4?.32:0.));done+=fr;P=c+e*sqrt(max(1.-r*r/(d*d),1e-4));aa*=1.03;}
  src=P;return col;}
void pic(vec2 p){float o=Q[12],mt=Q[5];vec2 b=mix(vec2(168,44),vec2(124),o);float rr0=min(b.x,b.y),d=rr(p,b,rr0);
  vec2 cc=mix(vec2(-123.,0.),vec2(0.),o);float R=mix(35.5,97.,o),z=R/97.;shade(p,b,rr0);
  // porcelain
  vec2 c=p-cc;float cd=length(c)-R;vec3 k=vec3(.972,.968,.952)*(1.035-.13*smoothstep(-b.y,b.y,p.y));k-=.045*sat(1.-abs(d+8.)/1.6)*lwr(-p.y)+.05*sat(1.-abs(d+8.)/1.6);k+=.045*sat(1.-abs(d+10.2)/1.6);k+=.05*sat(1.-abs(d+1.1)/1.3)*upr(p.y);k-=.10*sat(1.-abs(d+1.)/1.6)*lwr(p.y);
  float s1=length(c-vec2(3.,7.)*z)-R;k*=1.-.34*sat(1.-(s1+4.*z)/(15.*z+3.));
  float w1=1.-smoothstep(.0,.22,o),aft=step(.5,Q[4])*(1.-step(.35,mt));vec2 tp=p-vec2((1.-w1)*18.,0.);k=mix(k,vec3(.05,.20,.155),mix(ink(tp-vec2(0.,150.)).r,ink(tp).g,aft)*w1*(1.-smoothstep(.0,.3,mt)*(1.-smoothstep(.40,.7,mt))));
  lay(k,cv(d));
  // the cup: handle, wall, rim
  vec2 h=rot(c,.42)/z;float hd=rr(h-vec2(112.,0.),vec2(29.,9.5),8.);lay(vec3(0.,.03,.02),.22*sat(1.-(rr(h-vec2(113.,7.),vec2(27.,9.),8.)+3.)/9.)*cv(d));vec3 hc=vec3(.985,.98,.965)*(1.02-.17*smoothstep(-9.,10.,h.y))+.05*exp(-pow((h.y+4.)/2.2,2.));lay(hc,cv(hd*z));
  float ri=length(c)/R;vec3 w=vec3(.99,.985,.97)*(1.03-.12*smoothstep(-1.,1.,c.y/R));w-=.07*sat(1.-abs(cd+.8)/1.2)*step(0.,c.y);w+=.04*exp(-pow((ri-.955)/.016,2.));lay(w,cv(cd));
  // coffee, in cup units
  float S=.895*R;vec2 u=c/S;float ur=length(u),aa=1./(S*uD);vec2 us=u;
  float an=mt*8.*exp(-ur*ur*1.4)*(1.-.35*mt);us=rot(us,an)*(1.+.10*mt*sin(ur*9.-mt*14.));vec2 hv=(p-vec2(Q[2],Q[3]))/S;float hl=length(hv)+.02;us+=hv/hl*sin(hl*22.-time*7.)*.010*Q[1]*exp(-hl*hl*7.)*(1.-o*.4);
  float flow=Q[10];vec2 hit=vec2(Q[11],Q[0])-cc;float hq=length(p-cc-hit)/z;us+=normalize(p-cc-hit+.01)*sin(hq*.34-time*26.)*.007*flow*exp(-hq/26.);
  vec2 src;float th,mk=milk(us,Q[13],Q[14],aa*1.15+.004,src,th);
  vec2 g=mix(us,vec2(src.x*1.56,src.y),.7*smoothstep(0.,.2,Q[13]));float n1=fbm(g*3.2+2.),n2=fbm(g*vec2(9.,7.)+n1*3.);
  vec3 cr=mix(vec3(.55,.29,.10),vec3(.78,.50,.215),smoothstep(.22,.78,n1*.55+n2*.45)+.10*smoothstep(.05,.5,Q[13])-.05);
  cr=mix(cr,vec3(.40,.19,.06),smoothstep(.62,1.,ur)*.62);cr=mix(cr,vec3(.80,.56,.30),smoothstep(.955,.99,ur)*.55);
  float big=smoothstep(.45,.9,z),bb=bub(us*21.+3.,.30+.35*smoothstep(.4,.95,ur))*.8+bub(us*40.,.5)*.55;cr*=1.-.24*bb*big;cr*=1.+.05*(ns(us*70.)-.5);
  vec3 mc=vec3(.992,.972,.935);mc=mix(mc,vec3(.90,.73,.51),sat(th));mc-=.018*(n2-.5);mc+=.02*(ns(us*60.)-.5)*big;
  float melt=ez((mt-.15)/.6);vec3 cf=mix(cr,mc,mk*(1.-melt));cf=mix(cf,vec3(.80,.585,.36),(1.-abs(melt*2.-1.))*.45);
  cf*=1.-.50*pow(sat((ur-.80)/.2),2.2)*smoothstep(.5,-.9,u.y)-.10*pow(sat((ur-.9)/.1),2.);
  cf+=.13*smoothstep(.10,.0,abs(ur-.90))*smoothstep(.35,.0,abs(atan(u.x,-u.y)+.75))*(1.-mk*.5);
  cf+=vec3(.12)*flow*sat(1.-abs(hq-7.)/2.)-.10*flow*sat(1.-abs(hq-10.)/2.5);
  lay(cf,cv((ur-1.)*S));
  vec2 sp=vec2(Q[6],Q[7]);float sh=Q[9];if(sh>.01){float zd=jug(rot(p-sp-vec2(16.,70.),Q[8])/1.16);float al=.17*sh*(.35+.65*o)*sat(1.-(zd+6.)/18.);acc.rgb*=1.-al*step(.01,acc.a)*cv(d);}
  steam(p,cc+vec2(-4.,-R*.3),R*1.15,(.35+.65*o)*max(Q[1]*.7,o)*(1.-.75*sh));
  stream(p,sp,vec2(Q[11],Q[0]),flow,vec3(.995,.968,.925));pitcher(p,sp,Q[8],sh);
}`)

/** Q: 4 written, 5 turn, 6-7 pen, 8 pen shown, 9 turning speed, 12 open, 13-16 new name: sleeve size, pill size, pill x, "Coffee for" x; 17-20 the same for the old one; 21 lean, 22 tick, 23 has words */
export const NAME = M(`
float body(float y){return mix(.292,.205,sat((y+.36)/.86));}
vec3 kraft(vec2 u){float fb=fbm(u*vec2(.16,1.2))-.5;vec3 k=vec3(.775,.585,.385)*(1.+.15*fb+.045*(ns(u*2.3)-.5));k*=1.-.13*smoothstep(.90,.99,ns(u*vec2(.7,1.9)+9.));k+=.035*smoothstep(.86,.98,ns(u*vec2(.5,2.1)+30.));return k*(.985+.03*sin(u.x*1.05));}
void pic(vec2 p0){float o=Q[12],oc=sat(o),an=Q[21]*(1.-.6*oc);vec2 cc=mix(vec2(-126.,1.),vec2(0.,0.),o);float Hc=mix(64.,282.,o);vec2 p=p0;
  vec2 q=rot(p0-cc,an)/Hc;float by=mix(0.,.055,oc)*Hc;vec2 b=mix(vec2(168,44),vec2(body(.06)*Hc+3.,50.),o);float r0=mix(44.,5.,smoothstep(.35,.95,oc)),tap=mix(0.,.052,oc);
  vec2 s=mix(p0,rot(p0-cc,an),oc)-vec2(0.,by);float hw=b.x-s.y*tap*2.;float bow=oc*7.*(1.-pow(s.x/hw,2.));vec2 sq=vec2(s.x*b.x/hw,s.y-bow+oc*4.);float sd=rr(sq,b,r0);
  float front=smoothstep(.18,.30,oc);
  if(front<.5)shade(s,b,r0);else{float e=length((p0-vec2(4.,Hc*.5-2.))/vec2(Hc*.25,Hc*.045));lay(vec3(.01,.04,.03),.55*smoothstep(1.35,.3,e));}
  vec3 K=vec3(0);
  { // sleeve: flat while it is the button, round once it is wrapped
    float n=clamp(s.x/hw,-.999,.999),uu=mix(s.x,asin(n)*hw,oc),off=Q[5]*330.*step(.001,Q[5]);vec2 u=vec2(uu+off,sq.y);K=kraft(u);
    float rib=.035*oc*sin(u.x*1.5);K*=1.+rib;K*=1.03-.12*smoothstep(-44.,50.,sq.y);K+=.09*sat(1.-abs(sd+1.2)/1.4)*upr(sq.y);K-=.13*sat(1.-abs(sd+1.1)/1.6)*lwr(sq.y);
    float seam=u.x-165.;K*=1.-.30*exp(-pow(seam/1.6,2.))*step(.001,Q[5]);
    vec3 inkc=vec3(.085,.060,.050);float v=Q[9],nw=step(.0001,Q[5]);
    float old=0.;for(int j=-3;j<=3;j++){vec2 a=vec2(u.x+float(j)*v*3.,sq.y);float sc=mix(Q[18],Q[17],oc);old+=ink((a-vec2(mix(Q[19],0.,oc),0.))/sc).r;}old/=7.;
    vec2 un=vec2(uu+off-330.*nw,sq.y);float sc=mix(Q[14],Q[13],oc);vec2 nq=(un-vec2(mix(Q[15],0.,oc),0.))/sc;float cov=step(abs(nq.y),62.)*step(abs(nq.x),278.)*ink(nq).g,at=ink(nq+vec2(0.,150.)).b;float wr=cov*step(at,Q[4]+.003)*step(.004,Q[4]);
    float oldOn=(1.-step(.999,Q[5]))*step(.5,Q[23]);if(Q[5]<=.0001)oldOn*=step(Q[4],.0001);
    float wt=mix(old*oldOn,wr,step(u.x,165.)<.5||oldOn<.5?1.:0.);
    float pf=ink((s-vec2(oldOn>.5?Q[20]:Q[16],0.))/(oldOn>.5?Q[18]:Q[14])-vec2(0.,150.)).g*step(abs(s.y),60.*(oldOn>.5?Q[18]:Q[14]))*smoothstep(.24,.0,oc)*step(.5,Q[23]);
    K=mix(K,inkc,sat(max(wt,pf))*(.93+.07*ns(p0*1.7)));
    float cy=sqrt(1.-n*n);K*=mix(1.,.50+.56*cy+.10*exp(-pow((n+.42)/.22,2.)),oc);}
  if(front<.5)lay(K,cv(sd));
  { // the cup itself
    float hy=body(q.y),bd=rr(vec2(q.x*.25/hy,q.y-.07),vec2(.25,.43),.022)*Hc,n=clamp(q.x/hy,-1.,1.),cy=sqrt(1.-n*n);if(front<.5)lay(vec3(.10,.05,.02),.34*sat(1.-(rr(vec2((q.x-.03)*.25/hy,q.y-.12),vec2(.25,.40),.05)*Hc+2.)/7.)*cv(sd));
    vec3 k=vec3(.972,.965,.945)*(.60+.44*cy)+.05*exp(-pow((n+.45)/.2,2.));k*=1.-.05*smoothstep(.2,.5,q.y);k*=1.-.35*sat(1.-(q.y+.355)/.03);k-=.10*sat(1.-abs(q.y-.468)/.006);
    float uu=asin(n)*hy+Q[5]*1.2;uu=mod(uu+.6,1.2)-.6;badge(k,vec2(uu,q.y-mix(.05,-.235,oc)-.012*(1.-n*n)*oc)*Hc,mix(.115,.082,oc)*Hc,1.);
    if(oc>.4){vec2 t=(vec2(uu,q.y-.012*(1.-n*n))-vec2(0.,.375))*Hc;vec3 gk=vec3(.0,.36,.25);for(int i=0;i<4;i++){vec2 e=t-vec2((float(i)-1.5)*17.,4.);float bx=rr(e,vec2(5.2),1.5);k=mix(k,gk,cv(abs(bx)-.55)*.85);}
      k=mix(k,gk,ink(vec2(t.x,t.y+11.)+vec2(0.,-205.)).r*.9*step(abs(t.y+11.),7.));
      float tk=Q[22];vec2 e=t-vec2(8.5,4.);float td=seg(e,vec2(-4.,-1.),mix(vec2(-4.,-1.),vec2(-.5,4.),sat(tk*3.)));if(tk>.33)td=min(td,seg(e,vec2(-.5,4.),mix(vec2(-.5,4.),vec2(8.,-9.),sat(tk*1.5-.5))));k=mix(k,vec3(.075,.055,.05),cv(td-1.35)*step(.01,tk));}
    lay(k,cv(bd));
    float l1=rr(q-vec2(0.,-.372),vec2(.312,.022),.014),l2=rr(vec2(q.x*(1.-.35*(q.y+.43)),q.y+.425),vec2(.272,.052),.022),l3=rr(q-vec2(0.,-.478),vec2(.262,.012),.008),ld=min(l1,min(l2,l3))*Hc;float ln=clamp(q.x/.30,-1.,1.),lc=sqrt(1.-ln*ln);
    vec3 l=vec3(.985,.985,.975)*(.58+.46*lc)+.09*exp(-pow((ln+.45)/.13,2.));l-=.12*sat(1.-abs(q.y+.393)/.006)+.08*sat(1.-abs(q.y+.464)/.005);l*=1.-.10*smoothstep(-.42,-.35,q.y);l*=mix(1.,.86,sat((ld+1.4)/1.4));lay(l,cv(ld));}
  if(front>=.5){lay(vec3(.10,.05,.02),.30*sat(1.-(rr(sq-vec2(0.,5.),b,r0)+1.)/5.)*step(abs(q.x),body(q.y)));lay(K,cv(sd));}
  // marker
  float sh=Q[8];if(sh>.01){vec2 tip=vec2(Q[6],Q[7]),ax=normalize(vec2(.56,-1.)),nr=vec2(-ax.y,ax.x),z2=p0-tip;vec2 s2=z2-vec2(7.,8.);float a1=dot(s2,ax),b1=dot(s2,nr),sw=mix(1.,9.5,sat(a1/18.));acc.rgb*=1.-.26*sh*sat(1.-(max(abs(b1)-sw,max(-a1,a1-116.))+2.)/8.)*step(.5,acc.a);
    float a=dot(z2,ax),bb=dot(z2,nr);float h=a<8.?mix(1.6,3.2,sat(a/8.)):a<24.?mix(4.6,8.4,ez((a-8.)/16.)):a<31.?9.:9.8;float pd=max(abs(bb)-h,max(-a,a-122.)),n=clamp(bb/h,-1.,1.),cy=sqrt(1.-n*n);
    vec3 c=a<8.?vec3(.06):a<24.?vec3(.12,.125,.13):a<31.?vec3(.08):vec3(.92,.92,.905);if(a>50.&&a<98.)c=vec3(.0,.40,.275);c*=.40+.72*cy;c+=(a<31.?.30:.13)*exp(-pow((n+.42)/.16,2.));if(a>114.)c*=.30;c*=1.-.25*sat(1.-abs(a-31.)/1.);lay(c,cv(pd)*sh);}
}`)

/** Q: 4 play, 5 blown away, 6 which way, 7-8 shaker, 9 shaker shown, 10 shaker angle, 11 taps, 12 open, 13 milk in, 14 cream, 15-16 spout, 17 tilt, 18 pitcher, 19 stream, 20 leaf fall, 21 dust */
export const SEASON = M(`
float maple(vec2 p){p.x=abs(p.x);vec2 v[11]=vec2[11](vec2(0,-15),vec2(3.2,-8.5),vec2(7.2,-10.5),vec2(6.2,-4.2),vec2(13.5,-6.5),vec2(11.6,-1.8),vec2(14.5,1.6),vec2(6.8,5.2),vec2(8.,8.6),vec2(1.,7.2),vec2(0.,7.2));float d=1e5,s=1.;
  for(int i=0,j=10;i<11;j=i,i++){vec2 e=v[j]-v[i],w=p-v[i],b=w-e*sat(dot(w,e)/max(dot(e,e),1e-4));if(!(i==0))d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}
/* a leaf in the air: it turns about its own axis, and slides sideways the way it leans */
void leaf(vec2 p,vec2 at,float a,float tilt,float z,vec3 c,float al){if(al<.01)return;vec2 q=rot(p-at,a)/z;float ct=cos(tilt),f=max(abs(ct),.16);q.x=q.x/f+q.y*.10*sin(tilt);float bend=q.x*q.x*.012*sin(tilt);q.y+=bend;float md=(maple(q)-.7);float d=min(md,max(abs(q.x+sin(q.y*.2)*.8)-.6,max(5.-q.y,q.y-16.)))*z*mix(1.,f,.6);
  vec3 k=c*(ct>0.?1.:.78)*(1.02+.16*sin(tilt)*sign(q.x));k=mix(k,k*vec3(1.12,1.28,1.2),smoothstep(9.,-9.,q.y)*.5);k*=.96+.10*ns(q*.9);vec2 m=vec2(abs(q.x),q.y);float vn=min(min(m.x,abs(m.x*.62+m.y-2.5)*.85),abs(m.x*.08+m.y-3.)*step(1.,m.x)+.2);k=mix(k,k*1.35+.04,.55*sat(1.-vn/.7)*step(md,-1.));k*=1.-.18*sat(1.+md/1.6);lay(k,cv(d)*al);}
vec3 wood(vec2 p){float g=fbm(vec2(p.x*.012+2.,p.y*.11));float ring=sin((p.y*.42+g*17.+sin(p.x*.014)*3.))*.5+.5;vec3 k=mix(vec3(.225,.118,.062),vec3(.425,.245,.135),ring*.42+fbm(vec2(p.x*.045,p.y*1.3))*.62);k*=1.-.32*smoothstep(.70,.9,ns(vec2(p.x*.06,p.y*2.4)));return k;}
float gw(float y){return mix(.315,.262,smoothstep(-.5,.5,y))-.035*smoothstep(.36,.5,y);}
void pic(vec2 p){float o=Q[12],oc=sat(o),bl=Q[5],dr=Q[6],mi=Q[13],cw=Q[14];
  vec2 b=mix(vec2(168,44),vec2(158,11),o),bc=vec2(0.,mix(0.,124.,o));float r0=mix(44.,7.,smoothstep(.2,1.,oc));vec2 s=p-bc;float d=rr(s,b,r0);shade(s,b,r0);
  // the table
  vec3 k=wood(vec2(p.x,s.y*mix(1.,.8,oc)));k*=1.06-.22*smoothstep(-b.y,b.y,s.y);k+=vec3(.20,.14,.09)*sat(1.-abs(d+1.2)/1.4)*smoothstep(4.,-b.y,s.y);k-=.10*sat(1.-abs(d+1.)/1.6)*smoothstep(-4.,b.y,s.y);k+=vec3(.05,.035,.02)*exp(-pow((s.y+b.y*.45)/(b.y*.3),2.));
  float Hg=mix(mix(57.,43.,cw),168.,o);vec2 gc=mix(vec2(-126.,mix(0.,9.,cw)),vec2(-8.,29.),o),q=(p-gc)/Hg;
  k*=1.-.45*sat(1.-(rr((p-gc)/Hg-vec2(.05,.10),vec2(.30,.46),.1)*Hg+3.)/9.)*(1.-oc);
  float w1=1.-smoothstep(0.,.25,oc),aft=step(.5,Q[4])*(1.-step(.4,bl));vec2 tp=p+vec2(0.,0.);float tx=mix(ink(tp-vec2(0.,150.)).r,ink(tp).g,aft)*w1*(1.-smoothstep(.0,.35,bl)*(1.-smoothstep(.45,.75,bl)));float txs=mix(ink(tp-vec2(0.,148.8)).r,ink(tp+vec2(0.,1.2)).g,aft)*w1;
  k=mix(k,k*.45,sat(txs)*.8);k=mix(k,vec3(.975,.925,.845),tx);lay(k,cv(d));
  // glass mug: handle, back, coffee, front
  float g1=gw(q.y),gd=rr(vec2(q.x*.3/g1,q.y),vec2(.3,.5),.075)*Hg,n=clamp(q.x/g1,-1.,1.),cy=sqrt(1.-n*n);
  float hr=rr(q-vec2(.36,.0),vec2(.155,.235),.13),hd=max(abs(hr+.028)-.030,.27-q.x)*Hg,hn=clamp((hr+.028)/.030,-1.,1.);vec3 hc=mix(vec3(.62,.72,.68),vec3(.95,.98,.97),pow(abs(hn),1.5));hc+=.35*exp(-pow((hn+.35)/.2,2.));lay(hc,cv(hd)*mix(.62,.40,1.-abs(hn)));
  lay(vec3(.80,.88,.85),.16*cv(gd));
  float ig=rr(vec2(q.x*.3/g1,q.y-.0),vec2(.272,.468),.055)*Hg;float lv=mix(.06,-.36,mi),ag=Q[19];float wv=(.008*sin(q.x*22.+time*13.)+.006*sin(q.x*37.-time*17.))*ag;
  float el=(lv+wv)-.022*cy;vec2 u=q;u+=(vec2(fbm(q*5.+vec2(0.,-time*.9)),fbm(q*5.+vec2(7.,time*.7)))-.5)*.30*sin(3.14159*sat(mi*1.02))*.9;
  float yy=(u.y-lv)/(.47-lv);vec3 esp=mix(vec3(.30,.135,.045),vec3(.115,.045,.018),smoothstep(.0,.6,yy));vec3 lat=mix(vec3(.93,.72,.48),vec3(.70,.36,.12),smoothstep(-.05,1.,yy));float pl=exp(-pow((u.x-.02)/(.05+.10*sat(yy)),2.))*ag;float mixd=sat(mi*1.6-yy*.55+pl*.9+(fbm(q*7.+mi*2.)-.5)*.9*(1.-smoothstep(.75,1.,mi)));mixd=mix(mixd,1.,smoothstep(.72,1.,mi));vec3 lq=mix(esp,lat,ez(mixd));lq=mix(lq,vec3(.84,.40,.09),.50*smoothstep(.72,.98,yy)*smoothstep(.2,.9,mi));
  lq=mix(lq,mix(vec3(.64,.38,.15),vec3(.97,.86,.70),sat(mi*1.4)),smoothstep(.055,.03,q.y-el));lq*=.66+.40*cy;lq+=.05*exp(-pow((n+.6)/.12,2.));
  float liq=cv(ig)*cv((el-q.y)*Hg);lay(lq,liq);
  // whipped cream, one turn of the swirl at a time
  float top=-.385;float ds=Q[21];
  if(cw>.001)for(int j=0;j<4;j++){float J=float(j),gr=sat(cw*4.-J);if(gr<=0.)continue;float wd=(J<.5?.272:J<1.5?.235:J<2.5?.158:.074),hh=(J<2.5?.066:.062);wd*=mix(.45,1.,eo(gr));float y0=top-.028-J*.098,sw=.022*sin(J*2.3+.6);vec2 e=q-vec2(sw*(1.-.5*step(2.5,J)),mix(y0+.05,y0,eo(gr)));e.y+=e.x*.13;if(J>2.5)e.x+=.10*smoothstep(.02,-.10,e.y)*(-e.y-.0)*1.2;
      float cd=rr(e,vec2(wd,hh),hh);if(J>2.5){float tipd=length(vec2(e.x-.012,max(0.,-(e.y+.01)))*vec2(1.+3.2*sat(-e.y*8.),.62))-.055;cd=min(cd,max(tipd,e.y-.02));}cd*=Hg;
      float nn=clamp(e.x/wd,-1.,1.),ny=clamp(e.y/hh,-1.,1.);float gv=sin((asin(nn)*4.4+ny*1.1+J)*1.9);vec3 c=vec3(1.,.975,.93)*(1.01-.10*smoothstep(-.5,1.,ny)-.05*smoothstep(.1,1.,nn));c-=vec3(.055,.075,.10)*smoothstep(.1,-1.,gv)*(.5+.5*smoothstep(-.9,.5,ny));c-=vec3(.10,.13,.17)*smoothstep(.45,1.,ny);c+=.03*smoothstep(-.2,-.9,ny);
      float gz=.0105;vec2 qr=rot(q,.6+J*.9),id=floor(qr/gz),ce=(id+.5+.62*(vec2(h2(id),h2(id+9.))-.5))*gz;float up=smoothstep(.7,-.7,ny);c=mix(c,vec3(.50,.215,.065)*(.75+.6*h2(id+5.)),step(h2(id+21.),ds*.55*up)*cv((length(qr-ce)-gz*(.22+.26*h2(id+13.)))*Hg));
      lay(vec3(.42,.22,.09),.22*gr*sat(1.-(cd-3.)/7.)*step(q.y,top+.10-J*.098)*step(.5,J)*step(cd,8.)*cv(rr(q-vec2(0.,top-.028-(J-1.)*.098),vec2(J<1.5?.272:J<2.5?.235:.158,.066),.066)*Hg));lay(c,cv(cd)*smoothstep(0.,.04,gr));}
  // front of the glass
  float rm=cv(max(gd,-ig));lay(mix(vec3(.70,.80,.76),vec3(.97,1.,.99),pow(abs(n),2.)),rm*(.30+.34*smoothstep(.40,.5,q.y)));lay(vec3(1.),cv(gd)*(.52*exp(-pow((n+.70)/.055,2.))+.20*exp(-pow((n+.52)/.03,2.))+.20*exp(-pow((n-.80)/.04,2.)))*smoothstep(-.47,-.40,q.y)*smoothstep(.46,.36,q.y));lay(vec3(1.),.5*cv(abs(gd)-.45));
  if(oc>.02||cw>.5){vec2 bp=vec2(q.x,q.y-.10)*Hg;vec3 bk=vec3(0.);float br=.135*Hg;badge(bk,bp,br,1.);lay(bk,cv(length(bp)-br));}else{vec2 bp=vec2(q.x,q.y-.10)*Hg;vec3 bk=vec3(0.);float br=.135*Hg;badge(bk,bp,br,1.);lay(bk,cv(length(bp)-br));}
  steam(p,gc+vec2(0.,-Hg*(.42+.36*cw)),Hg*.55,.8*max(Q[1]*.8,oc)*(1.-sat(Q[18]+Q[9])*.8));
  vec2 sp=vec2(Q[15],Q[16]);stream(p,sp,vec2(gc.x,gc.y+el*Hg+1.),ag,vec3(.99,.955,.90));pitcher(p,sp,Q[17],Q[18]);
  // cinnamon: grains fall under gravity and stop on the cream
  vec2 sk=vec2(Q[7],Q[8]);for(int j=0;j<3;j++){float q0=(Q[11]-float(j))/1.6;if(q0>0.&&q0<1.)for(int i=0;i<22;i++){float I=float(i)+float(j)*22.,e=q0*1.5-h1(I)*.45;if(e<0.||e>1.)continue;vec2 at=vec2(sk.x-6.+(h1(I+40.)-.5)*(20.+44.*e),mix(sk.y+22.,gc.y-Hg*(.52+.2*h1(I+9.)),e*e));lay(vec3(.62,.29,.10),cv(length((p-at)*vec2(1.,.55))-1.05)*(1.-smoothstep(.9,1.,e)));}}
  float sh=Q[9];if(sh>.01){vec2 e=rot(p-sk,Q[10])/1.2;float b2=1.2*rr(e-vec2(0.,1.),vec2(17,21),4.),m0=clamp(e.x/17.,-1.,1.),c2=sqrt(max(0.,1.-m0*m0));vec3 m=steel(m0);if(e.y>9.)m=vec3(.0,.40,.275)*(.42+.72*c2)+.22*exp(-pow((m0+.45)/.14,2.));if(abs(e.y-9.)<.8)m*=.6;if(e.y>16.5){float hx=abs(fract(e.x/4.2)-.5)*4.2;m*=1.-.7*cv(length(vec2(hx,e.y-19.2))-1.05);}if(e.y<9.)badge(m,e-vec2(0.,-5.),8.5,1.);if(e.y<-17.)m*=1.12;lay(m,cv(b2)*sh);}
  // leaves
  float F=Q[20];for(int j=0;j<4;j++){float J=float(j),a=sat((F-.13*J)/.61);if(a<=0.)continue;bool land=j==1;float ph=a*(8.6+J*.7)+J*1.9,sway=sin(ph)*(26.-J*3.)*(land?1.-ez((a-.6)/.4):1.);vec2 end=land?mix(vec2(146.,-37.),vec2(112.,bc.y-b.y-11.),oc):vec2(J<.5?-150.:J<2.5?52.:-88.,226.);float x0=J<.5?-108.:J<1.5?118.:J<2.5?20.:-172.;
    float fall=a+.028*sin(ph*2.);vec2 at=vec2(mix(x0,end.x,ez(a))+sway,mix(-232.,end.y,sat(fall)));float set=land?smoothstep(.80,1.,a):0.;float ti=mix(cos(ph)*1.25,.35,set),an=mix(sin(ph)*.55+J,.42,set);if(!land)at.x+=8.*J*a;float al=smoothstep(0.,.06,a)*(land?1.:(1.-smoothstep(.80,.97,a))*(1.-bl));
    if(land){at+=vec2(dr*bl*bl*260.,-sin(bl*3.)*46.);an+=dr*bl*7.;ti+=bl*9.;al*=1.-smoothstep(.55,1.,bl);an+=.12*Q[1]*(1.-oc)*sin(time*3.);}
    vec3 col=J<.5?vec3(.90,.52,.10):J<1.5?vec3(.86,.33,.07):J<2.5?vec3(.72,.17,.06):vec3(.80,.42,.09);if(land&&set>.0){vec2 z3=rot(p-at-vec2(2.,4.),an)/1.05;acc.rgb*=1.-.30*set*sat(1.-(maple(z3)+1.)/5.)*step(.5,acc.a);}leaf(p,at,an,ti,J<1.5&&J>.5?1.05:.80+.10*J,col,al);}
}`)
