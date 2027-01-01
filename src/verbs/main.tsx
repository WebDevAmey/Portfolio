import '@fontsource-variable/mona-sans/wght.css'
import { createRoot } from 'react-dom/client'
import '../lib/stage.css'
import { Verbs } from './Verbs'
import './verbs.css'
/* Letters are measured one by one, so the typeface has to be here first. */
const ready = Promise.race([document.fonts.load('600 28px "Mona Sans Variable"', 'Followıng'), new Promise((r) => setTimeout(r, 1500))])
void ready.then(() => createRoot(document.getElementById('root')!).render(<Verbs />))
