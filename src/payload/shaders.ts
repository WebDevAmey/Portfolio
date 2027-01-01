import { GATE } from './sights'
import { S } from './world'
/** Everything is lit the same way: one soft sun over the left shoulder, a pale sky filling the shade. */
const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler2D;
`
/** uE is how much of the world the shadow picture covers, uF how deep it reaches. */
const VIEW = `uniform mat3 uV;uniform vec3 uS;uniform vec2 uW;uniform bool uDark;uniform mat3 uLB;uniform vec3 uK;uniform float uE,uF;
vec4 seen(vec3 v){if(uDark){vec3 l=uLB*(v-uK);return vec4(l.xy/uE,-l.z/uF,1.);}return vec4((uS.x+uS.z*v.x)/uW.x*2.-1.,1.-(uS.y-uS.z*v.y)/uW.y*2.,-v.z/1.8,1.);}
`
const LIGHT = `uniform mat3 uLB;uniform vec3 uK;uniform float uE,uF;uniform sampler2DShadow uMap;
float shade(vec3 v,vec3 n){vec3 l=uLB*(v+n*uE*.0030-uK);vec3 q=vec3(l.xy/uE*.5+.5,-l.z/uF*.5+.5-.0007);if(q.x<.002||q.y<.002||q.x>.998||q.y>.998)return 1.;float s=0.,r=.0009;
for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(uMap,vec3(q.xy+vec2(i,j)*r,q.z));return s/9.;}
vec3 sun(){return vec3(uLB[0][2],uLB[1][2],uLB[2][2]);}
vec3 lit(vec3 c,vec3 n,float sh){float d=clamp(dot(n,sun()),0.,1.);float up=.5+.5*n.y;return c*(mix(vec3(.715,.738,.765),vec3(.80,.812,.828),up)+vec3(.285,.272,.250)*min(1.,d*1.3)*sh);}
vec3 haze(vec3 c,float z){float f=1.-clamp(z,0.,1.);return mix(c,vec3(.905,.925,.940),f*f*f*.72);}
`
export const groundV = COMMON + `layout(location=0) in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
/** The Earth. Two pictures hold the distance to the nearest shore: the whole world, and a fine one of South Asia laid over it. */
export const groundF = COMMON + LIGHT + `uniform vec3 uS;uniform vec2 uW;uniform float uD,uSky;uniform vec4 uAt,uGlow;uniform mat3 uV;uniform sampler2D uWorld,uNear;out vec4 o;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
/** Degrees inland, below zero at sea, and whether this is India. */
vec2 shore(vec3 P,float deg){vec2 g=vec2(atan(P.x,P.z),asin(clamp(P.y,-1.,1.)))*57.29578;float c=(textureLod(uWorld,vec2(g.x/360.+.5,.5-g.y/180.),log2(max(1.,deg*5.7))).r-.5)*6.,home=0.;
 vec2 b=vec2(g.x-60.,42.-g.y)/40.,e=smoothstep(vec2(0.),vec2(.04),b)*smoothstep(vec2(1.),vec2(.96),b);float k=e.x*e.y;
 if(k>0.){vec2 t=(textureLod(uNear,b,log2(max(1.,deg*51.2))).rg-.5)*.6;c=mix(c,t.r+sign(t.r)*max(0.,abs(c)-.3),k);home=smoothstep(-.02,.02,t.g)*k;}return vec2(c,home);}
void main(){
 vec2 px=vec2(gl_FragCoord.x/uD,uW.y-gl_FragCoord.y/uD),q=vec2(px.x-uS.x,uS.y-px.y)/uS.z;float r2=dot(q,q),r=sqrt(r2),edge=clamp((1.-r)*uS.z*uD+.5,0.,1.);if(edge<=0.){float g=.8*exp(-(r-1.)*42.);if(g<.004)discard;gl_FragDepth=1.;o=vec4(vec3(.975,.988,1.)*g,g);return;}
 float z=sqrt(max(0.,1.-r2));vec3 v=vec3(q,z);if(r>1.)v.xy/=r;gl_FragDepth=-v.z/3.6+.5;vec3 P=normalize(v*uV);float one=1./(uS.z*uD),w=one/max(z,.2),deg=one*57.29578;
 vec2 s=shore(P,deg);float land=smoothstep(-.8,.8,s.x/(deg/max(z,.35)));
 // The land is a sheet of thick paper: it throws a thin shadow on the sea and catches light along its edge.
 vec3 T=sun()*uV;T=normalize(T-P*dot(T,P));float lift=3.2/uS.z,up=smoothstep(-.6,1.4,shore(normalize(P+T*lift),deg).x/(lift*28.6)),dn=smoothstep(-1.2,1.,shore(normalize(P-T*lift*.55),deg).x/(lift*28.6));
 float n=noise(P*22.)*.6+noise(P*61.)*.4;vec3 sea=mix(vec3(.822,.868,.890),vec3(.728,.796,.834),smoothstep(0.,2.4,-s.x));
 vec2 g=vec2(atan(P.x,P.z),asin(clamp(P.y,-1.,1.)))*5.729578;vec2 l=abs(fract(g+.5)-.5)/vec2(w*5.73/max(.15,sqrt(1.-P.y*P.y)),w*5.73);float grid=max(1.-smoothstep(.4,1.5,l.x)*1.,1.-smoothstep(.4,1.5,l.y))*step(abs(P.y),.985);sea=mix(sea,vec3(.90,.925,.94),grid*.34);
 sea*=1.-.17*up*(1.-land);
 vec3 soil=mix(vec3(.806,.828,.800),vec3(.762,.792,.758),smoothstep(.32,.68,n)),own=mix(vec3(.915,.908,.878),vec3(.868,.878,.836),smoothstep(.32,.68,n));soil=mix(soil,own,s.y);soil=mix(soil,vec3(.985),smoothstep(.92,.97,abs(P.y))*.8);soil+=.05*(1.-up)*land;soil*=1.-.05*(1.-dn);
 vec3 c=mix(sea,soil,land);if(uSky>0.){vec3 Q=P*vec3(3.,5.4,3.);Q+=1.3*(noise(P*4.7)-.5);float cl=smoothstep(.53,.78,noise(Q+4.)*.62+noise(Q*2.6)*.26+noise(Q*6.1)*.12)*smoothstep(.10,.30,1.-dot(P,vec3(.9163,.3665,.1616)));c=mix(c,vec3(1.),cl*.62*uSky);}
 // A ring of dots spreading over the ground: from the truck as it drives, from the door when a drop is done.
 if(uGlow.w>0.){vec3 N=normalize(vec3(0.,1.,0.)-uAt.xyz*uAt.y),E=cross(N,uAt.xyz),D=P-uAt.xyz;float cell=max(7./uS.z,.0011),wide=uAt.w*.22+cell*1.6,ring=exp(-pow((length(D)-uAt.w)/wide,2.))*uGlow.w;vec2 m=(fract(vec2(dot(D,E),dot(D,N))/cell)-.5)*cell;float rr=cell*.46*sqrt(ring);c=mix(c,uGlow.rgb,smoothstep(rr+w,rr-w,length(m))*min(1.,ring*2.4)*.85);}
 o=vec4(haze(lit(c,normalize(v),shade(v,normalize(v))),v.z)*edge,edge);}`
/** Roads: a ribbon of points along the way, widened here so it can be any width at any height. */
export const roadV = COMMON + `uniform mat3 uV;uniform vec3 uS;uniform vec2 uW;uniform float uHalf;layout(location=0) in vec3 aP;layout(location=1) in vec3 aS;layout(location=2) in vec2 aU;out vec3 vP;out vec2 vU;
void main(){float e=uHalf+1.5/uS.z;vec3 v=uV*normalize(aP+aS*aU.y*e);vP=v;vU=vec2(aU.x,aU.y*e);gl_Position=vec4((uS.x+uS.z*v.x)/uW.x*2.-1.,1.-(uS.y-uS.z*v.y)/uW.y*2.,0.,1.);}`
export const roadF = COMMON + LIGHT + `uniform vec3 uS;uniform float uHalf,uDrawn,uDone,uD;uniform vec3 uC;uniform bool uFaint;in vec3 vP;in vec2 vU;out vec4 o;
void main(){if(vP.z<.01||vU.x>uDrawn)discard;float d=abs(vU.y),w=.7/uS.z,a=smoothstep(uHalf+w,uHalf-w,d);vec3 n=normalize(vP),c;if(uFaint){c=vec3(.800,.820,.812);a*=.75;}else{
 float in_=uHalf*.74,core=smoothstep(in_+w,in_-w,d);vec3 on=mix(vec3(.93),uC,.40);on=mix(on,uC,step(vU.x,uDone));c=mix(vec3(.985),on,core);
 float t=vU.x/(uHalf*3.4),f=fwidth(t);float dash=smoothstep(.5+f,.5-f,abs(fract(t)-.5)*2.)*smoothstep(uHalf*.075+w,uHalf*.075-w,d)*smoothstep(5.,11.,uHalf*uS.z);c=mix(c,mix(c,vec3(1.),.72),dash);}
 a*=smoothstep(.01,.08,vP.z);o=vec4(haze(lit(c,n,shade(vP,n)),vP.z)*a,a);}`
/** The square in front of each building: round at the truck, round at the building, one shape. */
export const padV = COMMON + `uniform mat3 uV;uniform vec3 uS;uniform vec2 uW;uniform vec3 uO,uX,uZ;uniform float uR;layout(location=0) in vec2 aP;out vec3 vP;out vec2 vQ;
void main(){vQ=aP*46.;vec3 v=uV*(uO+(uX*vQ.x+uZ*vQ.y)*uR);vP=v;gl_Position=vec4((uS.x+uS.z*v.x)/uW.x*2.-1.,1.-(uS.y-uS.z*v.y)/uW.y*2.,0.,1.);}`
export const padF = COMMON + LIGHT + `uniform vec3 uS;uniform float uR,uNear;uniform vec2 uB;uniform vec2 uT;uniform vec3 uC;in vec3 vP;in vec2 vQ;out vec4 o;
float cap(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
void main(){if(vP.z<.01)discard;float a=cap(vQ,-uT*2.,uT*9.,11.),b=length(vQ-uB)-12.5,h=clamp(.5+.5*(b-a)/9.,0.,1.),w=.7/(uS.z*uR),d=mix(length(vQ)-5.2,mix(b,a,h)-9.*h*(1.-h),uNear),in_=smoothstep(w,-w,d);if(in_<=0.)discard;
 vec3 c=mix(vec3(.925,.922,.912),vec3(.985),smoothstep(-1.1-w,-1.1+w,d));float ring=smoothstep(.2+w,.2-w,abs(d+2.4))*.55*uNear;c=mix(c,uC,ring);c=mix(c,uC,smoothstep(w,-w,length(vQ)-3.6)*(1.-uNear));vec3 n=normalize(vP);o=vec4(haze(lit(c,n,shade(vP,n)),vP.z)*in_,in_);}`
/** Buildings grow from the middle of their square, trees and mountains from where they stand. */
export const townV = COMMON + VIEW + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec3 aB;layout(location=4) in vec2 aU;layout(location=5) in vec2 aK;
uniform vec3 uSite[12];uniform float uBig[12];uniform float uPop[12];uniform float uStreet[12];uniform float uDepot[12];uniform float uGate[12];uniform vec3 uAcc[12];uniform vec2 uWild;uniform vec3 uTip;out vec3 vP,vN,vC;out vec2 vU;flat out int vK;out float vDay;
vec3 tip(vec3 p,vec3 u,vec3 n){float a=dot(p,u),b=dot(p,n);return p+u*(a*uTip.x-b*uTip.y-a)+n*(a*uTip.y+b*uTip.x-b);}
void main(){int who=int(aK.y),c=who<0?0:who%12,t=who<0?-1:who/12;float late=fract(sin(dot(aB,vec3(127.1,311.7,74.7)))*4375.5)*.5;float k=who==-1?uWild.x:who==-2?uWild.y:t==0?uBig[c]:t==1?smoothstep(late,late+.5,uStreet[c]):uDepot[c];vec3 p=aP,n=aN;if(t==2){float a=dot(aP,aB);if(int(aK.x)==3)p+=aB*(${(GATE * S).toFixed(6)}-a)*uGate[c];else p+=aB*a*uPop[c];}if(who!=-1){vec3 N=normalize(vec3(0.,1.,0.)-aB*aB.y);p=tip(p,aB,N)+aB*uTip.z;n=tip(n,aB,N);}if(t==0||t==2)p+=uSite[c];p=aB+p*k;vP=uV*p;vN=uV*n;vK=int(aK.x);vC=vK==2&&who>=0?uAcc[c]:aC;vU=aU;vDay=smoothstep(-.12,.22,dot(uV*aB,vec3(uLB[0][2],uLB[1][2],uLB[2][2])));gl_Position=k<=0.?vec4(2.,2.,2.,1.):seen(vP);}`
export const townF = COMMON + LIGHT + `in vec3 vP,vN,vC;in vec2 vU;flat in int vK;in float vDay;uniform bool uDark;out vec4 o;
void main(){if(uDark){o=vec4(1.);return;}vec3 c=vC,n=normalize(vN);
 if(vK==1){vec2 f=fract(vU),w=fwidth(vU)*.75;vec2 a=smoothstep(vec2(.24,.26)-w,vec2(.24,.26)+w,f)*(1.-smoothstep(vec2(.76,.74)-w,vec2(.76,.74)+w,f));c=mix(c,vec3(.53,.58,.62),a.x*a.y);}
 if(vK==3)c*=.90+.10*smoothstep(.2,.45,abs(fract(vU.y)-.5));
 o=vec4(haze(lit(c,n,shade(vP,n)*vDay),vP.z),1.);}`
export const truckV = COMMON + VIEW + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aC;layout(location=3) in vec2 aU;layout(location=4) in float aK;
uniform mat3 uM;uniform vec3 uO;uniform vec3 uBody;out vec3 vN,vC,vP;out vec2 vU;flat out int vK;
void main(){vK=int(aK);vec3 p=aP;if(vK!=3&&vK!=9)p.y+=uBody.x+uBody.y*(p.x-5.75);vP=aP;vec3 v=uV*(uO+uM*p);vN=normalize(uV*(uM*aN));vC=aC;vU=aU;gl_Position=seen(v);}`
export const truckF = COMMON + LIGHT + `in vec3 vN,vC,vP;in vec2 vU;flat in int vK;uniform bool uDark;uniform sampler2D uSide,uWheel,uCloth;uniform float uShut,uRoll;out vec4 o;
void main(){if(uDark){o=vec4(1.);return;}vec3 n=normalize(vN);
 if(vK==9)discard;
 if(vK==0){o=vec4(lit(vC,n,1.),1.);return;}
 if(vK==3){float c=cos(uRoll),s=sin(uRoll);vec2 q=mat2(c,s,-s,c)*(vU*2.-1.);if(dot(q,q)>1.)discard;vec4 t=texture(uWheel,q*.5+.5);if(t.a<.05)discard;o=t;return;}
 if(vK==4||vK==5){float uShut_=vK==5?1.:uShut;float e=.052+.948*uShut_,x=vU.x/e;if(x>1.||uShut_<.004)discard;float f=fract(x*34.),g=1.-uShut_;vec3 c=texture(uCloth,vec2(x,vU.y)).rgb;float w=min(1.,.5/(fwidth(x*34.)+.001));c*=1.-(.08+g*.42)*(1.-smoothstep(0.,.45,f)+smoothstep(.45,1.,f))*.5*w;c+=(.03+g*.10)*(1.-abs(f-.42)*3.)*step(abs(f-.42),.33)*w;if(vU.x>e-.006)c=vec3(.84);o=vec4(c*(.94+.06*n.z),1.);return;}
 if(vK==1&&vP.x>2.56&&vP.x<17.6&&vP.y>2.93&&vP.y<8.86)discard;
 vec4 t=texture(uSide,vU);if(vK==1&&t.a<.35)discard;if(vK==2)t=vec4(t.rgb*.98+.0,1.);o=vec4(t.rgb,t.a);}`
export const boxV = COMMON + VIEW + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;uniform mat3 uM;uniform vec3 uO;out vec3 vN;out vec2 vU;out float vF;
void main(){vU=aU;vF=aN.z;vN=normalize(uV*(uM*aN));gl_Position=seen(uV*(uO+uM*aP));}`
export const boxF = COMMON + LIGHT + `in vec3 vN;in vec2 vU;in float vF;uniform bool uDark;uniform vec3 uC;uniform vec2 uZ;out vec4 o;
void main(){if(uDark){o=vec4(1.);return;}vec2 e=min(vU,1.-vU)*uZ;vec3 c=lit(uC,normalize(vN),1.)*1.04;c+=vF>.5?(vU.y-.5)*.10:0.;float w=fwidth(e.x)+fwidth(e.y);c*=mix(.80,1.,smoothstep(.02,.10+w,min(e.x,e.y)));o=vec4(c,1.);}`
