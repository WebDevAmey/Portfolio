// Development only: `sheet([[progress, ms], ...])` lays moments of the current loader side by side, so a transition can be looked at frame by frame.
import type { Loader } from './loader'
export function sheet(l: Loader, list: [number, number][], cols = 3, w = 400, crop: number[] = [0, 0, 1, 1]) {
  l.hold(true); const c = l.stage.canvas, [x, y, a, b] = crop, h = Math.round((w * c.height * b) / (c.width * a)), C = document.createElement('canvas'), g = C.getContext('2d')!
  C.width = cols * w; C.height = Math.ceil(list.length / cols) * h; g.fillStyle = getComputedStyle(document.documentElement).backgroundColor; g.fillRect(0, 0, C.width, C.height); g.imageSmoothingQuality = 'high'
  list.forEach(([v, ms], i) => { l.set(v); for (let t = 0; t < ms; t += 8) l.scene.step(0.008, v); l.step(0.01); g.drawImage(c, x * c.width, y * c.height, a * c.width, b * c.height, (i % cols) * w, Math.floor(i / cols) * h, w, h) })
  document.getElementById('sheet')?.remove(); C.id = 'sheet'; C.style.cssText = `position:fixed;left:0;top:0;z-index:99;width:${cols * w}px`; document.body.append(C)
}
