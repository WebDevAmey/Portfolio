/** Shared by every shader: the view, the shape of the slot, and noise read from one small 3D texture. */
export const head = `#version 300 es
precision highp float;precision highp sampler3D;
uniform vec4 uView;  // half width, half height, one pixel, time
uniform vec4 uHead;  // x, radius of the ball, radius of the disc, progress
uniform vec4 uLight; // where the light has got to across the page, glint, -, calm fade
uniform vec4 uBang;  // seconds since the flash, gathering, brightness of the flash, 0 when motion is reduced
uniform sampler3D uN;
const float A=2.6,H=.62,PI=3.14159265;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/64.,0.).r;}
const mat3 M=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p,int o){float s=0.,a=.5,t=0.;for(int i=0;i<o;i++){s+=a*n3(p);t+=a;p=M*p*2.03+7.3;a*=.5;}return s/t;}
float ridge(vec3 p,int o){float s=0.,a=.5,t=0.;for(int i=0;i<o;i++){float v=1.-abs(2.*n3(p)-1.);s+=a*v*v;t+=a;p=M*p*2.07+3.1;a*=.5;}return s/t;}
float slot(vec2 p){return length(vec2(max(abs(p.x)-A,0.),p.y))-H;}
// the colour of something hot: 0 dark, .3 red, .6 orange, 1 yellow white, 1.4 blue white
vec3 heat(float t){vec3 c=vec3(.10,.012,.016)*smoothstep(0.,.18,t);c=mix(c,vec3(.62,.07,.035),smoothstep(.10,.38,t));c=mix(c,vec3(1.25,.36,.07),smoothstep(.34,.66,t));c=mix(c,vec3(1.7,.98,.42),smoothstep(.60,.95,t));return mix(c,vec3(2.3,2.0,1.75),smoothstep(.92,1.35,t));}
float behind(vec2 p){return uLight.x-p.x-.035*p.y*p.y;}
float dayAt(vec2 p){return max(smoothstep(-.35,.55,behind(p)*.8),uLight.w);}
`
export const cover = head + `out vec2 p;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;p=q*uView.xy;gl_Position=vec4(q,0.,1.);}`

/** Stars as a telescope sees them: a sharp core, a faint halo, crossed spikes on the brightest, colours by temperature. */
export const stars = `
vec3 tint(float k){vec3 c=mix(vec3(1.,.66,.42),vec3(1.,.90,.76),smoothstep(0.,.30,k));c=mix(c,vec3(.93,.95,1.),smoothstep(.30,.62,k));return mix(c,vec3(.62,.75,1.),smoothstep(.68,1.,k));}
// px is in css pixels. Gives the light, and when this star is born.
vec4 starLayer(vec2 px,float cell,float odds,float flux,float salt){vec3 c=vec3(0.);float born=0.,top=0.;vec2 g=floor(px/cell);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=g+vec2(i,j)+salt*17.;float r=h1(k+3.7);if(r>odds)continue;vec2 o=h2(k),d=px-(g+vec2(i,j)+.1+.8*o)*cell;float m=h1(k+9.1),f=flux*(.35+1.5*m*m*m),l=length(d);
    float v=exp(-l*l/(.42+.16*min(f,2.)))*min(f,3.2)+f*.020/(1.+l*l*.22)*exp(-l*.10);
    if(flux>1.5){vec2 a=abs(d);v+=f*.11*(exp(-a.y*2.1-a.x*.21)+exp(-a.x*2.1-a.y*.21));}
    c+=tint(h1(k+5.3))*v;if(v>top){top=v;born=h1(k+1.9);}}
  return vec4(c,born);}
void add(inout vec4 s,vec4 b){float a=dot(s.rgb,vec3(1.)),c=dot(b.rgb,vec3(1.));s=vec4(s.rgb+b.rgb,c>a?b.a:s.a);}
// a far galaxy, a few pixels wide
vec3 smudge(vec2 px,float cell,float odds,float salt){vec2 g=floor(px/cell);vec3 c=vec3(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=g+vec2(i,j)+salt*31.;if(h1(k+2.2)>odds)continue;vec2 d=px-(g+vec2(i,j)+h2(k+4.))*cell;float a=h1(k+6.)*PI,e=mix(.22,.95,h1(k+7.)),z=mix(1.6,5.2,pow(h1(k+8.),2.));d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d.y/=e;float l=length(d)/z,th=atan(d.y,d.x);float arm=.7+.3*cos(2.*(th-log(l+.2)*2.4));c+=mix(vec3(1.,.80,.58),vec3(.62,.74,1.),h1(k+1.))*(exp(-l*l*5.)*.75+exp(-l*1.7)*.34*arm);}return c;}
`
