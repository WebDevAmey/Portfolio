import '@fontsource-variable/mona-sans'
import { createRoot } from 'react-dom/client'
import { VinylToggle } from './VinylToggle'
createRoot(document.getElementById('root')!).render(<main><VinylToggle label="Focus music" onChange={(on) => { document.title = on ? 'Playing' : 'Vinyl toggle' }} /></main>)
