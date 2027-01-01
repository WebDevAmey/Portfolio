import { cover, head, stars } from './glsl'

/** Drawn once per window size, so they can hold far more detail than a frame could afford. */
const page = head + stars + `in vec2 p;uniform vec2 uSharp;` // pixels per css pixel, css pixels per unit

/** The sky's stars. Alpha is the moment each one is born. */
export const sky = { vs: cover, fs: page + `out vec4 o;void main(){vec2 px=p*uSharp.y+4000.;
  float b=p.y*.86-p.x*.50+.25+.5*(fbm(vec3(p*.35,4.),3)-.5),band=exp(-b*b*.42);vec4 s=vec4(0.);
  add(s,starLayer(px,7.,.05+.40*band*fbm(vec3(p*1.3,9.),4),.15,1.));add(s,starLayer(px,17.,.16+.34*band,.42,2.));add(s,starLayer(px,46.,.46,.85,3.));add(s,starLayer(px,140.,.50,1.6,4.));add(s,starLayer(px,430.,.50,2.6,5.));
  vec3 g=smudge(px,210.,.45,6.)*.34;if(dot(g,g)>dot(s.rgb,s.rgb))s.a=.5+.3*h1(floor(px/210.));o=vec4(s.rgb+g,s.a);}` }

/** The Milky Way and thin gas, cut by lanes of dust. */
export const haze = { vs: cover, fs: page + `out vec4 o;void main(){
  vec2 q=vec2(p.x*.86+p.y*.50,p.y*.86-p.x*.50+.25);vec3 w=vec3(q*.55,2.);w.xy+=.55*vec2(fbm(w*1.3,4)-.5,fbm(w*1.3+8.,4)-.5);
  float b=q.y+.5*(fbm(vec3(p*.35,4.),3)-.5),band=exp(-b*b*.55),gas=fbm(w*1.9,7),dust=smoothstep(.40,.74,ridge(w*vec3(1.2,2.0,1.)+5.,6))*exp(-b*b*2.6);
  float glow=band*smoothstep(.25,.85,gas);vec3 c=mix(vec3(.20,.27,.46),vec3(.52,.40,.32),exp(-b*b*2.4))*glow*.20;c*=1.-.78*dust;
  float far=smoothstep(.52,.86,fbm(vec3(p*.42+11.,6.),6));c+=vec3(.10,.045,.11)*far*.30+vec3(.022,.05,.075)*smoothstep(.5,.85,fbm(vec3(p*.36-7.,1.),5))*.4;o=vec4(c,1.);}` }

/** The wall itself: fine plaster. Slope in x and y, tone, and a rare glittering grain. */
export const grain = { vs: cover, fs: page + `out vec4 o;
float hgt(vec2 q){return fbm(vec3(q*2.6,1.),3)*.16+fbm(vec3(q*24.,5.),4)*.050+n3(vec3(q*88.,2.))*.026+n3(vec3(q*176.,7.))*.017;}
void main(){float e=.75/uSharp.y,h=hgt(p);vec2 g=vec2(hgt(p+vec2(e,0.))-h,hgt(p+vec2(0.,e))-h)/e;
  float tone=.5+.42*(fbm(vec3(p*9.,3.),5)-.5)+.36*(h1(floor(gl_FragCoord.xy))-.5);float spark=step(.9985,h1(floor(gl_FragCoord.xy)+91.));o=vec4(clamp(g*.16+.5,0.,1.),tone,spark);}` }

/** The history of everything, left to right. Alpha marks stars, so they can twinkle. */
export const ages = { vs: cover, fs: page + `out vec4 o;
void main(){
  vec2 u=vec2(p.x/uView.x*.5+.5,p.y);float X=u.x;vec2 px=p*uSharp.y+9000.;
  vec3 w=vec3(p*1.5,3.);vec3 wr=vec3(fbm(w*1.4,5),fbm(w*1.4+9.,5),fbm(w*1.4+21.,5))-.5;
  // 1. fire: boiling plasma that thins out and cools into the afterglow
  float boil=fbm(vec3(p*3.4,1.)+wr*2.6,7),veins=ridge(vec3(p*4.6,8.)+wr*2.2,6),T=1.10-X*4.7+(boil-.5)*1.65+(veins-.42)*.95*(1.-smoothstep(.06,.22,X));
  T+=.10*exp(-pow((X-.20)*13.,2.));float speck=fbm(vec3(p*19.,4.)+wr*4.,5);T+=(speck-.5)*.42;vec3 fire=heat(clamp(T,0.,1.28))*.90;
  vec3 c=fire*(1.-smoothstep(.20,.36,X+wr.x*.16));
  // 2. the web: a fog of matter drawn into threads, brightest and warmest in the knots where they meet
  float e=smoothstep(.17,.31,X+wr.y*.12)*(1.-smoothstep(.50,.76,X+wr.x*.18));vec3 q=vec3(p*1.5,6.)+wr*.95;
  float big=ridge(q,2),mid=ridge(q*2.35+5.,3),low=ridge(q*5.6+9.,4),fog=fbm(q*1.2+30.,5),dots=n3(vec3(p*62.,2.))*n3(vec3(p*118.,7.));
  float den=pow(big,3.6)*(.16+1.15*mid*mid)+pow(mid,4.6)*.34*smoothstep(.35,.65,fog)+pow(low,5.)*.13;den*=.42+2.3*dots+.55*fbm(vec3(p*24.,3.),4);
  vec3 mat=mix(vec3(.050,.036,.135),vec3(.36,.20,.72),smoothstep(.02,.26,den));mat=mix(mat,vec3(1.05,.50,.48),smoothstep(.20,.52,den));mat=mix(mat,vec3(1.7,1.22,.82),smoothstep(.46,.95,den));
  c+=e*mat*(.20+.55*fog+smoothstep(.02,.5,den)*1.05);
  // 3. nebulae: glowing gas, lit from the upper right, behind pillars of dust
  float n=smoothstep(.44,.72,X+wr.x*.34);vec3 g=vec3(p*vec2(1.25,1.5),12.)+wr*1.5;float gas=fbm(g*1.5,8),thin=ridge(g*1.9+4.,7),d0=fbm(g*2.2+20.,8),d1=fbm((g+vec3(.050,.062,0.))*2.2+20.,8);
  float dust=smoothstep(.47,.63,d0+.10*(-p.y)),edge=clamp((d0-d1)*9.,0.,1.);
  vec3 teal=vec3(.075,.42,.54),rust=vec3(.88,.32,.14),rose=vec3(.82,.20,.34);float sel=smoothstep(.36,.66,fbm(g*.9+31.,4)+.25*(p.y));
  vec3 lit=mix(rust,teal,sel)*(.20+1.7*pow(gas,2.2))+rose*pow(thin,2.6)*.80+vec3(1.,.86,.72)*pow(thin*gas*1.75,4.)*.55;
  lit=mix(lit*1.12,vec3(.045,.024,.022)+rust*edge*.95+vec3(1.,.74,.48)*pow(edge,3.)*.65,dust*.93);c=mix(c,lit*1.02,n);
  // 4. stars, from the first few to a crowd
  float on=smoothstep(.24,.50,X+wr.y*.1);vec4 s=vec4(0.);add(s,starLayer(px,5.5,.04+.24*smoothstep(.4,.9,X),.30,1.));add(s,starLayer(px,13.,.12+.22*X,.55,2.));add(s,starLayer(px,38.,.36,1.1,3.));add(s,starLayer(px,120.,.62,2.5,4.));
  vec3 far=smudge(px,34.,.50,8.)*smoothstep(.34,.46,X)*(1.-smoothstep(.72,.9,X));float hide=1.-.72*dust*n;c+=(s.rgb*on+far*.85)*hide;
  o=vec4(c,clamp(dot(s.rgb,vec3(.4))*on*hide,0.,1.));}` }
