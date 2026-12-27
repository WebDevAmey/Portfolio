const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n'
export const VERT = HEAD + `
layout(location=0) in vec2 aSlab; layout(location=1) in vec2 aMark; layout(location=2) in vec2 aFly; layout(location=3) in float aRim;
uniform vec2 uRoom, uSlabC, uMarkC; uniform vec4 uAt; /* x y z heading */ uniform vec4 uHow; /* butterfly, crack, flap, home */
uniform float uFold, uThud; uniform int uPass;
out vec2 vHome, vFly, vDir; out float vRim, vTilt, vLift;
const float SIZE = 19.;
void main(){
  float m=uHow.x, k=uHow.y; vec2 l=mix(aSlab,aMark,uHow.w), c=mix(uSlabC,uMarkC,uHow.w);
  float len=length(l); l+=len>0.?l/len*.6*(1.-k):vec2(0); /* overlap a hair while whole, so no seams */
  vHome=c+l; vFly=aFly; vRim=aRim;
  vec3 h=vec3(l*(uPass==2?1.-.07*k:1.),0); /* the side stays whole, so cracks look dark */
  float f=uFold*uHow.w; h=vec3(h.x*cos(f),h.y,(abs(c.x+h.x)-abs(c.x))*sin(f));
  vec3 b=vec3(aFly*SIZE,0); b=vec3(b.x*cos(uHow.z),b.y,abs(b.x)*sin(uHow.z));
  float e=m*m*(3.-2.*m); vec3 p=mix(h,b,e);
  vTilt=mix(f*sign(c.x+l.x),uHow.z*sign(aFly.x),e);
  float s=sin(uAt.w), q=cos(uAt.w); p.xy=mat2(q,s,-s,q)*p.xy; vDir=len>0.?mat2(q,s,-s,q)*(l/len):vec2(0);
  p+=uAt.xyz; p.xy*=1.+uThud*(1.-m); vLift=p.z;
  if(uPass==0) p.xy+=vec2(.34,.62)*p.z+vec2(1.,2.); /* shadow falls down and to the right */
  if(uPass==1) p.xy+=vec2(.8,mix(3.4,1.6,uHow.w))*(1.-m); /* the side of a chip */
  p.xy*=1.+p.z/1100.;
  gl_Position=vec4(p.xy/uRoom*vec2(1,-1),0,1);
}`
export const FRAG = HEAD + `
in vec2 vHome, vFly, vDir; in float vRim, vTilt, vLift; out vec4 o;
uniform sampler2D uWing, uWord; uniform vec4 uHow; uniform vec2 uHalf, uSpan, uMouse; uniform float uPress, uGlint, uGlow, uOver, uFade; uniform int uPass;
const vec2 BOX=vec2(150,46);
float box(vec2 p){ vec2 q=abs(p)-BOX+25.; return length(max(q,0.))+min(max(q.x,q.y),0.)-25.; }
/* the slab is soft: everything near the finger is drawn towards it */
float dent(vec2 p){ vec2 d=(p-uMouse)/vec2(62,46); return uPress*exp(-dot(d,d)); }
vec2 squish(vec2 p){ float w=dent(p); return (p+(p-uMouse)*w*.13)*(1.+vec2(-.012,.03)*uPress); }
float high(vec2 p){ float d=clamp(-box(squish(p))/13.,0.,1.); return 11.*sqrt(1.-(1.-d)*(1.-d))-dent(p)*15.; }
/* overlapping scales, like the dust on a wing */
float scales(vec2 p){ p/=vec2(4.2,3.1); float best=0.; for(int j=0;j<2;j++){ float r=floor(p.y)+float(j); vec2 q=vec2(fract(p.x+.5*mod(r,2.))-.5,p.y-r); float d=length(q*vec2(1.05,.85)); if(d<.62){ best=smoothstep(.62,.2,d)*.7+.3*step(d,.55); break; } } return best; }
vec4 slab(vec2 p){
  vec2 q=squish(p); float a=clamp(.5-box(q)/max(fwidth(box(q)),.01),0.,1.); if(a<=0.) return vec4(0);
  vec2 e=vec2(.7,0); vec3 n=normalize(vec3(high(p-e.xy)-high(p+e.xy),high(p-e.yx)-high(p+e.yx),2.2));
  float sc=scales(q); vec3 light=normalize(vec3(-.45,-.75,.75));
  float dif=max(dot(n,light),0.), up=max(-n.y,0.), dn=max(n.y,0.);
  float glow=exp(-dot((p-uMouse)/vec2(105,62),(p-uMouse)/vec2(105,62)))*uOver;
  vec3 c=mix(vec3(.018,.03,.105),vec3(.05,.085,.27),dif)*(.72+.42*sc);
  float shift=dot(p,vec2(.0016,.0035))+n.x*.25+n.y*.2;
  vec3 silk=mix(vec3(.05,.2,.95),vec3(.1,.72,1.),.5+.5*sin(shift*9.+uMouse.x*.012))+vec3(.35,.05,.45)*max(0.,sin(shift*7.+2.));
  float band=exp(-pow((p.x*.5+p.y+34.)/46.,2.))+.55*exp(-pow((p.x*.5+p.y-78.)/30.,2.));
  c+=silk*(.12+.26*band+.5*glow)*(.4+.8*sc)*(.35+dif);
  c+=vec3(.5,.66,1.)*pow(up,2.)*.5; c*=1.-.55*pow(dn,1.5);
  c+=vec3(.75,.88,1.)*pow(max(dot(n,normalize(light+vec3(0,0,1))),0.),42.)*.13;
  c*=1.-.28*dent(p)*uOver;
  vec2 uv=q/BOX*.5+.5; float t=texture(uWord,uv,-.5).a, t2=texture(uWord,uv-vec2(0,1./92.),-.5).a;
  c=mix(c,vec3(.0,.01,.05),t2*.6*(1.-t)); c=mix(c,mix(vec3(.66,.77,.98),vec3(.96,.98,1.),clamp(glow+.35-uv.y*.3,0.,1.)),t);
  float g=exp(-pow((p.x+p.y*.45+210.-uGlint*640.)/26.,2.)); c+=vec3(.35,.62,1.)*g*.6*(.4+sc);
  return vec4(c,1)*a;
}
/* structural blue: the angle of the wing decides how bright it burns */
vec4 wing(vec2 uv,float tilt,vec2 p,float big){
  vec4 t=texture(uWing,uv,big>.5?-.6:-.9); if(t.a<.003) return vec4(0); vec3 c=t.rgb/t.a;
  float blue=smoothstep(.08,.6,c.b-c.r*.4), face=.5+.5*sin(-tilt*1.5+.75);
  c*=mix(.5,1.22,face); c=mix(c,c.brg*vec3(.55,.5,1.15)+vec3(.04,0,.1),blue*(1.-face)*.5);
  if(big>.5){ vec2 d=(p-uMouse)/vec2(95,80); c+=vec3(.10,.42,.5)*exp(-dot(d,d))*blue*uOver; float g=exp(-pow((abs(p.x)+p.y*.3-uGlint*330.+20.)/22.,2.)); c+=vec3(.45,.7,.8)*g*(.18+blue*.75); }
  return vec4(c,1)*t.a;
}
void main(){
  float m=uHow.x, e=smoothstep(.12,.7,m);
  vec4 fly=wing(vFly/uHalf*.5+.5,vTilt,vec2(0),0.);
  vec4 home=uHow.w<.5?slab(vHome):wing(vHome/uSpan/uHalf*.5+.5,vTilt,vHome,1.);
  vec4 c=mix(home,fly,e);
  if(uPass==0){ float soft=clamp((vLift-14.)/70.,0.,.75)*m; o=vec4(c.a*mix(1.,smoothstep(1.,1.-soft-.02,vRim),m)*mix(1.,.62,clamp(vLift/90.,0.,1.)*m)*uFade); return; }
  if(uPass==1){ o=vec4(vec3(.012,.018,.06),1)*c.a*(1.-m)*uFade; return; }
  float k=uHow.y*(1.-e), d=(1.-vRim)*11., lit=dot(vDir,normalize(vec2(-.5,-.8)));
  c.rgb+=c.a*k*(1.-smoothstep(.2,1.9,d))*(lit*.34*vec3(.55,.75,1.)-.05); 
  c.rgb+=c.a*uGlow*vec3(.08,.3,.55)*.75;
  o=vec4(max(c.rgb,0.),c.a)*uFade;
}`
export const FLAT = HEAD + 'layout(location=0) in vec2 a; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0,1); }'
export const BLUR = HEAD + `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform vec2 uStep; uniform float uInk;
void main(){ float s=0.,w=0.; for(int i=-8;i<=8;i++){ float g=exp(-float(i*i)/26.); s+=texture(uTex,v+uStep*float(i)).a*g; w+=g; } s/=w; o=uInk>0.?vec4(vec3(.05,.08,.22)*uInk*s,uInk*s):vec4(s); }`
