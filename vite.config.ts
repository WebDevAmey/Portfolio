import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
/** index.html is the portfolio. Every other page is one Quest component, and lab.html shows them all on one canvas. */
const pages = ['index', 'quest', 'lab', 'vinyl', 'calibre', 'crumple', 'ink', 'ember', 'split', 'morpho', 'flight', 'bloom', 'till', 'swipe', 'brand', 'room', 'coffee', 'share', 'snooze']
export default defineConfig({
  define: { 'import.meta.env.VITE_QUEST': '"quest.html"' },
  plugins: [react()],
  build: { rollupOptions: { input: Object.fromEntries(pages.map((p) => [p, `${p}.html`])) } },
})
