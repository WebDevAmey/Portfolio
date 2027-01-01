import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { folder, paint, prompt, source, type Source } from './source'
import { links, type Piece } from './content'
import { Copy } from './Copy'

const tabs = ['Files', 'Ask your AI'] as const
/** The real source of a component. Read it file by file, or copy one prompt that carries all of it. */
export function Code({ piece }: { piece: Piece }) {
  const [src, setSrc] = useState<Source | null>(null), [failed, setFailed] = useState(false), [tab, setTab] = useState(0), [file, setFile] = useState(0), bar = useRef<HTMLDivElement>(null)
  useEffect(() => { let on = true; setSrc(null); setFile(0); setFailed(false); source(piece.id).then((s) => { if (on) setSrc(s) }, () => { if (on) setFailed(true) }); return () => { on = false } }, [piece.id])
  // The pill slides to the tab you pick. Its first position is set without moving.
  useLayoutEffect(() => {
    const el = bar.current!, set = () => { const b = el.querySelector<HTMLElement>('[aria-selected=true]')!; el.style.setProperty('--x', `${b.offsetLeft}px`); el.style.setProperty('--w', `${b.offsetWidth}px`) }
    set(); const ro = new ResizeObserver(set); ro.observe(el); const f = requestAnimationFrame(() => { el.dataset.ready = '' }); return () => { ro.disconnect(); cancelAnimationFrame(f) }
  }, [tab])
  const f = src?.files[file], parts = useMemo(() => (f ? paint(f.text.trimEnd()) : []), [f]), ask = useMemo(() => (src ? prompt(piece.name, piece.text, src) : ''), [src, piece])
  const keys = (e: React.KeyboardEvent) => { const to = { ArrowRight: 1 - tab, ArrowLeft: 1 - tab, Home: 0, End: 1 }[e.key]; if (to === undefined) return; e.preventDefault(); setTab(to); (e.currentTarget.children[to] as HTMLElement).focus() }
  const repo = `${links.github}/Portfolio/tree/main/${folder(piece.id)}`
  return (
    <section className="code" aria-labelledby="code-h">
      <div className="bar">
        <h2 id="code-h" data-stop>Get the code</h2>
        <div className="tabs" role="tablist" aria-labelledby="code-h" ref={bar} onKeyDown={keys}>{tabs.map((t, i) => <button key={t} role="tab" id={`tab-${i}`} aria-selected={tab === i} aria-controls="code-panel" tabIndex={tab === i ? 0 : -1} onClick={() => setTab(i)}>{t}</button>)}</div>
      </div>
      <div className="panel" role="tabpanel" id="code-panel" aria-labelledby={`tab-${tab}`} aria-busy={!src && !failed}>
        {failed ? <p className="none">The code did not load. <a href={repo} target="_blank" rel="noreferrer">Read it on GitHub</a></p> : !src || !f ? <p className="none">Loading the files…</p> : tab === 0 ? (
          <div className="files">
            <ul>{src.files.map((x, i) => <li key={x.name}><button aria-current={i === file || undefined} onClick={() => setFile(i)}>{x.name}</button></li>)}</ul>
            <select aria-label="File" value={file} onChange={(e) => setFile(+e.target.value)}>{src.files.map((x, i) => <option key={x.name} value={i}>{x.name}</option>)}</select>
            <p className="name" aria-hidden="true">{f.name.split('/').pop()}</p><Copy key={f.name} text={f.text} label="Copy file" />
            <pre key={`${f.name}!`} tabIndex={0} role="region" aria-label={f.name}><code>{parts.map(([k, t], i) => (k ? <span key={i} className={k}>{t}</span> : t))}</code></pre>
          </div>
        ) : (
          <div className="files ask">
            <p>One prompt with all {src.files.length} files inside. Paste it into Claude Code, Cursor or any coding assistant.</p>
            <Copy text={ask} label="Copy prompt" />
            <pre tabIndex={0} role="region" aria-label="Prompt"><code>{ask.slice(0, ask.indexOf('// FILE:'))}{src.files.map((x) => `// FILE: ${x.name}\n`)}</code></pre>
          </div>
        )}
      </div>
      <p className="note">{src && <>It uses {src.needs.filter((n) => !n.startsWith('react') || n === 'react').join(', ').replace(/, ([^,]*)$/, ' and $1')}. {src.pictures.length > 0 && <>Copy its {src.pictures.length} pictures from GitHub too. </>}</>}<a className="link" href={repo} target="_blank" rel="noreferrer">See it on GitHub</a></p>
    </section>
  )
}
