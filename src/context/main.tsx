import '@fontsource-variable/mona-sans/wdth.css'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { ContextWindow } from './ContextWindow'
import './context.css'
void document.fonts.load('440 16px "Mona Sans Variable"').finally(() => createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><ContextWindow /></MotionConfig>))
