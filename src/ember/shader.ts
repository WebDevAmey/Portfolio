export const GLYPHS = 6
export const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 res,mid;        // device px: canvas size, centre of the block
uniform float S,time,flow;   // device px per unit, seconds, how far the light has flowed
uniform vec2 box;            // half size of the block
uniform vec4 tube;           // x0, x1, y, radius
uniform vec3 key;            // x, y, radius
uniform vec4 fill;           // front x, speed, slosh, progress 0..1
uniform vec4 st;             // power, pulse, press, play/pause
uniform vec2 lamp;           // pointer, -1..1
uniform float hover,pitch,adv,kick;
uniform vec4 nv;             // finale: fall inward 0..1, seconds since the blast (-1 before), nebula 0..1, gate
uniform vec4 A[${GLYPHS}];   // centre x, centre y, cap height, alpha
uniform vec3 B[${GLYPHS}];   // drum position, drum speed, 1 = percent sign
uniform sampler2D digits,etch;
#define sat(x) clamp(x,0.,1.)
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb2(vec2 p){return ns(p)*.62+ns(p*2.03+7.3)*.33;}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;w*=.5;}return a;}
float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float b8(vec2 a){return (b2(.25*a)*.25+b2(.5*a))*.25+b2(a)+.0078;}
float rbox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+pow(pow(max(q.x,0.),2.5)+pow(max(q.y,0.),2.5),.4)-r;}
float aa(float d){return sat(.5-d*S);}
// heat: garnet, ember, amber, pale gold
vec3 heat(float l,float k){
  vec3 lo=mix(vec3(.20,.0,.016),vec3(.42,.045,.0),k),md=mix(vec3(.92,.018,.030),vec3(1.,.27,.010),k),hi=mix(vec3(1.,.20,.055),vec3(1.,.74,.30),k);
  return l<.5?mix(lo,md,l*2.):mix(md,hi,l*2.-1.);}
float xc(){return .5*(tube.x+tube.y);}
float since(float k){return nv.y<0.?0.:exp(-nv.y*k)*nv.w;}
// light from a glowing rod, solved exactly along its length; a collapsing rod shortens
float rod(vec2 p,float z){float d=length(vec2(p.y-tube.z,z)),a=mix(tube.x,xc()-9.,nv.x),b=mix(fill.x,xc()+9.,nv.x);return (atan((b-p.x)/d)-atan((a-p.x)/d))/d*(1.+nv.x*nv.x*2.5+since(2.)*2.);}
vec3 nebula(float l,float h){             // violet and rose clouds around a gold heart
  float k=smoothstep(.26,.70,h);vec3 lo=mix(vec3(.10,.012,.26),vec3(.42,.010,.07),k),md=mix(vec3(.46,.040,.50),vec3(1.,.115,.05),k),hi=mix(vec3(1.,.36,.46),vec3(1.,.72,.34),k);
  return l<.5?mix(lo,md,l*2.):mix(md,hi,l*2.-1.);}
vec3 studio(vec3 r){                    // what polished things reflect
  vec2 q=r.xy/(1.+max(r.z,0.));q-=lamp*.035;
  float top=smoothstep(.255,.275,-q.y)*smoothstep(.47,.42,-q.y)*smoothstep(.95,.7,abs(q.x))*mix(.45,1.,smoothstep(.27,.44,-q.y));
  float low=smoothstep(.40,.47,q.y)*smoothstep(.55,.50,q.y);
  return vec3(1.,.96,.92)*top*3.6+vec3(.62,.34,.46)*low*.5+vec3(.16,.09,.12)*smoothstep(.6,-.6,q.y)*.10;}
float glyph(vec2 p,int i,float lod){
  vec4 a=A[i];vec2 q=(p-a.xy)/a.z;
  if(a.w<.01||abs(q.x)>.5||abs(q.y)>.86)return 0.;
  if(B[i].z>.5)return a.w*textureLod(digits,vec2((10.5+q.x)/11.,.5+q.y/1.3),lod).r*step(abs(q.y),.6);
  float th=asin(clamp(q.y/1.02,-1.,1.))*1.02,s=0.,sm=min(abs(B[i].y)*.017,.9);
  int N=sm<.015?1:sm<.12?4:9;float j=N==1?.5:h1(floor(p/pitch)+3.);
  for(int k=0;k<N;k++){                  // shutter: blur along the roll
    float f=B[i].x+th/1.42+sm*((float(k)+j)/float(N)-.5),n=floor(f+.5),y=(f-n)*1.42;
    if(abs(y)<.64&&n>=0.)s+=textureLod(digits,vec2((mod(n,10.)+.5+q.x)/11.,.5+y/1.3),lod).r;}
  return a.w*s/float(N)*smoothstep(.86,.56,abs(q.y));}
float type(vec2 p,float lod){float s=0.;for(int i=0;i<${GLYPHS};i++)s+=glyph(p,i,lod);return s;}
vec3 backdrop(vec2 p,vec2 k){                     // display colour, not linear light
  float a=rbox(k-vec2(10,44),box-10.,60.),b=rbox(k-vec2(4,15),box-5.,50.),e=rbox(k-vec2(1,3),box-1.,45.);
  float sh=.17*smoothstep(80.,-60.,a)+.20*smoothstep(26.,-20.,b)+.34*smoothstep(7.,-5.,e);
  vec3 c=mix(vec3(1),vec3(.20,.17,.19),sh);
  c*=1.-.11*nv.x*nv.x;                      // the room dips as the light falls in
  float g=rod(p,95.)*40.*st.x*smoothstep(-40.,200.,p.y+40.);
  vec2 cell=floor(p/pitch);
  float dr=g<.03?0.:g*(.55+.9*fb2(cell*pitch*.013-vec2(flow*.10,-time*.03)));
  float on=step(b8(cell),dr*.8);
  vec2 f=(fract(p/pitch)-.5)*pitch;
  vec3 h=mix(mix(vec3(.93,.22,.20),vec3(1.,.60,.18),fill.w),vec3(.80,.28,.62),nv.z);
  c*=mix(vec3(1),h*.35+.65,sat(g*.42));
  return mix(c,h,on*aa(length(f)-pitch*.3)*.55*sat(g*1.3));}
// the blast: a halftone shell with torn filaments, and sparks thrown clear of it
vec4 blast(vec2 p,float m){
  float b=nv.y;if(b<0.||b>4.||nv.w<.01)return vec4(0);
  vec2 o0=vec2(xc(),tube.z);
  float gp=pitch*2.;vec2 id=floor(p/gp),d=(id+.5)*gp-o0;float r=length(d);vec2 u=d/max(r,1.);
  float R=820.*(1.-exp(-b*1.35)),w=26.+R*.34;
  float n=fbm(u*2.7+vec2(3.+r*.0052-b*.35,r*.0031)),n2=fbm(u*6.+vec2(r*.012-b*.7,9.));
  float x=(r-R*(.80+.42*n))/w,pf=x>0.?exp(-x*x*16.):exp(-x*x*1.5);
  float rid=smoothstep(.25,1.,1.-abs(n2*2.-.95)*2.2);
  float fade=smoothstep(3.6,.7,b)*smoothstep(0.,.10,b);
  float den=pf*(.16+.95*rid)*fade*(1.-m);
  vec2 f=(fract(p/gp)-.5)*gp;
  float a=den<.012?0.:aa(length(f)-gp*.56*sqrt(min(den,.8)));
  vec3 c=mix(vec3(1.,.64,.16),vec3(.95,.20,.20),smoothstep(-1.5,-.35,x));
  c=mix(c,vec3(.44,.15,.62),smoothstep(-.35,.28,x));
  vec2 v=p-o0;float an=atan(v.y,v.x)/6.28318+.5;
  for(int k=0;k<4;k++){
    float N=46.+float(k)*29.,i=floor(an*N),h=h1(vec2(i,float(k)*7.+1.)),h2=h1(vec2(i,float(k)*7.+4.));
    float t=((i+.25+.5*h)/N-.5)*6.28318;vec2 e=vec2(cos(t),sin(t));
    float far=(260.+760.*h2)*(1.-exp(-b*(1.5+h))),len=1.+95.*exp(-b*3.4)*h2;
    vec2 q=vec2(dot(v,e)-far,dot(v,vec2(-e.y,e.x)));float tl=sat(1.+q.x/len);q.x=max(max(q.x,-q.x-len),0.);
    float s_=aa(length(q)-(.45+1.15*h*h)*mix(.15,1.,tl)*smoothstep(2.4+h,.4,b))*mix(.15,1.,tl)*smoothstep(0.,.05,b);
    c=mix(c,mix(mix(vec3(.93,.22,.18),vec3(1.,.60,.14),h),vec3(1.,.90,.70),m*.75),s_/max(max(a,s_),.001));a=max(a,s_);}
  return vec4(c,a*nv.w);}
vec3 metal(vec2 p,vec2 px){
  float sd=rbox(p,box,44.);vec2 e=vec2(.5,0);
  vec2 g=vec2(rbox(p+e,box,44.)-rbox(p-e,box,44.),rbox(p+e.yx,box,44.)-rbox(p-e.yx,box,44.));
  float t=sat((sd+9.)/9.);
  vec3 n=normalize(vec3(g*t*t*1.9,1.));
  // the key: a dished button milled into the face
  vec2 kq=p-key.xy;float kr=length(kq),dish=kr/key.z,press=st.z;
  if(kr<key.z)n=normalize(vec3(-kq/key.z*(.34+.16*press)*smoothstep(0.,.9,dish)+kq/max(kr,.1)*smoothstep(.92,1.,dish)*.9,1.));
  float gr=h1(px)-.5,gb=h1(floor(px*.5)+9.)-.5;
  n=normalize(n+vec3(gr,gb,0.)*.075);
  vec3 L=normalize(vec3(-.42+lamp.x*.16,-.70+lamp.y*.12,.72));
  float df=max(dot(n,L),0.),sp=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),18.);
  float fall=.30+1.0*exp(-pow(length((p-vec2(-box.x*.5,-box.y*1.05)-lamp*30.)/vec2(1.45,1.)),2.)/62000.);
  vec3 alb=vec3(.165,.150,.153);
  vec3 c=alb*(df*.98+.05)*fall+vec3(1.,.96,.92)*sp*.085*fall;
  c*=1.+gr*.075+(ns(p*.05)-.5)*.06;
  vec3 hot=mix(heat(.6,fill.w),vec3(.86,.17,.42),nv.z);
  // polished chamfer
  float ch=smoothstep(2.6,1.5,abs(sd+2.4));vec3 cn=normalize(vec3(g,.9));
  c=mix(c,vec3(.055,.045,.05)+vec3(1.,.96,.92)*pow(max(dot(cn,L),0.),3.)*1.15*fall+hot*rod(p,60.)*4.*st.x*sat(g.y),ch*.75);
  c*=1.-.55*smoothstep(-1.2,0.,sd);
  // light raking across the face from the rod
  c+=hot*alb*rod(p,24.)*34.*st.x*(1.+st.y*.5)*(.82+gr*.12);
  if(nv.y>=0.){float q=length(p-vec2(xc(),tube.z));
    c+=alb*vec3(1.,.86,.70)*since(3.)*9.*exp(-q/210.);
    float R=900.*(1.-exp(-nv.y*1.9));c+=alb*vec3(1.,.70,.45)*exp(-pow((q-R)/26.,2.))*since(1.1)*2.6;}
  // key gap, press shadow and icon
  float gap=abs(kr-key.z-1.1)-1.1;
  c*=1.-.93*aa(gap);
  c+=vec3(.5)*aa(abs(kr-key.z-2.7)-.45)*sat(dot(kq/max(kr,.1),vec2(.4,.8)))*.8;
  if(kr<key.z){c*=1.+hover*.12-press*.22;c*=1.-press*.5*smoothstep(.4,1.,-kq.y/key.z);
    vec2 u=kq/key.z*2.35;
    float pa=max(abs(abs(u.x)-.34)-.17,abs(u.y)-.55);
    vec2 w=u-vec2(-.06,0);float pl=max(-w.x-.36,dot(vec2(w.x,abs(w.y)),vec2(.53,.848))-.36);
    float ic=(mix(pa,pl,st.w)-.03)*key.z/2.35;
    c=mix(c,mix(vec3(.022,.017,.02),hot*1.5,st.x*.0),aa(ic)*.94);
    c+=vec3(.42)*aa(abs(ic-.55)-.4)*sat(u.y*.9+.15)*.5;}
  // laser etched type: dark floor, bright lower lip
  vec2 tuv=(p+box)/(2.*box);float ex=texture(etch,tuv).r,eu=texture(etch,tuv-vec2(0,.8/(2.*box.y))).r;
  c=mix(c,c*.16,ex);c+=.16*sat(eu-ex)*fall;
  // drilled holes, lit from below
  if(p.y<tube.z-tube.w-14.){
    vec2 id=floor(p/pitch),cc=(id+.5)*pitch;
    float v=type(cc,1.6),r=length(p-cc);
    vec2 fq=(cc-(A[0].xy+vec2(-A[0].z*.1,0.)))/A[0].z;float field=smoothstep(1.,.5,abs(fq.y))*smoothstep(-box.x+14.,-box.x+40.,cc.x)*smoothstep(-box.x+A[0].z*4.05,-box.x+A[0].z*2.7,cc.x);
    float near=type(p,5.2);
    float hole=aa(r-pitch*mix(.27,.36,sat(v)));
    vec3 lit=mix(heat(.80+.12*fill.w,fill.w),vec3(1.,.80,.62),nv.z);
    c*=1.-.42*aa(r-pitch*.24*field)*step(.05,field);
    c+=hot*near*.085*st.x;
    c=mix(c,c*.55+lit*v*3.3*(.82+.18*st.x)*(1.-.72*nv.x+since(1.8)*1.6),hole*sat(v*3.));
    c+=lit*v*.05;
  }
  return c;}
vec3 glass(vec2 p){
  float r=tube.w,x=clamp(p.x,tube.x+r,tube.y-r);
  vec2 q=(p-vec2(x,tube.z))/r;float l=length(q);
  vec3 n=vec3(q,sqrt(max(1.-l*l,0.)));
  // the bore, seen through a cylinder lens
  float v=q.y,wv=asin(clamp(v*.985,-1.,1.))*.80*r,wx=p.x+q.x*step(.001,abs(p.x-x))*r*.12;
  vec2 u=vec2(wx,wv);
  float in_=smoothstep(.97,.90,l);
  float gp=pitch*1.12;vec2 id=floor(u/gp),cc=(id+.5)*gp;
  float bow=17.*pow(abs(cc.y)/(r*1.2),2.);
  float front=fill.x+3.+34.*smoothstep(.97,1.,fill.w)-bow*clamp(1.+fill.y/700.,-.9,1.8)+fill.z*cc.y*.55;
  float open=1.-nv.x,mid_=xc();
  float cup=62.*smoothstep(0.,.35,nv.x)*pow(cc.y/(r*1.2),2.);front=mid_+(front-mid_)*open-cup;float left=mid_-(mid_-tube.x+30.)*open+cup;
  float sp=sat(abs(fill.y)/900.),dx=max(cc.x-front,left-cc.x),fx=mid_+(cc.x-mid_)/max(open,.10);
  // currents: warped twice so they fold like smoke
  vec2 f=vec2(fx*.0165-flow*.55,cc.y*.026);
  vec2 w1=vec2(fbm(f+vec2(0,time*.05)),fbm(f+vec2(5.2,1.3-time*.06)));
  float m=fbm(f+2.4*w1+vec2(-flow*.35,0.));
  float ridge=1.-abs(m*2.-.98)*2.7;
  float I=.12+.20*fill.w+.95*smoothstep(.0,1.,ridge)*(.55+.9*w1.x);
  I+=.55*exp(-abs(dx+3.)/(13.+30.*sp));                     // brightest at the front
  I+=nv.x*.8+since(1.5)*1.3;I=mix(I,max(I*.74,.27),nv.z);
  float body=smoothstep(0.,-5.,dx);
  float loose=exp(-max(dx,0.)/(16.+70.*sp+95.*nv.x*open))*step(0.,dx)*(.42+.3*ns(vec2(cc.x*.09-flow*3.,cc.y*.13)))*smoothstep(1.,.9,nv.x);
  float D=I*body+loose*.9;
  D*=mix(.55,1.,st.x);
  float core=nv.x*nv.x*nv.x*exp(-dot(cc-vec2(mid_,tube.z*0.),cc-vec2(mid_,0.))/150.);D=max(D*smoothstep(1.,.97,nv.x),core*1.5);
  float th=b8(id+vec2(0,64)),lv=floor(D*4.+th)/4.;          // five tones, ordered dither
  if(dx>0.)lv=step(th,loose)*.62*step(tube.x,cc.x);
  vec2 g=(u-cc)/gp;float shrink=sat(n.z*2.2);
  float bead=mix(.62,smoothstep(.50,.36,length(g)*1.02),shrink);
  vec3 em=mix(heat(sat(lv*.92),fill.w),nebula(sat(lv*.92),w1.y),nv.z)*(.25+lv)*step(.1,lv)*bead*3.1;
  float soft=smoothstep(9.,-14.,p.x-front)*smoothstep(-9.,14.,p.x-left)*open;
  em+=vec3(1.,.72,.42)*nv.x*nv.x*nv.x*(1.6*exp(-dot(u-vec2(mid_,0.),u-vec2(mid_,0.))/90.)+.5*exp(-length(u-vec2(mid_,0.))/26.));
  em+=mix(heat(.45,fill.w),nebula(.35,w1.y),nv.z)*(.10+I*.34)*soft*st.x;               // bloom inside the liquid
  // empty glass: groove floor bent by the lens
  vec3 c=mix(vec3(.003,.002,.003),vec3(.022,.014,.018),smoothstep(.2,1.,v));
  c+=heat(.5,fill.w)*.26*exp(-max(max(p.x-front,left-p.x),0.)/46.)*(1.-soft)*(.35+.65*v*v)*st.x*(1.-.7*nv.x);
  c+=em*in_*(.62+.38*n.z);
  // thick wall: light gathers along the lower inside edge
  float wall=smoothstep(.86,.95,l)*smoothstep(1.,.965,l);
  c+=mix(heat(.7,fill.w),vec3(.9,.16,.45),nv.z)*wall*(.16+.5*sat(q.y))*soft*st.x*1.5;
  c+=vec3(.30,.25,.28)*wall*.18*(.4+sat(q.y));
  float fr=.045+.75*pow(1.-n.z,4.);
  float along=mix(.10,1.,exp(-pow((p.x-mix(tube.x,tube.y,.30)-lamp.x*46.)/250.,2.)));
  float cap_=smoothstep(.02,.5,abs(q.x));
  c=c*(1.-fr*.7)+studio(reflect(vec3(0,0,-1),n))*(fr*.9+.12)*mix(along,.75,cap_);
  // window highlight, slightly broken by the end cap
  return c*(1.-.75*smoothstep(.965,1.,l));}
void main(){
  vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),p=(px-mid)/S;
  vec2 p0=p,cv=p-vec2(xc(),tube.z);float cr=length(cv);
  p+=p*kick;
  float sd=rbox(p,box,44.),m=aa(sd),deep=smoothstep(4.,60.,-sd);vec2 pk=p;
  p+=cv*nv.x*nv.x*.16*exp(-cr/120.)*deep;    // light bends toward the point; the outline stays rigid
  if(nv.y>=0.){float R=900.*(1.-exp(-nv.y*1.9));p-=cv/max(cr,1.)*11.*since(1.1)*deep*exp(-pow((cr-R)/42.,2.));}
  vec3 c=vec3(0),bg=m<1.?backdrop(p0,pk):vec3(1);
  if(m>0.){
    float r=tube.w,x=clamp(p.x,tube.x+r,tube.y-r);vec2 q=p-vec2(x,tube.z);float l=length(q),gr=l-r-5.;
    vec3 f=vec3(0);
    if(gr>-1.){f=metal(p,px);
      float lip=smoothstep(2.2,.2,abs(gr-1.1));vec2 g=q/max(l,.1);
      f=mix(f,f*.45,lip*sat(-g.y));f+=(vec3(.42,.39,.38)+heat(.7,fill.w)*rod(p,20.)*12.*st.x)*lip*sat(g.y*.9+.1)*.62;}
    if(gr<1.){
      vec3 w=mix(vec3(.004),vec3(.055,.045,.05),sat(q.y/r*.6+.1))*smoothstep(1.,-2.,gr*-.3);
      w+=heat(.5,fill.w)*rod(p,14.)*5.*st.x*.22;
      vec3 t=l<r+1.?glass(p):w;
      t=mix(w,t,aa(l-r));
      t*=1.-.5*smoothstep(r*.55,r+5.,-q.y)*step(0.,-q.y);
      f=mix(f,t,aa(gr));}
    c=f;}
  {float k=max(c.r,max(c.g,c.b));c*=(1.+k*.12)/(1.+k*.62);}                                   // shoulder keeps the hot parts coloured
  c=mix(bg,pow(max(c,0.),vec3(1./2.2)),m);
  vec4 bl=blast(p0,m);c=mix(c,bl.rgb,bl.a);
  c+=(h1(px+fract(time)*61.)-.5)/160.*m;
  o=vec4(c,1);}
`
