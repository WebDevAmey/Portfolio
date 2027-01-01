import { Spring, clamp, ease, type Kind, type State } from '../types'
import { noise, tone } from '../sound'
const WORD = 'Unlocked', N = 8, TURNS = 4, SIZE = 23
/** Where each letter starts, so every ring is exactly as wide as the letter on it. */
function edges() {
  let w = [16.3, 13.2, 6.4, 13.6, 12.6, 12.4, 13, 14]
  if (typeof document !== 'undefined') { const x = document.createElement('canvas').getContext('2d'); if (x) { x.font = `600 ${SIZE}px "Mona Sans Variable", system-ui, sans-serif`; x.letterSpacing = '-0.2px'; let last = 0; w = [...WORD].map((_, i) => { const n = x.measureText(WORD.slice(0, i + 1)).width, d = n - last; last = n; return d }) } }
  const all = w.reduce((a, b) => a + b, 0), e = [-all / 2]; for (const v of w) e.push(e[e.length - 1] + v); return e
}
/** Bare brass before the first letter and after the last. */
const PAD = 9
/** A solid brass bar. Each letter sits on its own ring; the rings spin and click into place, and the end lets go. */
export const rings: Kind = {
  id: 'rings', label: 'Unlock', done: 'Unlocked', size: SIZE,
  make() {
    const e = edges(), rot = new Float32Array(N), blank = (e[N] - e[6]) / 2, cap = new Spring(0, 620, 21); let t = -1, to = 0, shift = blank, glow = 0, kick = 0, show = 0; const set = new Uint8Array(N)
    const stop = (i: number) => to ? .34 + i * .085 : .24 + (N - 1 - i) * .035
    const begin = (s: State) => {
      if (t >= 0) return; if (s.calm) { s.set(!s.on); return }
      t = 0; to = s.on ? 0 : 1; set.fill(0); if (!to) { s.set(false, 0, 0); tone(150, 80, .1, .28); noise(1200, 1.6, .06, .16) } noise(2600, .8, .34, .05)
    }
    return {
      down() { tone(260, 170, .05, .16, 0, 'triangle') },
      up(s, i) { if (i) begin(s) }, key: begin,
      step(s, dt) {
        if (s.calm) { t = -1; to = s.on ? 1 : 0; rot.fill(to * TURNS); cap.x = to; cap.v = 0; shift = to ? 0 : blank; glow = to; kick = 0 }
        if (t >= 0) {
          t += dt; let left = 0; for (let i = 0; i < N; i++) {
            const u = clamp(t / stop(i)), q = 1 - (1 - u) ** 2.4, over = u >= 1 ? Math.exp(-(t - stop(i)) * 30) * Math.sin((t - stop(i)) * 70) * .035 : 0; rot[i] = (to ? q : 1 - q) * TURNS + over
            if (u >= 1 && !set[i]) { set[i] = 1; kick = .35; tone(to ? 1100 + i * 90 : 900 - i * 30, to ? 760 + i * 70 : 600, .03, .09, 0, 'square'); noise(4600, 5, .028, .1) } if (u < 1) left++
          }
          if (!left && t > Math.max(stop(0), stop(N - 1)) + .13) { t = -1; rot.fill(to * TURNS); if (to) { kick = 1; tone(140, 62, .18, .4); noise(900, 1.4, .08, .26); tone(1568, 1568, .4, .045, .04); s.set(true, 0, 0) } }
        }
        const b = !s.calm && cap.to(s.on ? 1 : 0, dt); shift = ease(shift, to ? 0 : blank, 9, dt); glow = ease(glow, s.on ? 1 : 0, 14, dt); kick = ease(kick, 0, 12, dt); if (kick < .004) kick = 0
        const a = s.a; for (let i = 0; i < N; i++) { a[i] = rot[i]; a[8 + i] = e[i] - (i ? 0 : PAD) } a[16] = e[N] + PAD; show = s.calm ? to : ease(show, t >= 0 || to ? 1 : 0, 10, dt); a[21] = show; a[17] = shift; a[18] = cap.x; a[19] = glow; a[20] = kick
        return t >= 0 || b || kick > 0 || Math.abs(show - to) > .004 || Math.abs(shift - (to ? 0 : blank)) > .02 || Math.abs(glow - (s.on ? 1 : 0)) > .004
      },
    }
  },
  frag: `
const float R=43.,P=56.;
vec3 brass(float l){vec3 c=mix(vec3(.20,.11,.03),vec3(.66,.45,.17),ss(0.,.45,l));c=mix(c,vec3(.93,.76,.43),ss(.4,.75,l));return mix(c,vec3(1.,.965,.83),ss(.75,1.05,l));}
/** Soft light over a polished round bar. */
float lit(float y){float u=y/40.;return .50+.44*exp(-pow((u+.46)*3.3,2.))-.30*ss(.05,.85,u)+.20*exp(-pow((u-.80)*7.,2.))-.22*ss(-.72,-1.,u);}
void main(){vec2 p=at();p.y-=uP.w*1.4;p.x-=uA[20]*.9;float G=uA[18]*5.5,X=93.;
 float dl=max(rr(p,B,40.),p.x-X),dr=max(rr(p-vec2(G,0),B,40.),X+G-p.x);float d=min(dl,dr);
 vec2 sb=B+vec2(G*.5,0);vec4 sh=shd(p-vec2(G*.5,0),sb,40.,4.,vec3(.16,.09,.02));
 float side=p.x>X+G*.5?1.:0.;vec2 q=p-vec2(G*side,0);float l=lit(q.y);
 // fine turning marks, slightly different on every ring
 float x=q.x-uA[17],id=-1.,nx=0.;for(int i=0;i<8;i++){float a=uA[8+i],b=i<7?uA[9+i]:uA[16];if(x>=a&&x<b){id=float(i);nx=min(x-a,b-x);}}
 float rim=max(uA[8]-x,x-uA[16]);if(id<0.)nx=rim;
 float spin=0.,v=R*asin(clamp(q.y/R,-1.,1.));if(id>=0.)spin=uA[int(id)];
 float turn=ns(vec2(q.x*4.2,(v+spin*P)*.035+id*7.));l+=(turn-.5)*.10;l+=.05*(ns(vec2(q.x*.05,4.))-.5);
 float roll=ss(0.,.05,abs(fract(spin+.5)-.5))*(id>=0.?1.:0.);l+=.05*roll*sin((v+spin*P)*.35);
 l-=.34*ss(.75,.15,nx)*step(-1.,rim)*uA[21];l+=.05*ss(.6,1.1,nx)*ss(1.9,1.1,nx)*step(-60.,-abs(rim));
 // capsule ends round over
 float ex=max(abs(q.x)-84.,0.)/40.;l-=.20*ex*ex*(.5+.5*ss(-1.,1.,q.y*.03));l-=.20*ss(-2.2,0.,rr(q,B,40.));
 vec3 c=brass(l);
 // engraved letters: which one shows depends on how far its ring has turned
 if(id>=0.){float z=v+spin*P,row=floor(z/P+.5),y=z-row*P;int me=int(id);float a=uA[8+me]+(me==0?9.:0.),b=me<7?uA[9+me]:uA[16]-9.,mid=(a+b)*.5;float ink=0.,hi=0.;
  bool first=abs(row)<.5,last=abs(row-4.)<.5;float sx=x;bool show=true;if(first)show=me<6;else if(!last){int o=(me*3+int(row)*5+16)%8;if(o==0||o==me)o=(o+4)%8;if(me==2)o=2;float a2=uA[8+o],b2=o<7?uA[9+o]:uA[16]-9.;sx=(a2+b2)*.5+(x-mid);show=sx>a2&&sx<b2;}
  float blur=3.*roll*ss(.02,.25,abs(fract(spin+.5)-.5));if(show){ink=textureLod(L,vec2(sx,y)/(2.*B)+.5,blur).g;hi=textureLod(L,vec2(sx,y-1.1)/(2.*B)+.5,blur).g;}
  float seen=abs(row-floor(spin+.5))<.5?1.:roll;c=mix(c,vec3(1.,.95,.78),hi*.55*seen);c=mix(c,vec3(.17,.09,.03),ink*.94*seen);}
 // the end cap lets go and shows a green light behind it
 vec3 ga=vec3(.05,.035,.02);float gy=p.y/34.;ga=mix(ga,vec3(.22,.95,.45)*(.55+.45*exp(-gy*gy*2.)),uA[19]);ga*=1.-.4*ss(2.,0.,min(p.x-X,X+G-p.x))*(1.-uA[19]);float gd=max(rr(p,vec2(B.x+20.,38.5),2.),max(X-p.x-.5,p.x-X-G-.5));
 float seam=abs(q.x-X);c=mix(c,c*.45,ss(1.1,.2,seam)*(1.-ss(0.,.3,uA[18])));c+=vec3(.25,1.,.5)*.30*uA[19]*exp(-seam*.32);
 vec4 o=pm(c,cov(d));o=ov(o,pm(ga,cov(gd)*ss(0.,.1,uA[18])));O=ov(o,sh);}`,
}
