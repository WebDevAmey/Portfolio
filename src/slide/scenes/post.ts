import { write } from '../../coffee/letters'
import { Spring, clamp, smooth } from '../slide'
import { picture, say, type Kind } from './common'
import { cel, glint as spark, noise, path, turn } from './sky'
type C = CanvasRenderingContext2D
const LX = -105 // where the letter rests; its picture is drawn there
const hand = (c: C, line: string, x: number, y: number, s: number) => { const { dots, width } = write(line); c.lineWidth = 1; let p: { x: number; y: number } | null = null; for (const d of dots) { if (!d.pen) { p = null; continue } const a = { x: x + (d.x + width / 2) * s, y: y + d.y * s }; if (p) { c.lineWidth = Math.max(0.5, d.w * s * 0.95); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(a.x, a.y); c.stroke() } p = a } }
const letter = (c: C) => {
  c.save(); c.translate(LX, 0); c.beginPath(); c.roundRect(-46, -28, 92, 56, 2.2); c.clip(); c.fillStyle = '#f1e8d6'; c.fillRect(-46, -28, 92, 56)
  for (let i = -14; i < 14; i++) for (const y of [-28, 25.4]) { c.fillStyle = i % 2 ? '#9d2230' : '#27463a'; c.beginPath(); c.moveTo(i * 9 + 2, y); c.lineTo(i * 9 + 7, y); c.lineTo(i * 9 + 5, y + 2.6); c.lineTo(i * 9, y + 2.6); c.fill() }
  c.strokeStyle = '#26303f'; hand(c, 'To Santa Claus', -38, -3.5, 0.2); hand(c, 'The North Pole', -38, 8.5, 0.2)
  c.fillStyle = '#fbf7ee'; c.beginPath(); c.rect(21, -21, 19, 23); c.fill(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#e3d8c1'; for (let i = 0; i < 9; i++) for (const [x, y] of [[21 + i * 2.375, -21], [21 + i * 2.375, 2]]) { c.beginPath(); c.arc(x, y, 0.75, 0, 7); c.fill() } for (let i = 0; i < 10; i++) for (const x of [21, 40]) { c.beginPath(); c.arc(x, -21 + i * 2.55, 0.75, 0, 7); c.fill() }
  c.fillStyle = '#1f4d3c'; c.fillRect(23, -19, 15, 19); c.fillStyle = '#e9e2cf'; for (const [y, w, h] of [[-15.5, 3, 4.4], [-12.6, 4.2, 4.8], [-9.2, 5.4, 5.2]]) { c.beginPath(); c.moveTo(30.5, y - 1.2); c.lineTo(30.5 + w, y + h - 1.2); c.lineTo(30.5 - w, y + h - 1.2); c.fill() } c.fillRect(29.8, -5.4, 1.4, 2); c.fillStyle = '#d9a441'; c.beginPath(); c.arc(30.5, -17, 0.95, 0, 7); c.fill(); c.restore()
}
const postmark = (c: C) => { c.save(); c.translate(LX, 0); c.beginPath(); c.roundRect(-46, -28, 92, 56, 2); c.clip(); c.translate(19, -9); c.rotate(-0.13); c.lineWidth = 0.85; for (const r of [10.5, 7.4]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke() } say(c, '24 DEC', 0, 0.2, 3.7, 800, 0.02); say(c, 'POST', 0, -3.9, 2.5, 800, 0.1); for (let i = 0; i < 5; i++) { c.beginPath(); for (let x = 0; x < 30; x++) { const y = -7.4 + i * 3.7 + Math.sin(x * 0.62) * 0.95; if (x) c.lineTo(-11.5 - x, y); else c.moveTo(-11.5 - x, y) } c.stroke() } c.restore() }
const frag = picture(400, 172, `
const vec2 PC=vec2(112,0);
void pic(vec2 p){
  float lx=Q[0],ly=Q[1],la=Q[2],lift=Q[3],fl=Q[4],mk=Q[5],glint=Q[6],thud=Q[7],mx=Q[8];
  float d=pill(p,0.),A=cv(d);drop(p);vec2 n=pilln(p);float up=dot(n,LT);
  // cast iron under many coats of red enamel
  float peel=fbm(p*.16)-fbm(p*.16+vec2(.09,.2)),fine=ns(p*1.1)-ns(p*1.1+vec2(.4,.7));vec3 k=vec3(.655,.040,.036);k*=1.+peel*.16+fine*.02;
  float bev=sat(1.+d/7.);k*=1.+bev*bev*(.5*sat(up)-.62*sat(-up));float spec=smoothstep(2.1,.3,abs(d+3.4+peel*1.2))*sat(up*1.2-.2);k+=vec3(1.,.86,.82)*spec*.55;
  float in1=pill(p,-9.);float ridge=smoothstep(1.4,0.,abs(in1));vec2 rn=n;k*=1.-.34*smoothstep(1.7,.2,abs(in1-(-1.3)))*sat(up*.5+.6);k+=vec3(1.,.6,.55)*.20*smoothstep(1.2,.1,abs(in1+.0-1.0))*sat(.6-up*.6);
  float gy=p.y+22.+peel*9.+(p.x-mx*.5)*.03;k+=vec3(1.,.80,.76)*.115*exp(-pow(gy/8.,2.))*smoothstep(9.,-3.,in1+8.);k*=1.-.20*smoothstep(-6.,40.,p.y);
  // raised letters, painted cream by hand
  float cut=lx-20.;float side=smoothstep(cut+14.,cut-14.,p.x);vec3 m=mask(p),s0=soft(p+vec2(.5,1.)*.7,1.2),s1=soft(p-vec2(.5,1.)*.7,1.2),s2=soft(p-vec2(1.3,2.8),2.1);float t=mix(m.r,m.g,side),a0=mix(s0.r,s0.g,side),a1=mix(s1.r,s1.g,side),sh=mix(s2.r,s2.g,side);
  k*=1.-.55*sh*(1.-t);k=mix(k,vec3(.965,.925,.845)*(.88+.55*(a0-a1)+.06*peel),t);
  lay(k,A);
  // the brass mouth
  vec2 q=p-PC;q.y-=thud*.6;lay(vec3(.12,0,0),.6*sat(1.-(rr(q-vec2(1.5,3.),vec2(37,33),13.)+3.)/7.)*A);
  float hole=rr(q-vec2(.5,0),vec2(30,26),6.);vec3 dk=mix(vec3(.045,.020,.014),vec3(.004,.002,.002),sat(-hole/11.));dk+=vec3(.16,.07,.03)*fl*.35*exp(-pow((q.x+22.)/14.,2.));lay(dk,cv(hole));vec4 pl=spr(uA,q,vec2(88,80));put(pl);
  // the letter, resting on the plate's lip and going in under the flap
  vec2 lp=rot(la)*(p-vec2(lx,ly))/(1.+lift*.028);float lb=rr(lp,vec2(46,28),2.2);float inside=cv(hole)*step(PC.x-29.,p.x);float ent=smoothstep(PC.x-32.,PC.x-26.,p.x);
  float clipR=cv(p.x-(PC.x+29.5));float vis=mix(1.,cv(hole+.3),step(PC.x-28.,p.x))*clipR;
  float so=2.+lift*7.;float sb=rr(rot(la)*(p-vec2(lx+so*.45,ly+so*.95)),vec2(45,27),3.);lay(vec3(.10,.0,.0),.55*sat(1.-(sb+2.+lift*1.5)/(3.+so*1.2))*step(p.x,PC.x-20.)*A);
  float la0=cv(lb)*vis*(1.-Q[9]);if(la0>0.){vec2 ap=lp+vec2(${LX}.,0);vec4 c=art(ap);vec3 pa=c.rgb/max(c.a,.01);float fi=fbm(lp*.7);pa*=.95+.10*fi;float w=ns(lp*.09+2.)-ns(lp*.09+vec2(.12,.2)+2.);pa*=1.+w*.45;
    float dg=min(abs(lp.y-.62*(lp.x+46.)+28.),abs(lp.y+.62*(lp.x+46.)-28.));dg=min(dg,min(abs(lp.y+.62*(lp.x-46.)+28.),abs(lp.y-.62*(lp.x-46.)-28.)));pa*=1.-.05*smoothstep(1.2,.0,dg);pa*=1.+.08*smoothstep(1.4,.3,abs(lb+1.))*(lp.y<0.?1.:-1.6);
    float st=mask(ap).b*mk*(.72+.4*ns(lp*1.6));pa=mix(pa,vec3(.09,.09,.13),st*.86);
    float deep=smoothstep(PC.x-31.,PC.x-2.,p.x);pa*=mix(1.,.10,deep);pa*=mix(vec3(1),vec3(1.,.82,.62),deep*.6);lay(pa,la0);}
  // the flap swings up on its right-hand hinge
  float ca=cos(fl*1.42),sa=sin(fl*1.42),hx=28.5;float w=57.*max(ca,.05);float fx=(q.x-.5-hx+w)/w;float per=1.+.17*sa*(1.-fx);vec2 fq=vec2((fx-.5)*57.,q.y/per);
  float fsx=sat(1.-(hx+.5-q.x-w-2.)/(3.+sa*20.))*step(q.x,hx-w+4.)*smoothstep(30.,24.,abs(q.y-3.*sa));lay(vec3(.02,.0,0),.6*fsx*sa*cv(rr(q,vec2(37,33),13.)));
  lay(vec3(0),.45*(1.-smoothstep(0.,2.4,-hole))*cv(hole));
  vec4 f=spr(uB,fq,vec2(64,56));if(f.a>0.&&fx>-.05&&fx<1.05){vec3 c=f.rgb/max(f.a,.01);vec3 e=mask(vec2(fq.x+PC.x,fq.y));float e0=soft(vec2(fq.x+PC.x-.4,fq.y-.7),.8).b,e1=soft(vec2(fq.x+PC.x+.4,fq.y+.7),.8).b;c*=1.-.62*e.b;c*=1.+(e0-e1)*.7*(1.-e.b);c*=mix(1.,.52,sa)*(1.+.0*fx);c+=vec3(1.,.78,.45)*.5*exp(-pow((fx-.5+(glint-.5)*2.4+fq.y*.012)/.16,2.))*(1.-sa*.6);c+=vec3(1.,.8,.5)*sa*.35*exp(-pow((fx-.12)/.1,2.));put(vec4(c,1.)*f.a);}
}`)
const LETTERS = (c: C) => { say(c, 'LETTERS', 112.5, 0.4, 8, 760, 0.09); c.lineWidth = 0.8; for (const y of [-9.5, 10]) { c.beginPath(); c.moveTo(97, y); c.lineTo(128, y); c.stroke() } }
/** Out of the letterbox, right round in an S, and off to the North Star. */
const way = path([[92, 14], [128, -30], [192, -10], [189, -64], [186, -114], [60, -92], [-20, -113], [-122, -138], [-172, -160], [-152, -210], [-136, -250], [-20, -234], [96, -268]]), FLY = 3.5, WAIT = 0.62
const size = (s: number) => (0.4 + 0.6 * smooth(0, 70, s)) * (1 - 0.86 * smooth(way.length * 0.42, way.length, s)), lead = (t: number) => { const f = clamp(t / FLY); return (way.length + 70) * (0.86 * f + 0.14 * f * f * f) }
const team = [0, 43, 86, 145] // Rudolph, two more, and the sleigh: how far each is behind
/** A letter to Santa goes into the postbox. It is franked on the way, the brass flap claps shut, and his reindeer bring it home. */
export const post: Kind = {
  id: 'post', words: ['Slide to post', 'Posting', 'On its way'], travel: 262, sky: { w: 470, h: 360, x: 0, y: -136, sprites: ['deer', 'sleigh'] },
  look: { frag, w: 400, h: 172, sharp: 6, sprites: ['plate', 'flap'], art: letter, mask: [(c) => say(c, 'Slide to post', 7.5, 1, 20), (c) => say(c, 'On its way', -49, 1, 30, 660), (c) => { postmark(c); LETTERS(c) }] },
  scene() {
    const flap = new Spring(0), lift = new Spring(0), rot = new Spring(0), thud = new Spring(0), mark = new Spring(0), glint = new Spring(0); let shut = true, t = -1, fade = 0
    return {
      q: [], live: false,
      sky(c, im, d) {
        const now = lead(t), k = size(now), far = way.length
        // stardust hangs where they passed, then goes out
        for (let i = 2; i < far / 3.2; i++) { const s = i * 3.2, age = (now - 150 * k - s) / 215; if (age < 0 || age > 1.5 + noise(i) * 0.6) continue; const p = way.at(s), z = size(s), a = 1 - age / (1.5 + noise(i) * 0.6), o = (noise(i + 40) - 0.5) * 20 * z; c.globalAlpha = fade * Math.min(1, a * 1.5) * (0.72 + 0.28 * Math.sin(t * 9 + i * 2)); c.fillStyle = ['#bd8427', '#d9a645', '#9fb2b8'][i % 3]; const x = p.x - p.dy * o, y = p.y + p.dx * o + age * 9; if (i % 4 === 0) spark(c, x, y, 5 * Math.max(0.45, z) * a + 1); else { c.beginPath(); c.arc(x, y, (0.7 + noise(i + 9) * 0.95) * Math.max(0.6, z), 0, 7); c.fill() } }
        const st = smooth(0.5, 0.75, t / FLY) * (1 - smooth(FLY + 0.45, FLY + 1.25, t)), burst = Math.exp(-(((t - FLY + 0.05) / 0.16) ** 2)); if (st > 0) { const e = way.at(far), g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, 26 + burst * 12); g.addColorStop(0, 'rgba(240,190,90,.55)'); g.addColorStop(1, 'rgba(240,190,90,0)'); c.globalAlpha = fade * st * (0.6 + burst * 0.4); c.fillStyle = g; c.beginPath(); c.arc(e.x, e.y, 40, 0, 7); c.fill(); c.globalAlpha = fade * st; c.fillStyle = '#c98f2d'; spark(c, e.x, e.y, (9 + Math.sin(t * 5) * 0.9 + burst * 9) * st, 0.17); c.fillStyle = '#fff1c9'; spark(c, e.x, e.y, (4.6 + burst * 5) * st, 0.2) }
        const at = team.map((b) => { const s = now - b * k, p = way.at(clamp(s, 0, far)), z = size(s) * 0.86; return { s, z, ...p, y: p.y + Math.sin(t * 7 + b) * 1.1 * k, w: turn(p.dx), r: Math.atan2(p.dy, Math.abs(p.dx) + 0.25) * 0.72 } })
        const put = (o: (typeof at)[number], f: () => void) => { if (o.s <= 0 || o.s >= far) return; c.save(); if (o.s < 78) { c.beginPath(); c.moveTo(82.5, 24); c.lineTo(82.5, -300); c.lineTo(300, -300); c.lineTo(300, 24); c.clip() } c.globalAlpha = fade * smooth(0, 16, o.s) * (1 - smooth(far - 26, far, o.s)); c.translate(o.x, o.y); c.scale(o.z * o.w, o.z); c.rotate(o.r); f(); c.restore() }
        const spot = (o: (typeof at)[number], x: number, y: number) => { const q = Math.cos(o.r), w = Math.sin(o.r); return [o.x + (x * q - y * w) * o.z * o.w, o.y + (x * w + y * q) * o.z] as const }
        const shadow = (z: number) => { c.shadowColor = 'rgba(48,32,28,.30)'; c.shadowBlur = 7 * d * z; c.shadowOffsetX = 5 * d * z; c.shadowOffsetY = 13 * d * z }
        put(at[3], () => { shadow(at[3].z); cel(c, im.sleigh, 1, 1, 0, 84, 64) })
        for (const i of [2, 1, 0]) { put(at[i], () => { shadow(at[i].z); cel(c, im.deer, 4, 4, (Math.floor(t * 15 + i * 3) % 8) + (i ? 8 : 0), 64, 60) })
          const a = at[i + 1], b = at[i]; if (a.s > 78 && b.s < far) { const [x, y] = spot(a, i === 2 ? 24 : 6, i === 2 ? -4 : -3), [u, v] = spot(b, -1, -3); c.globalAlpha = fade * (1 - smooth(far - 60, far - 20, b.s)); c.strokeStyle = '#a8752c'; c.lineWidth = 0.9 * k + 0.15; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + u) / 2, (y + v) / 2 + 3 * k, u, v); c.stroke() } }
        const n = at[0]; if (n.s > 20 && n.s < far) { const [x, y] = spot(n, 22.6, -11.4), r = 8.5 * n.z + 1.5, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,60,40,${0.7 + 0.2 * Math.sin(t * 11)})`); g.addColorStop(1, 'rgba(255,60,40,0)'); c.globalAlpha = fade * (1 - smooth(far - 30, far, n.s)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() } c.globalAlpha = 1
      },
      step(dt, s, hand, calm) {
        const x = LX + s.u * 262, nose = x + 46, tail = x - 46, inside = clamp((nose - 80) / 20), gone = tail > 104 // the flap is pushed by the letter itself
        lift.to = s.phase === 'held' ? 1 : s.phase === 'going' || s.phase === 'back' ? 0.55 : hand.hover * 0.35; lift.step(dt, 260, 24); rot.to = clamp(s.v * 0.028, -0.07, 0.07) * (1 - inside); rot.step(dt, 240, 15)
        const was = t; if (s.phase === 'done' && !calm) { if (t < -WAIT) t = -WAIT; t = Math.min(t + dt, FLY + 1.4); fade = 1 } else { fade = Math.max(0, fade - dt * 6); if (!fade) t = -9 } if (t > -0.3 && t < 0 && Math.floor(t * 22) !== Math.floor(was * 22)) thud.v += Math.floor(t * 22) % 2 ? 26 : -26 // hooves inside
        const out = fade > 0 && t > -0.04 && lead(t) < 250; this.live = fade > 0 && t > 0 && t < FLY + 1.4
        const push = out ? 1 : gone ? 0 : inside * (1 - 0.25 * smooth(60, 104, tail)); flap.to = push + (s.phase === 'idle' ? hand.hover * 0.1 : 0); flap.step(dt, out ? 520 : gone ? 300 : 420, out ? 24 : gone ? 13 : 30)
        if (flap.x < 0) { if (!shut && flap.v < -1.5) thud.v += 26; flap.x = 0; flap.v = Math.abs(flap.v) * 0.34 } shut = flap.x < 0.02; thud.step(dt, 900, 24)
        mark.to = s.u > 0.36 ? 1 : s.u < 0.3 ? 0 : mark.to; mark.step(dt, 300, 26); glint.to = hand.hover ? 0.5 + clamp(hand.mx / 336, -0.5, 0.5) : s.phase === 'done' ? 1.4 : -0.6; glint.step(dt, 22, 9)
        if (calm) [flap, lift, rot, thud, mark, glint].forEach((k) => k.rest())
        this.q = [x, -lift.x * 1.5, rot.x, lift.x * (1 - inside), clamp(flap.x, 0, 1.05), clamp(mark.x, 0, 1), glint.x, thud.x, hand.mx * hand.hover, s.phase === 'done' && s.u > 0.99 && (t > -0.3 || calm) ? 1 : 0]
        return (s.phase === 'done' && !calm && t < FLY + 1.4) || (fade > 0 && s.phase !== 'done') || ![flap, lift, rot, mark, glint].every((k) => k.still(0.002)) || !thud.still(0.02)
      },
    }
  },
}
