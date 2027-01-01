import '@fontsource-variable/mona-sans/wdth.css'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import './blocks.css'
import { Checkout } from './Checkout'
import { Hours } from './Hours'
import { Plan } from './Plan'
import { Storage } from './Storage'
import { Uptime } from './Uptime'

createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user"><main><h1 className="sr">Blocks</h1><Storage /><Plan /><Checkout /><Uptime /><Hours /></main></MotionConfig>,
)
