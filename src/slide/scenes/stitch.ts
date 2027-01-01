import { Spring, clamp, smooth } from '../slide'
import { picture, say, type Kind } from './common'
import { cel, path, turn } from './sky'
const LINE = 23, STEP = 21
const heart = (c: CanvasRenderingContext2D) => { const x = 74, y = -6, s = 1.32; c.beginPath(); c.moveTo(x, y + 10.5 * s); c.bezierCurveTo(x - 17 * s, y - 1 * s, x - 11 * s, y - 13 * s, x, y - 5 * s); c.bezierCurveTo(x + 11 * s, y - 13 * s, x + 17 * s, y - 1 * s, x, y + 10.5 * s); c.fill() }
/** Holly, two sprigs of it, sewn on last. */
const leaf = (c: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, fill: string) => { c.save(); c.translate(x, y); c.rotate(a); const w = l * 0.36, tips = [[0.24, 0.92], [0.5, 1.08], [0.76, 0.84]]; c.beginPath(); c.moveTo(0, 0); for (const k of [1, -1]) { const t = k > 0 ? tips : [...tips].reverse(); let px = k > 0 ? 0 : l, py = 0; for (const [u, v] of [...t, k > 0 ? [1.04, 0] : [0, 0]]) { const nx = u * l, ny = v * w * k; c.quadraticCurveTo((px + nx) / 2, (py + ny) * 0.27, nx, ny); px = nx; py = ny } } c.fillStyle = fill; c.fill(); c.strokeStyle = '#d5dcae'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(1.5, 0); c.lineTo(l * 0.86, 0); c.stroke(); c.restore() }
const holly = (c: CanvasRenderingContext2D) => { for (const k of [-1, 1]) { c.save(); c.translate(k < 0 ? -108 : 121, -3); c.scale(k, 1); leaf(c, 2, 0, -0.5, 26, '#86a27c'); leaf(c, -2, 0, -2.35, 23, '#74916f'); leaf(c, 0, 2, 0.42, 21, '#688767'); for (const [x, y, r] of [[-3.4, 0.8, 4.1], [3.6, 0.2, 4], [0.4, 5.6, 4]]) { c.fillStyle = '#5a1218'; c.beginPath(); c.arc(x, y, r + 0.7, 0, 7); c.fill(); c.fillStyle = '#cf3a41'; c.beginPath(); c.arc(x, y, r - 0.3, 0, 7); c.fill(); c.fillStyle = '#f0a09a'; c.beginPath(); c.arc(x - 1.2, y - 1.3, 0.95, 0, 7); c.fill() } c.restore() } }
const frag = picture(560, 160, `
const float LY=${LINE}.,ST=${STEP}.;
float wool(vec2 p){vec2 w=vec2(fbm(p*.13),fbm(p*.13+9.))*9.;float a=ns(rot(.5)*(p+w)*vec2(.28,2.1)),b=ns(rot(-.7)*(p-w)*vec2(.3,2.3)+4.),c=ns(rot(1.5)*(p+w.yx)*vec2(.33,2.6)+8.);return a*.36+b*.34+c*.3;}
// a strand lying along x: returns shade, a is its cover
vec3 strand(vec2 q,float hw,float len,vec3 col,out float a){float tx=sat((abs(q.x)-(len-hw))/hw);float w=hw*sqrt(max(1.-tx*tx*.72,0.));float v=q.y/max(w,.01);a=cv(max(abs(q.y)-w,abs(q.x)-len));float tw=.5+.5*sin((q.x*1.0+v*1.9)*2.55);float l=sqrt(max(1.-v*v,0.));float hl=exp(-pow((v+.38)/.42,2.));return col*(.40+.42*l+.26*hl)*(.80+.26*tw);}
void pic(vec2 p0){
  float nx=Q[0],ny=Q[1],na=Q[2],sewn=Q[3],tight=Q[4],heart=Q[5],nal=Q[6],press=Q[9],lift=Q[10];vec2 mp=vec2(Q[7],Q[8]);
  vec2 p=p0;float d=pill(p,0.),A=cv(d+(ns(p*1.7)-.5)*.7);drop(p);vec2 n=pilln(p);float up=dot(n,LT);
  // the seam gathers the cloth when the thread is pulled
  float seam=exp(-pow((p.y-LY)/11.,2.))*step(p.x,sewn+6.);float pk=sin((p.x+168.)*6.2831853/ST);p.y+=seam*tight*pk*1.5;
  float w=wool(p),wx=wool(p+vec2(.55,.9));vec3 k=vec3(.052,.150,.112)*(.72+.62*w);k*=1.+(w-wx)*1.5;k+=vec3(.05,.07,.055)*pow(w,3.)*1.2;k*=1.+seam*tight*cos((p.x+168.)*6.2831853/ST)*.28;
  float nap=mp.x>-900.?exp(-dot(p-mp,p-mp)/900.):0.;k*=1.+nap*.16;
  float ed=sat(1.+d/8.);k*=1.+ed*ed*(.75*sat(up)-.55*sat(-up));k+=vec3(.10,.15,.12)*smoothstep(1.6,.2,abs(d+1.2))*sat(up+.3)*.6;k*=1.-.12*smoothstep(-10.,42.,p.y);
  vec3 m=mask(p);
  // what is there already: words in tailor's chalk
  float cut=smoothstep(sewn+3.,sewn-3.,p.x);float ch=m.r*(1.-cut);ch*=smoothstep(.16,.62,w*.9+.28);k=mix(k,vec3(.90,.89,.83),ch*.93);
  float dust=(1.-cut)*soft(p,3.).r*.05;k+=dust;
  float guide=(1.-smoothstep(sewn-6.,sewn+2.,p.x)*0.-cut)*smoothstep(.95,.45,abs(p.y-LY))*step(-140.,p.x)*step(p.x,146.)*step(.35,fract(p.x/6.));k=mix(k,vec3(.85,.86,.80),guide*.30*smoothstep(.2,.6,w));
  lay(k,A);
  // satin stitch: every letter is filled with threads laid side by side
  const vec2 HC=vec2(74,-6);vec2 hp=(p-HC)/Q[14]+HC;float word=m.g,he=mask(hp).b;float th=(p.x*.94+p.y*.34)/1.28;float tid=floor(th);float at=tid*1.28/.94;float show=smoothstep(sewn-7.,sewn-13.,at);float hs=smoothstep(0.,.08,heart*1.1-((p.x-54.)*.94+(p.y+24.)*.34)/52.);
  float cov=max(word*show,he*hs);float big=max(soft(p,2.4).g*show,soft(p,2.4).b*hs);float s2=max(soft(p-vec2(1.3,2.4),2.).g*show,soft(p-vec2(1.3,2.4),2.).b*hs);lay(vec3(.0,.025,.015),s2*.72*(1.-cov)*A);
  if(cov>.01){float v=(fract(th)-.5)*2.;vec2 g0=p+vec2(.6,1.1),g1=p-vec2(.6,1.1);float hgt=max(soft(g0,2.2).g,soft(g0,2.2).b)-max(soft(g1,2.2).g,soft(g1,2.2).b);float r=h1(tid+3.);bool red=he*hs>word;vec3 c=red?vec3(.74,.075,.085):vec3(.955,.905,.80);float along=(p.y*.94-p.x*.34);float sheen=exp(-pow((fract(along/34.+r*.12+(red?.45:.2)-mp.x*.0006*step(-900.,mp.x))-.5)/.17,2.));
    float pop=smoothstep(sewn-7.,sewn-20.,at);vec3 e=c*(.60+.30*sqrt(max(1.-v*v,0.))+.05*r)*(1.+hgt*1.05);e+=mix(c,vec3(1),.35)*sheen*(red?.20:.12)*(1.-v*v);e*=mix(1.35,1.,pop);e*=.86+.14*smoothstep(.2,.9,big*1.1);lay(e,cov);}
  // holly, each leaf filled along its own slant
  if(Q[13]>.001){vec4 ho=art(p);float sd=p.x<0.?-1.:1.;vec2 b=vec2(p.x<0.?-108.:121.,-3.);float r=length(p-b);float sh0=smoothstep(0.,.10,Q[13]*1.25-r/30.);float as=textureLod(uArt,(p-vec2(1.2,2.2))/SZ+.5,2.).a;lay(vec3(0,.025,.015),as*.72*(1.-ho.a)*sh0*A);
    if(ho.a>.01){vec3 c=ho.rgb/ho.a;float an=atan((p.y-b.y),(p.x-b.x)*sd);float berry=step(c.g,c.r*.55);float dir=berry>.5?.5:(an>.0?.95:(an>-1.5?-.05:.75));vec2 e=rot(dir*sd)*(p-b);float t2=e.x/1.2;float v2=(fract(t2)-.5)*2.;float id=floor(t2);float hg=textureLod(uArt,(p+vec2(.6,1.1))/SZ+.5,2.2).a-textureLod(uArt,(p-vec2(.6,1.1))/SZ+.5,2.2).a;c=pow(c,vec3(1.45));vec3 k2=(berry>.5?c*1.12:c*.92)*(.62+.42*sqrt(max(1.-v2*v2,0.))+.12*h1(id+7.))*(1.+hg*1.1);k2+=mix(c,vec3(1),.4)*.17*(1.-v2*v2)*exp(-pow((fract(e.y/15.+h1(id)*.12+.3)-.5)/.2,2.));lay(k2,ho.a*sh0);}}
  // running stitch. over, under, over
  float first=-140.;float i=floor((p.x-first)/ST);for(float j=-1.;j<=1.;j++){float c=first+(i+j+.5)*ST-3.;float a;float s=c+7.;if(c<first||c>150.)continue;float on=smoothstep(s-2.,s+3.,sewn);if(on<=0.)continue;float sl=(1.-tight)*(1.-smoothstep(sewn-60.,sewn-130.,c))*1.6;vec2 q=p-vec2(c,LY-sl*(1.-pow((p.x-c)/7.,2.)));float hole=length((p-vec2(c+7.6,LY))*vec2(.8,1.));lay(vec3(0,.02,.012),.6*smoothstep(2.6,.6,min(hole,length((p-vec2(c-7.6,LY))*vec2(.8,1.))))*on*A);lay(vec3(0,.025,.016),.55*sat(1.-(rr(q-vec2(.8,1.8),vec2(7.,1.2),1.2)+.6)/2.6)*on*A);vec3 t=strand(q,1.75,7.6*on,vec3(.955,.90,.79),a);lay(t,a*A);}
  { vec2 q=p-vec2(first-9.,LY);float a;for(int z=0;z<3;z++){vec2 v=rot(float(z)*1.05+.4)*q;vec3 t=strand(v,1.35,4.2,vec3(.955,.90,.79),a);if(z==0)lay(vec3(0,.02,.012),.5*sat(1.-(length(q-vec2(.8,1.6))-3.6)/2.4));lay(t,a);} }
  // needle, threaded through the cloth, and the cloth it passes under
  if(nal>.003){ vec2 q=rot(na)*(p-vec2(nx,LY+ny));float bk=.0;float ci=floor((p.x-first)/ST);float bite=0.;for(float j=-1.;j<=1.;j++){float c=first+(ci+j+1.)*ST-3.;if(c<first||c>150.)continue;bite=max(bite,smoothstep(.6,-.6,abs(p.x-c)-2.7-.8*cos(clamp((p.y-LY)/9.,-1.,1.)*1.57)));}
    float len=smoothstep(-72.,-68.,q.x)*smoothstep(69.,66.,q.x);bite*=step(abs(p.y-LY),8.)*(1.-lift);float bump=bite*len*exp(-pow((p.y-LY-ny)/3.4,2.));
    // thread from the last stitch to the eye, and its short tail
    float ex=nx-60.5;float t0=sewn-6.;float sx=(p.x-t0)/max(ex-t0,1.);if(ex>t0&&sx>=0.&&sx<=1.){float cy=LY+ny*sx;float dy=p.y-cy;lay(vec3(0,.02,.012),.4*nal*smoothstep(3.,.8,abs(dy-1.8)));float a;vec3 t=strand(vec2(p.x,dy),1.55,999.,vec3(.955,.90,.79),a);lay(t,a*nal);}
    float hl=ex-p.x;float tl=21.;if(hl>0.&&hl<tl){float s=hl/tl;float cy=LY+ny-1.5-7.*s*(1.-.35*s)-sin(s*5.+Q[11]*3.)*2.2*s*(1.+Q[11]);float sl=.8;float dy=(p.y-cy)*sl;lay(vec3(0,.02,.012),.42*nal*smoothstep(3.2,.6,abs(dy-2.2)));float a;vec3 t=strand(vec2(p.x,dy),1.3,999.,vec3(.955,.90,.79),a);lay(t,a*nal*smoothstep(1.,.94,s));}
    lay(vec3(0,.018,.012),shade(uA,q-vec2(1.4+lift*4.,2.6+lift*7.),vec2(149,27),2.6+lift)*.62*nal*(1.-bump)*A);vec4 s=spr(uA,q,vec2(149,27));s.rgb*=1.+.5*exp(-pow((q.x-Q[12])/9.,2.));put(s*nal*(1.-sat(bite)));
    float ew=wool(p+vec2(0,2.));vec3 cl=vec3(.060,.172,.128)*(.72+.62*ew)*(1.+.55*sat((LY+ny-p.y)/5.+.1)-.35*sat((p.y-LY-ny)/4.));lay(cl,sat(bite)*len*smoothstep(6.6,3.8,abs(p.y-LY-ny))*nal*A);
    // the tip, bright where it comes out
    float ey=length((p-vec2(ex,LY+ny))*vec2(.55,1.2));float a;vec3 t=strand(rot(1.1)*(p-vec2(ex+.3,LY+ny)),1.25,2.9,vec3(.955,.90,.79),a);lay(t,a*nal*(1.-bite)); }
}`)
/** The robin's ways: out of the heart and round, then from one end of the button to the other. */
const PERCH = [-112, 112], FOOT = -54.5
const out = path([[74, -8], [-30, -64], [-6, -150], [60, -112], [92, -93], [104, -74], [PERCH[1], FOOT]]), over = [1, 0].map((from) => { const a = PERCH[from], b = PERCH[1 - from]; return path([[a, FOOT], [a + (b - a) * 0.12, -112], [b - (b - a) * 0.3, -122], [b, FOOT]]) }), leave = path([[0, 0], [30, -40], [90, -60], [150, -110]])
/** Sewing. The needle runs through the felt, and the word is embroidered behind it. Then holly, and a robin out of the red heart. */
export const stitch: Kind = {
  id: 'stitch', words: ['Slide to save', 'Saving', 'Saved'], travel: 244, after: 16, sky: { w: 460, h: 230, x: 0, y: -75, sprites: ['robin'] },
  look: { frag, w: 560, h: 160, sharp: 5, sprites: ['needle'], art: holly, mask: [(c) => say(c, 'Slide to save', 0, -7, 29, 640), (c) => say(c, 'Saved', -14, -6, 40, 800, -0.01), heart] },
  scene() {
    const y = new Spring(0), rot = new Spring(0), tight = new Spring(0), love = new Spring(0), off = new Spring(0), lift = new Spring(0), curl = new Spring(0), glint = new Spring(-90), leaves = new Spring(0), beat = new Spring(1), hop = new Spring(0); let t = 0, where = 1, fly = -1, sat = 0, way = out, gone = 0, face = 1, bx = 0, by = 0, wing = 0, shy = 0
    return {
      q: [], live: false,
      sky(c, im, d) {
        const air = fly >= 0; let x = PERCH[where], y = FOOT, pose = 0, r = 0, w = face, z = 0.86
        if (air) { const p = way.at(way.length * (1 - (1 - clamp(fly)) ** 1.7)); x = p.x; y = p.y; w = turn(p.dx); r = clamp(p.dy, -1, 1) * 0.35; pose = 4 + (Math.floor(wing) % 6); if (way === out) z *= 0.45 + 0.55 * smooth(0, 0.22, fly); if (fly > 0.93) pose = 6 } else { const k = sat % 7.5; pose = k > 1 && k < 2.3 ? 1 : (k > 2.8 && k < 3.05) || (k > 3.25 && k < 3.6) ? 2 : k > 4.6 && k < 5.6 ? 3 : k > 6.2 && k < 6.9 ? 1 : 0 }
        if (gone > 0) { const p = leave.at(leave.length * gone); x = bx + p.x; y = by + p.y; w = 1.1; r = -0.3; pose = 4 + (Math.floor(wing) % 6); c.globalAlpha = 1 - smooth(0.45, 1, gone) } else { bx = x; by = y; if (air) face = w < 0 ? -1.1 : 1.1 }
        c.save(); c.translate(x, y - Math.max(0, hop.x) * 7 + (hop.x < 0 ? -hop.x : 0)); c.scale(z * w * (1 - hop.x * 0.05), z * (1 + hop.x * 0.07)); c.rotate(r); c.shadowColor = 'rgba(40,30,26,.30)'; c.shadowBlur = (air ? 8 : 4) * d; c.shadowOffsetX = (air ? 4 : 2) * d; c.shadowOffsetY = (air ? 14 : 3) * d; cel(c, im.robin, 5, 2, pose, 60, 52); c.restore(); c.globalAlpha = 1
      },
      step(dt, s, hand, calm) {
        const end = s.phase === 'done' || s.phase === 'busy'; off.to = end ? 1 : 0; off.step(dt, end ? 30 : 70, end ? 11 : 17); const x = -74 + s.u * 244 + off.x * 96, eye = x - 61, sewn = s.u < 0.004 ? -150 : Math.min(eye, 158)
        const bob = Math.sin(((eye + 140) / STEP) * Math.PI * 2) // the needle rocks once a stitch
        y.to = bob * 0.8 * clamp(Math.abs(s.v) * 2) + (s.phase === 'held' ? hand.my * 0.02 : 0); y.step(dt, 300, 20); rot.to = (bob * 0.012 + clamp(hand.my / 900, -0.03, 0.03) * hand.hover) * (end ? 0 : 1); rot.step(dt, 260, 18)
        tight.to = end ? 0.55 : clamp(s.v * 0.5, 0, 1) * 0.9 + (s.u > 0.02 ? 0.22 : 0); tight.step(dt, end ? 60 : 130, end ? 7 : 14); love.to = s.phase === 'done' ? 1 : 0; love.step(dt, love.to ? 16 : 120, love.to ? 8 : 22); lift.to = end ? 1 : 0; lift.step(dt, 60, 15); curl.to = clamp(s.v * 0.3, -1, 1); curl.step(dt, 90, 6); glint.to = hand.hover ? 80 : -90; glint.step(dt, 16, 8)
        // afterwards: holly grows on both sides, the heart beats twice, and at the third beat a robin comes out of it
        const was = t; if (s.phase === 'done') { t += dt; gone = 0 } else if (s.phase !== 'busy') { if (t > 1.62 && !calm) gone = Math.min(1, gone + dt * 2.2); if (gone >= 1 || t <= 1.62) { t = 0; fly = -1; sat = 0; gone = 0; way = out; where = 1; face = 1 } }
        const at = (v: number) => was < v && t >= v; leaves.to = s.phase === 'done' && t > 0.35 ? 1 : 0; leaves.step(dt, leaves.to ? 9 : 90, leaves.to ? 5.6 : 19); beat.to = 1; if (!calm && (at(0.95) || at(1.25))) beat.v += 2.4; if (!calm && at(1.6)) { beat.v += 5.5; fly = 0; way = out; where = 1; tight.v += 3 } beat.step(dt, 420, 19)
        this.live = t > 1.62 && !calm && gone < 1; if (fly >= 0) { fly += dt / (way === out ? 1.35 : 0.95); wing += dt * 21; if (fly >= 1) { fly = -1; sat = 0; face = way === out ? 1.1 : where ? 1.1 : -1.1; hop.v = -14 } } else if (this.live) { const k = sat % 7.5; sat += dt; if ((k < 4.6 && sat % 7.5 >= 4.6) || (k < 0.6 && sat % 7.5 >= 0.6)) hop.v = 13 } if (gone) wing += dt * 21; hop.step(dt, 300, 17)
        const near = this.live && fly < 0 && !gone && sat > 0.5 && hand.hover > 0.4 && Math.abs(hand.mx - PERCH[where]) < 34 && hand.my < 4; shy = near ? shy + dt : 0; if (shy > 0.05) { way = over[where ? 0 : 1]; where = 1 - where; fly = 0; shy = 0 } // come too close and he moves to the other end
        if (calm) [leaves, beat, hop].forEach((k) => k.rest())
        if (calm) [y, rot, tight, love, off, lift, curl, glint].forEach((k) => k.rest())
        this.q = [x, y.x - lift.x * 3, rot.x, sewn, clamp(tight.x, -0.4, 1), clamp(love.x), 1 - smooth(0.35, 0.9, off.x), hand.hover > 0.02 ? hand.mx : -999, hand.my, hand.press, clamp(lift.x), curl.x, glint.x, clamp(leaves.x), beat.x]
        return (this.live && (fly >= 0 || gone > 0)) || (s.phase === 'done' && t < 1.7 && !calm) || ![y, rot, tight, love, off, lift, curl, leaves, beat, hop].every((k) => k.still(0.002)) || !glint.still(0.5)
      },
    }
  },
}
