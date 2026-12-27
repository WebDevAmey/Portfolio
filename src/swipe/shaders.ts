import { MAIN } from '../brand/shaders'
export const W = 480, H = 250
const BEZ = `
vec2 bez(vec2 p,vec2 A,vec2 B,vec2 C){vec2 a=B-A,b=A-2.*B+C+vec2(1e-3,2e-3),c=a*2.,d=A-p;float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a),P=ky-kx*kx,P3=P*P*P,q=kx*(2.*kx*kx-3.*ky)+kz,hh=q*q+4.*P3;
  if(hh>=0.){hh=sqrt(hh);vec2 x=(vec2(hh,-hh)-q)/2.,uv=sign(x)*pow(abs(x),vec2(1./3.));float s=sat(uv.x+uv.y-kx);vec2 r=d+(c+b*s)*s;return vec2(length(r),s);}
  float z=sqrt(-P),v=acos(clamp(q/(P*z*2.),-1.,1.))/3.,m1=cos(v),n=sin(v)*1.732050808;vec2 s=clamp(vec2(m1+m1,-n-m1)*z-kx,0.,1.),r1=d+(c+b*s.x)*s.x,r2=d+(c+b*s.y)*s.y;float e=dot(r1,r1),f=dot(r2,r2);return e<f?vec2(sqrt(e),s.x):vec2(sqrt(f),s.y);}
float seg(vec2 p,vec2 a,vec2 b){vec2 u=p-a,v=b-a;return length(u-v*sat(dot(u,v)/dot(v,v)));} vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
float smile(vec2 p,vec2 at,vec2 sag,float len,float k){vec2 A=at+vec2(-21.-len,-4.)*k+sag*.1,C=at+vec2(18.,-4.)*k+sag*.1,B=at+vec2(-1.,14.)*k+sag*1.75;vec2 r=bez(p,A,B,C);float thin=1./(1.+length(sag)*.013+len*.012),w=(.75+2.3*sin(3.14159*(r.y*.78+.16)))*k*thin;
  vec2 dir=normalize(C-mix(B,A,.12)),tip=C+dir*4.6*k;float a=min(seg(p,tip,tip-rot(dir,.72)*10.*k),seg(p,tip,tip-rot(dir,-.72)*10.*k))-1.45*k;return min(r.x-w,a);}
void rim(inout vec3 k,vec2 p,float d,float up,float dn){k+=up*sat(1.-abs(d+1.)/1.3)*upr(p.y);k-=dn*sat(1.-abs(d+1.)/1.4)*lwr(p.y);}
`
const M = (b: string) => MAIN(BEZ + b, W, H)

/** Q: smile x, pull x, pull y, speed */
export const SLING = M(`void pic(vec2 p){vec2 B=vec2(160,36);float d=rr(p,B,36.);drop(p,B,36.);
  vec3 k=vec3(.992,.99,.984);k*=1.-.035*smoothstep(-14.,36.,p.y);rim(k,p,d,.0,.07);
  float v=abs(Q[3]);vec2 at=vec2(Q[0],0.);float near=exp(-pow((p.x-Q[0])/30.,2.));vec2 tp=p+vec2(0.,near*v*9.);
  float side=smoothstep(-7.,7.,p.x-Q[0]);vec4 i=ink(tp);k=mix(k,vec3(.075,.09,.115),mix(i.g,i.r,side));
  float s=smile(p,at,vec2(Q[1],Q[2]),v*44.,1.08);k=mix(k,vec3(1.,.585,.0),cv(s)); lay(k,cv(d));}`)

/** Q: fold, angle, how gone */
export const PEEL = M(`const float r=12.;float st(vec2 p){return rr(p,vec2(160,36),36.);}
void pic(vec2 p){vec2 B=vec2(160,36);float d=st(p),gone=1.-Q[2];drop(p,B,36.);
  vec3 k=vec3(1.,.795,.13);k*=1.-.045*smoothstep(-14.,36.,p.y);rim(k,p,d,.09,.08);vec4 i=ink(p);k=mix(k,vec3(.085,.075,.05),i.g);
  vec2 u=vec2(cos(Q[1]),sin(Q[1]));float s=dot(p,u),c=Q[0],x=s-c;
  k*=1.-.42*gone*(1.-smoothstep(0.,r+20.,x))*step(0.,x);lay(k,cv(d));
  float far=c+3.14159*r+max(-x,0.);if(x>0.&&x<r)far=c+r*(3.14159-asin(x/r));vec2 pb=p+u*(far-s);float bd=st(pb),back=x<r?cv(bd):0.;
  if(x<r){float lo=x<0.?s:c+r*asin(x/r);vec2 pf=p+u*(lo-s);vec3 f=vec3(.088,.118,.158);f*=1.08-.16*smoothstep(-36.,36.,pf.y);float fd=st(pf);rim(f,pf,fd,.13,.03);f=mix(f,vec3(1.),ink(pf).r);
    if(x>0.)f*=1.-.55*pow(x/r,2.);f*=1.-.5*sat(1.-(st(p+u*(far-s)-vec2(2.,7.)))/15.)*(1.-smoothstep(-4.,0.,x)*.6);lay(f,cv(fd)*gone);
    float e=x>0.?x/r:0.;vec3 b=vec3(.965,.96,.945)*(x>0.?1.-.30*e*e:mix(.90,1.,smoothstep(0.,-26.,x)));b+=.05*exp(-pow((x+5.)/5.,2.));b=mix(b,b*.965,ink(pb).r);b-=.06*sat(1.-abs(bd+.8)/1.);lay(b,back*gone);}
}`)

/** Q: turn, speed, dip */
export const DRUM = M(`float day(float k,float y){float n=floor(k+.5),l=(k-n)*168.,j=mod(n,6.);if(abs(l)>100.)return 0.;return ink(vec2((mod(j,2.)-.5)*230.+l,(floor(j/2.)-1.)*76.+y)).r;}
void pic(vec2 p){vec2 B=vec2(160,36);float d=rr(p,B,36.);drop(p,B,36.);float n=clamp(p.x/166.,-1.,1.),f=asin(n),c=cos(f),k0=Q[0]+f/1.0472;
  vec3 k=mix(vec3(.0,.075,.19),vec3(.03,.43,.86),pow(c,.8));k+=vec3(.12,.16,.17)*exp(-pow((n+.12)/.3,2.))*.5;k*=1.05-.13*smoothstep(-36.,36.,p.y);
  float tx=0.,bl=Q[1]*.006;for(int j=-7;j<=7;j++)tx+=day(k0+bl*float(j)/7.,p.y+5.);tx/=15.;k=mix(k,vec3(1.),tx*mix(.35,1.,smoothstep(.55,1.,c)));
  float a=k0*12.,g=abs(fract(a)-.5)*14./max(c,.15);float w=fwidth(a)*7.;float tick=sat(.5-(abs(abs(fract(a)-.5)-.5)*14.*c-.75)*1.4)*smoothstep(.15,.6,c)*(1.-sat(abs(Q[1])*.16));k+=vec3(.55,.7,.85)*tick*.5*(cv(abs(p.y+31.)-2.6));
  float s=smile(p,vec2(0.,20.),vec2(0.,Q[2]),0.,.66);k=mix(k,vec3(1.,.70,.12),cv(s));rim(k,p,d,.16,.1);lay(k,cv(d));}`)

/** Q: bead x, bead y, how dark */
export const CORD = M(`void pic(vec2 p){vec2 B=vec2(160,36),A=vec2(108.,33.);float d=rr(p,B,36.),D=length((p-A)*vec2(1.,1.2)),e=Q[2]*400.,dk=1.-smoothstep(e-110.,e,D);
  float o=max(d,0.);lay(vec3(1.,.83,.52),(1.-Q[2])*.42*exp(-o*.055)*step(0.,d));drop(p,B,36.);
  vec2 b=vec2(108.+Q[0],63.+Q[1]),m1=mix(A,b,.55)+vec2(-Q[0]*.45,0.);float cd=bez(p,A,m1,b-vec2(0,4)).x;lay(vec3(.36,.33,.30),cv(cd-.75));
  float bd=length((p-b)*vec2(1.,.86))-6.4;lay(vec3(.1,.08,.06),.28*sat(1.-(length(p-b-vec2(0,4))-5.)/6.));vec2 bn=(p-b)/6.6;vec3 bc=vec3(.86,.045,.08)*(.72+.5*sat(-bn.y*.6-bn.x*.35+.4));bc+=.75*pow(sat(1.-length(bn-vec2(-.32,-.4))*2.3),2.);lay(bc,cv(bd));
  vec3 on=vec3(1.,.955,.855)+.05*exp(-dot(p/vec2(120,26),p/vec2(120,26)));on*=1.-.05*smoothstep(0.,36.,abs(p.y));vec3 of=vec3(.062,.056,.066)*(1.15-.35*smoothstep(-36.,36.,p.y));vec4 i=ink(p);
  on=mix(on,vec3(.16,.125,.085),i.r);on=mix(on,vec3(.87,.04,.075),i.b);float gl=glow(p,4.6).g+glow(p,5.8).g,gn=glow(p,4.2).b+glow(p,5.6).b;of+=vec3(.95,.05,.09)*(gl*.42+gn*.7);of=mix(of,vec3(1.,.93,.92),i.g);of=mix(of,vec3(1.,.10,.13),i.b);
  vec3 k=mix(on,of,dk);k+=vec3(1.,.55,.2)*.16*dk*(1.-dk)*4.*(1.-Q[2]);rim(k,p,d,.12,.06);lay(k,cv(d));}`)

/** Q: how many, pressed */
export const BINGE = M(`void pic(vec2 p){vec2 B=vec2(160,36);float d=rr(p,B,36.),v=Q[0];drop(p,B,36.);vec3 k=vec3(.085,.083,.092);rim(k,p,d,.12,.03);
  float in1=rr(p,B-4.5,31.5),w=311./8.,x=p.x+155.5,n=clamp(floor(x/w),0.,7.),cx=(n+.5)*w-155.5,f=sat(v-n),pop=back(f);vec2 c=p-vec2(cx,0.);
  float cell=max(rr(c,vec2(w/2.-1.25,31.5),4.5),in1);k=mix(k,vec3(.155,.15,.165),cv(cell));
  float lit=max(rr(c,vec2(w/2.-1.25,31.5)*mix(vec2(.5,.35),vec2(1),pop),4.5),in1);vec3 r=mix(vec3(.66,.015,.05),vec3(.93,.05,.09),(n+c.x/w+.5)/8.);r*=1.1-.22*smoothstep(-31.,31.,p.y);r+=.12*sat(1.-abs(lit+1.)/1.2)*upr(p.y);r+=vec3(.5,.25,.2)*(1.-f)*f*2.;k=mix(k,r,cv(lit)*smoothstep(0.,.25,f));
  float a=sat(v*1.7),z=sat((v-7.)*1.25),t0=ink(p+vec2(0.,a*24.)).r*(1.-a)*step(abs(p.y+a*24.),30.),t1=0.,q0=clamp(v,1.,7.),lo=floor(q0);
  float mid=smoothstep(.35,1.,a)*(1.-sat(z*2.)),up=(1.-smoothstep(.35,1.,a))*-20.+z*24.;t1=ink(p+vec2(0.,up)).g*step(abs(p.y+up),30.);
  for(int j=0;j<2;j++){float g=lo+float(j),o=(g-q0)*27.;vec2 c2=p-vec2(73.,o-up);if(abs(c2.x)<13.&&abs(c2.y)<20.)t1=max(t1,ink(vec2((g-4.)*44.,0.)+c2).b*(1.-smoothstep(9.,24.,abs(o))));}
  float dn=(1.-sat(z*2.-1.))*-22.;float t2=ink(p+vec2(0.,82.+dn)).r*sat(z*2.-1.)*step(abs(p.y+dn),30.);float tx=max(max(t0,t1*mid),t2);tx=max(tx,ink(vec2(p.x+133.,p.y-82.)).b*step(abs(p.x+133.),16.)*step(abs(p.y),24.));
  k=mix(k,vec3(1.,.985,.975),tx);lay(k,cv(d));}`)

/** Q: which picture, tilt */
export const LENS = M(`void pic(vec2 p){vec2 B=vec2(160,36);float d=rr(p,B,20.);drop(p,B,20.);float e=Q[0]*1.5-.25+p.x/160.*.34+Q[1]*.012*(.4+Q[0]*(1.-Q[0])*2.),x=p.x/3.2,l=fract(x),b=smoothstep(-.12,.12,e-mix(.3,.7,l));
  float ea=clamp(e,-.3,1.3);vec2 a1=p+vec2(ea*20.,0),b1=p-vec2((1.-ea)*20.,0);
  vec3 A=vec3(.075,.075,.085)+vec3(.06,.06,.07)*(1.-smoothstep(-36.,30.,p.y));A=mix(A,A*.3,ink(a1-vec2(-2.-ea*4.,2.4)).r);A=mix(A,vec3(.97),ink(a1).r);A=mix(A,vec3(.93,.04,.08),ink(a1).b);
  vec3 C=vec3(.80,.02,.06)*(1.16-.3*smoothstep(-36.,36.,p.y));C=mix(C,C*.42,ink(b1-vec2(2.+(1.-ea)*4.,2.4)).g);C=mix(C,vec3(1.,.985,.97),ink(b1).g);C=mix(C,vec3(1.,.985,.97),ink(b1-vec2(0.)).b);
  vec3 k=mix(A,C,b);float m1=l*2.-1.;k*=.89+.17*sqrt(max(0.,1.-m1*m1));float g=exp(-pow((p.x+p.y*.5-(.5-Q[0])*430.-Q[1]*7.)/46.,2.)),mv=4.*Q[0]*(1.-Q[0]);k+=(.05+.13*mv)*g*(.55+.45*cos(6.2832*(vec3(0.,.33,.67)+p.x*.012+m1*.2)));k+=.05*pow(sat(1.-abs(m1+.35)*2.),2.);
  rim(k,p,d,.18,.08);lay(k,cv(d));}`)
