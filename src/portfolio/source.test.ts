import { expect, it } from 'vitest'
import { pieces } from './pieces'
import { source } from './source'
it('gives every component all of its own files', async () => {
  for (const p of pieces) {
    const { files, needs } = await source(p), names = new Set(files.map((f) => f.name)), missing: string[] = []
    expect(files.length, p.id).toBeGreaterThan(1); expect(needs.length, p.id).toBeLessThan(9)
    for (const f of files) for (const [, to] of f.text.matchAll(/^\s*(?:import|(?:import|export)\b[^'"\n;=]*?\bfrom)\s*['"](\.[^'"\n]+)['"]/gm)) {
      const at = new URL(to, `http://x/${f.name}`).pathname.slice(1); if (!/\.(webp|png|jpg|svg)$/.test(at) && !['', '.ts', '.tsx', '/index.ts'].some((e) => names.has(at + e))) missing.push(`${f.name} needs ${at}`)
    }
    expect(missing, p.id).toEqual([])
  }
}, 30000)
