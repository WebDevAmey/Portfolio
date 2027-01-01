/** Everything on the panel is a flat outline pushed up out of the plate. One unit is one cell of the grid; z points at you. */
export const HEAD = `#version 300 es
precision highp float;
uniform vec2 C,HS;uniform float S,N,B,RISE,PLATE,LEAP;uniform vec4 T;uniform vec2 AIM;uniform float u[28];out vec4 O;
const float K=.36;
float D;vec3 A;float G,E; // nearest distance, its colour, its sheen, how much it shines by itself
int W,HIT; // 4 is the flat ground, anything else is a piece
vec3 L(float r,float g,float b){return pow(vec3(r,g,b)/255.,vec3(2.2));}
// Charcoal pieces, white signs, one accent for whatever is on. CLAY is a white piece that is off: white by day, grey by night.
#define BODY mix(vec3(.056),vec3(.165,.165,.172),N)
#define HOT vec3(1.,.072,.012)
#define MILK vec3(.98)
#define CLAY mix(vec3(.98),vec3(.040,.040,.043),N)
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
void U(float d,vec3 c,float g,float e){if(d<D){D=d;A=c;G=g;E=e;W=0;}}
float bx(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float sg(vec2 p,vec2 a,vec2 b){vec2 e=p-a,f=b-a;return length(e-f*clamp(dot(e,f)/max(dot(f,f),1e-6),0.,1.));}
/** Raises an outline to height h with a rounded shoulder r. */
float up(float d,float z,float h,float r){vec2 w=vec2(d+r,z-h+r);return min(max(w.x,w.y),0.)+length(max(w,0.))-r;}
/** The plate is soft: it gives way under a finger and swells a little when let go. Two dents, each x, y, depth, 1/radius². */
float dent(vec2 p){if(u[22]==0.&&u[26]==0.)return 0.;vec2 m=HS-abs(p),a=p-vec2(u[20],u[21]),b=p-vec2(u[24],u[25]);float x=max(1.-dot(a,a)*u[23],0.),y=max(1.-dot(b,b)*u[27],0.);return (u[22]*x*x+u[26]*y*y)*smoothstep(.04,.26,min(m.x,m.y));}
float lift(float h){return mix(.012,h,RISE);}
/** However hard a piece is pushed or tipped, it stops just above the plate. */
float over(float h){return smax(h,.012+.034*RISE,.001+.05*RISE);}
void carve(float d,float z,float deep){float c=-smax(d,-(z+deep),.03);D=smax(D,c,.018);}
float quad(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){vec2 v[4]=vec2[4](a,b,c,d);float m=1e9,s=1.;for(int i=0,j=3;i<4;j=i,i++){vec2 e=v[j]-v[i],w=p-v[i];vec2 q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-6),0.,1.);m=min(m,dot(q,q));bvec3 k=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(k)||all(not(k)))s=-s;}return s*sqrt(m);}
`
/** `top` is the highest anything in the scene reaches at rest, so rays can start and stop there; LEAP adds room while it bounces.
 * Each scene: `map` adds its shapes above the plate (q is the place, z the height over it), `glow` is the light it throws on what is near. */
export const SCENES: Record<string, { top: number; u: string[]; src: string }> = {
  floor: { top: 0.02, u: [], src: `void map2(vec2 q,float z){}vec3 glow(vec2 q){return vec3(0);}` },
  theme: { top: 0.47, u: ['MOON', 'RAY', 'SPIN', 'PRESS', 'TX', 'TY', 'HOV', 'K0'], src: `
// A coin: sun on one side, moon on the other. MOON turns it over, and it leaps clear of the plate to do so.
float side(){return smoothstep(.42,.95,MOON);}
float moon(vec2 q){float s=side(),d=length(q)-mix(.45,.55,s);return smax(d,-(length(q-mix(vec2(1.6,1.2),vec2(.27,.22),s))-.47),.05);}
void map2(vec2 q,float z){q.y-=.07;float tilt=dot(q,vec2(TX,TY));vec2 r=rot(SPIN)*q;q/=1.+PRESS*.05;
 float ph=(MOON+HOV*.035*(1.-2.*MOON))*3.14159265,c=cos(ph),sn=sin(ph),half_=.13;
 vec3 b=vec3(q,z-(lift(.26-PRESS*.19+HOV*.02)-half_+abs(sn)*.50)-tilt*RISE);b.xz=vec2(c*b.x-sn*b.z,sn*b.x+c*b.z);
 float back=smoothstep(.02,-.02,b.z),dr=.12*max(1.-dot(b.xy,b.xy)/.3,-.16);vec2 t=vec2(-b.x,b.y);float cr=0.;
 if(b.z<.05)cr=(smoothstep(.10,.05,length(t-vec2(-.26,-.12)))+smoothstep(.075,.035,length(t-vec2(-.12,-.34)))+smoothstep(.06,.03,length(t-vec2(-.36,.13))))*back;
 U(up(moon(t),abs(b.z),half_+dr*RISE-cr*.03*RISE,.075),mix(HOT,MILK*(1.-.22*cr),back),.8,back*N*.85*smoothstep(.5,1.,MOON));
 if(RAY>.01){float a=atan(r.y,r.x),w=6.2831853/10.;int n=(int(floor(a/w+.5))+10)%10;a=mod(a+w*.5,w)-w*.5;vec2 k=length(r)*vec2(cos(a),sin(a));float kp=u[7+n];
 float x=mix(.34,.665,RAY)+PRESS*.022+HOV*.012;U(up(sg(k,vec2(x-.045,0),vec2(x+.045,0))-.052-kp*.009,z,mix(-.12,lift(max(.15+PRESS*.05-kp*.135,.006)),clamp(RAY*1.4,0.,1.2)),.045),HOT,.8,0.);}
 if(MOON>.6){float s=min(length(q-vec2(.34,.36))-.04,min(length(q-vec2(.56,.10))-.026,length(q-vec2(.16,.12))-.03));U(up(s,z,mix(-.08,lift(.07),clamp((MOON-.62)/.38,0.,1.6)),.025),MILK,.6,N*.85);}
}
vec3 glow(vec2 q){q.y-=.07;return vec3(.80,.86,1.)*.34*exp(-max(moon(q),0.)*4.5)*side()*(1.-.7*abs(sin(MOON*3.14159265)))*N;}` },
  light: { top: 0.32, u: ['LEVEL', 'HOV', 'VEL', 'PRESS'], src: `
float Y(){return mix(-.52,.70,clamp(LEVEL,0.,1.));}
void map2(vec2 q,float z){float c=sg(q,vec2(0,-.52),vec2(0,.70))-.185;carve(c,z,.12*RISE+.004);
 float below=smoothstep(.02,-.02,q.y-Y());if(c<.004&&z<-.002){A=mix(mix(vec3(.72),vec3(.030),N),HOT,below);W=0;E=below*N;}
 float r=.172+HOV*.006,over=LEVEL-clamp(LEVEL,0.,1.);
 // Stretches when it is fast, flattens against the end of the channel.
 float sy=clamp(1.+min(abs(VEL)*.05,.2)-abs(over)*1.7-PRESS*.03,.76,1.2),sx=inversesqrt(sy);vec3 p=vec3(q.x,q.y-Y()-sign(over)*r*(1.-min(sy,1.)),z-mix(-r+.012,.075-PRESS*.075,RISE))/vec3(sx,sy,sx);vec3 k=p;k.yz=rot(-Y()/r)*k.yz;
 vec3 col=mix(MILK,BODY,smoothstep(.022,.016,abs(k.y)));col=mix(col,HOT,smoothstep(.058,.052,min(length(k-vec3(0,0,r)),length(k+vec3(0,0,r)))));U((length(p)-r)*min(sx,sy),col,1.,0.);}
vec3 glow(vec2 q){return vec3(1.,.44,.14)*(.10+.42*N)*LEVEL*exp(-max(sg(q,vec2(0,-.52),vec2(0,Y()))-.17,0.)*7.);}` },
  sound: { top: 0.32, u: ['R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'C0', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'], src: `
void map2(vec2 q,float z){for(int i=0;i<8;i++){float f=float(i),y=-.56+f*.183,w=mix(.075,.265,f/7.);if(abs(q.y-y)>.3){D=min(D,.22);continue;}
 w*=1.+clamp((u[i]-.55*u[8+i])*.30,-.06,.26);U(up(sg(q,vec2(-w,y),vec2(w,y))-.066+u[i]*.006,z,lift(.022+max(u[i],-.07)*.17),.05),mix(CLAY,BODY,clamp(u[8+i],0.,1.)),.75,0.);}}
vec3 glow(vec2 q){return vec3(0);}` },
  wifi: { top: 0.3, u: ['W0', 'W1', 'W2', 'W3', 'PRESS', 'TX', 'TY', 'HOV'], src: `
void map2(vec2 q,float z){q.y+=.165;float tilt=dot(q,vec2(TX,TY))-PRESS*.125+HOV*.02;
 U(up(length(q)-.068-PRESS*.008,z,mix(lift(.03),over(lift(.19+tilt)),W0),.05),mix(CLAY,BODY,smoothstep(.0,.4,W0)),.75,0.);
 vec2 p=vec2(abs(q.x),q.y);const vec2 sc=vec2(.7071);for(int i=1;i<4;i++){float w=u[i],r=.03+float(i)*(.114+max(w-1.,0.)*.035+max(-PRESS,0.)*.030);float d=(p.x>p.y?length(p-sc*r):abs(length(p)-r))-.039;
 U(up(d-(1.-w)*.004,z,mix(lift(.03),over(lift(.17+tilt)),w),.04),mix(CLAY,BODY,smoothstep(.0,.4,w)),.75,0.);}}
vec3 glow(vec2 q){return vec3(0);}` },
  mail: { top: 0.4, u: ['BX', 'BY', 'BR', 'RR', 'PX', 'PY', 'PD', 'PS', 'D0', 'D1', 'D2', 'PRESS', 'TX', 'TY', 'HOV', 'GOO'], src: `
void map2(vec2 q,float z){vec2 p=q-vec2(0,.045);float tilt=dot(p,vec2(TX,TY)),h=.17-PRESS*.13+HOV*.02;p/=vec2(1.+PRESS*.07,1.+PRESS*.045);
 float d=smin(bx(p,vec2(.27,.195),.135),sg(p,vec2(-.13,-.15),vec2(-.205,-.235))-.03,.06);float hh=over(lift(h)+tilt*RISE);U(up(d,z,hh,.055),BODY,.8,0.);
 for(int i=0;i<3;i++){float l=length(p-vec2(float(i-1)*.125,0))-.034;U(up(l,z,hh+(.012+u[8+i]*.07)*(.3+.7*RISE),.02),MILK,.6,0.);}
 float zc=mix(-.085,h+.015,RISE);vec2 a=vec2(.235,.17),b=a+vec2(BX,BY);vec3 w=vec3(p-a,z-zc),f=vec3(b-a,0);float t=clamp(dot(w,f)/max(dot(f,f),1e-5),0.,1.);
 float e=1e3;if(BR>.004)e=length(vec3(p-b,z-zc))-BR;if(RR>.004){float g=length(w)-RR;e=min(e,g);if(GOO>.01)e=smin(e,length(w-f*t)-mix(RR,BR,t)*mix(1.,.16+.5*abs(t-.5)*2.,clamp(length(f)*3.2,0.,1.)),.03);}
 if(PS>.004){vec2 k=p-a-vec2(PX,PY);float an=atan(k.y,k.x),s=6.2831853/7.;an=mod(an,s)-s*.5;vec2 m=length(k)*vec2(cos(an),sin(an))-vec2(PD,0);e=min(e,length(vec3(m,z-zc))-PS);}
 U(e*.9,HOT,.9,.12*N);}
vec3 glow(vec2 q){return vec3(1.,.2,.03)*.35*N*exp(-max(length(q-vec2(.235+BX,.215+BY))-BR,0.)*9.)*smoothstep(.0,.08,BR);}` },
  torch: { top: 0.3, u: ['ANG', 'ON', 'PRESS', 'HOV', 'KICK', 'TX', 'TY'], src: `
void map2(vec2 q,float z){vec2 p=rot(ANG)*(q-vec2(0,.05));p.y+=KICK;p/=1.+PRESS*.06;float w=mix(.078,.14,smoothstep(.02,.13,p.y));float d=max(abs(p.x)-w,abs(p.y)-.255)*.86;float h=lift(.17-PRESS*.13+HOV*.02)+dot(q,vec2(TX,TY))*RISE;h=over(h);
 h-=RISE*.009*(.5+.5*cos(p.y*112.))*smoothstep(-.235,-.215,p.y)*smoothstep(-.125,-.14,p.y);
 float lens=smoothstep(.18,.19,p.y);U(up(d,z,h,.055),mix(BODY,MILK,lens),.85,lens*ON);
 float s=length(p-vec2(0,-.07+ON*.045))-.04;U(up(s,z,h+(.03-PRESS*.02)*(.3+.7*RISE),.022),mix(MILK,HOT,ON),.7,ON*.4);}
vec3 glow(vec2 q){vec2 p=rot(ANG)*(q-vec2(0,.05));p.y-=.27;return vec3(1.,.86,.62)*.8*ON*exp(-length(p-vec2(clamp(p.x,-.12,.12),0))*9.)*smoothstep(-.05,.04,p.y);}` },
  lock: { top: 0.3, u: ['OPEN', 'PRESS', 'TX', 'TY', 'HOV', 'SHAKE'], src: `
void map2(vec2 q,float z){vec2 p=(q-vec2(SHAKE,.0))*1.08/(1.+PRESS*.065);float h=.19-PRESS*.145+HOV*.02,o=OPEN*.10;
 vec2 k=p-vec2(0,.13+o);float d;
 // The hoop turns round its long leg, out over the plate.
 float sw=OPEN*2.45+HOV*.16*(1.-2.*OPEN),sc=cos(sw),ss=sin(sw),kz=z-(h*.68-.040);vec2 kk=vec2(k.x+.118,kz);kk=vec2(sc*kk.x+ss*kk.y,-ss*kk.x+sc*kk.y);k.x=kk.x-.118;if(k.y>0.)d=abs(length(k)-.118);else{float a=length(vec2(k.x+.118,min(k.y+.24,0.))),b=length(vec2(k.x-.118,min(k.y+.075,0.)));d=min(a,b);}
 U(length(vec2(d,kk.y))-.040,vec3(.30),1.,0.);
 vec2 m=p+vec2(0,.085);float t=over(h+dot(m,vec2(TX,TY)));U(up(bx(m,vec2(.205,.165),.075),z,t,.055),BODY,.85,0.);
 float y=min(length(m-vec2(0,.03))-.038,sg(m,vec2(0,.03),vec2(0,-.05))-.018);U(up(y,z,t+.012,.012),mix(HOT,MILK,OPEN),.6,(1.-OPEN)*.35);}
vec3 glow(vec2 q){return vec3(0);}` },
  music: { top: 0.4, u: ['PLAY', 'BEAD', 'PRESS', 'TX', 'TY', 'HOV', 'PL', 'PR', 'BEAT'], src: `
vec2 m2(vec2 a,vec2 b){return mix(a,b,clamp(PLAY,-.1,1.1));}
void map2(vec2 q,float z){vec2 p=q-vec2(0,.12);float l=length(p),rg=abs(l-.615)-.036;carve(rg,z,.055*RISE+.004);
 float a=atan(p.x,p.y)/6.2831853;a=a<0.?a+1.:a;if(rg<.004&&z<-.002){float on=step(a,BEAD);A=mix(mix(vec3(.72),vec3(.030),N),HOT,on);W=0;E=on*.5*N;}
 float t=BEAD*6.2831853;U(length(vec3(p-.615*vec2(sin(t),cos(t)),z-mix(-.05,.022,RISE)))-.06,MILK,1.,0.);
 float h=lift(.24-PRESS*.175+HOV*.025+BEAT*.03)+dot(p,vec2(TX,TY))*RISE;h=over(h)-.05*RISE*smoothstep(.40,.0,l)*clamp(1.-PRESS*.7,0.,1.);
 U(up(l-.455-PRESS*.022-BEAT*.012,z,h,.075),BODY,.9,0.);
 if(l<.34){float g=min(quad(p,m2(vec2(-.12,.17),vec2(-.13,.155)),m2(vec2(-.12,-.17),vec2(-.13,-.155)),m2(vec2(.035,-.088),vec2(-.05,-.155)),m2(vec2(.035,.088),vec2(-.05,.155))),
  quad(p,m2(vec2(.03,.09),vec2(.05,.155)),m2(vec2(.03,-.09),vec2(.05,-.155)),m2(vec2(.185,-.004),vec2(.13,-.155)),m2(vec2(.185,.004),vec2(.13,.155))))-.028;
 U(up(g,z,h+.035*(.3+.7*RISE),.026),MILK,.7,.25*N*PLAY);}
 for(int i=0;i<2;i++){float s=i==0?-1.:1.,pr=i==0?PL:PR;vec2 k=(q-vec2(s*.715,-.50))*vec2(s,1)/(1.+pr*.07);float hh=over(lift(.15-pr*.115)),ex=clamp(-pr*.30,0.,.085);vec2 kb=vec2(k.x-clamp(k.x,0.,ex),k.y);k.x-=ex*.55;U(up(length(kb)-.135,z,hh,.05),BODY,.85,0.);
  if(dot(k,k)<.05){float v=quad(k,vec2(-.042,.05),vec2(-.042,-.05),vec2(.035,-.002),vec2(.035,.002))-.012;v=min(v,sg(k,vec2(.056,.045),vec2(.056,-.045))-.012);U(up(v,z,hh+.014,.012),MILK,.6,0.);}}}
vec3 glow(vec2 q){return vec3(0);}` },
  timer: { top: 0.45, u: ['ANG', 'PRESS', 'HOV', 'SHAKE', 'RING', 'TX', 'TY', 'P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11'], src: `
void map2(vec2 q,float z){vec2 p=q-vec2(0,.12);float l=length(p),a=atan(p.x,p.y);
 float w=6.2831853/12.,i=floor(a/w+.5);float s=a-i*w;if(i<0.)i+=12.;vec2 k=l*vec2(sin(s),cos(s));float on=i<.5?RING:smoothstep(-.35,.05,ANG/w-i),hop=u[7+int(i)];
 U(up(sg(k,vec2(0,.60),vec2(0,.675+hop*.02))-.026-hop*.005,z,lift(.03+.09*on)+hop*.09*RISE,.024),mix(CLAY,HOT,on),.7,on*.45*N);
 p.x-=SHAKE;l=length(p);float tilt=dot(p,vec2(TX,TY))*RISE;vec2 r=rot(-ANG)*p; // rot() turns the other way, so the pointer needs the minus to follow the finger
 float d=l-.44-PRESS*.02;if(l>.3&&l<.56)d-=.011*cos(atan(r.y,r.x)*30.)*smoothstep(.3,.42,l);
 float h0=over(lift(.33-PRESS*.22+HOV*.02)+tilt),h=h0-.045*RISE*smoothstep(.36,.30,l);U(up(d*.92,z,h,.06),BODY,.85,0.);
 U(up(sg(r,vec2(0,.19),vec2(0,.345))-.027,z,h0+.012,.02),HOT,.8,.5*N);}
vec3 glow(vec2 q){return vec3(1.,.2,.03)*.5*RING*exp(-max(length(q-vec2(0,.12))-.45,0.)*5.);}` },
}
export const TAIL = `
float at(vec3 p){float z=p.z;if(PLATE>.5)z+=dent(p.xy);D=z;A=CLAY;G=0.;E=0.;W=4;map2(p.xy,z);return D;}
vec3 nor(vec3 p){vec2 e=vec2(1,-1)*.0022;return normalize(e.xyy*at(p+e.xyy)+e.yyx*at(p+e.yyx)+e.yxy*at(p+e.yxy)+e.xxx*at(p+e.xxx));}
float shade(vec3 p,vec3 l,float far,float k){float s=.022,r=1.;for(int i=0;i<26;i++){vec3 x=p+l*s;if(x.z>TOP)break;float d=at(x);r=min(r,k*d/s);s+=clamp(d*.9,.012,.10);if(r<.01||s>far)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
vec3 ray(vec2 q,out float dep,out float graze){vec3 d=normalize(vec3(0,K,-1)),o=vec3(q.x,q.y-K*TOP,TOP);float t=0.,px=1./S,last=1.;graze=1.;
 for(int i=0;i<64;i++){float x=at(o+d*t);if(x<.0011)break;if(x>last)graze=min(graze,last/px);last=x;t+=x*.86;if(t>TOP*1.1+.3)break;}
 vec3 p=o+d*t;at(p);dep=p.z;vec3 c=A;float g=G,e=E;int wk=W;HIT=W;vec3 n=wk==4&&u[22]==0.&&u[26]==0.?vec3(0,0,1):nor(p),v=-d;
 vec2 m=HS-abs(p.xy);float edge=min(m.x,m.y),in_=PLATE>.5?smoothstep(0.,.05,edge):0.,day=1.-N;
 float ao=1.,sh=1.,cave=1.;if(PLATE>.5){float w=1.,s=0.;for(int i=1;i<5;i++){float h=.035*float(i)*float(i)*.55+.01;s+=(h-at(p+n*h))*w;w*=.62;}ao=mix(1.,clamp(1.-2.2*s,0.,1.),in_);cave=max(dent(p.xy),0.);cave=1.-1.5*cave/(1.+3.*cave);}
 vec3 l=normalize(vec3(-.17,.50,1.));
 // The torch: a cone that starts at the lens (T.xy) and runs along AIM. Nothing behind the lens is lit.
 float beam=0.;vec2 fl=p.xy-T.xy;if(T.z>.003){float al=dot(fl,AIM),ac=abs(dot(fl,vec2(-AIM.y,AIM.x))),wd=.13+max(al,0.)*.40;beam=smoothstep(1.25,.45,ac/wd)*smoothstep(-.02,.10,al)*(1.5/(1.+.16*al*al))*(1.+.35*smoothstep(.5,.0,ac/wd));}
 if(PLATE>.5&&dot(n,l)>0.)sh=mix(1.,shade(p+n*.008,l,.75,3.6),in_); // a side that faces away needs no shadow test
 float nl=max(dot(n,l),0.)/l.z,dim=1.-.30*T.z*day;vec3 x,alb;
 // The ground is flat colour with one pale shadow on it; pieces are matte, white ones stay bright all round.
 if(wk==4){float in2=PLATE>.5?clamp(.5-bx(p.xy,HS-.045,.2)*S,0.,1.):0.;vec3 day_=mix(vec3(1),vec3(.879),in2),night_=mix(vec3(.0058,.0058,.0064),vec3(.0150,.0150,.0165),in2);
  alb=vec3(.70);x=mix(night_,day_,day)*B*dim*(.45+.55*nl)*cave*mix(1.,ao,.28)*mix(1.,sh,mix(.55,.27,day));}
 else{float white=smoothstep(.12,.6,dot(c,vec3(.333))),fill=mix(.42,.80,white);alb=c;
  x=c*B*dim*mix(.88,1.,day)*(fill*(.62+.38*n.z)*mix(ao,1.,.25+.4*white)+(1.-fill)*nl*sh)*mix(cave,1.,.5);
  x+=B*.030*(1.-white)*pow(max(dot(n,normalize(l+v)),0.),14.)*sh*g;}
 if(beam*T.z>.004){vec3 w=vec3(-fl,.42+.30*length(fl));vec3 tl=normalize(w);float s=PLATE>.5?mix(1.,shade(p+n*.008,tl,.9,6.),smoothstep(.03,.08,edge)):1.;
  x+=alb*vec3(1.,.93,.80)*T.z*beam*(.15+.80*max(dot(n,tl),0.))*mix(.42,1.,s)*mix(1.,.5,day);}
 if(PLATE>.5)x+=alb*glow(p.xy)*N*.6*smoothstep(0.,.26,edge)*mix(ao,1.,.4)*(1.-e);
 x+=c*e*mix(.12,.45,N);return x;}
void main(){vec2 q=(gl_FragCoord.xy-C)/S;float d,g;vec3 x=ray(q,d,g);
 if(PLATE>.5){float w=fwidth(d)*S+fwidth(x.g)*(HIT==4?5.:14.)+(g<1.4?9.:0.);if(w>2.2){float a,b,o=.25/S;vec3 y=min(ray(q+vec2(-o*1.4,-o*.7),a,b),1.2);y+=min(ray(q+vec2(o*1.3,-o*.9),a,b),1.2);y+=min(ray(q+vec2(o*.1,o*1.6),a,b),1.2);x=(min(x,1.2)+y)*.25;}}
 x=mix(min(x,1.),mix(x,.78+.22*(1.-exp(-(x-.78)/.22)),step(.78,x)),N);x=pow(max(x,0.),vec3(1./2.2));
 x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;O=vec4(x,1);}`
