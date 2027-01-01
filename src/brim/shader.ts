export const vs = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`
export const fs = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 uRes,uLook;uniform float uUnit,uT,uNight,uS,uWob,uPress,uFar;
const float A=1.2,H=1.,B=.8;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float win(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
float slot(vec2 p){return length(vec2(max(abs(p.x)-A,0.),p.y))-H;}

vec3 page(vec2 p,float night,float f){
  float s=slot(p),in_=smoothstep(f,-f,s);vec2 g=normalize(vec2(sign(p.x)*max(abs(p.x)-A,0.),p.y)+1e-5);
  float face=dot(g,vec2(-.6,.8)),deep=slot(p+vec2(-.13,.2)),near=slot(p+vec2(-.03,.05)),key=dot(p,vec2(-.55,.72));
  if(night<.5){
    vec3 wall=vec3(.957,.946,.920)+key*.007-.001*dot(p,p),fl=vec3(.915,.904,.880)+key*.007;
    fl-=vec3(.20,.205,.21)*pow(smoothstep(-.7,.2,deep),1.8);fl-=vec3(.13,.13,.135)*smoothstep(-.09,.05,near);fl+=.05*smoothstep(-.18,-.02,s)*smoothstep(.1,-1.,face);
    vec3 c=mix(wall,fl,in_);return c+.05*smoothstep(.03,0.,abs(s-.012))*max(-face,0.)*(1.-in_);
  }
  vec3 wall=vec3(.047,.057,.132)+key*.0042-.0006*dot(p,p),fl=vec3(.031,.038,.094)+key*.002;
  fl*=1.-.62*pow(smoothstep(-.7,.2,deep),1.5);fl*=1.-.4*smoothstep(-.09,.05,near);
  vec3 c=mix(wall,fl,in_);c+=vec3(.20,.25,.44)*smoothstep(.022,0.,abs(s-.006))*(.16+.6*max(-face,0.));
  vec2 i=floor(p/.95),q=p-(i+.15+.7*vec2(h1(i+3.),h1(i+71.)))*.95;float b=h1(i+19.),w=max(.0075*(.5+b),f*.75);
  return c+vec3(.75,.82,1.)*smoothstep(w*1.6,w*.2,length(q))*step(.42,b)*(1.-in_)*(.25+.4*b)*(.8+.2*sin(uT*(.6+b)+b*40.));
}
float box(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))-r;}

// one drop of either liquid, seen from above. n is its surface, 0..1 thick
vec3 gel(vec3 n,float night,float thick){
  float rim=1.-n.z,away=dot(n.xy,normalize(vec2(.55,-.83)));vec3 c;
  if(night>.5){
    float s=.5+.5*away;s*=s;c=mix(vec3(.048,.060,.150),vec3(.080,.110,.300),s);
    c+=vec3(.17,.28,.92)*s*s*(.10+1.15*pow(rim,.8));c+=vec3(.30,.30,.74)*pow(rim,2.2)*.34;
  }else{
    c=mix(vec3(1.,.955,.855),vec3(1.,.865,.62),smoothstep(-.35,.8,away));
    c=mix(c,vec3(.985,.62,.245),pow(rim,1.35)*.78);
    c*=1.-.10*smoothstep(.25,-.8,dot(n.xy,vec2(-.5,.83)))*rim;
  }
  return mix(c,c*1.03,thick);
}
vec3 shine(vec3 n,float night){
  vec3 r=reflect(vec3(0,0,-1),n);vec2 e=r.xy/(1.+max(r.z,-.9))-uLook*.05;
  float a=smoothstep(.07,-.045,box(mat2(.93,.36,-.36,.93)*(e-vec2(-.33,.46)),vec2(.25,.115),.11));
  float fr=pow(1.-n.z,4.);
  return vec3(.96,.98,1.)*(a*(night>.5?.72:.85))+(night>.5?vec3(.42,.52,.80):vec3(1.,.9,.72))*fr*.38*smoothstep(-.6,.8,n.y-n.x*.4);
}
vec3 up(vec2 g,float d,float e){float x=clamp(1.+d/e,0.,.9995);return normalize(vec3(g*x,sqrt(1.-x*x)));}
// what a drop does to the surface under it: shade, and its own colour let through
vec3 under(vec3 c,vec2 p,float d1,float d0,float night,float big,float on){
  float sh=smoothstep(.34*big,-.42*big,d1),touch_=smoothstep(.13,-.10,d0);
  if(night>.5){c*=1.-on*(vec3(.40,.37,.27)*sh+vec3(.20,.19,.15)*touch_);}
  else{float glow=exp(-max(d0,0.)*2.3/big);c*=1.-on*.35*touch_;c+=on*vec3(1.,.60,.26)*(glow*glow*.17+exp(-max(d0,0.)*.75/big)*.045);}
  return c;
}

float S,dir,front,rad,bead,swell;vec2 bc,hc;
float drop(vec2 p){ // the liquid on the move
  float x0=hc.x,x1=hc.x+dir*2.*A*front;float a=min(x0,x1),b=max(x0,x1);vec2 q=vec2(p.x-clamp(p.x,a,b),p.y);
  float w=uWob*(1.-win(.05,.4,S));q*=vec2(1.-w,1.+w);
  float an=atan(q.y,q.x+1e-5),grow=swell*(rad-.8);
  return length(q)-rad-grow*(.055*sin(an*2.+uT*.7+1.)+.035*sin(an*3.-uT*.9)+.018*sin(an*5.+uT*1.3+2.));
}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float field(vec2 p){float d=drop(p);return smax(d,bead-length(p-bc),.42*(1.-win(.5,.9,S))+.001);}

void main(){
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uUnit;float f=1./uUnit,next=1.-uNight;S=uS;dir=uNight>.5?-1.:1.;hc=vec2(-dir*A,0.);bc=vec2(dir*A,0.);
  front=win(-.12,.60,S);front=(front-win(-.12,.60,0.))/(1.-win(-.12,.60,0.));
  float g=win(.06,.93,S);rad=exp(mix(log(B*(1.-.03*uPress)),log(uFar),pow(g,1.35)));bead=mix(.36,B,win(.24,.92,S));swell=4.*g*(1.-g);
  float big=mix(1.,1.7,swell),e=mix(B,.42,win(.05,.55,S)),soft=win(.10,.55,S);

  vec3 old=page(p,uNight,f);
  float d=field(p),lo=drop(p-vec2(.24,-.33)*mix(1.,.8,soft));
  old=under(old,p,lo,max(d,drop(p)),next,big,1.);
  vec3 col=old;float m=smoothstep(f,-f,d);
  // the page that is arriving, already carrying the new drop's shade
  float bd=length(p-bc)-bead,lit=win(.35,.9,S);
  if(m>0.){
    vec2 k=vec2(.004,0.);vec2 gr=vec2(field(p+k.xy)-field(p-k.xy),field(p+k.yx)-field(p-k.yx));gr/=max(length(gr),1e-5);
    vec3 n=up(gr,d,e);float flat_=max(smoothstep(0.,1.,clamp(-d/e,0.,1.)),win(.42,.88,S)*smoothstep(.0,.5,-drop(p)/e));n=normalize(mix(n,vec3(0,0,1),win(.42,.88,S)*smoothstep(.0,.6,-drop(p)/e)));
    vec3 body=gel(n,next,1.),land=page(p,next,f);land=under(land,p,length(p-bc-vec2(.24,-.33))-bead,bd,uNight,1.,lit);
    // near the front it is thick gel, behind the front it has already set into the page
    vec3 c=mix(body,mix(body,land,smoothstep(.15,.98,flat_)),soft);
    c+=shine(n,next)*mix(1.,.55*(1.-flat_),soft);col=mix(col,c,m);
  }
  // the light that was pushed aside, gathering into the new drop
  if(S>.001){float mb=smoothstep(f,-f,bd);
    if(mb>0.){vec2 q=(p-bc)/bead;vec3 n=up(normalize(q+1e-6),bd,bead);float rise=win(.20,.46,S);vec3 c=gel(n,uNight,1.)+shine(n,uNight)*rise;col=mix(col,c,mb*rise);}
  }
  o=vec4(col+(h1(gl_FragCoord.xy+17.)-.5)/160.,1.);
}`
