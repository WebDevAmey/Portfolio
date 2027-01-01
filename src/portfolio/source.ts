/** The real source of every published component, read from its own folder, so what you copy is what is running. */
const raw = import.meta.glob<string>(['../{vinyl,calibre,crumple,ink,ember,split,morpho,flight,bloom,till,swipe,brand,room,coffee,share,snooze,components,pages,lib}/**/*.{ts,tsx,css}', '../{App,main}.tsx', '../store.ts', '../styles.css', '!**/*.test.ts', '!../room/shelf/**'], { query: '?raw', import: 'default' })
const start: Record<string, string[]> = { letter: ['../ink/Letter.tsx', '../ink/ink.css'], stay: ['../ink/Stay.tsx', '../ink/ink.css'], quiet: ['../ink/Blind.tsx', '../ink/ink.css'], calendar: ['../App.tsx', '../main.tsx'] }
export const folder = (id: string) => (id === 'calendar' ? 'src' : `src/${start[id] ? 'ink' : id}`)
export type File = { name: string; text: string }
export type Source = { files: File[]; needs: string[]; pictures: string[] }

const join = (from: string, to: string) => { const out = from.split('/').slice(0, -1); for (const p of to.split('/')) if (p === '..' && out.length && out[out.length - 1] !== '..') out.pop(); else if (p !== '.') out.push(p); return out.join('/') }
/** Follows the imports from a component's first file and collects everything it is made of. */
export async function source(id: string): Promise<Source> {
  const first = start[id] ?? [`../${id}/main.tsx`], found = new Map<string, string>(), needs = new Set<string>(), pictures = new Set<string>(); let next = first
  while (next.length) {
    const texts = await Promise.all(next.map((p) => raw[p]())), more = new Set<string>(); next.forEach((p, i) => found.set(p, texts[i]))
    next.forEach((p, i) => {
      for (const [, to] of texts[i].matchAll(/^\s*(?:import|(?:import|export)\b[^'"\n;=]*?\bfrom)\s*['"]([^'"\n]+)['"]/gm)) {
        if (!to.startsWith('.')) { needs.add(to.split('/').slice(0, to.startsWith('@') ? 2 : 1).join('/')); continue }
        const at = join(p, to); if (/\.(webp|png|jpg|svg)$/.test(to)) pictures.add(at.slice(3)); const hit = ['', '.ts', '.tsx'].map((e) => at + e).find((k) => k in raw); if (hit && !found.has(hit)) more.add(hit)
      }
    })
    next = [...more]
  }
  const files = [...found].map(([k, text]) => ({ name: k.slice(3), text })), last = (n: string) => (/(^|\/)main\.tsx$/.test(n) ? 2 : n.endsWith('.css') ? 1 : 0)
  return { files: files.sort((a, b) => last(a.name) - last(b.name)), needs: [...needs].sort(), pictures: [...pictures] }
}
export const prompt = (name: string, text: string, s: Source) => `Add the ${name} component to my React and TypeScript project. ${text}

- Keep the files, names and folders as they are below.
- Install these packages if I don't have them: ${s.needs.join(', ')}.
${s.pictures.length ? `- It also needs these pictures, which I will copy from the repository: ${s.pictures.join(', ')}.\n` : ''}- main.tsx, if there is one, only shows how the component is put on a page. Use it as an example.
- Keep the keyboard support and the reduced motion version.
- When you are done, show me one example of how to use it.

${s.files.map((f) => `// FILE: ${f.name}\n${f.text.trim()}\n`).join('\n')}`

const KEY = /^(?:import|export|from|const|let|var|function|return|if|else|for|while|do|new|type|interface|extends|default|async|await|class|private|public|static|as|of|in|true|false|null|undefined|typeof|void|switch|case|break|continue|try|catch|throw|this|satisfies)$/
/** Splits code into plain, comment, text and keyword parts. */
export function paint(code: string) {
  const out: [string, string][] = []; let at = 0
  for (const m of code.matchAll(/(\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\b([A-Za-z]+)\b/g)) {
    const kind = m[1] ? 'c' : m[2] ? 's' : KEY.test(m[3]) ? 'k' : ''; if (!kind) continue
    if (m.index > at) out.push(['', code.slice(at, m.index)]); out.push([kind, m[0]]); at = m.index + m[0].length
  }
  if (at < code.length) out.push(['', code.slice(at)]); return out
}
