/** Every button is one pure picture of `t` (0 before, 1 after), so it can be played, reversed or scrubbed by hand. Sizes are CSS px, y down, 0,0 in the middle. */
export const W = 400, H = 176
const common = (w: number, h: number) => `#version 300 es
precision highp float; uniform sampler2D uInk; uniform float t,h,uD,time; uniform vec2 m; uniform float Q[24]; out vec4 O;
vec4 acc;
float upr(float y){return smoothstep(6.,-32.,y);} float lwr(float y){return smoothstep(-6.,32.,y);} // edge light fades round the sides
float sat(float x){return clamp(x,0.,1.);} float ez(float x){x=sat(x);return x*x*(3.-2.*x);} float io(float x){x=sat(x);return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)/2.;} float eo(float x){x=sat(x);return 1.-pow(1.-x,3.);}
float back(float x){x=sat(x);float c=1.4;return 1.+(c+1.)*pow(x-1.,3.)+c*pow(x-1.,2.);}
float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.5+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.2;}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float cv(float d){return sat(.5-d*uD);}
vec4 ink(vec2 p){return texture(uInk,p/vec2(${w}.,${h}.)+.5,-.6);} vec4 glow(vec2 p,float l){return textureLod(uInk,p/vec2(${w}.,${h}.)+.5,l);}
void over(vec3 c,float a){acc=vec4(mix(acc.rgb,c,a),a+acc.a*(1.-a));} // colour kept straight, alpha apart
void lay(vec3 c,float a){a=sat(a);float A=a+acc.a*(1.-a);acc=vec4(A>0.?(c*a+acc.rgb*acc.a*(1.-a))/A:c,A);}
void drop(vec2 p,vec2 b,float r){lay(vec3(.12,.11,.1),.1*cv((rr(p-vec2(0,2),b,r)-1.)/3.)+.0);float d=rr(p-vec2(0,11),b-6.,r);lay(vec3(.14,.12,.1),.3*pow(sat(1.-(d+8.)/24.),2.));float e=rr(p-vec2(0,2),b,r);lay(vec3(.12,.1,.09),.34*sat(1.-(e+1.)/4.));}
`
export const MAIN = (body: string, w = W, h = H) => `${common(w, h)}${body}
void main(){vec2 p=vec2(gl_FragCoord.x,${h}.*uD-gl_FragCoord.y)/uD-vec2(${w / 2}.,${h / 2}.);acc=vec4(0);pic(p);O=vec4(acc.rgb*acc.a,acc.a);}`

/** A roll of tape crosses the cardboard and leaves the new words behind it. */
export const TAPE = MAIN(`
float zig(float y){return abs(fract(y/4.)-.5)*5.;}
void pic(vec2 p){
  vec2 B=vec2(160,36);float R=16.,d=rr(p,B,R),a=cv(d);drop(p,B,R);
  float fib=fbm(p*vec2(.12,1.1))-.5,sp=h2(floor(p*2.));
  vec3 k=vec3(.80,.625,.43)*(1.+fib*.13+sin(p.x*1.3)*.008+(sp-.5)*.035); k*=1.-.1*smoothstep(.93,1.,ns(p*1.3+20.));
  k+=.11*sat(1.-abs(d+1.2)/1.4)*upr(p.y); k-=.16*sat(1.-abs(d+1.2)/1.6)*lwr(p.y); k*=1.-.07*smoothstep(-20.,36.,p.y);
  vec4 i=ink(p); k=mix(k,vec3(.17,.105,.06),i.r*(.9-.12*ns(p*1.7)));
  float e=io(t/.86),x=mix(-126.+5.*h,196.,e),w=mix(15.,11.5,e),y=p.y;
  float L=-151.+zig(y),Rr=min(x,150.+zig(y+2.)),hw=23.; float td=max(abs(y)-hw,max(L-p.x,p.x-Rr)),ta=cv(td);
  k*=1.-.26*sat(1.-(td+1.)/5.)*(1.-ta);
  float wr=fbm(vec2(p.x*.05,y*.16)+3.),sheen=exp(-pow((y+9.+wr*7.)/5.5,2.));
  vec3 tp=vec3(.03,.36,.66)*(1.+.12*(wr-.5)); tp+=vec3(.34,.42,.46)*sheen*.42+vec3(.1)*exp(-pow((y-13.)/3.,2.))*.6;
  tp+=.05*smoothstep(.62,.95,ns(p*vec2(.05,.22)+vec2(4,9)));
  tp*=1.-.22*sat(1.-(hw-abs(y))/1.5); tp=mix(tp,vec3(.985),max(i.g,i.b)*.97); k=mix(k,tp,ta*.985);
  // the roll, seen from above
  float lift=ez((x-140.)/50.),rx=(p.x-x)/w; vec2 q=vec2(p.x-x,y+lift*9.)/(1.+lift*.16); float rd=rr(q,vec2(w,25.),2.5),ra=cv(rd)*(1.-smoothstep(.1,.6,lift));
  float sd=rr(p-vec2(x+4.+lift*7.,4.+lift*7.),vec2(w,24),4.);k*=1.-.5*sat(1.-(sd+3.)/(9.+lift*12.))*(1.-smoothstep(.2,1.,lift));
  lay(k,a);
  float n=clamp(q.x/w,-1.,1.),cy=sqrt(1.-n*n),an=asin(n)+(x+126.)/w; vec3 rc=vec3(.03,.35,.64)*(.28+.85*cy*(1.-.35*n))+vec3(.55,.62,.66)*pow(sat(1.-abs(n+.38)/.3),2.)*.62; rc*=1.+.05*sin(an*22.);
  if(abs(q.y)>22.6)rc=vec3(.74,.57,.39)*(.4+.65*cy); lay(rc,ra);
}`)

/** A scanner stretches the letters into the bars they are made of, and reads them back as something else. */
export const SCAN = MAIN(`
void pic(vec2 p){
  vec2 B=vec2(160,36);float R=12.,d=rr(p,B,R),a=cv(d);drop(p,B,R);
  vec3 k=vec3(.982,.98,.972)*(1.-.018*fbm(p*.5)); k-=.05*sat(1.-abs(d+.8)/1.2)*lwr(p.y); k*=1.-.03*smoothstep(-10.,36.,p.y);
  float s1=mix(-178.,178.,io(t/.44)),s2=mix(178.,-178.,io((t-.56)/.44)),z=52.;
  float k1=ez((s1-p.x)/z),k2=t>.56?ez((p.x-s2)/z):0.,s=k1*(1.-k2),second=t>.56?step(s2,p.x):0.;
  float y=mix(p.y,-1.5,pow(s,.7)); vec4 i=ink(vec2(p.x,y)); float g=mix(i.r,i.g,second);
  float c=floor(p.x/1.9),bar=step(.52,h1(c*1.7+floor(h1(floor(c/3.))*9.)))*step(24.,abs(p.x-20.)-48.); bar=max(bar*step(.6,s),step(.5,g));
  float tall=mix(30.,23.,s); g=mix(g,bar,smoothstep(.55,.95,s))*cv(abs(p.y)-tall)*cv(abs(p.x)-143.);
  g=max(g,ink(p).b*(1.-smoothstep(.05,.5,s))); k=mix(k,vec3(.07,.075,.085),g);
  float on=t<.5?smoothstep(0.,.03,t)*(1.-smoothstep(.42,.46,t)):smoothstep(.55,.58,t)*(1.-smoothstep(.96,1.,t)),lx=t<.5?s1:s2,dx=abs(p.x-lx),trail=t<.5?lx-p.x:p.x-lx;
  vec3 red=vec3(1.,.07,.05); k=mix(k,k*vec3(1.,.55,.5),on*exp(-dx*.045)*.75); k=mix(k,red,on*exp(-dx*dx*.35)); k=mix(k,vec3(1.,.82,.78),on*exp(-dx*dx*3.)*.8);
  float idle=h*(1.-smoothstep(0.,.05,t))+h*smoothstep(.97,1.,t); k=mix(k,k*vec3(1.,.62,.58),idle*exp(-abs(p.x-m.x)*.09)*.7); k=mix(k,red,idle*exp(-pow(p.x-m.x,2.)*.6)*.75);
  lay(k,a);
}`)

/** A bank of steel doors. They ripple, and one stays open. */
export const LOCKER = MAIN(`
float dw(int j){return j==0?62.:124.;} float dx0(int j){return j==0?-155.:j==1?-93.:31.;}
void pic(vec2 p){
  vec2 B=vec2(160,36);float R=12.,d=rr(p,B,R),a=cv(d);drop(p,B,R);
  vec3 k=vec3(.15,.175,.205)*(1.+.12*(ns(vec2(p.x*.05,p.y*2.))-.5)); k+=.16*sat(1.-abs(d+1.)/1.2)*upr(p.y); k-=.06*sat(1.-abs(d+1.)/1.4)*lwr(p.y); lay(k,a);
  for(int j=0;j<3;j++){float hw=dw(j)/2.; vec2 c=p-vec2(dx0(j)+hw,0.);float id=rr(c,vec2(hw-1.,31),4.);
    if(id<1.){vec3 n=vec3(.045,.052,.062)*(1.3-.5*(c.y+31.)/62.); float edge=min(min(c.x+hw-1.,hw-1.-c.x),min(c.y+31.,31.-c.y)); n+=vec3(.05,.055,.06)*smoothstep(9.,8.4,edge)*(.4+.6*step(c.y,0.)); n+=vec3(1.,.75,.42)*exp(-length(vec2(c.x*.7,c.y+33.))*.075)*(j==0?.75*smoothstep(.02,.25,t):.12);
      if(j==0){vec2 b=c-vec2(3.,9.);float bd=rr(b,vec2(20,17),2.); n*=1.-.65*sat(1.-(rr(b-vec2(3,4),vec2(20,17),4.))/6.); vec3 bx=vec3(.80,.61,.41)*(1.02-.012*(b.y+17.)+.08*(fbm(b*vec2(.2,1.2))-.5)); bx=mix(bx,vec3(.05,.42,.70),cv(abs(b.y+6.)-4.)); bx+=.12*sat(1.-abs(b.y+16.)/1.); bx=mix(bx,vec3(.13,.09,.06),ink(vec2(-124.,0.)+vec2(b.x,b.y-6.)*1.35).b); bx*=.62+.5*smoothstep(.05,.3,t); n=mix(n,bx,cv(bd));}
      lay(n,cv(id));}
  }
  for(int j=0;j<3;j++){float f=float(j),hw=dw(j)/2.,x0=dx0(j)+1.,e0=.64+.18*(f-1.); float u=(t-.22-.18*(f-1.))/.42,ang=j==0?1.32*back(t/.42)+.0*h:1.12*sin(3.14159*ez(u)); ang+=(j==0?(1.-smoothstep(0.,.1,t))*.2:0.)*h;
    if(j>0)ang+=.05*abs(sin((t-e0)*40.))*step(e0,t)*exp(-(t-e0)*22.)*(1.-smoothstep(.95,1.,t));
    float ca=cos(ang),sa=sin(ang),X=p.x-x0; if(X<-1.)continue; float D=j==0?290.:380.,q=X/(ca+X*sa/D),P=1./(1.-q*sa/D),yy=p.y/P; vec2 c=vec2(q-hw+1.,yy);
    if(q>dw(j)+2.||q<-1.)continue; float dd=rr(c,vec2(hw-1.,31),4.); float al=cv(dd*min(1.,ca+.25));
    float kn=length(c-vec2(hw-10.,0.)); float grain=h2(floor(p*3.))-.5; vec3 o=vec3(1.,.60,.04)*(1.+.03*grain); o*=1.06-.13*(yy+31.)/62.; float ins=rr(c,vec2(hw-5.,27),3.); o+=vec3(.2,.16,.1)*sat(1.-abs(ins)/.8)*lwr(yy)*.7; o-=vec3(.2,.13,.03)*sat(1.-abs(ins)/.8)*upr(yy)*.8;
    o+=vec3(.25,.2,.12)*sat(1.-abs(dd+1.)/1.)*upr(yy); o=mix(o,o*.45,cv(kn-2.6)*(j==0?0.:1.)); o+=.25*cv(abs(kn-3.1)-.4)*lwr(yy+16.)*(j==0?0.:1.); vec4 i=ink(vec2(q+x0,yy)); float g=j==0?i.b:mix(i.r,i.g,step(.5,u)); o=mix(o,vec3(.09,.075,.05),g*.95);
    o*=mix(1.,.62+.3*(1.-q/dw(j)),sin(ang)); o=mix(o,vec3(1.,.93,.72),.16*sin(ang)*smoothstep(.8,1.,q/dw(j))); lay(o,al);}
}`)

/** A tube television, warming up. */
export const TUBE = MAIN(`
void pic(vec2 p){
  vec2 B=vec2(160,36);float R=30.,d=rr(p,B,R),a=cv(d);drop(p,B,R);
  vec3 k=vec3(.105,.105,.112); k+=.16*sat(1.-abs(d+1.)/1.3)*upr(p.y); k-=.05*smoothstep(-6.,-3.5,-abs(d+4.5)-3.); lay(k,a);
  float g=rr(p,B-5.,25.),ga=cv(g); vec2 v=p*(1.+.018*dot(p/vec2(155,31),p/vec2(155,31)));
  vec3 s=vec3(.034,.037,.043)+vec3(.018,.02,.022)*(1.-length(p/vec2(170,60)));
  float off=1.-smoothstep(.0,.1,t); vec4 i=ink(vec2(v.x,v.y/max(.04,off))); s=mix(s,vec3(.90,.90,.88),i.r*off); s=mix(s,vec3(.90,.05,.08),i.b*off);
  float lx=eo((t-.06)/.2)*170.,ly=pow(io((t-.24)/.3),1.)*40.+.9*smoothstep(.04,.1,t),lit=smoothstep(.04,.1,t),flash=lit*(1.-smoothstep(.34,.72,t));
  float open=cv((abs(v.y)-ly)*.6)*cv((abs(v.x)-lx)*.12); float live=smoothstep(.24,.5,t);
  float roll=(1.-smoothstep(.45,.86,t)),jy=v.y+roll*roll*26.*sin(t*34.),tear=roll*7.*sin(v.y*.35+t*90.)*step(.6,ns(vec2(v.y*.12,t*40.))); vec2 b=vec2(v.x+tear,jy); float ab=.45+roll*5.;
  vec3 bt=vec3(ink(b+vec2(ab,0)).g,ink(b).g,ink(b-vec2(ab,0)).g); float bl=glow(b,4.2).g+glow(b,5.4).g*.8;
  vec3 pic=vec3(.80,.015,.05)*(1.12-.45*dot(v/vec2(165,46),v/vec2(165,46))); pic+=vec3(.5,.1,.1)*bl*.55; pic=mix(pic,vec3(1.,.965,.92),bt);
  float sc=.5+.5*cos(v.y*6.2832/2.6); pic*=.86+.2*sc; float col=fract(v.x/2.1)*3.; pic*=1.+.07*(vec3(step(col,1.),step(1.,col)*step(col,2.),step(2.,col))-.33); pic+=(h2(floor(p*2.)+floor(time*40.))-.5)*.5*roll*live;
  pic=mix(pic,vec3(1.,.93,.92)*1.15,flash*mix(1.,.75,live)); s=mix(s,pic,open);
  s+=vec3(1.,.55,.5)*lit*flash*exp(-abs(v.y)*.16/(1.+ly*.1))*cv((abs(v.x)-lx)*.04)*.35;
  s*=1.-.5*smoothstep(-5.,0.,g); vec2 hp=vec2(mix(-88.,m.x,.35*h),-20.); float win=sat(.5-rr(p-hp,vec2(48,3.5),3.5)*.16)*(1.-smoothstep(10.,56.,p.x-hp.x)); s+=win*.105; s+=.05*smoothstep(8.,31.,-p.y)*(1.-smoothstep(0.,150.,abs(p.x))); 
  acc.rgb=mix(acc.rgb,s,ga); float halo=live*(1.-a); lay(vec3(.9,.08,.1),halo*.22*exp(-max(d,0.)*.13));
}`)

/** Velvet cushions, and what is always between them. */
export const SOFA = MAIN(`
const float GX=101.; float gap,wave,act;
float cush(vec2 p,out float e){float r=18.; float l=rr(p-vec2((-160.+GX-gap)/2.,0.),vec2((GX-gap+160.)/2.,36.),r),q=rr(p-vec2((160.+GX+gap)/2.,0.),vec2((160.-GX-gap)/2.,36.),min(r,(160.-GX-gap)/2.)); e=min(l,q);return e;}
float hgt(vec2 p){float e;cush(p,e);float u=sat(-e/17.),z=sqrt(1.-(1.-u)*(1.-u))*10.; z+=1.*exp(-pow((e+4.4)/1.9,2.)); z-=1.5*exp(-pow((e+8.)/2.1,2.));
  z-=6.*h*(1.-act)*exp(-dot(p-m,p-m)/520.); z+=5.5*act*exp(-pow((p.x-wave)/19.,2.)); float s=smoothstep(1.,12.,gap),nx=abs(p.x-GX)-gap; z+=s*1.5*sin(p.y*.42+sin(nx*.12)*2.)*exp(-nx*.075)*u; z+=.5*(fbm(p*.07)-.5)*4.; return z;}
void pic(vec2 p){
  float o=ez(t/.3); gap=1.1+.8*h*(1.-o)+11.4*o+2.4*sin(3.1416*sat((t-.12)/.4)); wave=mix(GX,-196.,io((t-.24)/.62)); act=smoothstep(.22,.32,t)*(1.-smoothstep(.76,.88,t));
  vec2 B=vec2(160,36); drop(p,B,18.);
  float up=back((t-.2)/.5); vec2 rc=vec2(GX,mix(76.,-20.,up)),q=p-rc; float an=.05*sin(up*5.)*(1.-sat((t-.7)/.3)); q=mat2(cos(an),sin(an),-sin(an),cos(an))*q;
  lay(vec3(.17,.008,.022),cv(rr(p,B,18.)));
  float rd=rr(q,vec2(10.5,56),5.5); vec3 k=vec3(.085,.087,.095)+.05*(1.-abs(q.x+3.)/12.); k+=.24*sat(1.-abs(rd+1.)/.9)*step(q.x,0.); k+=.1*sat(1.-abs(rd+1.)/.9);
  float bt=length(q-vec2(0,-35.))-6.3; k=mix(k,vec3(.19,.195,.21),cv(bt)); k=mix(k,vec3(.10),cv(abs(bt+2.7)-.45)); k=mix(k,vec3(.26,.27,.29),cv(length(q-vec2(0,-35.))-2.1)); k=mix(k,vec3(.86,.05,.08),cv(length(q-vec2(5.2,-50.))-1.7));
  vec2 g=vec2(abs(q.x)-4.2,mod(q.y+23.,7.5)-3.75); k=mix(k,vec3(.24,.25,.27),cv(length(g)-1.9)*step(-23.,q.y)*step(q.y,7.)); 
  float inside=step(rc.y-46.,p.y); lay(k*mix(1.,.55,smoothstep(-40.,-26.,p.y)),cv(rd)*smoothstep(.12,.2,t)*step(p.y,34.));
  float e;cush(p,e); float ca=cv(e); acc.rgb*=1.-.5*sat(1.-e/6.)*step(0.,e)*step(e,8.)*cv(rr(p,B,18.));
  vec2 E=vec2(.6,0); float z=hgt(p); vec3 n=normalize(vec3(-(hgt(p+E.xy)-z)/.6,-(hgt(p+E.yx)-z)/.6,1.7)); vec3 L=normalize(vec3(-.35,-.72,.75)); float dl=sat(dot(n,L)),rim=pow(1.-n.z,1.5);
  float nap=fbm(p*vec2(.9,1.3))*.5+h2(floor(p*3.))*.5; vec3 v=vec3(.70,.022,.065)*(.34+.86*dl); v+=vec3(.95,.20,.22)*rim*(.12+.3*dl); v*=.90+.2*nap; v+=vec3(.5,.06,.08)*.16*(fbm(p*vec2(.03,.05)+2.)-.45);
  v*=1.-.62*smoothstep(-5.,0.,e); vec4 i=ink(p-vec2(0.,-1.5*act*exp(-pow((p.x-wave)/19.,2.)))); float tx=mix(i.r,i.g,smoothstep(-3.,3.,p.x-wave)*step(.2,t)),sh=mix(ink(p-vec2(.6,1.4)).r,ink(p-vec2(.6,1.4)).g,smoothstep(-3.,3.,p.x-wave)*step(.2,t));
  v*=1.-.5*sh; v=mix(v,vec3(1.,.93,.86)*(.72+.34*dl)*(.95+.08*nap),tx);
  vec2 tg=p-vec2(-128.,0.); float td=rr(tg,vec2(12.,14.),2.); v*=1.-.45*sat(1.-rr(tg-vec2(1,2),vec2(12,14),3.)/4.); vec3 tc=vec3(.95,.93,.89)*(.94+.05*sin(p.x*4.)*sin(p.y*4.))*(.75+.3*dl); tc=mix(tc,vec3(.80,.03,.07),i.b); float st=cv(abs(abs(tg.y)-11.6)-.4)*step(fract(tg.x/3.),.6)*step(abs(tg.x),10.); tc=mix(tc,vec3(.80,.03,.07),st*.8); v=mix(v,tc,cv(td));
  lay(v,ca);
}`)

/** Two pictures that do not line up, until the glasses are on. */
export const GLASSES = MAIN(`
float lens(vec2 q){q.x=abs(q.x)-76.;return rr(q-vec2(0,-1.),vec2(61,23.5),13.);}
float card(vec2 q){float b=rr(q,vec2(155,33.5),15.);float n=length((q-vec2(0,41.))*vec2(1.,.8))-19.;return max(b,-n);}
void pic(vec2 p){
  vec2 B=vec2(160,36);float R=18.,d=rr(p,B,R),a=cv(d);drop(p,B,R);
  vec3 k=vec3(.972,.955,.915)*(1.-.02*fbm(p*.4)); k-=.05*sat(1.-abs(d+1.)/1.4)*lwr(p.y); k*=1.-.035*smoothstep(-10.,36.,p.y);
  float sep=1.8+2.*h+h*clamp(m.x*.02,-2.6,2.6); vec2 o=vec2(sep,h*m.y*.03); float r=ink(p+o).r,c=ink(p-o).r; k*=mix(vec3(1),vec3(.96,.16,.20),r*.96); k*=mix(vec3(1),vec3(.05,.70,.80),c*.96);
  float e=eo(t/.62),land=smoothstep(.45,.62,t),sc=mix(1.2,1.,e),an=mix(-.13,0.,e); float dip=.012*sin((t-.55)*26.)*exp(-(t-.55)*9.)*step(.55,t); vec2 q=(p-vec2(mix(16.,0.,e),mix(-30.,0.,e)))/(sc+dip); q=mat2(cos(an),-sin(an),sin(an),cos(an))*q;
  float al=smoothstep(0.,.2,t); vec2 so=vec2(0,mix(26.,3.,e)); float cs=card(q-so),sb=mix(26.,5.,e); k*=1.-.34*al*sat(1.-(cs+2.)/sb)*(1.-.75*step(0.,-lens(q-so))*.0);
  lay(k,a);
  float cd=card(q),ld=lens(q); float side=step(0.,q.x); vec3 tint=mix(vec3(.88,.035,.085),vec3(.0,.47,.57),side);
  float pop=smoothstep(.5,.9,t); vec2 par=vec2(clamp(m.x,-150.,150.)*.022,clamp(m.y,-30.,30.)*.05)*h*pop; vec3 lc=tint*(1.14-.3*(q.y+24.)/48.); lc+=.1*sat(1.-abs(q.x*.55*sign(q.x)-q.y-26.)/9.)+.06*sat(1.-abs(q.x*.55*sign(q.x)-q.y-46.)/4.);
  lc*=1.-.42*sat(1.+(lens(q-vec2(0,3.)))/7.)*step(q.y,12.); float tz=0.;for(int j=1;j<=7;j++)tz=max(tz,ink(q-vec2(-.55,.62)*float(j)*pop+par*-.4).g*step(float(j),7.*pop+.5)); vec2 qb=q+par; lc=mix(lc,tint*.36,tz*al*smoothstep(.3,.5,t)); lc=mix(lc,vec3(1.,.985,.96),ink(qb).g*smoothstep(.3,.5,t));
  float see=.84; vec3 thru=mix(k*tint*1.25,lc,mix(see,1.,land)); lay(thru,cv(ld)*al*mix(.9,1.,land));
  vec3 w=vec3(.995,.992,.985)*(1.-.02*fbm(q*.9))*(1.-.05*smoothstep(-20.,34.,q.y)); w-=.10*sat(1.-abs(cd+.9)/1.1)*lwr(q.y); w-=.16*sat(1.-(ld)/2.2)*step(0.,ld)*step(0.,q.y+1.)*.4; w+=.0; w-=.05*sat(1.-abs(ld-3.6)/.6); w=mix(w,vec3(.86,.04,.08),ink(q).b);
  lay(w,cv(cd)*(1.-cv(ld))*al);
}`)
