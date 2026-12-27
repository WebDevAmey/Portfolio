/** Paints one blue morpho, seen from above. Units: wingspan runs from -1 to 1, y down. */
export const HALF_W = 1.06, HALF_H = 0.8
const PX = 720
const fore = 'M.03 -.13C.2 -.4 .58 -.7 .93 -.72C1.01 -.72 1.02 -.65 .98 -.57C.91 -.42 .86 -.27 .83 -.12C.81 -.01 .75 .06 .64 .07C.42 .08 .2 .06 .03 .05Z'
const hind = 'M.03 -.02C.24 .02 .5 .03 .66 .06C.77 .13 .8 .25 .75 .34C.74 .4 .7 .43 .68 .48C.65 .55 .59 .56 .55 .61C.5 .67 .44 .66 .39 .69C.33 .71 .29 .67 .26 .61C.18 .47 .08 .32 .03 .2Z'
const veinsF = 'M.05 -.1C.28 -.31 .52 -.46 .9 -.66M.05 -.05C.22 -.12 .38 -.16 .5 -.2M.44 -.4C.5 -.35 .52 -.27 .5 -.2M.46 -.385C.6 -.46 .75 -.53 .93 -.55M.505 -.33C.65 -.38 .78 -.41 .9 -.42M.515 -.27C.65 -.29 .76 -.29 .87 -.28M.5 -.2C.62 -.19 .74 -.17 .84 -.14M.38 -.16C.52 -.12 .66 -.06 .8 -.01M.05 -.01C.28 -.01 .5 .01 .66 .06'
const veinsH = 'M.05 .02C.3 .06 .55 .09 .78 .16M.05 .05C.2 .1 .32 .14 .42 .17M.42 .17C.45 .22 .43 .28 .38 .31M.05 .08C.16 .16 .28 .25 .38 .31M.42 .17C.55 .19 .67 .22 .79 .27M.44 .22C.55 .27 .65 .33 .73 .4M.42 .27C.51 .34 .59 .43 .64 .52M.38 .31C.44 .4 .49 .5 .51 .63M.27 .24C.33 .38 .37 .52 .39 .68'
/** Only the outer margins are dark, so the two wings read as one sheet of blue. */
const edgeF = 'M.2 -.36C.4 -.58 .7 -.71 .93 -.72C1.01 -.72 1.02 -.65 .98 -.57C.91 -.42 .86 -.27 .83 -.12C.81 -.01 .75 .06 .64 .07'
const edgeH = 'M.66 .06C.77 .13 .8 .25 .75 .34C.74 .4 .7 .43 .68 .48C.65 .55 .59 .56 .55 .61C.5 .67 .44 .66 .39 .69C.33 .71 .29 .67 .26 .61'
export function paint() {
  const k = document.createElement('canvas'); k.width = Math.round(HALF_W * 2 * PX); k.height = Math.round(HALF_H * 2 * PX)
  const c = k.getContext('2d')!
  const half = (flip: number) => {
    c.setTransform(PX * flip, 0, 0, PX, k.width / 2, k.height / 2)
    for (const [shape, veins, spots] of [
      [hind, veinsH, [[.74, .22], [.72, .33], [.665, .43], [.575, .53], [.48, .6], [.37, .64]]],
      [fore, veinsF, [[.93, -.6], [.895, -.49], [.85, -.36], [.815, -.23], [.785, -.1]]],
    ] as [string, string, number[][]][]) {
      const p = new Path2D(shape); c.save(); c.clip(p)
      const g = c.createRadialGradient(0.02, 0, 0.02, 0.1, 0, 1.02)
      g.addColorStop(0, '#0b2487'); g.addColorStop(0.14, '#1344d6'); g.addColorStop(0.36, '#1c7dfa'); g.addColorStop(0.56, '#3fb8ff'); g.addColorStop(0.76, '#1f6df2'); g.addColorStop(1, '#0b1f7a')
      c.fillStyle = g; c.fillRect(-0.1, -1, 1.2, 2)
      // silk: fine rays running out from the body
      for (let i = 0; i < 420; i++) { const a = -1.15 + (i / 420) * 2.6, s = Math.sin(i * 12.9898) * 43758.5453, n = s - Math.floor(s); c.strokeStyle = n > 0.5 ? `rgba(170,225,255,${(n - 0.5) * 0.24})` : `rgba(4,14,80,${n * 0.26})`; c.lineWidth = 0.003; c.beginPath(); c.moveTo(Math.cos(a) * 0.1, Math.sin(a) * 0.1); c.lineTo(Math.cos(a) * 1.3, Math.sin(a) * 1.3); c.stroke() }
      c.lineCap = c.lineJoin = 'round'
      c.strokeStyle = 'rgba(5,12,52,.62)'; c.lineWidth = 0.0085; c.stroke(new Path2D(veins))
      const edge = new Path2D(shape === fore ? edgeF : edgeH)
      c.filter = `blur(${PX * 0.02}px)`; c.strokeStyle = '#050a24'; c.lineWidth = 0.13; c.stroke(edge); c.lineWidth = 0.03; c.stroke(p); c.filter = 'none'
      c.lineWidth = 0.085; c.stroke(edge); c.lineWidth = 0.018; c.stroke(p)
      if (shape === fore) { c.filter = `blur(${PX * 0.02}px)`; c.fillStyle = '#050a24'; c.beginPath(); c.moveTo(.6, -.72); c.quadraticCurveTo(.84, -.5, .86, -.2); c.lineTo(1.1, -.2); c.lineTo(1.1, -.9); c.fill(); c.filter = 'none' }
      c.fillStyle = '#eef6ff'; for (const [x, y] of spots) { c.beginPath(); c.ellipse(x, y, 0.0135, 0.0095, 0.5, 0, 7); c.fill() }
      c.restore()
    }
    c.strokeStyle = '#0a0d1c'; c.lineCap = 'round'; c.lineWidth = 0.011; c.beginPath(); c.moveTo(.012, -.2); c.quadraticCurveTo(.05, -.36, .17, -.47); c.stroke()
    c.fillStyle = '#0a0d1c'; c.beginPath(); c.ellipse(.178, -.477, .021, .012, -.72, 0, 7); c.fill()
  }
  half(1); half(-1)
  c.setTransform(PX, 0, 0, PX, k.width / 2, k.height / 2)
  const b = c.createLinearGradient(-.05, 0, .05, 0); b.addColorStop(0, '#060814'); b.addColorStop(.4, '#36406a'); b.addColorStop(1, '#05060f'); c.fillStyle = b
  for (const [y, rx, ry] of [[.17, .032, .2], [-.05, .046, .115], [-.185, .034, .038]]) { c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, 7); c.fill() }
  c.strokeStyle = 'rgba(4,6,16,.55)'; c.lineWidth = .006; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(0, .1 + i * .043, .03, .008, 0, 0, Math.PI); c.stroke() }
  const px = c.getImageData(0, 0, k.width, k.height).data
  /** Is there wing at this point? */
  const solid = (x: number, y: number) => { const i = Math.round(x * PX + k.width / 2), j = Math.round(y * PX + k.height / 2); return i >= 0 && j >= 0 && i < k.width && j < k.height && px[(j * k.width + i) * 4 + 3] > 40 }
  return { image: k, solid }
}
