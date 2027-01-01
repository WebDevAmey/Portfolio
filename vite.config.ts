import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
/** index.html is the portfolio. Every other page is one component, shown on the UI page and in the playground. */
const pages = ['index', 'quest', 'morpho', 'crumple', 'touch', 'swish', 'dawdle', 'hearth', 'rollout', 'context', 'flight', 'zip', 'verbs', 'act', 'slide', 'vinyl', 'sequin', 'brim', 'ink', 'orbs', 'ember', 'dawn', 'relief', 'dew', 'glance', 'blocks', 'money', 'ward', 'knack', 'till', 'coffee', 'room', 'lend', 'attached', 'dutch', 'chime', 'share', 'snooze', 'trace', 'payload']
export default defineConfig({
  define: { 'import.meta.env.VITE_QUEST': '"quest.html"' },
  plugins: [react()],
  build: { rollupOptions: { input: Object.fromEntries(pages.map((p) => [p, `${p}.html`])) } },
})
