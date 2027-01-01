import type { Slide } from '../slide'
import type { Look } from '../gl'
export type Hand = { /** 0..1, pointer is over the button. */ hover: number; press: number; /** Pointer, from the middle of the button. */ mx: number; my: number }
/** The moving part of a scene: turns the slide into the numbers (`q`, 24 at most) its picture reads. `step` returns true while something still moves. */
export type Scene = { q: number[]; step(dt: number, s: Slide, hand: Hand, calm: boolean): boolean; /** True while `sky` has something to show. */ live?: boolean; /** Draws over the page, sizes in CSS px from the middle of the button. */ sky?(c: CanvasRenderingContext2D, im: Record<string, HTMLImageElement>, d: number): void; /** The second surprise has happened, so the last word changes. */ late?: boolean }
export type Kind = { id: string; /** Before, while the task runs, after. */ words: [string, string, string]; /** How far the handle goes, in CSS px. */ travel: number; /** Two moves instead of one: how many px the first takes, and what to call it. */ first?: { px: number; word: string }; /** Said after the second surprise. */ encore?: string; /** A clear canvas over the page, its middle moved by x, y. */ sky?: { w: number; h: number; x: number; y: number; sprites: string[] }; look: Look; scene: () => Scene; /** Slow life of its own once done (seconds it keeps going). */ after?: number }
export const PW = 336, PH = 84
export const say = (c: CanvasRenderingContext2D, s: string, x: number, y = 1, size = 27, weight = 650, track = -0.018) => { c.font = `${weight} ${size}px 'Mona Sans Variable', system-ui, sans-serif`; c.letterSpacing = `${size * track}px`; c.fillText(s, x, y) }
/** Sizes are CSS px, y down, 0,0 in the middle of the button. Colours in `acc` are premultiplied. */
export const picture = (w: number, h: number, body: string, ox = 0) => `#version 300 es
precision highp float; uniform sampler2D uArt,uMask,uA,uB,uC; uniform float uD,time,Q[24]; out vec4 O; vec4 acc; const vec2 SZ=vec2(${w}.,${h}.);
float sat(float x){return clamp(x,0.,1.);} float h1(float n){return fract(sin(n*127.1)*43758.5453);} float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return ns(p)*.5+ns(p*2.03+7.)*.27+ns(p*4.1+3.)*.15+ns(p*8.3+9.)*.08;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float cv(float d){return sat(.5-d*uD);} const vec2 LT=normalize(vec2(-.42,-.9));
float pill(vec2 p,float g){return rr(p,vec2(168.+g,42.+g),42.+g);} vec2 pilln(vec2 p){vec2 c=vec2(clamp(p.x,-126.,126.),0.);return normalize(p-c+1e-4);}
void lay(vec3 c,float a){a=sat(a);acc=vec4(c*a,a)+acc*(1.-a);} void put(vec4 c){acc=c+acc*(1.-c.a);} void add(vec3 c){acc.rgb+=c;acc.a=max(acc.a,sat(max(c.r,max(c.g,c.b))));} void dim(float k){acc.rgb*=k;}
vec4 art(vec2 p){return texture(uArt,p/SZ+.5,-.5);} vec3 mask(vec2 p){return texture(uMask,p/SZ+.5,-.5).rgb;} vec3 soft(vec2 p,float l){return textureLod(uMask,p/SZ+.5,l).rgb;}
vec4 spr(sampler2D s,vec2 p,vec2 z){vec2 u=p/z+.5;if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1))))return vec4(0);return textureLod(s,u,max(0.,log2(float(textureSize(s,0).x)/(z.x*uD))-.25));}
vec4 cel1(sampler2D s,vec2 p,vec2 z,vec2 g,float i){vec2 u=p/z+.5;if(any(lessThan(u,vec2(.004)))||any(greaterThan(u,vec2(.996))))return vec4(0);return textureLod(s,(vec2(mod(i,g.x),floor(i/g.x+.001))+u)/g,max(0.,log2(float(textureSize(s,0).x)/(z.x*g.x*uD))-.25));}
vec4 cel(sampler2D s,vec2 p,vec2 z,vec2 g,float i){float k=floor(i);return mix(cel1(s,p,z,g,k),cel1(s,p,z,g,min(k+1.,g.x*g.y-1.)),i-k);} // a sheet of poses, read between two of them
float celshade(sampler2D s,vec2 p,vec2 z,vec2 g,float i,float l){float a=0.;vec2 e=exp2(l)*.5/vec2(textureSize(s,0));for(int k=0;k<9;k++){vec2 u=p/z+.5+vec2(k%3-1,k/3-1)*e*g;if(all(greaterThan(u,vec2(.02)))&&all(lessThan(u,vec2(.98))))a+=textureLod(s,(vec2(mod(i,g.x),floor(i/g.x+.001))+u)/g,l).a;}return a/9.;}
float shade(sampler2D s,vec2 p,vec2 z,float l){float a=0.;vec2 e=exp2(l)*.5/vec2(textureSize(s,0));for(int i=0;i<9;i++){vec2 u=p/z+.5+vec2(i%3-1,i/3-1)*e;if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1))))a+=textureLod(s,u,l).a;}return a/9.;} // a soft shadow is the object's outline, out of focus

void drop(vec2 p){float a=pill(p-vec2(3,12),-7.),b=pill(p-vec2(1,3),0.);lay(vec3(.17,.13,.12),.34*pow(sat(1.-(a+9.)/27.),2.));lay(vec3(.15,.12,.11),.38*pow(sat(1.-(b+1.)/6.),1.6));}
float snow(vec2 p,float t,float n){float s=0.;for(int i=0;i<3;i++){float z=1.+float(i)*.6;vec2 q=p*z/17.;q.y-=t*(.9+.25*float(i));q.x+=sin(t*.5+float(i)*2.+q.y*.4)*.35;vec2 c=floor(q),f=fract(q)-.5;float h=h2(c+float(i)*17.);f+=(vec2(h,fract(h*17.))-.5)*.6;s+=step(1.-n,fract(h*31.))*smoothstep(.13,.03,length(f))/z;}return s;}
${body}
void main(){vec2 p=(vec2(gl_FragCoord.x,SZ.y*uD-gl_FragCoord.y))/uD-SZ*.5+vec2(${ox}.,0);acc=vec4(0);pic(p);O=acc;}`
