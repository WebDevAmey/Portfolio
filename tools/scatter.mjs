// Saves where every component sits in the playground: npm run scatter
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'
const v = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
const { pieces } = await v.ssrLoadModule('/src/portfolio/pieces.ts'), { scatter } = await v.ssrLoadModule('/src/portfolio/scatter.ts')
writeFileSync('src/portfolio/spots.json', JSON.stringify(scatter(pieces)) + '\n'); await v.close()
