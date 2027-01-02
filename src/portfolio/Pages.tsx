import { useCallback, useEffect, useState } from 'react'
import { Code } from './Code'
import { GetEmail } from './GetEmail'
import { built, email, groups, links, projects, shown, tools, written, type Piece, type Project, type Row } from './content'
import { Quote } from './Quote'
import { go, link, part } from './router'
import { Shelf } from './Shelf'
import { Song } from './Song'
import { Stage } from './Stage'

/** The heading takes focus when a page opens, so screen readers start reading from the right place. */
const Title = ({ children, className }: { children: React.ReactNode; className?: string }) => <h1 tabIndex={-1} className={className}>{children}</h1>
const out = { target: '_blank', rel: 'noreferrer' }

export function Home({ become, rest }: { become: (id: string) => void; rest: () => void }) {
  // Projects with a page of their own open on Work. The rest open their code.
  const it = (id: string, text: string, tone: string) => <a className={tone} {...(projects.some((p) => p.id === id) ? link(`/work#${id}`) : { href: built.find((b) => b.title.toLowerCase() === id)!.href, ...out })} onPointerEnter={(e) => { if (e.pointerType === 'mouse') become(id) }} onPointerLeave={rest} onFocus={() => become(id)} onBlur={rest}>{text}</a>
  return (
    <div className="col home">
      <Title className="hush">Amey Tarmale, developer</Title>
      <div className="sign" aria-hidden="true" />
      <div className="intro">
        <p>I’m Amey, a developer working across interfaces, tools, and AI.</p>
        <p>I built {it('flight-deck', 'Flight Deck', 'orange')}, a drone planner that turns an area on a map into a mission you can fly.</p>
        <p>{it('researchgraph', 'ResearchGraph', 'pink')} is my AI researcher. It reads the web and academic papers, then checks every quote against its source before writing the report.</p>
        <p>To learn how databases survive a crash, I wrote {it('minikv', 'minikv', 'green')}. Three servers keep the same data, and if the one in charge dies, another takes over.</p>
        <p>I also made {it('hoveraui', 'HoveraUI', 'blue')}, a library of 74 React components, each finished down to its motion and keyboard behaviour.</p>
        <p>In between, I rebuild <a {...link('/ui')}>everyday controls</a> to see how good they can feel, and share the code.</p>
        <p className="find">You can find me on <a href={links.x} {...out}>X</a> or email me at <a href={`mailto:${email}`}>{email}</a></p>
      </div>
      <Quote />
      <Song />
    </div>
  )
}

export function Work({ tug }: { tug: () => void }) {
  const [row, setRow] = useState(() => projects.find((p) => p.id === part())?.id ?? '')
  return (
    <div className="col">
      <div className="top"><Title>Work</Title><p>Products and libraries I designed and built.</p></div>
      <ul className="rows">{projects.map((p) => <Project key={p.id} p={p} open={row === p.id} onToggle={() => { setRow(row === p.id ? '' : p.id); tug() }} />)}</ul>
      <section aria-labelledby="hood-h"><h2 id="hood-h" data-stop>Under the hood</h2><List rows={built} more={{ title: 'All repositories', note: 'GitHub', href: `${links.github}?tab=repositories` }} /></section>
    </div>
  )
}

export function Ui() {
  // The picture you press grows into the live version on the next page.
  const lift = useCallback((photo: HTMLElement) => { photo.style.setProperty('view-transition-name', 'piece') }, [])
  return (
    <>
      <div className="col">
        <div className="top"><Title>UI</Title><p>Everyday controls, rebuilt to see how good they can feel. Open one to play with it and take the code. There is more to play with in the <a className="link" {...link('/playground')}>playground</a>.</p></div>
        <div className="string" aria-hidden="true" />
      </div>
      <Shelf onOpen={lift} />
      <div className="col">
        {groups.map((g) => { const list = shown.filter((p) => p.group === g), id = `g-${g.replace(' ', '-').toLowerCase()}`; return list.length > 0 && (
          <section key={g} aria-labelledby={id}>
            <h2 id={id} data-stop>{g}</h2>
            <ul className="rows">{list.map((p) => <li key={p.id}><a className="row" data-stop data-peek={p.id} {...link(`/ui/${p.id}`)}><b>{p.name}</b><small>{p.text}</small></a></li>)}</ul>
          </section>
        ) })}
      </div>
    </>
  )
}

export function One({ piece, onOpen }: { piece: Piece; onOpen: (p: Piece, card: HTMLElement) => void }) {
  const next = shown[(shown.indexOf(piece) + 1) % shown.length]
  useEffect(() => {
    // Left and right move through the set, unless you are using something that needs those keys.
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('[role=tablist], select, pre, input')) return
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) go(`/ui/${shown[(shown.indexOf(piece) + by + shown.length) % shown.length].id}`)
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [piece])
  return (
    <>
      <div className="col"><div className="top"><p className="back"><a {...link('/ui')}>All UI</a></p><Title>{piece.name}</Title><p>{piece.text}</p></div></div>
      <div className="wide"><Stage key={piece.id} piece={piece} onOpen={onOpen} /><Code piece={piece} /></div>
      <div className="col"><ul className="rows next"><li><a className="row" data-stop {...link(`/ui/${next.id}`)}><small>Next</small><b>{next.name}</b></a></li></ul></div>
    </>
  )
}

export function About() {
  return (
    <div className="col">
      <div className="top"><Title>About</Title><p>A developer in Navi Mumbai. I like small details, honest numbers and things that move the way you expect.</p></div>
      <section aria-labelledby="exp-h">
        <h2 id="exp-h" data-stop>Experience</h2>
        <ul className="rows">
          <li className="row still" data-stop><b>Co-founder</b><small>Jan 2026 to present</small><span className="at">Hovera Digital Technologies Private Limited</span></li>
          <li className="row still" data-stop><b>Freelance developer</b><small>2025 to present</small></li>
        </ul>
        <p className="note after">I work with {tools}.</p>
      </section>
      <section aria-labelledby="write-h"><h2 id="write-h" data-stop>Writing</h2><List rows={written} more={{ title: 'All posts', note: 'Medium', href: links.medium }} /></section>
      <section id="end" aria-labelledby="end-h">
        <h2 id="end-h">Contact</h2>
        <ul className="rows">{([['Email', email, `mailto:${email}`], ['X', '@ameytwts', links.x], ['GitHub', 'WebDevAmey', links.github], ['LinkedIn', 'Amey Tarmale', links.linkedin], ['Medium', '@ameytarmale7', links.medium]] as const).map(([n, t, h]) => <li key={n}><a className="row" data-stop href={h} {...(n === 'Email' ? {} : out)}><small>{n}</small><b>{t}</b></a></li>)}</ul>
        <GetEmail />
      </section>
    </div>
  )
}

export const Lost = () => <div className="col"><div className="top"><Title>There is nothing here</Title><p>The address may be old. <a className="link" {...link('/')}>Go to the start</a></p></div><div className="string" aria-hidden="true" /></div>

function Project({ p, open, onToggle }: { p: Project; open: boolean; onToggle: () => void }) {
  return (
    <li id={p.id} data-open={open || undefined}>
      <h2><button className="row" data-stop data-peek={p.id} aria-expanded={open} aria-controls={`${p.id}-more`} onClick={onToggle}><b>{p.name}</b><small>{p.kind}</small></button></h2>
      <div className="fold" id={`${p.id}-more`} inert={!open}><div>
        <a className="shot" href={p.site} {...out} tabIndex={-1}><img src={`/portfolio/${p.image}.webp`} width="1440" height="900" alt={p.alt} loading="lazy" decoding="async" /></a>
        <p>{p.text}</p>
        <p className="go"><a href={p.site} {...out}>Visit {p.name}</a>{p.source && <a href={p.source} {...out}>Read the source</a>}</p>
      </div></div>
    </li>
  )
}
function List({ rows, more }: { rows: Row[]; more: Row }) {
  return <ul className="rows">{[...rows, more].map((r) => <li key={r.title} className={r === more ? 'more' : undefined}><a className="row" data-stop href={r.href} {...out}><b>{r.title}</b><small>{r.note}</small></a></li>)}</ul>
}
