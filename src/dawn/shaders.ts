import { cover, head } from './glsl'
export * from './bake'

const quad = `vec2 corner(){return vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;}
`
export const wall = { vs: cover, fs: head + `in vec2 p;out vec4 o;uniform sampler2D uSky,uHaze,uGrain,uAges;uniform vec3 uGlow;
vec3 dawn(float k,vec3 far){vec3 c=mix(vec3(.10,.08,.26),vec3(.62,.20,.36),smoothstep(-.10,.26,k));c=mix(c,vec3(1.12,.47,.24),smoothstep(.16,.62,k));c=mix(c,vec3(1.22,.86,.58),smoothstep(.50,1.35,k));return mix(c,far,smoothstep(1.05,3.2,k));}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);float f=uView.z,t=uView.w,d=slot(p),in_=smoothstep(f,-f,d),s=uHead.w;
  vec2 e=vec2(.004,0.),g=normalize(vec2(slot(p+e.xy)-slot(p-e.xy),slot(p+e.yx)-slot(p-e.yx))+1e-6);
  vec4 gr=texelFetch(uGrain,at,0);vec2 sl=(gr.xy-.5)*6.25;float tone=gr.z-.5;
  // a rounded lip runs round the slot, so light has something to catch on
  float lip=smoothstep(.052,.0,d)*(1.-in_);vec3 n=normalize(vec3(-sl*.10+g*-lip*1.25,1.));
  float key=dot(p,vec2(-.55,.75)),face=dot(g,vec2(-.55,.83));
  vec3 alb=vec3(.92,.95,1.)*(1.+tone*.55);
  vec3 night=vec3(.0215,.0235,.0315)*(1.+tone*.7+key*.05)*(.80+.55*max(dot(n,normalize(vec3(-.5,.7,.75))),0.));
  // ── light that really falls on the wall ──
  vec2 b0=vec2(-A,0.)-p;float b2=dot(b0,b0);vec3 bl=normalize(vec3(b0,.55));night+=alb*mix(vec3(1.,.46,.20),vec3(1.,.90,.76),smoothstep(.1,.9,uBang.z))*uBang.z*max(dot(n,bl),0.)*(1.5/(1.+b2*.75)+.10/(1.+b2*.05));
  float w0=uBang.x>0.?7.5*(1.-exp(-uBang.x*.95)):0.,rr=sqrt(b2)-w0;night+=alb*vec3(1.,.62,.36)*exp(-rr*rr*(rr>0.?26.:7.))*exp(-uBang.x*2.1)*step(.0001,uBang.x)*uBang.w*(.07+.65*max(-dot(sl*.10,normalize(b0)),0.));
  vec2 hv=vec2(uHead.x,0.)-p;float hd=dot(hv,hv);night+=alb*uGlow*max(dot(n,normalize(vec3(hv,.42))),0.)*(.085/(1.+hd*2.2));
  // the ages glow on the wall beside them, each in its own colour
  float full=smoothstep(0.,.02,s),cx=clamp(p.x,-A,uHead.x);vec2 c0=vec2(cx,clamp(p.y,-.3,.3)),sv=c0-p;float away=max(length(vec2(p.x-cx,p.y))-H,0.);
  vec3 near=textureLod(uAges,vec2((cx+A+H)/(2.*(A+H)),.5+clamp(p.y,-.4,.4)/(2.*H)),5.2).rgb,wide=textureLod(uAges,vec2((cx+A+H)/(2.*(A+H)),.5),7.).rgb;
  float graze=max(dot(n,normalize(vec3(sv,.30))),0.);night+=alb*full*(near*graze*(.34*exp(-away*5.5)+lip*.34)+wide*graze*.085*exp(-away*1.35));
  night+=vec3(.16,.19,.26)*lip*(.10+.62*max(face,0.));
  // ── the sky ──
  vec4 st=texelFetch(uSky,at,0);float born=smoothstep(st.a*.62+.10,st.a*.62+.17,s),pop=born*(1.-born)*4.;
  float tw=1.+uBang.w*.22*sin(t*(1.1+st.a*2.3)+st.a*90.)*smoothstep(.1,.6,dot(st.rgb,vec3(.33)));
  night+=st.rgb*born*(tw+pop*1.6)*1.30*(1.-lip);night+=textureLod(uHaze,gl_FragCoord.xy/vec2(textureSize(uSky,0)),0.).rgb*smoothstep(.22,.88,s)*1.75*(1.-lip);
  // ── day ──
  float dl=max(dot(n,normalize(vec3(-.55,.72,.80))),0.);vec3 day=vec3(1.035,1.045,1.05)*(.60+.565*dl)+key*.010-.0012*dot(p,p)+tone*.018;day+=.10*lip*max(-face,0.);day-=.32*lip*max(face,0.)*vec3(.8,.75,.65);
  float k=behind(p)*.8,da=dayAt(p);vec3 page=mix(night,mix(dawn(k,day)*(1.+tone*.05),day,uLight.w),da);
  page+=vec3(1.,.70,.40)*uLight.y*(.34*exp(-length(p-vec2(uHead.x-uHead.y*.9,.2))*1.5))*(1.-da*.8);
  // ── inside the slot: nothing at all, or a window on what has happened so far ──
  float deep=slot(p+vec2(-.07,.15)),cut=pow(smoothstep(-.46,.13,deep),1.7),hug=smoothstep(-.075,.03,slot(p+vec2(-.02,.038)));
  vec3 none=vec3(.0062,.0068,.0098)*(1.+tone*.5)*(1.-.6*cut);none+=alb*uBang.z*vec3(1.,.82,.62)*.42/(1.+b2*1.3);
  vec2 uv=vec2((p.x+A+H)/(2.*(A+H)),(p.y+H)/(2.*H));
  vec3 fl=vec3(n3(vec3(p*2.2,t*.16)),n3(vec3(p*2.2+9.,t*.16)),n3(vec3(p*5.5,t*.30+4.)))-.5;float fast=1.-smoothstep(.08,.30,uv.x);
  vec4 ag=textureLod(uAges,uv+uBang.w*fl.xy*vec2(.0022,.0085)*(1.+3.2*fast),0.);vec3 past=ag.rgb;
  past*=1.+uBang.w*(fast*fl.z*.55+ag.a*.38*sin(t*(1.3+2.*h1(floor(p*30.)))+60.*h1(floor(p*30.)+4.)));
  // the edge of what exists: space still stretching, bright and thin
  float curl=.30*p.y*p.y+(n3(vec3(p*vec2(5.,6.),t*.35))-.5)*.16+(n3(vec3(p*17.,t*.5))-.5)*.05,line=uHead.x-p.x+curl,is=smoothstep(-.10,.10,line)*full;
  past*=1.+1.15*exp(-max(line,0.)*5.);past+=uGlow*exp(-abs(line)*9.)*.10*full;
  vec3 inside=mix(none+uGlow*.05/(1.+hd*7.),past,is);inside*=1.-.62*cut*vec3(.76,.93,1.12);inside*=1.-.42*hug;
  inside+=mix(vec3(.05,.06,.09),vec3(.42,.44,.46),da)*smoothstep(-.030,-.004,d)*smoothstep(-.15,-.95,face)*.5;
  o=vec4(mix(page,inside,in_),1.);
}` }

/** Everything the bang throws out. Each streak is a pure function of time, so time can run backwards. */
export const spark = { vs: head + quad + `layout(location=0) in vec4 a;out vec2 q;flat out vec4 col;flat out vec2 sz;
float gone(float t){vec2 c=vec2(cos(a.x*PI*2.),sin(a.x*PI*2.));return t-(.11*smoothstep(.2,.8,n3(vec3(c*1.7,3.)))+.06*n3(vec3(c*6.,8.))+.34*a.w*a.w);}
vec2 at(float t){float k=1.-exp(-t*(.85+.9*a.w)),r=k*(.35+13.*pow(a.y,1.55))*(.72+.56*n3(vec3(cos(a.x*PI*2.)*2.4,sin(a.x*PI*2.)*2.4,5.)))+t*.10,an=a.x*PI*2.+1.05*(1.-exp(-t*.9))*(.65+.6*a.z);return vec2(-A,0.)+vec2(cos(an),sin(an))*r;}
void main(){float t=gone(uBang.x);q=vec2(0.);col=vec4(0.);sz=vec2(1.);gl_Position=vec4(2.,2.,0.,1.);if(t<=0.||uBang.w<.5)return;
  vec2 x=at(t),y=at(max(t-.062,0.)),d=x-y;float l=length(d);d=l>1e-5?d/l:vec2(1,0);float w=max(mix(.0032,.0098,pow(a.z,5.)),uView.z*.62);
  float c=t*.50+a.w*.34;vec3 k=mix(vec3(2.2,1.75,1.15),vec3(1.85,.98,.32),smoothstep(.08,.34,c));k=mix(k,vec3(1.45,.40,.26),smoothstep(.34,.68,c));k=mix(k,vec3(.95,.26,.52),smoothstep(.64,.96,c));k=mix(k,vec3(.48,.38,1.15),smoothstep(.90,1.3,c));k=mix(k,vec3(.70,.80,1.1),smoothstep(1.3,1.8,c));
  float die=1.-smoothstep(1.7+a.z*1.3,2.7+a.z*1.4,t);if(die<=0.)return;
  sz=vec2(l,w);vec2 cn=corner();float pad=w+uView.z*1.5;q=vec2(cn.x*(l*.5+pad),cn.y*pad);vec2 P=(x+y)*.5+d*q.x+vec2(-d.y,d.x)*q.y;
  col=vec4(k*die*(.28+1.1*a.z*a.z)*mix(.45,1.,smoothstep(.02,.22,t))*(1.-dayAt(P)),1.);gl_Position=vec4(P/uView.xy,0.,1.);}`,
  fs: head + `in vec2 q;flat in vec4 col;flat in vec2 sz;out vec4 o;void main(){float h=sz.x*.5,x=clamp(q.x,-h,h),l=length(q-vec2(x,0.)),k=sz.x>1e-4?(x+h)/sz.x:1.,w=sz.y*mix(.30,1.,k);float m=smoothstep(w+uView.z,w-uView.z,l)*mix(.05,1.,k*k);o=vec4(col.rgb*m,0.);}` }

/** Matter still falling in: an endless stream that winds round the disc and lands. */
export const fall = { vs: head + quad + `layout(location=0) in vec4 a;uniform vec3 uGlow;out vec2 q;flat out vec4 col;flat out vec2 sz;
vec2 at(float ph){float far=a.y<.72?.35+.75*a.z:1.2+3.6*a.z,r0=max(uHead.z,uHead.y*1.6)+far,r=mix(r0,uHead.y*.9,pow(ph,1.7)),an=a.x*PI*2.+(a.y<.72?3.6:1.9)*pow(ph,1.9);
  vec2 d=vec2(cos(an),sin(an))*r;float flat_=mix(1.,.46,smoothstep(.12,.3,uHead.w)*(1.-smoothstep(.80,.92,uHead.w))*(a.y<.72?1.:.45));d.y*=flat_;return mat2(.94,.34,-.34,.94)*d+vec2(uHead.x,0.);}
void main(){q=vec2(0.);col=vec4(0.);sz=vec2(1.);gl_Position=vec4(2.,2.,0.,1.);float s=uHead.w,on=smoothstep(.03,.12,s)*(1.-smoothstep(.90,.985,s));if(on<=0.||uBang.w<.5||a.w>on*.8)return;
  float rate=mix(.16,.34,a.w),ph=fract(uView.w*rate+a.z*7.31+a.x*3.7);vec2 x=at(ph),y=at(max(ph-rate*(.014+.10*pow(fract(a.x*23.1),3.))*(a.y<.72?1.:.5),0.)),d=x-y;float l=length(d);d=l>1e-5?d/l:vec2(1,0);float w=max(mix(.0022,.0072,pow(fract(a.x*57.3),6.)),uView.z*.5);
  float al=smoothstep(0.,.25,ph)*(1.-smoothstep(.90,1.,ph))*mix(.10,1.,pow(fract(a.x*91.7),2.5))*(a.y<.72?1.:.65);sz=vec2(l,w);vec2 cn=corner();float pad=w+uView.z*1.5;q=vec2(cn.x*(l*.5+pad),cn.y*pad);vec2 P=(x+y)*.5+d*q.x+vec2(-d.y,d.x)*q.y;
  vec3 k=mix(vec3(.62,.72,1.),vec3(1.5,.86,.42),smoothstep(.35,.95,ph));k=mix(k,uGlow,.35);col=vec4(k*al*(1.-dayAt(P)),1.);gl_Position=vec4(P/uView.xy,0.,1.);}`, fs: spark.fs }

export const body = { vs: head + quad + `out vec2 q;void main(){float r=max(uHead.z*1.12,uHead.y*3.2);q=corner()*r;gl_Position=vec4((vec2(uHead.x,0.)+q)/uView.xy,0.,1.);}`,
  fs: head + `in vec2 q;out vec4 o;uniform mat3 uTurn;
// ── the disc ── rgb is light, a is how much dust hides what is behind
vec4 disc(vec2 d,float s,float t){float r=length(d)/uHead.z;if(r>1.1)return vec4(0.);
  float th=atan(d.y,d.x)-t*.10,u=log(r+.055)*2.75,ph=th-u,edge=smoothstep(1.06,.42,r),old=smoothstep(.49,.63,s);vec4 a=vec4(0.),b=vec4(0.);
  if(old<1.){vec3 c=vec3(cos(ph),sin(ph),u*.95);vec2 rg=vec2(cos(th),sin(th))*r;
    float arm=pow(.5+.5*cos(2.*ph),1.7)+.34*pow(.5+.5*cos(4.*ph+1.1),3.),cl=fbm(c*2.3+3.,6),fine=fbm(vec3(rg*17.,2.),5);
    float lane=smoothstep(.46,.72,ridge(c*vec3(2.7,2.7,3.6)+8.,6))*smoothstep(.05,.2,r)*(.35+.65*pow(.5+.5*cos(2.*ph-.95),1.4));
    float dens=arm*(.22+1.75*cl*cl)*(.55+.95*fine);vec3 tone=mix(vec3(1.05,.72,.44),vec3(.42,.58,1.05),smoothstep(.09,.46,r+(cl-.5)*.2));
    vec3 L=tone*(dens*exp(-r*2.05)*2.5+.20*exp(-r*3.2));L+=vec3(1.5,.98,.58)*(exp(-r*r*130.)*1.7+exp(-r*10.)*1.15);
    float hii=smoothstep(.66,.78,n3(vec3(rg*15.,6.)))*arm*smoothstep(.14,.3,r);L+=vec3(1.25,.26,.42)*hii*.75*exp(-r*1.2);
    vec2 gc=rg*uHead.z/uView.z*.42,ci=floor(gc);float sp=step(.955-.10*arm,h1(ci+70.))*exp(-dot(fract(gc)-.5,fract(gc)-.5)*9.);L+=mix(vec3(.75,.85,1.2),vec3(1.2,.9,.6),h1(ci))*sp*.55*exp(-r*1.4);
    L*=1.-vec3(.70,.82,.92)*lane;a=vec4(L*edge,clamp(lane*.62+dens*.12,0.,.8)*edge);}
  if(old>0.){float kp=atan(d.y,d.x)-t*.22,rn=n3(vec3(r*34.,1.,3.))*.5+n3(vec3(r*92.,5.,3.))*.3+.2;vec3 c=vec3(cos(kp)*1.5,sin(kp)*1.5,r*15.);float st=fbm(c+2.,6),gap=1.-.92*exp(-pow((r-.47)*26.,2.))-.80*exp(-pow((r-.68)*34.,2.))-.55*exp(-pow((r-.84)*44.,2.));
    float dn=smoothstep(.13,.24,r)*smoothstep(1.04,.80,r)*gap*(.38+.9*rn)*(.45+1.05*st);vec3 L=mix(vec3(2.1,1.12,.44),vec3(.50,.27,.17),smoothstep(.12,.62,r));L=mix(L,vec3(.25,.19,.20),smoothstep(.55,1.,r))*dn*(.42+.60/(1.+r*7.));L*=1.18;b=vec4(L,clamp(dn*1.25,0.,.92));}
  return mix(a,b,old);}
float land(vec3 P){vec3 w=vec3(n3(P*2.1+1.),n3(P*2.1+13.),n3(P*2.1+27.))-.5;float c=fbm(P*1.55+w*.75+4.,8);float m=ridge(P*4.1+w*1.2+9.,5);c=(c-.5)*2.05+.5;return clamp(c+(m-.42)*.20*smoothstep(.42,.72,c),0.,1.);}
float cloud(vec3 P,float t){vec3 w=vec3(fbm(P*1.9+t*.008,3),fbm(P*1.9+9.,3),fbm(P*1.9+17.,3))-.5;vec3 k=P*vec3(1.6,2.7,1.6)+w*2.3;return smoothstep(.47,.74,fbm(k+vec3(t*.010,0.,0.),7)+.05*sin(P.y*9.));}
void main(){
  float s=uHead.w,R=uHead.y,t=uView.w*uBang.w,l=length(q)/R,f=uView.z/R,full=dayAt(vec2(uHead.x,0.));
  float rock=smoothstep(.63,.74,s),gal=smoothstep(.12,.24,s)*(1.-smoothstep(.50,.60,s));
  vec4 D=vec4(0.);vec2 dq=mat2(.94,-.34,.34,.94)*q;bool front=dq.y<0.;if(uHead.z>.02){D=disc(vec2(dq.x,dq.y/.42),s,t);D*=smoothstep(.02,.35,uHead.z)*(1.-.35*full);}
  vec3 col=vec3(0.);float soft=mix(f*.7,.55,gal),m=smoothstep(1.+soft,1.-soft,l);
  vec3 N=l<1.?vec3(q/R,sqrt(1.-l*l)):vec3(q/R/l,0.);
  vec3 L=normalize(mix(vec3(-.80,.34,.42),vec3(-.52,.62,.62),full));
  if(m>0.&&rock<1.){ // burning: boiling grains, darker towards the rim
    vec3 P=uTurn*N;float g0=fbm(P*5.+vec3(0.,t*.10,0.),5),g1=ridge(P*11.+vec3(t*.16,0.,g0*2.),5),spot=smoothstep(.66,.80,fbm(P*2.6+40.,4));
    float T=mix(.86,.80,smoothstep(.05,.62,s))+.40*exp(-uBang.x*2.2)+(g0-.5)*.85+(g1-.45)*.42-spot*.45-pow(1.-N.z,2.2)*.42;vec3 B=heat(clamp(T,.05,1.25))*mix(1.05,.92,smoothstep(.4,.6,s));B=mix(B,vec3(1.9,1.35,.86)*exp(-l*l*2.2)*1.35,gal);col=B;}
  if(m>0.&&rock>0.){
    float k=clamp((s-.66)/.34,0.,1.),hot=1.-smoothstep(.12,.56,k),wet=smoothstep(.34,.76,k),life=smoothstep(.58,.92,k),air=smoothstep(.42,.94,k);
    vec3 P=uTurn*N;float h=land(P),e=.0075;vec3 T=normalize(cross(abs(P.y)<.95?vec3(0,1,0):vec3(1,0,0),P)),B=cross(P,T);vec2 g=vec2(land(P+T*e)-h,land(P+B*e)-h)/e;
    float lev=mix(-.05,.53,wet),sea=smoothstep(-.004,.004,lev-h)*step(.001,wet),deep=max(lev-h,0.);
    vec3 n=normalize(N-transpose(uTurn)*(T*g.x+B*g.y)*mix(.15,.085,life)*(1.-sea));
    float mott=fbm(P*19.,5),lat=abs(P.y)+(mott-.5)*.12;
    vec3 stone=mix(vec3(.115,.090,.085),vec3(.47,.335,.255),smoothstep(.16,.86,h))*(.62+.76*mott);
    float up=max(h-lev,0.),dry=smoothstep(.10,.26,lat)*(1.-smoothstep(.40,.56,lat))*smoothstep(.40,.62,fbm(P*2.4+50.,4));
    vec3 ground=mix(vec3(.060,.145,.050),vec3(.135,.205,.075),mott);ground=mix(ground,vec3(.60,.45,.27)*(.82+.4*mott),dry);ground=mix(ground,vec3(.27,.225,.175),smoothstep(.15,.30,up));ground=mix(vec3(.55,.48,.34),ground,smoothstep(.0,.014,up));
    float ice=smoothstep(.80,.88,lat+up*.45);ground=mix(ground,vec3(.90,.93,.97),max(ice,smoothstep(.34,.42,up+mott*.05)));
    vec3 water=mix(vec3(.045,.300,.345),vec3(.012,.105,.225),smoothstep(0.,.055,deep));water=mix(water,vec3(.0055,.030,.098),smoothstep(.04,.26,deep));water=mix(water,vec3(.80,.87,.93),smoothstep(.86,.90,lat)*life);
    vec3 alb=mix(mix(stone,ground,life),water,sea);
    float cl=0.,sh=0.;if(life>0.){cl=cloud(P,t)*air*life;sh=cloud(normalize(P+uTurn*L*.030),t)*air*life;}
    float nl=dot(n,L),dn=dot(N,L),lit=max(nl,0.)*smoothstep(-.06,.10,dn),dusk=smoothstep(-.10,.32,dn);
    vec3 sun=mix(mix(vec3(1.45,.80,.48),vec3(2.05,1.88,1.66),dusk),vec3(2.0,1.95,1.88),full),amb=mix(vec3(.010,.013,.024),vec3(.24,.29,.37),full);
    vec3 pl=alb*(sun*lit*(1.-.62*sh*(1.-cl))+amb);
    vec3 hv=normalize(L+vec3(0,0,1));float ripple=n3(P*120.)-.5,nh=max(dot(normalize(N+ripple*.05),hv),0.);pl+=sun*sea*(1.-cl)*(1.-sh*.6)*(pow(nh,240.)*.85+pow(nh,26.)*.10)*smoothstep(0.,.1,dn);
    float puff=.72+.50*(cloud(normalize(P+uTurn*L*-.010),t)-cl)+.28*mott;pl=mix(pl,vec3(.86,.89,.93)*(sun*(.04+.96*max(dn,0.))*smoothstep(-.10,.15,dn)*puff*.72+amb*1.4),cl*.95);
    // towns, once it is somewhere to live: only at night, only near water, only where there is no cloud
    float town=smoothstep(.60,.80,n3(P*46.))*smoothstep(.50,.74,fbm(P*9.+3.,3))*(1.-sea)*smoothstep(.15,.0,up)*(1.-ice);pl+=vec3(1.25,.72,.30)*town*smoothstep(.02,-.16,dn)*smoothstep(.80,1.,k)*(1.-cl*.8)*(1.-full)*1.1;
    // fire in the cracks of a crust that is still forming
    float r=1.-abs(2.*fbm(P*3.1+11.,6)-1.),crack=smoothstep(.885,.985,r)+.30*smoothstep(.74,.95,r),pool=smoothstep(.42,.17,h);pl+=heat(.52+.72*clamp(crack*.7+pool*.6+(n3(P*14.+t*.12)-.5)*.3,0.,1.))*clamp(crack+pool*.9,0.,1.4)*hot*1.05;
    // air: blue by day, a thin red line where the sun is setting
    float fr=pow(1.-N.z,3.2);pl+=(mix(vec3(1.,.36,.12),vec3(.26,.52,1.),smoothstep(-.02,.34,dn))*smoothstep(-.22,.25,dn)*(.035+fr*1.25)+vec3(.03,.06,.12)*fr)*air*mix(1.,.62,full);pl+=vec3(1.1,.34,.10)*hot*fr*.7;
    col=mix(col,pl,rock);}
  // round the ball: a corona with streamers, later a thin shell of air
  float ot=max(l-1.,0.),an=atan(q.y,q.x);vec2 ar=vec2(cos(an),sin(an));float ray=.45+1.1*fbm(vec3(ar*2.6,t*.12)+vec3(0.,0.,ot*.5),5),edge=1.-smoothstep(.55,2.1,ot);
  vec3 corona=mix(vec3(1.5,.62,.22),vec3(1.35,.82,.44),smoothstep(.3,.6,s))*(exp(-ot*5.5)*.95+exp(-ot*1.9)*.24*ray)*(1.-rock)*(1.-gal*.55)*edge;
  float hot2=1.-smoothstep(.70,.86,s),air2=smoothstep(.80,.98,s),side=smoothstep(-.55,1.,dot(ar,normalize(L.xy)));corona+=rock*edge*(vec3(1.3,.40,.12)*hot2*(exp(-ot*8.)*.55+exp(-ot*2.4)*.10)+air2*side*mix(vec3(.8,.42,.26),vec3(.26,.55,1.1),side)*(exp(-ot*34.)*1.05+exp(-ot*9.)*.17)*mix(1.,.4,full));
  vec4 c=vec4(corona*(1.-m),0.);
  c=vec4(D.rgb+c.rgb*(1.-D.a),D.a);              // disc behind
  c=vec4(col*m+c.rgb*(1.-m),m+c.a*(1.-m));       // the ball
  if(front&&m>0.)c=vec4(mix(c.rgb,D.rgb+col*(1.-D.a),m),max(c.a,D.a)); // the near half passes in front
  o=c;
}` }

/** The point everything comes from, and the glint of the first sunrise. */
export const flare = { vs: head + quad + `uniform float uKind;out vec2 q;void main(){q=corner()*(uKind<.5?1.7:2.6);vec2 c=uKind<.5?vec2(-A,0.):vec2(uHead.x,0.)+uHead.y*vec2(-.93,.36);gl_Position=vec4((c+q)/uView.xy,0.,1.);}`,
  fs: head + `in vec2 q;out vec4 o;uniform float uKind;void main(){float l=length(q),e=smoothstep(uKind<.5?1.7:2.6,.5,l);vec2 a=abs(q);vec3 c;
  if(uKind<.5){float g=uBang.y,z=mix(1.,.42,g),b=1.+.10*sin(uView.w*2.1);c=vec3(2.6,2.5,2.4)*exp(-l*l*mix(5200.,16000.,g))*(1.+3.*g)+vec3(1.,.86,.72)*(exp(-l*mix(42.,60.,g))*.55*b*(1.+2.6*g)+exp(-l*9./z)*.075*b*(1.+g*2.)+exp(-a.y*150.-a.x*5.5)*.55*g);c*=uBang.x>0.?exp(-uBang.x*16.):1.;c+=uBang.z*(vec3(1.5,1.28,1.0)*exp(-l*l*26.)*1.3+vec3(1.2,.72,.38)*exp(-l*4.2)*.62)*exp(-uBang.x*2.);}
  else{float an=atan(q.y,q.x),ry=.6+.8*n3(vec3(cos(an)*7.,sin(an)*7.,2.));c=vec3(1.,.95,.86)*(exp(-l*l*160.)*3.2+exp(-l*12.)*1.0+exp(-l*3.3)*.15*ry)+vec3(1.,.70,.42)*(exp(-a.y*70.-a.x*1.9)*.55+exp(-a.x*70.-a.y*3.4)*.36);c*=uLight.y;}
  o=vec4(c*e,0.);}` }

const post = `#version 300 es
precision highp float;out vec2 u;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=q;gl_Position=vec4(q*2.-1.,0.,1.);}`
const samp = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D uTex;uniform vec3 uTexel;`
export const down = { vs: post, fs: samp + `void main(){vec2 t=uTexel.xy;vec3 c=vec3(0.);for(int j=-1;j<=1;j+=2)for(int i=-1;i<=1;i+=2)c+=min(textureLod(uTex,u+t*vec2(i,j),0.).rgb,vec3(6.));c*=.25;if(uTexel.z>.5){float m=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.9,m)*step(1.12,m)+smoothstep(.5,1.1,m)*.10*step(m,1.12);}o=vec4(c,1.);}` }
export const up = { vs: post, fs: samp + `void main(){vec2 t=uTexel.xy;vec3 c=textureLod(uTex,u,0.).rgb*4.;for(int i=-1;i<=1;i+=2){c+=2.*(textureLod(uTex,u+vec2(t.x*float(i),0.),0.).rgb+textureLod(uTex,u+vec2(0.,t.y*float(i)),0.).rgb);c+=textureLod(uTex,u+t*vec2(i,1),0.).rgb+textureLod(uTex,u+t*vec2(i,-1),0.).rgb;}o=vec4(c/16.*uTexel.z,1.);}` }
/** Bloom, a soft shoulder like film, and a breath of grain so dark tones never band. */
export const film = { vs: post, fs: samp + `uniform sampler2D uBloom;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=textureLod(uTex,u,0.).rgb+textureLod(uBloom,u,0.).rgb*uTexel.x;vec3 x=max(c-.72,0.);c=min(c,.72)+.28*(1.-exp(-x/.28));float g=h(gl_FragCoord.xy+uTexel.y)+h(gl_FragCoord.xy+uTexel.y+37.)-1.;o=vec4(c+g/255.*1.3,1.);}` }
