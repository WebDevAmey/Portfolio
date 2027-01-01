const head = `#version 300 es
precision highp float;`
const common = `
uniform vec4 uView;uniform vec4 uWave;uniform float uT;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
uniform vec4 uRip[4];
uniform float uLip,uLamp;
const vec3 TUBE=vec3(1.,.90,.58),WARM=vec3(1.,.66,.20);
// The new theme is a thin sheet: a pill that starts under the ball, runs along the slot and swells outward. uWave = its two ends, its radius, the theme.
vec3 sheet(vec2 p){vec2 d=p-vec2(clamp(p.x,min(uWave.x,uWave.y),max(uWave.x,uWave.y)),0.);float l=length(d);return vec3(l-uWave.z,d/max(l,1e-4));}
float nightAt(vec2 p){float w=max(uView.w*1.5,.012);return mix(1.-uWave.w,uWave.w,smoothstep(w,-w,sheet(p).x));}
// the slope of the wall where rings run through it: xyz = origin and radius, w = strength
vec2 swell(vec2 p){vec2 s=vec2(0.);for(int i=0;i<4;i++){vec4 r=uRip[i];if(r.w<=.0005)continue;vec2 d=p-r.xy;float l=length(d),x=l-r.z;s+=d/max(l,.05)*r.w*sin(x*5.2)*exp(-x*x*(x>0.?5.:1.5))*smoothstep(0.,.5,l);}return s;}`
const full = head + `out vec2 p0;uniform vec4 uView;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;p0=q*uView.xy+vec2(0.,uView.z);gl_Position=vec4(q,0.,1.);}`

export const wall = { vs: full, fs: head + `in vec2 p0;out vec4 o;uniform vec4 uBall,uHoop,uTip;uniform float uMoon,uGlow;${common}
const float A=1.75,H=.62,BY=2.56;
float slot(vec2 p){return length(vec2(max(abs(p.x)-A,0.),p.y))-H;}
float cone(vec2 p,vec2 b,float r1,float r2){float h=dot(b,b);if(h<1e-4)return length(p)-r1;vec2 q=vec2(abs(dot(p,vec2(b.y,-b.x))),dot(p,b))/h;float d=r1-r2;vec2 c=vec2(sqrt(max(h-d*d,1e-5)),d);float k=c.x*q.y-c.y*q.x,m=dot(c,q),n=dot(q,q);if(k<0.)return sqrt(h*n)-r1;if(k>c.x)return sqrt(h*(n+1.-2.*q.y))-r2;return m-r1;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cut(vec2 p){return smin(slot(p),cone(p-vec2(uTip.z,0.),uTip.xy,H,H-.025),.001+.16*min(1.,length(uTip.xy)*3.));} // the slot, with its elastic end
float box(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}
void main(){
  vec3 S=sheet(p0);vec2 sw=swell(p0)+S.yz*uLip*sin(S.x*4.6)*exp(-S.x*S.x*(S.x>0.?14.:1.3)),p=p0-sw*.085;float f=uView.w,n=nightAt(p0),d=cut(p);vec2 e=vec2(.006,0.);vec2 g=vec2(cut(p+e.xy)-cut(p-e.xy),cut(p+e.yx)-cut(p-e.yx));g/=max(length(g),1e-5);
  float in_=smoothstep(f,-f,d),face=dot(g,vec2(-.6,.8)),deep=cut(p+vec2(-.10,.17)),near=cut(p+vec2(-.025,.045)),key=dot(p-vec2(0.,uView.z),vec2(-.55,.75));
  float grain=(vn(p*46.)-.5)*.007+(vn(p*17.)-.5)*.006;
  // ── day ──
  vec3 dw=vec3(.940,.914,.868)+key*.010-.0012*dot(p,p)+grain,df=vec3(.892,.860,.808)+key*.008+grain*.6;
  df-=vec3(.25,.265,.28)*pow(smoothstep(-.52,.14,deep),1.7);df-=vec3(.13,.14,.15)*smoothstep(-.075,.04,near);df+=.055*smoothstep(-.14,-.015,d)*smoothstep(.1,-1.,face);
  // ── night ──
  vec3 nw=vec3(.050,.066,.138)+key*.0050-.0006*dot(p,p)+grain*.5,nf=vec3(.031,.041,.092)+grain*.3;
  nf*=1.-.6*pow(smoothstep(-.52,.14,deep),1.5);nf*=1.-.4*smoothstep(-.075,.04,near);
  // ── the board, a thin panel of the same wall ──
  vec2 b=p-vec2(uHoop.x,BY);float bd=box(b,vec2(1.16,.80),.13),on=smoothstep(f,-f,bd),bs=smoothstep(.30,-.22,box(b-vec2(.10,-.17),vec2(1.16,.80),.2));
  dw=mix(dw*(1.-vec3(.15,.165,.185)*bs*(1.-in_)),vec3(.968,.950,.918)+key*.006+grain*.5,on);nw=mix(nw*(1.-.42*bs),vec3(.070,.089,.176)+key*.004+grain*.4,on);
  float lip=smoothstep(.030,.0,abs(bd+.014))*on,up=clamp(dot(b/vec2(1.16,.8),vec2(-.45,.7)),-1.,1.);dw+=lip*up*.05;nw+=lip*max(up+.35,0.)*vec3(.07,.09,.15);
  vec2 sp=p-vec2(uHoop.x,BY-.06);float sb=box(sp,vec2(.43,.32),.045),mk=smoothstep(f,-f,abs(sb)-.021);dw=mix(dw,vec3(.865,.415,.185),mk*.92);nw=mix(nw,vec3(.74,.77,.86),mk*.9);
  // light bars: one round the edge of the glass, one round the painted square. Frosted by day, lit at night.
  float t1=abs(bd+.062),t2=abs(box(sp,vec2(.525,.415),.12)),tb=min(t1,t2),tube=smoothstep(.0175+f,.0175-f,tb),hot=smoothstep(.017,.002,tb);
  dw=mix(dw,vec3(.985,.972,.945),tube*.75);dw-=.045*smoothstep(.034,.016,tb)*(1.-tube)*on;
  float near1=exp(-t1*15.)*.42+exp(-t1*4.2)*.17,near2=exp(-t2*15.)*.34+exp(-t2*5.)*.13,glass=near1+near2,out1=exp(-max(bd,0.)*3.1)*.20+exp(-max(bd,0.)*1.05)*.085;
  vec3 shine=WARM*mix(out1,glass,on);nw+=shine*uLamp;nf+=WARM*out1*.75*uLamp; // the wall and the slot pick it up
  nw=mix(nw,mix(vec3(.17,.18,.24),mix(WARM*1.05,TUBE,hot),uLamp),tube);
  // ── what stands in front of the wall throws shade on it ──
  float z=uBall.z,r=uBall.w,soft=.10+z*.42;vec2 off=vec2(.09+z*.34,-.13-z*.50);float bl=length(p-uBall.xy-off);
  float sh=smoothstep(r+soft*.85,r-soft*1.25,bl)*mix(.62,.34,z),touch_=smoothstep(r+.09,r-.10,length(p-uBall.xy-vec2(.02,-.035)))*(1.-z)*.55;
  vec2 q=(p-uHoop.xy-vec2(.28,-.42))/vec2(.8,.27);float l=length(q),rs=(l-1.)*l/max(length(q/vec2(.8,.27)),1e-3);
  float hs=smoothstep(.135,-.03,abs(rs))*.26;
  vec2 pl=p-uHoop.xy-vec2(0.,.13);float plate=box(pl,vec2(.21,.155),.05),ps=smoothstep(.12,-.06,box(pl-vec2(.05,-.08),vec2(.21,.155),.05));
  vec3 dc=mix(dw,df,in_),nc=mix(nw,nf,in_);
  dc*=1.-vec3(.86,.93,1.)*clamp(sh*(1.-uMoon*.3)+touch_,0.,.8);dc*=1.-vec3(.86,.93,1.)*hs;dc*=1.-.25*ps*on;
  nc*=1.-.8*clamp(sh*.8+touch_,0.,.9)*(1.-uMoon*.85)-.5*hs;
  dc+=.055*smoothstep(.026,0.,abs(d-.010))*max(-face,0.)*(1.-in_);
  // moonlight from the ball itself
  float bd2=max(length(p-uBall.xy)-r,0.),ml=exp(-bd2*2.6),far=exp(-bd2*.62);nc+=uMoon*(vec3(.30,.38,.58)*ml*ml*mix(.22,.42,in_)+vec3(.09,.12,.22)*far*.34);
  nc+=vec3(.34,.42,.66)*smoothstep(.020,0.,abs(d-.004))*(.09+.35*max(-face,0.)+uMoon*.9*ml);
  // the bracket
  float pm=smoothstep(f,-f,plate);float py=pl.y/.155;dc=mix(dc,vec3(.80,.315,.115)*(1.+.16*py)+.10*smoothstep(.75,1.,py),pm);nc=mix(nc,vec3(.30,.145,.115)*(1.+.3*py),pm);
  float lean=dot(sw,vec2(-.55,.83)),up2=max(lean,0.),dn=max(-lean,0.);dc+=vec3(.075,.078,.082)*up2-vec3(.25,.27,.29)*dn;nc+=vec3(.10,.13,.23)*up2-nc*.65*dn; // the ring catches the light
  // the lip of the sheet: rounded and lit on its own side, a soft shadow on what it is about to cover
  float side=dot(S.yz,vec2(-.55,.83)),x=S.x,over=exp(-max(x,0.)*mix(9.,4.2,.5-.5*side))*uLip*mix(.62,.30,.5+.5*side);
  if(x>0.){dc*=1.-vec3(.80,.90,1.)*over;nc*=1.-over*1.1;}
  else{float b=clamp(1.+x/.13,0.,1.),bev=b*b*uLip;dc+=(vec3(.085)*max(side,0.)-vec3(.17,.185,.20)*max(-side,0.))*bev;nc+=(vec3(.20,.26,.44)*max(side,0.)+vec3(.045,.06,.11))*bev;}
  vec3 c=mix(dc,nc,n);
  o=vec4(c+(h1(gl_FragCoord.xy+7.)-.5)/170.,1.);
}` }

export const line = { vs: head + `layout(location=0) in vec4 ab;layout(location=1) in vec4 st;uniform vec4 uView;out vec2 p;flat out vec4 seg,sty;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float w=st.x+(st.z==1.?st.x*1.6:0.)+uView.w*2.;vec2 d=ab.zw-ab.xy;float l=length(d);d=l>1e-5?d/l:vec2(1,0);
p=mix(ab.xy,ab.zw,q.x*.5+.5)+d*q.x*w+vec2(-d.y,d.x)*q.y*w;seg=ab;sty=st;gl_Position=vec4((p-vec2(0.,uView.z))/uView.xy,0.,1.);}`,
  fs: head + `in vec2 p;flat in vec4 seg,sty;out vec4 o;${common}
void main(){float f=uView.w;vec2 a=p-seg.xy,b=seg.zw-seg.xy;float h=clamp(dot(a,b)/max(dot(b,b),1e-8),0.,1.);vec2 c=a-b*h;float l=length(c),w=sty.x,n=nightAt(p);
  if(sty.z<.5){float m=smoothstep(w+f,w-f,l),x=l/w,z=sqrt(max(0.,1.-x*x)),side=dot(c/w,vec2(-.55,.8));float twist=.94+.06*sin((h*length(b)+side*w)*150.);
    vec3 d=vec3(.985,.968,.935)*(.70+.24*z+.20*side)*twist,k=(vec3(.50,.57,.78)*(1.-.25*uLamp)+WARM*.62*uLamp*smoothstep(.7,2.05,p.y))*(.52+.30*z+.36*side)*twist;o=vec4(mix(d,k,n)*mix(.78,1.,sty.w),1.)*m*sty.y;}
  else if(sty.z<1.5){float e=min(h,1.-h)*length(b);float m=smoothstep(w*2.4,0.,l)*sty.y*mix(1.,.7,n)*mix(.26,1.,smoothstep(0.,w*2.,e));o=vec4(mix(vec3(.24,.18,.13),vec3(.01,.012,.03),n)*m,m);}
  else{float m=smoothstep(w+f,w-f,l)*sty.y;o=vec4(mix(mix(vec3(.42,.33,.25),vec3(.72,.78,.95),n),mix(vec3(.90,.42,.13),vec3(1.,.80,.46),n),sty.w)*m,m);}
}` }

export const rim = { vs: head + `uniform vec4 uView,uHoop;out vec2 p;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;p=uHoop.xy+q*vec2(1.05,.50);gl_Position=vec4((p-vec2(0.,uView.z))/uView.xy,0.,1.);}`,
  fs: head + `in vec2 p;out vec4 o;uniform vec4 uHoop;uniform float uSide,uGlow,uMoon;uniform vec4 uBall;${common}
void main(){float f=uView.w,n=nightAt(p);vec2 a=p-uHoop.xy,s=vec2(.8,.216),q=a/s;if(uSide*a.y>0.)discard;float l=length(q);vec2 g=q/s;float d=l*(l-1.)/max(length(g),1e-4);g=normalize(g+1e-6);
  float w=.046,m=smoothstep(w+f,w-f,abs(d)),x=clamp(d/w,-1.,1.);vec3 N=vec3(g*x,sqrt(max(0.,1.-x*x)));vec3 L=normalize(vec3(-.45,.75,.62));float dif=max(dot(N,L),0.),sp=pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.),26.);
  float ao=uSide>0.?1.:.74;vec3 dc=vec3(.90,.325,.095)*(.42+.72*dif)*ao+vec3(1.,.93,.85)*sp*.55+vec3(.18,.08,.03)*max(-N.y,0.)*.6;
  vec3 nc=vec3(.42,.165,.115)*(.30+.62*dif)*ao+vec3(.5,.6,.9)*sp*.45;float md=exp(-max(length(p-uBall.xy)-.54,0.)*2.2)*uMoon;nc+=vec3(.42,.34,.36)*md*.55*max(.25,-N.y+.4);
  nc+=vec3(.62,.30,.07)*uLamp*(.20+.75*max(N.y,0.)+.25*N.z)*(uSide>0.?1.:.8);
  vec3 c=mix(dc,nc,n);c+=uGlow*vec3(1.,.55,.16)*(.16+.30*N.z);float halo=uGlow*exp(-d*d*150.)*.26*(1.-m);o=vec4(c*m+vec3(1.,.58,.20)*halo,m+halo*.5);
}` }

export const ball = { vs: head + `uniform vec4 uView,uBall;uniform float uSquash;out vec2 q;void main(){q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.03;vec2 k=vec2(1.+uSquash*.45,1.-uSquash);gl_Position=vec4((uBall.xy-vec2(0.,uSquash*uBall.w)+q*k*uBall.w-vec2(0.,uView.z))/uView.xy,0.,1.);}`,
  fs: head + `in vec2 q;out vec4 o;uniform vec4 uBall;uniform mat3 uTurn;uniform vec2 uFill;${common}
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yzz)*p.zyx);}
float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float s=0.;for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.-f,f,c);s+=w.x*w.y*w.z*h3(i+c).x;}return s;}
void main(){
  float r2=dot(q,q),f=uView.w/uBall.w,l=sqrt(r2);if(l>1.+f)discard;float m=smoothstep(1.+f*.5,1.-f,l);vec3 N=vec3(q,sqrt(max(0.,1.-r2)));if(l>.999)N=normalize(vec3(q,.04));
  vec3 P=uTurn*N;vec2 wp=uBall.xy+q*uBall.w;
  // pebbled leather: every grain is a tiny dome
  float S=23.;vec3 s=P*S,i=floor(s),best=vec3(9);float bd=9.;for(int k=0;k<27;k++){vec3 c=vec3(k%3,(k/3)%3,k/9)-1.;vec3 v=i+c+.18+.64*h3(i+c)-s;float d=dot(v,v);if(d<bd){bd=d;best=v;}}
  float dome=smoothstep(.62,.12,sqrt(bd)),fine=smoothstep(.055,.018,f);
  // seams: two great circles and two curves
  float a=abs(P.x),b=abs(P.y),c=abs(abs(P.z)-.60)/.8;float sd=min(min(a,b),c),w=.021;float groove=smoothstep(w+max(f,.010),w*.35,sd)*smoothstep(.0,.22,N.z);
  vec3 ax=sd==a?vec3(sign(P.x),0,0):sd==b?vec3(0,sign(P.y),0):vec3(0,0,sign(abs(P.z)-.60)*sign(P.z));float wall_=smoothstep(w*2.4,w*.8,sd)*(1.-smoothstep(w*.7,0.,sd));
  vec3 bump=-best*smoothstep(.08,.5,sqrt(bd))*.36*(1.-groove)*fine-ax*wall_*.55;vec3 n=normalize(N+transpose(uTurn)*bump*(.35+.65*N.z));
  float lev=uFill.x+.10*(1.-r2),edge_=smoothstep(lev+.05,lev-.05,q.y),kind=mix(1.-uFill.y,uFill.y,edge_),dim=nightAt(wp);
  vec3 L=normalize(vec3(-.50,.72,.62));float nl=dot(n,L),dif=smoothstep(-.35,1.,nl);dif*=dif*.35+.65;vec3 R=reflect(vec3(0,0,-1),n);
  float sp=pow(max(dot(R,L),0.),9.)*.20+pow(max(dot(R,L),0.),46.)*.20,rim_=pow(1.-N.z,3.);
  // the sun: warm leather
  float tone=n3(P*3.)*.5+n3(P*9.)*.25;vec3 skin=mix(vec3(.80,.315,.085),vec3(.93,.445,.140),tone*.9+.08)*(.80+.24*dome*fine+.12*(1.-fine));skin=mix(skin,vec3(.085,.052,.040),groove);
  vec3 day=skin*(vec3(.36,.31,.29)+vec3(1.10,1.03,.93)*dif);day+=skin*vec3(1.,.80,.60)*max(-n.y,0.)*.20;day+=vec3(1.,.95,.86)*sp*(1.-groove*.8);day+=vec3(1.,.86,.70)*rim_*.10*max(n.y+.5,0.);
  
  // the moon: the same ball in pale stone, lit from within
  float sea=smoothstep(.44,.62,n3(P*1.9+4.)*.62+n3(P*5.+9.)*.28+n3(P*12.)*.10);vec3 stone=mix(vec3(.93,.925,.90),vec3(.60,.635,.71),sea*.72)*(.90+.12*dome*fine);stone=mix(stone,vec3(.36,.40,.52),groove*.80);
  vec3 moon=stone*(vec3(.50,.54,.66)+vec3(.60,.57,.50)*dif);moon+=vec3(.9,.95,1.)*sp*.45;moon+=vec3(.50,.62,.95)*rim_*.22;moon*=mix(vec3(.94,.92,.90),vec3(1.),dim);
  moon+=stone*WARM*uLamp*.42*max(n.y*.5+.5,0.)*smoothstep(.55,1.9,wp.y);
  vec3 col=mix(day,moon,kind);o=vec4(min(col,1.),1.)*m;
}` }
