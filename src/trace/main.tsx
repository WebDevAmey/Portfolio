import '@fontsource-variable/mona-sans/wdth.css'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { Trace } from './Trace'
import './trace.css'
createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><main><Trace /></main></MotionConfig>)
