import '@fontsource-variable/mona-sans/wdth.css'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { Split } from './Split'
import './split.css'
createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><Split /></MotionConfig>)
