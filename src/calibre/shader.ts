export const VERT = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a; gl_Position=vec4(a,0.,1.); }`

/* One unit is the radius of the case. Everything is a distance field with a normal, lit by the same two softboxes,
   so gold, enamel and steel all answer the light together. */
export const FRAG = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform float uPx, uHour, uMin, uSec, uCrown, uPull, uMoon, uRoll, uBack, uRotor, uBeat, uNight, uGlit, uGrab, uAlarm, uPin, uArc, uArcA, uEtch, uSpark, uSweep;
uniform vec2 uL, uNum;
uniform vec3 uDial, uMetal, uLight;
uniform sampler2D uDigits, uText;
const float PI=3.14159265;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float M(float d){ return smoothstep(uPx,-uPx,d); }
mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); } // brings a clockwise angle back to twelve
float box(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }

// what a polished surface sees: one tall softbox, one thin strip, a dark floor
float env(vec3 n){
  vec3 r=2.*n.z*n-vec3(0,0,1);
  float a=dot(r.xy,vec2(-.45,.89))+dot(uL,vec2(-.3,.4)), b=dot(r.xy,vec2(.89,.45))+uL.x*.5;
  float key=smoothstep(.02,.26,a)*smoothstep(1.05,.62,a);
  float strip=smoothstep(-.62,-.54,a)*smoothstep(-.36,-.44,a)*.55;
  return .13+.8*key+strip+.16*smoothstep(.1,.7,b)+.1*r.y;
}
vec3 metal(vec3 n, vec3 tint){ tint=mix(tint,vec3(.8,.86,.98)*dot(tint,vec3(.4)),uNight*.45); // moonlight cools it
  float e=max(env(n),0.); return (tint*(.05+e*.92)+vec3(1.,.95,.86)*pow(e,5.)*.36)*uLight; }
vec3 brushed(vec2 dir, vec3 tint, float grain){ // satin: light smears across the brushing
  float k=dot(dir,normalize(vec2(.5,.8)+uL*.7)); return tint*(.24+.55*pow(abs(k),3.)+grain*.07)*uLight; }

// a faceted hand along +y. returns distance, and which side of the ridge we are on
vec2 hand(vec2 p, float a, float len, float w, float tail){
  p=R(a)*p; float y=p.y, k=y>0.?1.-y/len:1.+y/tail*.62;
  return vec2(max((abs(p.x)-w*max(k,0.))*.985, max(y-len,-y-tail)), p.x);
}
float slot(vec2 p, float a, float y0, float y1, float w){ p=R(a)*p; return box(p-vec2(0.,(y0+y1)*.5),vec2(w,(y1-y0)*.5),w); }

void put(inout vec3 c, vec3 s, float m){ c=mix(c,s,m); }

vec3 enamel(vec2 p, float r, float an){
  float la=atan(uL.y+.85,uL.x-.45);
  float grain=hash(vec2(floor(an*260.),1.))*.5+hash(vec2(floor(an*611.),2.))*.5;
  float sun=pow(abs(cos(an-la)),7.)*1.25+pow(abs(cos(an-la-1.25)),18.)*.3;
  vec3 c=uDial*(.42+sun*(.82+.36*grain));
  c+=vec3(1.,.9,.75)*pow(abs(cos(an-la)),26.)*.045;
  // hand-turned centre: waves on waves under clear enamel
  float g=smoothstep(.506,.5,r);
  if(g>0.){
    float w=an*40.+sin(r*62.)*1.15, k=smoothstep(.05,.17,r);
    vec2 rad=p/max(r,1e-3), tan_=vec2(-rad.y,rad.x);
    vec3 n=normalize(vec3((tan_*cos(w)*.62+rad*cos(r*62.)*sin(w)*.34)*k,1.));
    vec3 l=normalize(vec3(uL.x*.9-.45,uL.y*.9+.75,.75));
    float d=max(dot(n,l),0.), sp=pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),46.);
    put(c,uDial*(.22+1.5*d*d)+(uDial*2.2+.1)*sp*.42,g);
  }
  if(uGlit>.01){ // aventurine: copper flecks held in dark glass
    for(int i=0;i<2;i++){ float s=i==0?62.:104.; vec2 q=p*s+float(i)*17., id=floor(q), f=fract(q)-.5;
      float h=hash(id); vec2 off=vec2(hash(id+3.),hash(id+7.))*.6-.3;
      float tw=pow(.5+.5*sin(h*60.+dot(uL,vec2(7.,5.))*(h+.4)),4.);
      c+=uGlit*vec3(1.,.8,.55)*smoothstep(.17,.0,length(f-off))*step(.62,h)*(.12+tw*.9)*(i==0?1.:.55); }
  }
  return c*mix(1.,.24,smoothstep(.42,.87,r))*mix(uLight,uLight+.35,uGlit*uNight);
}

float aperture(vec2 q){ // the classic moon window: an arch over two bosses
  float d=max(length(q)-.215,-(q.y+.062));
  d=max(d,-(length(q-vec2(-.132,-.062))-.082)); return max(d,-(length(q-vec2(.132,-.062))-.082));
}
vec3 moonDisc(vec2 q){
  vec2 c0=q+vec2(0.,.118);
  vec3 c=mix(vec3(.012,.025,.095),vec3(.03,.07,.2),smoothstep(-.1,.2,q.y));
  vec2 z=R(-uMoon*PI+PI*.5)*c0*48.; vec2 id=floor(z); float h=hash(id);
  c+=vec3(1.,.8,.45)*step(.86,h)*smoothstep(.3,.05,length(fract(z)-.5))*.9;
  for(int i=0;i<2;i++){
    float a=(uMoon-.5-float(i))*PI; // the disc carries two moons, half a turn apart
    vec2 m=c0-vec2(sin(a),cos(a))*.205; float d=length(m)-.079;
    vec3 n=normalize(vec3(m*8.4,.75));
    float cr=smoothstep(.02,.012,length(m-vec2(-.022,.018)))+smoothstep(.015,.008,length(m-vec2(.028,-.012)))+smoothstep(.011,.005,length(m-vec2(-.006,-.038)));
    vec3 g=vec3(1.,.74,.36)*(.3+.72*max(dot(n,normalize(vec3(-.45,.65,.7))),0.))*(1.-cr*.24); // frosted, so no hard reflections
    put(c,mix(g,g*1.25+vec3(.1,.1,.09),uNight),M(d));
  }
  return c*mix(vec3(1.),uLight,.45*(1.-uNight*.6));
}

vec4 front(vec2 p){
  float r=length(p), an=atan(p.y,p.x);
  vec3 c=enamel(p,r,an);
  vec3 lume=vec3(.42,1.,.74); float glow=0.;
  vec2 sh=vec2(.016,-.024)-uL*.014;
  put(c,metal(normalize(vec3(p/max(r,.01)*clamp((r-.508)*160.,-1.,1.)*.7,1.)),uMetal),M(abs(r-.508)-.0045));

  // minute track
  float ma=an/(2.*PI)*60., md=abs(fract(ma+.5)-.5)/60.*2.*PI*r;
  put(c,uMetal*.62*uLight,M(max(md-.0022,abs(r-.838)-.012))*step(r,.86));

  // moon window
  vec2 q=p-vec2(0.,-.265); float ap=aperture(q);
  put(c,c*.35,smoothstep(.03,0.,ap)*.7);
  if(ap<.02){
    vec2 e=vec2(uPx,0.); vec2 gn=vec2(aperture(q+e.xy)-aperture(q-e.xy),aperture(q+e.yx)-aperture(q-e.yx))/(2.*uPx);
    put(c,metal(normalize(vec3(gn*.8,1.)),uMetal),M(ap-.012));
    put(c,moonDisc(q)*mix(.3,1.,smoothstep(0.,-.03,ap)),M(ap));
  }

  // date window, a wheel rolling behind the dial
  vec2 w=p-vec2(.672,0.); float dw=box(w,vec2(.076,.062),.012);
  put(c,metal(normalize(vec3(sign(w.x)*smoothstep(.06,.08,abs(w.x)),sign(w.y)*smoothstep(.045,.066,abs(w.y)),1.)),uMetal),M(dw-.011));
  if(dw<.01){
    float y=w.y/.124+uRoll; float cell=floor(y+.5), f=y-cell+.5, n=cell<.5?uNum.x:uNum.y;
    float t=texture(uDigits,vec2((n+clamp(w.x/.152+.5,.02,.98))/31.,f)).r;
    vec3 card=mix(vec3(.95,.92,.85),vec3(.1,.085,.07),t)*(1.-.55*pow(abs(w.y)/.062,3.));
    put(c,card*uLight*mix(1.,.92,uNight)*mix(.45,1.,smoothstep(.0,-.02,dw+w.y*-.12)),M(dw));
  }

  // applied markers
  float k=floor(-an/(PI/6.)+3.5), ka=k*PI/6.; k=mod(k,12.);
  vec2 b=R(ka)*p; bool twelve=k<.5;
  if(k!=3.){
    float hw=twelve?.0135:.0145, lo=k==6.?.735:(mod(k,3.)<.5?.6:.655);
    vec2 bb=b; if(twelve) bb.x=abs(b.x)-.021;
    vec2 s2=R(ka)*(p+sh*.45); if(twelve) s2.x=abs(s2.x)-.021;
    float mid=(lo+.805)*.5, hl=(.805-lo)*.5;
    put(c,c*.2,smoothstep(.014,-.01,box(s2-vec2(0.,mid),vec2(hw,hl),.002))*.75);
    float d=box(bb-vec2(0.,mid),vec2(hw,hl),.002);
    float ends=smoothstep(hl-.014,hl-.008,abs(bb.y-mid))*sign(bb.y-mid);
    vec2 nn=vec2(clamp(bb.x/uPx*.7,-1.,1.)*(1.-abs(ends))*.62,ends*.7);
    put(c,metal(normalize(vec3(nn*R(ka),1.)),uMetal),M(d));
    float sl=box(b-vec2(0.,.822),vec2(.007,.007),.007);
    put(c,mix(vec3(.86,.9,.82)*uLight,lume,uNight),M(sl)); glow+=exp(-max(sl,0.)*62.)*.5;
  }

  // hands: shadows first, each one thrown further the higher it sits
  float hS=hand(p+sh*.8,uHour,.5,.047,.13).x, mS=hand(p+sh*1.15,uMin,.79,.037,.15).x;
  put(c,c*.16,smoothstep(.022,-.018,hS)*.75); 
  for(int i=0;i<2;i++){
    float a=i==0?uHour:uMin, L=i==0?.5:.79, W=i==0?.047:.037;
    if(i==1) put(c,c*.16,smoothstep(.026,-.02,mS)*.75);
    if(i==1&&abs(uSweep)>.12){ // turning too fast to see: the hand smears into a fan
      float rel=mod((atan(p.x,p.y)-a)*-sign(uSweep),2.*PI), w=min(abs(uSweep),1.5);
      put(c,uMetal*uLight*.8,step(rel,w)*pow(max(1.-rel/max(w,.01),0.),1.6)*.3*smoothstep(.12,.5,abs(uSweep))*smoothstep(.79,.77,r)*smoothstep(.05,.3,r));
    }
    vec2 h=hand(p,a,L,W,i==0?.13:.15);
    vec3 n=normalize(vec3(vec2(clamp(h.y/uPx*.6,-1.,1.)*.56,.06)*R(a),1.));
    put(c,metal(n,uMetal)*(1.+uGrab*.14),M(h.x));
    float s=slot(p,a,i==0?.15:.2,i==0?.36:.6,i==0?.0085:.0065);
    put(c,mix(vec3(.86,.9,.82)*uLight,lume,uNight),M(s)); glow+=exp(-max(s,0.)*46.)*.62;
  }
  vec2 sp=R(uSec)*p, ss=R(uSec)*(p+sh*1.4);
  float sd=max(abs(sp.x)-.0036,max(sp.y-.82,-sp.y-.2)); sd=min(sd,length(sp-vec2(0.,-.2))-.021);
  float s3=max(abs(ss.x)-.0036,max(ss.y-.82,-ss.y-.2)); s3=min(s3,length(ss-vec2(0.,-.2))-.021);
  put(c,c*.3,smoothstep(.014,-.008,s3)*.6);
  put(c,metal(normalize(vec3(vec2(clamp(sp.x/.004,-1.,1.)*.4,0.)*R(uSec),1.)),uMetal),M(sd));
  put(c,metal(normalize(vec3(p*22.*smoothstep(.018,.036,r),1.)),uMetal),M(r-.036));
  put(c,metal(vec3(0.,0.,1.),uMetal)*.5,M(r-.011));
  c+=lume*glow*uNight*.34;
  return vec4(c,1.);
}

vec3 gear(vec3 c, vec2 p, float R0, float teeth, float a, vec3 tint){
  float r=length(p), t=atan(p.y,p.x)+a, e=R0+.007*smoothstep(-.4,.4,cos(t*teeth));
  float d=r-e; float hole=max(r-R0*.76,-(r-R0*.3)); hole=max(hole,-(abs(sin(t*2.5))*r-.014));
  put(c,c*.35,smoothstep(.02,-.01,length(p+vec2(.008,-.014))-e)*.6);
  float m=M(max(d,-hole)); 
  put(c,brushed(vec2(-sin(t-a),cos(t-a)),tint,hash(vec2(floor(r*420.),3.))),m); return c;
}
vec3 jewel(vec3 c, vec2 p, float s){
  float r=length(p);
  put(c,metal(normalize(vec3(p/s*clamp((r-s*1.25)*60.,-1.,1.)*.8,1.)),vec3(1.,.77,.42)),M(r-s*1.55));
  vec3 rb=vec3(.52,.0,.07)*(.35+.9*smoothstep(s,-s,dot(p,vec2(.5,-.8))))+vec3(1.,.55,.6)*smoothstep(s*.42,.0,length(p-vec2(-.3,.36)*s))*.75;
  put(c,rb*mix(vec3(1.),uLight,.75),M(r-s)); put(c,vec3(.03),M(r-s*.2)); return c;
}

vec4 back(vec2 p){
  float r=length(p), an=atan(p.y,p.x);
  vec3 steel=vec3(.74,.72,.69);
  // striped bridge
  float st=(p.x*.86+p.y*.5)*8.5, f=fract(st), hum=(f-.5)*2.;
  vec3 c=brushed(normalize(vec2(.86*hum+.2,1.)),steel,hash(vec2(floor(st),floor((p.x*-.5+p.y*.86)*260.))))*(.55+.5*f);
  float cut=min(abs(length(p-vec2(.62,.42))-.62),abs(length(p-vec2(-.5,-.55))-.5));
  put(c,c*.18,M(cut-.006)); put(c,metal(normalize(vec3(-.5,.6,1.)),steel),M(abs(cut-.011)-.003));
  c=gear(c,p-vec2(.2,.27),.17,44.,uBeat*.05,vec3(1.,.74,.38));
  c=gear(c,p-vec2(-.24,.3),.12,32.,-uBeat*.07,vec3(1.,.74,.38));
  // balance
  vec2 b=p-vec2(-.24,-.22); float br=length(b), wa=sin(uBeat*9.)*2.2;
  put(c,vec3(.035,.03,.03),M(br-.2));
  float t=atan(b.y,b.x)+wa; float sp=abs(fract((t/(2.*PI)+br*(26.+sin(uBeat*9.)*2.))) -.5)/26.;
  put(c,vec3(.2,.34,.7)*(.6+env(vec3(0,0,1)))*uLight,M(max(sp-.0035,br-.085)));
  float arm=min(abs(sin(t))*br,9.)-.009; float bal=min(abs(br-.158)-.015,max(arm,br-.158));
  put(c,metal(normalize(vec3(b/max(br,.01)*clamp((br-.158)*70.,-1.,1.)*.7,1.)),vec3(1.,.74,.38)),M(bal));
  c=jewel(c,b,.02); c=jewel(c,p-vec2(.2,.27),.024); c=jewel(c,p-vec2(-.24,.3),.02); c=jewel(c,p-vec2(.31,-.2),.024); c=jewel(c,p-vec2(.06,-.42),.018);
  // rotor
  vec2 w=R(uRotor)*p, ws=R(uRotor)*(p+vec2(.02,-.03)); float wr=length(w);
  #define ROT(P) max(max(length(P)-.625,P.y+.02),-max(max(length(P)-.45,-(length(P)-.12)),P.y+.075))
  float ro=min(ROT(w),length(w)-.09), rs=min(ROT(ws),length(ws)-.09);
  ro=min(ro,max(abs(w.x)-.03,max(w.y,-w.y-.5))); rs=min(rs,max(abs(ws.x)-.03,max(ws.y,-ws.y-.5)));
  put(c,c*.22,smoothstep(.035,-.02,rs)*.8);
  vec3 rg=brushed(vec2(-p.y,p.x)/max(r,.01),uMetal*1.1,hash(vec2(floor(wr*330.),5.)));
  rg=mix(rg,metal(normalize(vec3(p/max(r,.01)*.5,1.)),uMetal),smoothstep(.012,.004,-ro));
  float gr=abs(fract(atan(w.y,w.x)*18.)-.5); rg*=1.-.4*smoothstep(.12,.06,gr)*step(.49,wr)*step(wr,.585);
  put(c,rg,M(ro)); c=jewel(c,p,.034);
  c*=mix(.25,1.,smoothstep(.655,.6,r));
  // engraved ring
  float ring=M(.65-r);
  vec3 g=brushed(vec2(-p.y,p.x)/max(r,.01),uMetal,hash(vec2(floor(r*460.),8.)));
  vec2 uv=vec2(fract(.75-an/(2.*PI)),(r-.695)/.125);
  float inb=step(0.,uv.y)*step(uv.y,1.);
  float dx=.0016/r; float e=textureLod(uText,uv,.5).r*inb, e2=textureLod(uText,uv+vec2(-dx*.5,-.045),.5).r*inb;
  float u0=fract(uv.x-.27); float done=step(u0,uEtch); e*=done; e2*=done; // engraved from the first letter round
  g=mix(g,g*.13,e);
  float age=max(uEtch-u0,0.), du=abs(u0-uEtch); // fresh cuts glow, then cool
  g+=vec3(1.,.42,.1)*e*exp(-age*8.)*3.4*uSpark;
  g+=(vec3(1.,.72,.35)*exp(-length(vec2(du*4.4,(uv.y-.5)*.16))*19.)*1.5+vec3(1.,.95,.85)*exp(-length(vec2(du*4.4,(uv.y-.5)*.1))*80.)*2.6)*uSpark; g+=uMetal*uLight*max(e2-e,0.)*.55;
  g=mix(g,metal(normalize(vec3(-p/max(r,.01)*.8,1.)),uMetal),M(abs(r-.658)-.01));
  put(c,g,ring);
  return vec4(c*mix(1.,.72,uNight),1.);
}

void main(){
  vec2 p=v*1.2; p.x+=.045; float r=length(p); vec4 c=vec4(0.);
  // crown and stem, under the case
  float x0=.985+uPull*.062;
  float stem=box(p-vec2(1.02,0.),vec2(.08,.036),.004);
  c=mix(c,vec4(metal(normalize(vec3(0.,p.y*22.,1.)),uMetal)*.55,1.),M(stem));
  vec2 cp=p-vec2(x0+.052,0.); float cr=box(cp,vec2(.05,.112),.02);
  if(cr<uPx*2.){
    float th=asin(clamp(cp.y/.118,-1.,1.)), fl=sin((th+uCrown)*15.);
    vec3 n=normalize(vec3(smoothstep(.028,.05,abs(cp.x))*sign(cp.x)*.9,sin(th)*.75+fl*.5*step(abs(cp.x),.04),1.));
    c=mix(c,vec4(metal(n,uMetal)*(.62+.38*smoothstep(-.7,.5,fl))*mix(.45,1.,smoothstep(-.05,.0,cp.x)),1.),M(cr));
  }
  if(r<1.+uPx*2.){
    vec2 d=p/max(r,.001);
    vec4 f=uBack>.5?back(vec2(-p.x,p.y)):front(p/1.045);
    // rehaut, then a stepped bezel
    vec3 b=f.rgb;
    put(b,b*.2,smoothstep(.872,.905,r)*(1.-uBack)*.85);
    put(b,metal(normalize(vec3(-d*.75,1.)),uMetal)*.5,M(.903-r));
    if(uBack<.5&&uPin+uArcA>.01){ // the time left, drawn from the hour hand to a ruby
      float rel=mod(atan(p.x,p.y)-uHour,2.*PI);
      put(b,mix(uMetal*.55,vec3(1.1,.93,.66),rel/max(uArc,.02)),M(abs(r-.894)-.0045)*step(rel,uArc)*uArcA);
      vec2 q=R(uAlarm)*p; float tip=.796+(1.-uPin)*.09, d=max((abs(q.x)-(q.y-tip)*.5)*.89,q.y-.908);
      put(b,b*.25,smoothstep(.02,-.01,max((abs(q.x+.008)-(q.y+.012-tip)*.5)*.89,q.y-.908))*uPin*.8);
      put(b,metal(normalize(vec3(sign(q.x)*.5,-.2,1.)),uMetal)*1.1+.06,M(d)*uPin);
      put(b,vec3(.62,.0,.06)*(.6+1.1*smoothstep(.9,.82,q.y))+vec3(1.,.6,.6)*smoothstep(.016,.0,length(q-vec2(-.012,.886)))*.8,M(d+.012)*uPin);
      b+=vec3(.9,.05,.08)*exp(-length(q-vec2(0.,.875))*24.)*uPin*uNight*.55;
    }
    float t=(r-.96)/.04;
    put(b,metal(normalize(vec3(d*t*.95,1.05)),uMetal),M(.921-r));
    put(b,metal(normalize(vec3(d*.9,.8)),uMetal)*.4,M(abs(r-.978)-.003));
    // sapphire: a faint window across the glass
    if(uBack<.5){ float s=dot(p,vec2(.62,.78))-uL.x*.3-uL.y*.25;
      b+=vec3(.9,.95,1.)*(smoothstep(.32,.36,s)*smoothstep(.74,.7,s)*.035+smoothstep(.78,.81,s)*smoothstep(.9,.87,s)*.025)*M(r-.9)*(1.-uNight*.75); }
    c=mix(c,vec4(b,1.),M(r-1.));
  }
  c.rgb=c.rgb/(1.+max(c.rgb-.82,0.)*.8); // soft shoulder on the hottest glints
  c.rgb=pow(max(c.rgb,0.),vec3(1./1.55)); // the palette is authored a little darker than sRGB
  o=vec4(min(c.rgb,1.)*c.a,c.a);
}`
