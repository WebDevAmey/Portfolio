import '@fontsource-variable/mona-sans'
import { createRoot } from 'react-dom/client'
import { SlideButton } from './SlideButton'
import { frost } from './scenes/frost'
import { gift } from './scenes/gift'
import { post } from './scenes/post'
import { stitch } from './scenes/stitch'
import './page.css'
createRoot(document.getElementById('root')!).render(<main>{[gift, post, frost, stitch].map((k) => <SlideButton key={k.id} kind={k} />)}</main>)
