export const MAX = 6
const HEAD = `#version 300 es
precision highp float;
out vec4 o;
`
export const VERT = '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0,1);}'

/** What lies behind the glass: long folded sheets of cool colour. Glass only shows when it has an edge to bend. */
export const BACK = `${HEAD}
uniform vec2 RES; uniform float T;
void main(){
  vec2 p=(gl_FragCoord.xy-.5*RES)/RES.y; p.y=-p.y; 
  float a=-.46,x=p.x*cos(a)-p.y*sin(a),y=p.x*sin(a)+p.y*cos(a),t=T*.09;
  vec3 c=mix(vec3(.955,.968,.985),vec3(.80,.89,.985),smoothstep(-.9,.5,y));
  vec3 cols[6]=vec3[6](vec3(.72,.86,1.),vec3(.40,.68,1.),vec3(.16,.47,.98),vec3(.45,.74,1.),vec3(.84,.93,1.),vec3(.97,.975,.985));
  vec3 lit[6]=vec3[6](vec3(.93,.97,1.),vec3(.78,.90,1.),vec3(.52,.77,1.),vec3(.80,.92,1.),vec3(.98,.99,1.),vec3(.90,.94,.985));
  for(int i=0;i<6;i++){
    float k=float(i),e=-.42+k*.165+.17*sin(x*1.55+k*.42+t)+.055*sin(x*3.1-k*.8-t*1.4)+.03*k*sin(x*.9+t*.7);
    float d=y-e,w=.16+.05*sin(x*2.+k);
    c*=1.-vec3(.26,.15,.05)*exp(-max(-d,0.)*15.)*step(d,0.);
    vec3 s=mix(lit[i],cols[i],smoothstep(0.,w,d));
    c=mix(c,s,smoothstep(-1.1,1.1,d*RES.y));
  }
  o=vec4(c,1.);
}`
export const COPY = `${HEAD}
uniform sampler2D SRC; uniform vec2 RES;
void main(){vec3 c=texture(SRC,gl_FragCoord.xy/RES).rgb; vec2 p=gl_FragCoord.xy; o=vec4(c+(fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5)/255.,1.);}`

/**
 * One widget's glass, seen straight on but with real depth: every piece has a height, so it has a slope at each point, and the
 * slope decides what it bends and which light it catches. Drawn twice: panels over the backdrop, then controls over the panels.
 * Panels that hold water are glass boxes: each pixel sends a ray into the box, on to the water, the walls and the floor.
 * Units are the widget's own, y down, z away from the eye.
 */
export const GLASS = `${HEAD}
uniform vec2 RES,O; uniform float S,T,TOP,SHOW,K;
uniform vec4 G[${MAX * 3}]; uniform int N;
uniform vec4 RIP,LVL,JET,DENT,BEAM; uniform vec3 WET,LAMP; uniform vec2 INKS,MOOD;
uniform sampler2D SRC,INK; uniform float FINE;
const float DEEP=120.;
// A box whose corners ease into its sides; a full round once the radius reaches the middle.
float sq(vec2 p,vec2 h,float r){
  vec2 q=abs(p)-h+r,m=max(q,0.); float l=max(m.x,m.y);
  if(m.x>0.&&m.y>0.){float n=mix(2.5,2.,smoothstep(.7,1.,r/min(h.x,h.y)));l=pow(pow(m.x,n)+pow(m.y,n),1./n);}
  return l+min(max(q.x,q.y),0.)-r;
}
float one(vec2 p,int i){vec4 a=G[i*3],b=G[i*3+1]; float e=sq(p-a.xy,a.zw,b.x); return b.w>.5?max(e,b.w-length(p-a.xy)):e;}
float map(vec2 p){float d=1e3; for(int i=0;i<N;i++){vec4 a=G[i*3]; if(a.z<1.||a.w<1.)continue; float e=one(p,i),h=max(K-abs(d-e),0.)/K; d=min(d,e)-h*h*h*K/6.;} return d;}
vec3 back(vec2 p,float lod){return textureLod(SRC,vec2(O.x+p.x*S,RES.y-O.y-p.y*S)/RES,lod).rgb;}
// Frost: a ring of soft samples, so no square of a smaller picture ever shows.
vec3 frost(vec2 p,float r){float l=max(log2(r*S)-FINE-.9,0.);vec3 c=back(p,l)*2.;for(int i=0;i<8;i++){float k=float(i),a=k*2.39996;c+=back(p+vec2(cos(a),sin(a))*r*sqrt((k+.5)/8.),l);}return c*.1;}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// The room the glass reflects: one wide window overhead with a clean lower edge, and a pale floor.
float room(vec3 r){float up=-r.y,x=abs(r.x); return smoothstep(.26,.40,up)*smoothstep(1.,.62,up)*exp(-x*x*x*x*3.2)*.85+smoothstep(.45,.95,r.y)*exp(-x*x*3.)*.26;}
// Height of the water at (across, into the box). Rings where the jet lands, a funnel where it drains.
float surf(vec2 q){
  float a=LVL.y+.8,y=LVL.x+LVL.z*(q.x-INKS.x*.5)+a*(sin(q.x*.034+q.y*.021+T*2.1)+.6*sin(q.x*.052-q.y*.047-T*2.7)+.4*sin(q.y*.09+T*3.3));
  if(WET.x>.01){float l=length(q-vec2(JET.x,DEEP*.5));y+=WET.x*3.4*sin(l*.19-T*12.)*exp(-l*.026);}
  if(WET.y>.01){vec2 v=q-vec2(INKS.x*.5,DEEP*.5);y+=WET.y*34.*exp(-dot(v,v)/520.);}
  return y;
}
float web(vec2 p){float c=0.;for(int i=0;i<3;i++){float k=float(i);p+=vec2(sin(p.y*1.3+T*.9+k),cos(p.x*1.1-T*.7+k*1.7));c+=1./(1.+7.*abs(sin(p.x+k)*cos(p.y-k*.5)));}return pow(c*.33,2.2);}
vec3 box(vec2 p,vec3 c,inout float lum){
  vec2 eye=INKS*vec2(.5,.08),dir=(p-eye)/mix(210.,330.,step(300.,INKS.y));
  // Where the ray ends if there were no water: back wall, a side, or the floor.
  vec2 side=abs(mix(-p,INKS-p,step(0.,dir)))/(abs(dir)+1e-4); float zb=min(DEEP,min(side.x,side.y)),wall=step(DEEP,min(side.x,side.y)+.01);
  float face=wall>.5?1.:side.x<side.y?.94:(dir.y>0.?1.05:.96);
  float fold=min(min(abs(side.x-DEEP),abs(side.y-DEEP)),abs(side.x-side.y)+step(DEEP,zb)*99.);
  c*=mix(1.,face,.9); c+=.05*exp(-fold/3.);
  float f0=p.y-surf(vec2(p.x,0.)),z=zb,pz=0.,pf=f0; bool under=f0>0.,hit=false;
  for(int i=1;i<=7;i++){float zz=zb*float(i)/7.,f=p.y+dir.y*zz-surf(vec2(p.x+dir.x*zz,zz)); if((f>0.)!=under){z=mix(pz,zz,pf/(pf-f));hit=true;break;} pz=zz;pf=f;}
  vec2 q=vec2(p.x+dir.x*z,z),end=p+dir*zb; float wetness=smoothstep(-.7,.7,f0*S);
  // The jet hangs halfway into the box, a rope of water that bends what is behind it.
  if(JET.y>.05){vec2 j=p+dir*DEEP*.5; float w=JET.y*(1.+.16*sin(j.y*.055-T*15.)+.08*sin(j.y*.13-T*23.)),s=(j.x-JET.x-sin(j.y*.03-T*7.)*.8)/w; float in_=smoothstep(1.,.86,abs(s)); w=sqrt(max(0.,1.-s*s))*JET.y; in_*=step(j.y,min(JET.w-JET.y+w*1.6,surf(vec2(JET.x,DEEP*.5))+2.))*step(JET.z>1.?JET.z+JET.y-w*1.6:-99.,j.y);
    if(in_>0.){vec3 k=back(p+vec2(s*26.,0.),2.)*vec3(.80,.94,1.); k=mix(k,vec3(.22,.62,1.),.35+.3*s*s); k+=.75*exp(-pow((s+.42)*4.5,2.))+.25*exp(-pow((s-.62)*6.,2.)); c=mix(c,k,in_);}}
  if(under||hit){
    float path=under?z:zb-z,k=1.-exp(-path/70.),low=clamp((end.y-LVL.x)/(INKS.y-LVL.x+60.),0.,1.);
    vec3 w=mix(c*vec3(.60,.88,1.),mix(vec3(.40,.80,1.),vec3(.04,.36,.93),low),.44+.46*k);
    if(!(under&&hit))w+=web(vec2(end.x*.026+zb*.006,end.y*.020+zb*.022))*vec3(.36,.58,.66)*.42*k*smoothstep(0.,40.,end.y-LVL.x);
    if(hit){
      vec2 e=vec2(2.5,0.); float gx=surf(q+e.xy)-surf(q-e.xy),gz=surf(q+e.yx)-surf(q-e.yx); vec3 n=normalize(vec3(gx,-5.,gz)); // up is -y
      vec3 v=normalize(vec3(dir,1.)),r=reflect(v,n); float fr=pow(1.-abs(dot(v,n)),3.);
      if(under)w=mix(w,vec3(.72,.92,1.),.38+.3*clamp(gz*.5,-1.,1.));
      else{w=mix(w,vec3(.90,.97,1.),.34+.40*fr); vec2 hole=q-vec2(INKS.x*.5,DEEP*.5); float hl=length(hole),pit=WET.y*exp(-hl*hl/900.); w+=(.42*smoothstep(.10,.55,-gz*.28+gx*.14)+.08*sin(q.y*.05))*(1.-min(1.,pit*2.)); w=mix(w,vec3(.05,.34,.86),pit*.8); w+=pit*.22*smoothstep(.55,1.,sin(atan(hole.y,hole.x)*2.+hl*.16+T*11.));}
      lum+=exp(-abs(DEEP-z)/2.5)*.12;
    }
    if(WET.z>.01&&under)for(int i=0;i<8;i++){float a=float(i),u=fract(a*.618+T*(.30+.07*mod(a,3.))),r=1.6+mod(a,3.)*1.3; vec2 b=vec2(INKS.x*(.16+.68*fract(a*.382+.1))+sin(T*3.+a*2.)*4.,mix(INKS.y+8.,LVL.x+4.,u)); float l=length(p-b); w+=WET.z*(smoothstep(1.2,0.,abs(l-r))*.45+smoothstep(1.4,0.,length(p-b+r*.35))*.6);}
    c=hit&&!under?w:mix(c,w,under?1.:wetness);
  }
  lum+=exp(-abs(f0)/1.05)*.62+exp(-max(f0,0.)/7.)*wetness*.14; return c;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x-O.x,RES.y-gl_FragCoord.y-O.y)/S;
  float px=1./S,d=map(p),cov=smoothstep(.6,-.6,d*S)*SHOW;
  vec4 res=vec4(0.);
  // Glass throws a soft shadow, longer the higher it stands, and lets some of its own light through.
  float far=mix(28.,20.,TOP);
  if(cov<1.&&d<far*1.9){
    float s=1e3,lift=0.; vec3 hue=vec3(0.);
    if(TOP>.5){for(int i=0;i<N;i++){vec4 a=G[i*3],b=G[i*3+1]; if(a.z<1.||a.w<1.)continue; float L=12.+9.*b.z,e=one(p-vec2(0.,L*.62),i); if(e<s){s=e;lift=L;hue=G[i*3+2].rgb;}}far=lift;}
    else s=map(p-vec2(0.,far*.62));
    float z=map(p-vec2(0.,1.5)),dark=(mix(.22,.24,TOP)*smoothstep(far,-far,s)+.12*smoothstep(5.,-2.,z))*SHOW;
    res=vec4(mix(vec3(.05,.12,.30),hue*.75,.55*step(.05,hue.r+hue.b))*dark,dark)*(1.-cov);
  }
  if(cov>0.){
    // Colour, thickness and height, each shape counting more the nearer it is.
    vec4 mixd=vec4(0.); float bev=0.,sum=1e-5,push=0.; vec2 mid=vec2(0.),half_=vec2(0.);
    for(int i=0;i<N;i++){vec4 a=G[i*3],b=G[i*3+1]; if(a.z<1.||a.w<1.)continue; float w=exp(-(one(p,i)-d)/7.); sum+=w; mixd+=G[i*3+2]*w; bev+=b.y*w; mid+=a.xy*w; half_+=a.zw*w; push+=b.z*w;}
    mixd/=sum; bev/=sum; mid/=sum; half_/=sum; push/=sum; float gel=mixd.a; vec3 hue=mixd.rgb/max(mixd.a,1e-3);
    vec2 e=vec2(.7,0.),g=vec2(0.); if(-d<bev){g=vec2(map(p+e.xy)-map(p-e.xy),map(p+e.yx)-map(p-e.yx)); g/=max(length(g),1e-4);}
    float t=clamp(-d/bev,0.,1.),u=1.-t;
    // Panels are slabs with a round edge. Controls are domes: some slope everywhere, steep at the rim.
    float slope=TOP>.5?min(.62*u+1.25*u*u*u*u/pow(max(1.-u*u*u*u,.02),.5),3.4):min(u*u*u/pow(max(1.-u*u*u*u,.02),.75),3.2);
    // The surface gives under a finger, and one ring runs out from where it landed.
    vec2 v=p-RIP.xy; float l=length(v),q=l-RIP.z*560.-6.,ring=exp(-q*q/1500.)*RIP.w*exp(-RIP.z*2.7),wave=sin(q*.085)*ring;
    vec2 dv=p-DENT.xy; float dent=exp(-dot(dv,dv)/(2.*DENT.w*DENT.w))*DENT.z;
    vec2 tilt=g*slope-dv/DENT.w*dent*.85+v/max(l,1.)*wave*.55;
    vec3 n=normalize(vec3(tilt,1.)),r=refract(vec3(0,0,-1),normalize(vec3(g*slope,1.)),1./1.5);
    float deep=TOP>.5?bev*.95+push*8.:34.*(1.-u*u*.35);
    vec2 bend=r.xy/-r.z*deep*SHOW,calm=p+bend+v/max(l,1.)*wave*2.2+dv/DENT.w*dent*2.5; bend+=v/max(l,1.)*wave*15.+dv/DENT.w*dent*20.;
    // Hot air shimmers.
    if(TOP<.5&&MOOD.y>.01){float y=p.y*.05+T*3.2; bend+=MOOD.y*vec2(sin(y+sin(p.x*.03)*2.)*5.+sin(y*2.3-p.x*.05)*2.5,0.); calm.x+=MOOD.y*sin(y*1.3+p.x*.02)*.7;}
    vec2 at=p+bend; vec3 c; vec4 ink=vec4(0.); float lum=0.;
    if(TOP<.5)ink=texture(INK,vec2(calm.x/INKS.x,calm.y/(INKS.y*2.)))*step(1.,calm.y)*step(calm.y,INKS.y-1.);
    if(TOP<.5&&ink.a>.995)c=vec3(1.);
    else if(TOP<.5){
      vec2 w=bend*.09; float blur=mix(20.,2.,u*u); c=gel>.93?back(at,max(log2(blur*S)-FINE,0.)):frost(at,blur); // nothing shows through full colour
      if(u>.02&&gel<.93){float l=max(log2(blur*S)-FINE,0.);c+=vec3(back(at-w,l).r-back(at,l).r,0.,back(at+w,l).b-back(at,l).b);}
      c=mix(c,vec3(1.),(.46-.32*u*u)*(1.-gel*.4));
    }else{
      vec2 w=bend*.06;
      c=vec3(back(at-w,0.).r,back(at,0.).g,back(at+w,0.).b);
      c=mix(c,vec3(1.),.24*(1.-gel));
    }
    vec2 way=TOP>.5?(p-mid)/max(half_,vec2(1.)):p/INKS*2.-1.; // joined panels are lit as one
    float fall=dot(way,vec2(.35,.75));
    if(TOP<.5&&LVL.w>.5)c=box(at,c,lum);
    // Coloured glass is a jelly: darker where it is deep, glowing low down where the light gathers.
    float body=dot(c,vec3(.3,.55,.15)),low=dot(n.xy,vec2(.2,.98));
    vec3 tint=hue*(.90+.14*body)+(hue*.10+.05)*fall*1.2; tint*=1.+.26*max(low,0.)*u-.17*max(-low,0.)*u; tint+=.10*u*u*vec3(1.,.8,.5)*step(.5,hue.r);
    c=mix(c+.05*fall,tint,gel*.96);
    // Frost creeps in from the rim in the cold.
    if(TOP<.5&&MOOD.x>.01&&-d<MOOD.x*86.){float f=noise(p*.055)*.5+noise(p*.14)*.3+noise(p*.42)*.2,reach=MOOD.x*58.*(.35+1.1*f),m=smoothstep(reach,reach*.25,-d); float cr=noise(vec2(p.x*.30+p.y*.12,p.y*.09-p.x*.20)); c=mix(c,vec3(.94,.98,1.)*(.95+.06*cr),m*.85); lum+=m*pow(hash(floor(p*.8)),24.)*.5;}
    // A torch at the foot of the panel: a cone of light in dark glass.
    if(BEAM.w>.001){
      vec2 b=at-vec2(INKS.x*.5,BEAM.y); float len=length(b),an=abs(atan(b.x,-b.y)),wd=BEAM.z,R=BEAM.x;
      float cone=smoothstep(wd*1.10+6./(len+8.),wd*.62,an),end=smoothstep(R+10.,R-34.,len),near=1./(1.+len*.0026);
      float dust=.96+.07*noise(vec2(b.x*.05,b.y*.03+T*.35)); float glow=exp(-len/34.)*1.1,core=exp(-an*an/(wd*wd*.22));
      c+=vec3(1.,.93,.80)*BEAM.w*(cone*end*near*dust*(.62+.62*core+.22*exp(-pow((len-R+26.)/18.,2.)))+glow); lum+=u*u*cone*BEAM.w*.5*step(b.y,0.);
    }
    if(TOP<.5)c=c*(1.-ink.a)+ink.rgb;
    // Light. The rim, the back edge seen through the thickness, the windows of the room, and the lamp that follows the pointer.
    vec2 lamp=normalize(mix(vec2(-.55,-.84),(LAMP.xy-p)/max(length(LAMP.xy-p),40.),LAMP.z*.75)+1e-4); float face=dot(g,lamp),wide=TOP>.5?1.4:1.7,keep=1.-gel*.35;
    float line=smoothstep(-wide-.8,-.5,d)*smoothstep(.4,-.4,d);
    lum+=line*(.20+.85*pow(max(face,0.),1.6)+.60*pow(max(-face,0.),2.4));
    float in_=TOP>.5?bev*.20:8.5; lum+=exp(-pow((-d-in_)/1.5,2.))*(.05+.26*pow(max(-face,0.),1.5))*(TOP>.5?.7:1.); c*=1.-.10*exp(-pow((-d-in_-3.5)/3.5,2.))*max(-face+.3,0.);
    vec3 ref=reflect(vec3(0,0,-1),n); lum+=room(ref)*(TOP>.5?.50*keep:.30)*(TOP>.5?1.:smoothstep(.02,.2,u)+dent);
    lum+=.18*u*u*u*(max(face,0.)+max(-face,0.));
    vec3 h=normalize(normalize(vec3(LAMP.xy-p,150.))+vec3(0,0,1)); float sp=max(dot(n,h),0.); lum+=LAMP.z*(pow(sp,TOP>.5?150.:260.)*(TOP>.5?.42:.05+.75*u)+pow(sp,14.)*.05);
    c*=1.-.15*u*u*u*max(-face+.2,0.)*(1.-gel*.5);
    // Touched glass lights up from inside, from the fingertip out.
    lum+=dent*.16+ring*.10+max(wave,0.)*.10;
    c+=lum*(1.-c*.55)*mix(vec3(1.),mix(vec3(1.),hue,.25)+.05,gel);
    res+=vec4(clamp(c,0.,1.),1.)*cov;
  }
  // Marks on a control are pressed into it: a light lower lip under each.
  if(TOP>.5){if(p.x>0.&&p.x<INKS.x&&p.y>2.&&p.y<INKS.y-1.){vec2 i=vec2(p.x/INKS.x,.5+p.y/(INKS.y*2.)); vec4 k=texture(INK,i)*SHOW; float lip=max(texture(INK,i-vec2(0.,1.1/(INKS.y*2.))).a-k.a,0.)*SHOW; res.rgb+=lip*.30*res.a; res=res*(1.-k.a)+k;}}
  o=res;
}`
