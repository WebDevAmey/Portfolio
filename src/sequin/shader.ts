const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform vec2 uView,uTilt,uShear,uHalf;uniform float uCast,uNight,uKnob,uTurn,uSink,uT,uR;uniform vec3 uLight;
const float EYE=13.,ARM=1.1,HALL=1.24,FLOOR=-.24;
float slot(vec2 p){return length(vec2(max(abs(p.x)-ARM,0.),p.y))-HALL;}
`
/** Camera straight above, leaning a little with the mouse. The shadow pass sees the same scene slid along the light. */
const PUT = `
void put(vec3 p){
  if(uCast>.5){gl_Position=vec4((p.xy-uShear*p.z)/uHalf,-p.z/3.,1.);return;}
  float w=(EYE-p.z)/EYE;gl_Position=vec4((p.xy+uTilt*p.z)*uView,-p.z/3.*w,w);
}
`
const LIT = `
uniform highp sampler2D uMap;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
/* Shadow gets softer the higher the thing that casts it. */
float shade(vec3 p,float bias){
  vec2 c=((p.xy-uShear*p.z)/uHalf)*.5+.5;float a=hash(gl_FragCoord.xy)*6.283,top=0.,n=0.;
  for(int i=0;i<4;i++){float r=sqrt((float(i)+.5)/4.),t=a+float(i)*2.4;float z=3.-6.*texture(uMap,c+vec2(cos(t),sin(t))*r*.13/uHalf).r;if(z>p.z+bias){top+=z;n+=1.;}}
  if(n<.5)return 1.;
  float wide=clamp((top/n-p.z)*.17,.008,.3),s=0.;
  for(int i=0;i<7;i++){float r=sqrt((float(i)+.5)/7.),t=a+float(i)*2.4;float z=3.-6.*texture(uMap,c+vec2(cos(t),sin(t))*r*wide*.5/uHalf).r;s+=step(z,p.z+bias);}
  return s/7.;
}
/* The room the metal reflects: one big window, a strip light, a darker floor. */
vec3 room(vec3 r){
  vec2 q=r.xy/(1.+max(r.z,0.));
  float win=smoothstep(.3,.1,length((q-vec2(-.16,.2))*vec2(1.,1.2))),strip=smoothstep(.06,.0,abs(q.x-.3+q.y*.25))*smoothstep(.6,.1,abs(q.y)),sky=smoothstep(-.45,.4,q.y-q.x*.4);
  vec3 day=mix(vec3(.2,.13,.09),vec3(.62,.56,.5),sky)+vec3(1.,.95,.87)*win*.95+vec3(1.,.8,.62)*strip*.5;
  vec3 eve=mix(vec3(.008,.01,.03),vec3(.13,.17,.34),sky)+vec3(.7,.82,1.)*win*.85+vec3(.36,.42,.9)*strip*.45;
  return mix(day,eve,uNight);
}
vec3 rainbow(float t){return .5+.5*cos(6.283*(t+vec3(0.,.33,.67)));}
float fall(vec2 p){return mix(mix(1.,.86,smoothstep(1.5,6.5,length(p))),mix(1.15,.2,smoothstep(.9,5.2,length(p*vec2(.86,1.)))),uNight);}
out vec4 o;
void show(vec3 c){c*=mix(.86,1.05,uNight);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))+(hash(gl_FragCoord.yx)-.5)/200.,1.);}
`
const SEW = `
invariant gl_Position;
layout(location=0)in vec2 aQ;layout(location=1)in vec2 aAt;layout(location=2)in vec4 aRnd;layout(location=3)in float aTurn;
struct Leaf{vec3 p,n,d,b;};
Leaf leaf(vec2 q){
  float c=cos(aTurn),s=sin(aTurn),yaw=(aRnd.y-.5)*.34,roll=(aRnd.z-.5)*.26,along=(q.x+.72)*uR;
  vec3 d=vec3(-c,0,s),b=vec3(0,1,0),n=vec3(s,0,c);
  b=normalize(b+n*roll);n=normalize(cross(d,b))*sign(dot(cross(d,b),n)+1e-5);
  mat2 y=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw));
  vec3 p=d*along+b*q.y*uR;p.xy=y*p.xy;d.xy=y*d.xy;b.xy=y*b.xy;n.xy=y*n.xy;
  return Leaf(vec3(aAt,.02)+p,n,d,b);
}
`
export const sequin = {
  vs: HEAD + PUT + SEW + `
out vec3 P,N,D,B;out vec2 Q;flat out vec4 K;
void main(){Leaf l=leaf(aQ);P=l.p;N=l.n;D=l.d;B=l.b;Q=aQ;K=aRnd;put(P);}`,
  fs: HEAD + LIT + `
in vec3 P,N,D,B;in vec2 Q;flat in vec4 K;
void main(){
  vec3 V=normalize(vec3(-P.xy*.25,EYE)-vec3(0,0,P.z)),n=normalize(N);float up=sign(dot(n,V));n*=up;bool night=up<0.;
  float r=length(Q),a=atan(Q.y,Q.x),f=(floor(a/6.2832*8.)+.5)/8.*6.2832;
  /* A cup sequin: flat middle, eight bevelled sides, a thin rolled rim. */
  float side=smoothstep(.5,.54,r);vec2 lean=vec2(cos(f),sin(f))*side*.17+Q*.05+normalize(Q+1e-4)*smoothstep(.9,1.,r)*.35;
  n=normalize(n+(normalize(D)*lean.x+normalize(B)*lean.y)*up);
  vec3 L=normalize(uLight-P),H=normalize(L+V);float nv=max(dot(n,V),0.),nl=max(dot(n,L),0.),nh=max(dot(n,H),0.);
  float tone=K.w,gold=step(.955,K.x);
  vec3 film=rainbow(nv*2.2+tone*.35+P.x*.03+P.y*.05),base;float bite;
  if(night){
    base=mix(vec3(.02,.046,.13),vec3(.046,.036,.15),tone);base+=film*vec3(.02,.034,.055);base=mix(base,vec3(1.,.62,.2),gold);bite=mix(1.25,1.7,gold);
  }else{base=mix(vec3(.93,.76,.55),vec3(.95,.79,.67),tone);base=mix(base,base*(vec3(.9,.8,.78)+vec3(.2,.26,.42)*film),.6);base=mix(base,vec3(.86,.44,.2),gold*.75);bite=1.12;}
  float sh=shade(P,.018),under=mix(.36,1.,smoothstep(-.75,.35,Q.x));
  vec3 c=base*room(reflect(-V,n))*bite*mix(.42,1.,sh)*under;
  vec3 key=mix(vec3(1.,.93,.82),vec3(.72,.83,1.),uNight);
  c+=base*nl*mix(.34,.22,uNight)*key*sh*under;
  c+=(base*.7+mix(.3,.16,uNight))*key*(pow(nh,70.)*mix(.32,.5,uNight)+pow(nh,600.)*1.6)*sh;
  c*=1.-.28*smoothstep(.5,.52,r)*(1.-smoothstep(.54,.58,r));
  /* The big sequin throws its own light on the ones around it: warm by day, moonlit by night. */
  float near=exp(-max(slot(P.xy),0.)*1.5);c+=base*mix(vec3(1.,.72,.34)*.12,vec3(.7,.84,1.)*1.25,uNight)*near*under;
  show(c*fall(P.xy));
}`,
}
/** Depth only, drawn first: the lit pass then shades just the sequins on top. Also makes the shadows. */
export const shape = { vs: sequin.vs, fs: HEAD + `in vec3 P;out vec4 o;void main(){if(slot(P.xy)<-.02)discard;o=vec4(1);}` } // tucked under the cord
/** A four-point flare on any sequin that catches the light exactly. */
export const flare = {
  vs: HEAD + PUT + SEW + `
out vec2 Q;flat out vec4 C;
void main(){
  Leaf l=leaf(vec2(0));vec3 V=vec3(0,0,1),n=l.n*sign(l.n.z+1e-5);bool night=l.n.z<0.;vec3 H=normalize(normalize(uLight-l.p)+V);
  float g=pow(max(dot(n,H),0.),700.)*step(.45,aRnd.w)+(night?step(.955,aRnd.x)*(.2+.3*pow(.5+.5*sin(uT*(.5+aRnd.y)+aRnd.z*40.),6.)):0.);
  Q=aQ;C=vec4(night?(aRnd.x>.955?vec3(1.,.78,.45):vec3(.8,.88,1.)):vec3(1.,.93,.78),g*.7);
  if(g<.04){gl_Position=vec4(2,2,2,1);return;}
  put(l.p+vec3(aQ*uR*(1.2+1.9*g),.09));
}`,
  fs: HEAD + `in vec2 Q;flat in vec4 C;out vec4 o;
void main(){vec2 q=abs(Q);float r=length(Q),s=.012/(q.x*q.y*14.+.012+r*.02)*smoothstep(1.,.0,r)+.5*exp(-r*r*22.);o=vec4(C.rgb*s*C.a*mix(.75,1.15,uNight),1.);}`,
}
export const floor = {
  vs: HEAD + PUT + `layout(location=0)in vec3 aP;out vec3 P;flat out float In;
void main(){In=aP.z;P=vec3(aP.xy*(aP.z>.5?vec2(2.6,1.5):uHalf),aP.z>.5?FLOOR:-.02);put(P);}`,
  fs: HEAD + LIT + `in vec3 P;flat in float In;
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
#define h(q) fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453)
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  float d=slot(P.xy);if((In>.5)!=(d<0.))discard;if(uCast>.5){o=vec4(1);return;}
  if(In<.5){show(mix(vec3(.2,.15,.1),vec3(.006,.008,.02),uNight)*fall(P.xy));return;}
  /* Velvet. Its nap is brushed over by the big sequin, so it changes tone behind it. */
  float w=smoothstep(-.35,.35,uTurn*6.6-3.3-P.x+(n2(P.xy*7.)-.5)*.35);
  float nap=n2(P.xy*vec2(5.,2.5))*.6+n2(P.xy*17.)*.3,fur=n2(P.xy*vec2(150.,60.));
  vec3 c=mix(vec3(.56,.31,.17),vec3(.012,.016,.048),w)*(.62+.5*nap+.3*fur);
  float ridge=exp(-pow((uTurn*6.6-3.3-P.x)*3.,2.))*step(.01,uTurn)*step(uTurn,.99);c*=1.+ridge*.5;
  float sh=shade(P,.02);vec3 L=normalize(uLight-P);
  c*=mix(vec3(1.,.95,.88),vec3(.75,.85,1.2),uNight)*(.3+.85*sh*L.z);
  c*=mix(.38,1.,smoothstep(0.,-.42,d)); /* deep edge */
  c+=mix(vec3(.5,.36,.2),vec3(.12,.15,.3),w)*smoothstep(-.35,-.02,d)*.16*sh;
  float e=length(P.xy);if(e<.085){float k=(e-.055)/.03;vec3 gn=normalize(vec3(P.xy/max(e,1e-3)*k,.7));c=e<.027?vec3(.01):mix(vec3(1.,.64,.24),vec3(.6,.66,.82),w)*(room(reflect(vec3(0,0,-1),gn))+.12)*mix(.5,1.,sh);}
  show(c*fall(P.xy));
}`,
}
/** The twisted cord sewn around the slot. */
export const cord = {
  vs: HEAD + PUT + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aS;out vec3 P,N;out vec2 S;
void main(){P=aP;N=aN;S=aS;put(P);}`,
  fs: HEAD + LIT + `in vec3 P,N;in vec2 S;
void main(){
  if(uCast>.5){o=vec4(1);return;}
  vec3 V=vec3(0,0,1),n=normalize(N);float t=fract(S.x*6.+S.y/6.2832*2.),g=abs(t-.5)*2.;
  vec2 dir=normalize(vec2(-n.y,n.x)+1e-4);n=normalize(n+vec3(dir*(t-.5)*1.3,0.));
  float hair=.86+.14*sin((S.x*6.+S.y*.318)*38.);vec3 base=mix(vec3(.86,.6,.27),vec3(.42,.46,.62),uNight*.8)*hair;
  vec3 L=normalize(uLight-P),H=normalize(L+V);float sh=shade(P,.035);
  vec3 c=base*(room(reflect(-V,n))*.8+max(dot(n,L),0.)*mix(.55,.2,uNight)*sh)*mix(.25,1.,smoothstep(1.,.6,g))*mix(.55,1.,sh);
  c+=pow(max(dot(n,H),0.),40.)*.35*sh;show(c*fall(P.xy));
}`,
}
/** The big sequin: a struck medal, sun on one face, moon on the other. */
export const knob = {
  vs: HEAD + PUT + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;uniform float uThread;out vec3 P,N,M;out vec3 D,B,U;
void main(){
  float c=cos(uKnob),s=sin(uKnob);D=vec3(-c,0,s);B=vec3(0,1,0);U=vec3(s,0,c);M=aP;
  P=vec3(0,0,FLOOR+.125-uSink*.05)+D*(aP.x+(uThread>.5?0.:ARM))+B*aP.y+U*aP.z;N=D*aN.x+B*aN.y+U*aN.z;put(P);
}`,
  fs: HEAD + LIT + `in vec3 P,N,M,D,B,U;uniform float uThread;
float sunny(vec2 q){
  float r=length(q),a=atan(q.y,q.x)/6.2832*16.,k=floor(a+.5),w=1.-abs(a-k)*2.,len=mod(k,2.)<.5?.36:.24;
  float core=sqrt(max(.1764-r*r,0.))*.34,ray=clamp((w-(r-.5)/len*1.)*.5,0.,1.)*smoothstep(.485,.5,r)*.085;return core+ray;
}
float star(vec2 q,float s){q=abs(q)/s;return smoothstep(1.,0.,pow(q.x,.62)+pow(q.y,.62));}
float moony(vec2 q){
  q=mat2(.94,.342,-.342,.94)*q;float a=length(q+vec2(.05,0.))-.56,b=.47-length(q-vec2(.2,.0)),d=max(a,b);
  float h=smoothstep(0.,-.12,d)*.075;h+=(star(q-vec2(.26,.13),.15)+star(q-vec2(.44,-.2),.09)+star(q-vec2(.16,-.2),.07))*.05;return h;
}
void main(){
  bool loop=uThread>.5;
  if(!loop&&length(M.xy-vec2(-.865,0.))<.06)discard;
  if(uCast>.5){o=vec4(1);return;}
  vec3 V=normalize(vec3(-P.xy,EYE-P.z)),n=normalize(N),L=normalize(uLight-P);float sh=shade(P,.05);vec3 c;
  if(loop){vec3 b=mix(vec3(.95,.66,.26),vec3(.75,.78,.88),uNight);c=b*(room(reflect(-V,n))+max(dot(n,L),0.)*.5*sh);show(c);return;}
  bool day=M.z>0.;vec2 q=vec2(day?-M.x:M.x,M.y);float r=length(q),face=smoothstep(.5,.9,abs(n.x*U.x+n.y*U.y+n.z*U.z))*smoothstep(.9,.885,r),e=.004;
  vec2 g=day?vec2(sunny(q+vec2(e,0))-sunny(q-vec2(e,0)),sunny(q+vec2(0,e))-sunny(q-vec2(0,e))):vec2(moony(q+vec2(e,0))-moony(q-vec2(e,0)),moony(q+vec2(0,e))-moony(q-vec2(0,e)));
  float rise=day?sunny(q):moony(q),field=1.-smoothstep(.002,.012,rise);g/=2.*e;
  /* Ground engraved like a watch dial: rays behind the sun, rings behind the moon. */
  vec2 rad=q/max(r,1e-3),tan_=vec2(-rad.y,rad.x);
  g+=field*(day?tan_*sin(atan(q.y,q.x)*150.)*.13:rad*sin(r*190.)*.15)*smoothstep(.02,.2,r);
  vec3 X=day?-D:D;n=normalize(n-(X*g.x+B*g.y)*face*1.25);
  vec3 H=normalize(L+V);float nh=max(dot(n,H),0.),nl=max(dot(n,L),0.),nv=max(dot(n,V),0.);
  vec3 base=day?mix(vec3(1.,.58,.16),vec3(1.,.66,.27),field*.6):mix(vec3(.94,.95,1.),vec3(.2,.23,.34),field*face);
  if(!day)base*=.9+.16*rainbow(nv*1.4+r*.5+q.x*.2);
  float glow=day?1.:mix(.75,1.25,uNight);
  c=base*(room(reflect(-V,n))*1.1+nl*mix(.3,.34,uNight)*sh)*mix(.45,1.,sh);
  c+=base*mix(vec3(1.,.9,.7),vec3(.85,.92,1.),uNight)*(pow(nh,50.)*.5+pow(nh,420.)*1.5)*sh;
  if(!day)c+=vec3(.8,.86,1.)*(1.-field)*face*.62*uNight;
  c*=glow;c*=1.-.35*smoothstep(.02,.0,abs(r-.895))*step(.5,abs(dot(normalize(N),U)));
  show(c);
}`,
}
