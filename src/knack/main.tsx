import { createRoot } from 'react-dom/client'
import '../lib/stage.css'
import { Knack } from './Knack'
import './knack.css'
void document.fonts.ready.then(() => createRoot(document.getElementById('root')!).render(<Knack />))
