import { AnimatePresence, motion, useTransform, type MotionValue } from 'motion/react'
import plate from './letters.webp'
import box from './penfold.webp'

/* A Penfold pillar box, the design of 1866. Retouched from "Victorian Penfold pillar box of 1866" by Steve Knight (kitmasterbloke), CC BY 2.0
   https://www.flickr.com/photos/kitmasterbloke/5937727883 */
export const ready = () => Promise.all([box, plate].map((src) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}) }))

/** The enamel LETTERS plate is hung from its top edge and swings inward as `open` goes to 1. */
export function PostBox({ open, time, glow }: { open: MotionValue<number>; time: string; glow: MotionValue<number> }) {
  const swing = useTransform(open, (v) => v * -74), dark = useTransform(open, (v) => 0.75 * Math.max(0, v)), x = useTransform(glow, (v) => `${v * 100}%`)
  return (
    <div className="pb" aria-hidden="true">
      <img src={box} alt="" draggable={false} />
      <div className="pb-slot"><motion.div style={{ rotateX: swing, transformPerspective: 420, transformOrigin: '50% 0%' }}><img src={plate} alt="" draggable={false} /><motion.i style={{ opacity: dark }} /></motion.div></div>
      <svg className="pb-times" viewBox="0 0 173 183">
        <defs><linearGradient id="pb-enamel" x2="1" y2="1"><stop stopColor="#f7f2e3" /><stop offset="1" stopColor="#d5cbb2" /></linearGradient><linearGradient id="pb-shade" x2="0" y2="1"><stop stopOpacity=".5" /><stop offset="1" stopOpacity="0" /></linearGradient></defs>
        <rect width="173" height="183" fill="url(#pb-enamel)" />
        <g textAnchor="middle" fill="#221b15" fontWeight="600"><text x="86.5" y="33" fontSize="15" letterSpacing="1.6">NEXT</text><text x="86.5" y="52" fontSize="15" letterSpacing="1.6">COLLECTION</text><text x="86.5" y="152" fontSize="12.5" fontWeight="500">Mornings 9.00</text><text x="86.5" y="169" fontSize="12.5" fontWeight="500">Sundays none</text></g>
        <rect x="26" y="66" width="121" height="62" rx="3" fill="#17120f" />
        <AnimatePresence initial={false} mode="wait"><motion.text key={time} x="86.5" y="111" textAnchor="middle" fontSize="40" fontWeight="600" fill="#f7f0dd" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} exit={{ scaleY: 0 }} transition={{ duration: 0.16 }} style={{ transformBox: 'fill-box', transformOrigin: '50% 50%' }}>{time}</motion.text></AnimatePresence>
        <path d="M26 97h121" stroke="#000" strokeWidth="1.6" strokeOpacity=".55" /><rect width="173" height="12" fill="url(#pb-shade)" /><path d="M.75 183V.75H172" fill="none" stroke="#3a0508" strokeWidth="1.5" strokeOpacity=".7" />
      </svg>
      <div className="pb-glow" style={{ maskImage: `url(${box})`, WebkitMaskImage: `url(${box})` }}><motion.i style={{ x }} /></div>
    </div>
  )
}
