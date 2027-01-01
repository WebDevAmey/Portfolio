import { clamp, ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
const STEPS = 9, EACH = .2
/** Coloured sand. Generating scatters it into noise, then clears the noise one step at a time into a picture nobody has seen before. */
export const sand: Kind = {
  id: 'sand', label: 'Generate', mid: 'Generating', done: 'Generated', back: 2400,
  make() {
    let run = -1, sigma = 0, old = 3, now = 3, blend = 1, word = 0, n = 0
    const begin = (s: State) => {
      if (run >= 0) return; if (s.on) { s.set(false) }
      if (s.calm) { old = now = now + 1; s.set(true); return }
      run = 0; n = 0; old = now; now += 1 + Math.floor(Math.random() * 3); blend = 0; s.tell('Generating'); noise(3000, .5, .5, .16); tone(200, 420, .3, .06)
    }
    return {
      down() { noise(2400, 1.5, .05, .12) },
      up(s, i) { if (i) begin(s) }, key: begin,
      step(s, dt) {
        if (s.calm) { run = -1; sigma = word = 0; blend = 1; old = now }
        if (run >= 0) {
          run += dt; if (run < .34) sigma = ease(sigma, 1, 13, dt); else {
            blend = ease(blend, 1, 7, dt); const k = Math.min(STEPS, Math.floor((run - .34) / EACH) + 1); if (k !== n) { n = k; const f = [392, 440, 523, 587, 659, 784, 880, 1047, 1175][k - 1]; tone(f, f, .12, .045, 0, 'triangle'); noise(2200 + k * 500, 1.2, .06, .1 * (1 - k / 11)) }
            sigma = ease(sigma, (1 - k / STEPS) ** 1.55, 20, dt); if (k === STEPS && sigma < .012) { sigma = 0; run = -1; blend = 1; tone(1568, 1568, .5, .05); s.set(true, 0, 0) }
          }
        }
        word = s.calm ? 0 : ease(word, run >= 0 ? 1 : 0, 12, dt); if (word < .004) word = 0; const a = s.a; a[0] = clamp(sigma); a[1] = old % 60; a[2] = now % 60; a[3] = blend; a[4] = word; a[5] = Math.floor(run * 24); return run >= 0 || word > 0
      },
    }
  },
  frag: `
vec3 pal(float i,int k){int n=int(mod(i,6.));
 if(n==0)return k==0?vec3(.09,.10,.42):k==1?vec3(.86,.22,.55):vec3(1.,.66,.36);
 if(n==1)return k==0?vec3(.02,.24,.30):k==1?vec3(.05,.60,.52):vec3(.55,.80,.45);
 if(n==2)return k==0?vec3(.28,.06,.38):k==1?vec3(.38,.30,.92):vec3(.50,.84,.96);
 if(n==3)return k==0?vec3(.13,.13,.46):k==1?vec3(.46,.28,.90):vec3(1.,.55,.62);
 if(n==4)return k==0?vec3(.42,.05,.12):k==1?vec3(.92,.32,.14):vec3(1.,.78,.40);
 return k==0?vec3(.03,.16,.36):k==1?vec3(.10,.48,.86):vec3(.98,.70,.62);}
/** The picture: soft dunes under a glow, drawn from one number. */
vec3 art(vec2 p,float s){vec2 h=vec2(hs(vec2(s,1.)),hs(vec2(s,2.)));vec2 q=p*.0105;q+=.55*vec2(ns(q*1.6+s*7.1),ns(q*1.6+s*3.7+9.));float a=ns(q*vec2(1.5,2.6)+s*5.3),b=ns(q*vec2(1.1,1.9)+s*2.9+20.);float y=p.y/80.+.5;float m=clamp(a*.75+y*.65-.22,0.,1.);
 vec3 c=mix(pal(s,1),pal(s,0),ss(.30,.92,m));c=mix(c,pal(s,2),ss(.62,.18,m)*ss(.25,.75,b)*.9);vec2 l=p-vec2((h.x*1.5-.75)*110.,-22.+h.y*14.);c+=pal(s,2)*.30*exp(-dot(l,l)/1100.);float rd=abs(fract(m*5.)-.5);c*=1.-.07*ss(.12,.0,rd);return c;}
void main(){vec2 p=at();p.y-=uP.w*1.3;float d=rr(p,B,40.);vec4 sh=shd(p,B,40.,4.,vec3(.10,.07,.16));vec2 g=gr(p,B,40.);float S=uA[0];
 // every grain has its own place, colour error and sparkle
 float Z=1.35;vec2 g0=floor(p/Z),id=g0,f=vec2(9.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 v=g0+vec2(i,j),h=v+.12+.76*vec2(hs(v+13.),hs(v+29.))-p/Z;if(dot(h,h)<dot(f,f)){f=h;id=v;}}float fr=uA[5];vec2 r=vec2(hs(id+3.),hs(id+57.)),r2=vec2(hs(id+fr*1.7+11.),hs(id-fr*2.3+91.));vec2 jt=(mix(r,r2,.45)-.5)*2.;jt*=length(jt);
 vec2 m=p-uP.xy;float dent=uP.w*exp(-dot(m,m)/260.);vec2 c0=(id+.5)*Z;vec2 src=c0+jt*S*vec2(150.,64.);
 vec3 c=mix(art(src,uA[1]),art(src,uA[2]),ss(0.,1.,uA[3]+(r.x-.5)*.6*(1.-uA[3])));vec3 nz=vec3(hs(id+fr+1.),hs(id+fr*1.3+2.),hs(id-fr+5.));c=mix(c,mix(pal(uA[2],int(r2.x*2.99)),nz,.35),S*S*.75);
 float gr_=1.-.15*ss(.25,.85,length(f));float lum=(r.y-.5)*(.13+.25*S);c*=gr_*(1.04+lum);c+=step(.992,r.x)*.20*(.5+.5*sin(r.y*40.+uP.x*.05*uP.z+uT*2.*S));
 // the word is made of the same grains
 float wd=uA[4],o=on(p);float js=min(S*1.5,1.);vec2 w=mix(p,c0,.12+.3*js)+jt*js*js*vec2(6.,3.2);vec3 a=lab3(w),k=lab3(w-vec2(0,1.6));float bl=textureLod(L,p/(2.*B)+.5,3.6).r*(1.-wd)*(1.-o)+textureLod(L,p/(2.*B)+.5,3.6).b*wd+textureLod(L,p/(2.*B)+.5,3.6).g*(1.-wd)*o;
 float ink=a.r*(1.-wd)*(1.-o)+a.b*wd+a.g*(1.-wd)*o,ks=k.r*(1.-wd)*(1.-o)+k.b*wd+k.g*(1.-wd)*o;c*=1.-.62*bl*(1.-.35*S);c*=1.-.45*ks*(1.-.5*S);c=mix(c,vec3(1.,.99,.97)*(.95+.07*gr_),clamp(ink,0.,1.));
 float x=clamp(1.+d/20.,0.,1.);c*=1.+(-g.y*.20-g.x*.05)*x*x*1.3;c*=1.-.30*dent;c+=dent*.16*ss(3.,-9.,m.y+6.);c+=.10*ss(-20.,-38.,p.y)*ss(0.,-3.,d);c*=1.-.24*ss(-1.6,0.,d);
 O=ov(pm(c,cov(d)),sh);}`,
}
