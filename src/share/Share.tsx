import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { fly } from './fly'
import { domain, first, HUES, read, resolve, ROLE, search, type Access, type Person, type Piece, type Role } from './people'
import './share.css'

export type ShareProps = {
  title: string
  url: string
  /** Your organisation. Anyone on another domain is treated as outside it. */
  org: { name: string; domain: string }
  directory: Person[]
  access: Access[]
  /** Emails of invited people who have since opened the file. */
  joined?: string[]
  onInvite?: (people: { email: string; role: Role }[]) => Promise<void>
  onChange?: (email: string, role: Role | null) => void
}
export type ShareHandle = { paste: (text: string) => void }

const OUT = [0.23, 1, 0.32, 1] as const
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ---------- small parts ---------- */

function Swap({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className="sh-swap">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={id} className="sh-swap-in"
          initial={{ opacity: 0, transform: 'translateY(6px)', filter: 'blur(4px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)', filter: 'blur(0px)' }}
          exit={{ opacity: 0, transform: 'translateY(-6px)', filter: 'blur(4px)', transition: { duration: 0.12 } }}
          transition={{ duration: 0.22, ease: OUT }}>
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** Animates to the height of whatever is inside it. */
function Auto({ children, className }: { children: ReactNode; className?: string }) {
  const inner = useRef<HTMLDivElement>(null)
  const [h, setH] = useState<number | 'auto'>('auto')
  useLayoutEffect(() => {
    const el = inner.current!, ro = new ResizeObserver(() => setH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <motion.div className={`sh-auto ${className ?? ''}`} initial={false} animate={{ height: h }} transition={calm() ? { duration: 0 } : { type: 'spring', duration: 0.38, bounce: 0 }}>
      <div ref={inner}>{children}</div>
    </motion.div>
  )
}

/** Awake once someone has the file, asleep while their invite is unopened. */
function Avatar({ person, asleep = false, size }: { person: Person; asleep?: boolean; size: number }) {
  const g = useId(), [light, body] = HUES[person.hue]
  const blink = ((person.email.length * 1.7) % 5) + 2
  return (
    <svg className="sh-av" viewBox="0 0 36 36" width={size} height={size} data-asleep={asleep} aria-hidden="true" style={{ '--hue': body } as React.CSSProperties}>
      <defs><radialGradient id={g} cx=".32" cy=".2" r=".95"><stop offset="0" stopColor={light} /><stop offset=".62" stopColor={body} /><stop offset="1" stopColor={body} /></radialGradient></defs>
      <circle cx="18" cy="18" r="18" fill={`url(#${g})`} />
      <g className="sh-gaze"><g className="sh-lids" style={{ animationDelay: `${blink}s` }}>
        <rect x="11.6" y="13.2" width="3.4" height="7.6" rx="1.7" /><rect x="21" y="13.2" width="3.4" height="7.6" rx="1.7" />
      </g></g>
    </svg>
  )
}

const Check = () => <svg className="sh-ic" viewBox="0 0 16 16" aria-hidden="true"><path className="sh-draw" pathLength="1" d="M3.5 8.4 6.6 11.4 12.6 5" /></svg>

function RolePicker({ value, onPick, onRemove, label }: { value: Role; onPick: (r: Role) => void; onRemove?: () => void; label: string }) {
  const btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<null | { x: number; y: number; up: boolean }>(null)
  const items: { key: string; text: string; act: () => void }[] = [
    ...(['edit', 'view'] as Role[]).map((r) => ({ key: r, text: ROLE[r], act: () => onPick(r) })),
    ...(onRemove ? [{ key: 'remove', text: 'Remove', act: onRemove }] : []),
  ]
  const show = () => {
    const r = btn.current!.getBoundingClientRect(), up = r.bottom + 150 > innerHeight
    setAt({ x: r.right, y: up ? r.top - 6 : r.bottom + 6, up })
  }
  const close = (refocus = true) => { setAt(null); if (refocus) btn.current?.focus({ preventScroll: true }) }
  useEffect(() => {
    if (!at) return
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true })
    const away = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(false) }
    const gone = () => close(false)
    document.addEventListener('pointerdown', away); addEventListener('resize', gone); addEventListener('scroll', gone, true)
    return () => { document.removeEventListener('pointerdown', away); removeEventListener('resize', gone); removeEventListener('scroll', gone, true) }
  }, [at])
  const keys = (e: React.KeyboardEvent) => {
    const all = [...menu.current!.querySelectorAll<HTMLElement>('button')], i = all.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') all[(i + 1) % all.length].focus()
    else if (e.key === 'ArrowUp') all[(i - 1 + all.length) % all.length].focus()
    else if (e.key === 'Escape' || e.key === 'Tab') close()
    else return
    e.preventDefault(); e.stopPropagation()
  }
  return (
    <>
      <button ref={btn} type="button" className="sh-role" aria-haspopup="menu" aria-expanded={!!at} aria-label={`${label}: ${ROLE[value]}`} onClick={() => (at ? close() : show())}>
        <Swap id={value}>{ROLE[value]}</Swap>
        <svg className="sh-ic sh-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m5 6.5 3 3 3-3" /></svg>
      </button>
      {createPortal(
        <AnimatePresence>
          {at && (
            <motion.div ref={menu} className="sh-menu" role="menu" aria-label={label} onKeyDown={keys}
              style={{ left: at.x, top: at.y, transformOrigin: at.up ? '100% 100%' : '100% 0%', x: '-100%', y: at.up ? '-100%' : 0 }}
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }} transition={{ duration: 0.16, ease: OUT }}>
              {items.map((it) => (
                <button key={it.key} type="button" role={it.key === 'remove' ? 'menuitem' : 'menuitemradio'} aria-checked={it.key === 'remove' ? undefined : it.key === value} data-remove={it.key === 'remove'}
                  onPointerEnter={(e) => e.currentTarget.focus({ preventScroll: true })} onClick={() => { close(); it.act() }}>
                  {it.text}{it.key === value && <Check />}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </>
  )
}

/* ---------- the dialog ---------- */

export function Share({ title, url, org, directory, access: initial, joined = [], onInvite, onChange, handle }: ShareProps & { handle?: React.RefObject<ShareHandle | null> }) {
  const [access, setAccess] = useState(initial)
  const [chips, setChips] = useState<Person[]>([])
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<Role>('edit')
  const [outside, setOutside] = useState<Role>('view')
  const [armed, setArmed] = useState(false) // backspace selects the last chip before removing it
  const [active, setActive] = useState(0)
  const [reading, setReading] = useState<Piece[] | null>(null)
  const [problem, setProblem] = useState('')
  const [landing, setLanding] = useState<string[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [focus, setFocus] = useState<string | null>(null)

  const root = useRef<HTMLElement>(null), input = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null)
  const timers = useRef(new Map<string, number>())
  const chipsNow = useRef(chips); chipsNow.current = chips
  const accessNow = useRef(access); accessNow.current = access
  const ids = useId()
  useEffect(() => { const t = timers.current; return () => t.forEach((id) => clearTimeout(id)) }, [])

  const isOut = (p: Person) => domain(p.email) !== org.domain
  const has = (p: Person) => access.some((a) => a.person.email === p.email && !removed.includes(p.email))
  const outsiders = chips.filter(isOut)

  /** People we have no colour for yet take one nobody here is using. */
  const tint = (people: Person[]) => {
    const used = new Set([...accessNow.current.map((a) => a.person.hue), ...chipsNow.current.map((c) => c.hue), ...people.filter((p) => directory.includes(p)).map((p) => p.hue)])
    return people.map((p) => {
      if (directory.includes(p) || accessNow.current.some((a) => a.person.email === p.email)) return p
      const free = HUES.findIndex((_, i) => !used.has(i)), hue = used.has(p.hue) && free >= 0 ? free : p.hue
      used.add(hue)
      return { ...p, hue }
    })
  }

  /* results take the place of the list while you type */
  const q = query.trim()
  const matches = search(q, directory).filter((p) => !chips.some((c) => c.email === p.email))
  const typed = resolve(q, directory)
  const results = q ? (typed && !matches.some((m) => m.email === typed.email) && !chips.some((c) => c.email === typed.email) ? [...matches, typed] : matches).slice(0, 4) : []

  const add = (p: Person) => {
    if (has(p)) { setProblem(`${first(p)} already has access`); setQuery(''); return }
    setChips((c) => (c.some((x) => x.email === p.email) ? c : [...c, ...tint([p])]))
    setQuery(''); setActive(0); setArmed(false); setProblem('')
    input.current?.focus({ preventScroll: true })
  }
  const drop = (p: Person) => { setChips((c) => c.filter((x) => x.email !== p.email)); setArmed(false); input.current?.focus({ preventScroll: true }) }

  /* Show what was understood for a beat, then turn it into people. */
  const paste = async (text: string) => {
    const pieces = read(text, directory)
    if (!pieces.length || reading) return
    setQuery(''); setProblem(''); setReading(pieces)
    await wait(calm() ? 0 : 620)
    setReading(null)
    const found = pieces.flatMap((p) => p.person ?? []), missed = pieces.filter((p) => !p.person).map((p) => p.text)
    const fresh = tint(found.filter((p, i) => found.findIndex((x) => x.email === p.email) === i && !accessNow.current.some((a) => a.person.email === p.email)))
    const seen = found.length - fresh.length
    setChips((c) => [...c, ...fresh.filter((p) => !c.some((x) => x.email === p.email))])
    if (missed.length) { setQuery(missed.join(', ')); setProblem(`“${missed[0].slice(0, 24)}” needs an email address`) }
    else if (seen) setProblem(seen === 1 ? 'Skipped 1 person who was already here' : `Skipped ${seen} people who were already here`)
    input.current?.focus({ preventScroll: true })
  }
  useEffect(() => { if (handle) handle.current = { paste } })

  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); setActive((active + 1) % results.length) }
    else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); setActive((active - 1 + results.length) % results.length) }
    else if (e.key === 'Enter' || (e.key === ',' && q)) {
      e.preventDefault()
      if (results[active]) add(results[active])
      else if (q) setProblem(`“${q.slice(0, 24)}” needs an email address`)
      else if (e.key === 'Enter' && chips.length) void send()
    }
    else if (e.key === 'Escape' && query) { e.preventDefault(); setQuery(''); setProblem('') }
    else if (e.key === 'Backspace' && !query && chips.length) { if (armed) drop(chips[chips.length - 1]); else setArmed(true) }
    else if (armed) setArmed(false)
  }

  const send = async () => {
    if (busy || !chipsNow.current.length) return
    // never send while quietly dropping something still in the field
    if (q && !typed) { setProblem(`“${q.slice(0, 24)}” needs an email address`); input.current?.focus({ preventScroll: true }); return }
    const extra = typed && !has(typed) && !chipsNow.current.some((c) => c.email === typed.email) ? tint([typed]) : []
    const people = [...chipsNow.current, ...extra]
    setBusy(true); setProblem(''); setQuery('')
    const invites = people.map((person) => ({ person, role: isOut(person) ? (role === 'view' ? 'view' : outside) : role }))
    try { await onInvite?.(invites.map((i) => ({ email: i.person.email, role: i.role }))) }
    catch { setBusy(false); setProblem('The invites didn’t send. Try again.'); return }

    const start = people.map((p) => {
      const el = root.current?.querySelector<HTMLElement>(`[data-chip="${CSS.escape(p.email)}"] .sh-av`)
      return { p, el, rect: el?.getBoundingClientRect() }
    })
    const emails = people.map((p) => p.email), moves = !calm()
    timers.current.forEach((id, k) => { if (emails.includes(k)) { clearTimeout(id); timers.current.delete(k) } })
    setRemoved((r) => r.filter((x) => !emails.includes(x)))
    setAccess((a) => {
      const rest = a.filter((x) => !emails.includes(x.person.email))
      return [...rest.filter((x) => x.state === 'owner'), ...invites.map((i): Access => ({ ...i, state: 'invited' })), ...rest.filter((x) => x.state !== 'owner')]
    })
    if (moves) setLanding(emails)
    setChips([]); setArmed(false); setBusy(false); setOutside('view')
    list.current?.scrollTo({ top: 0 })
    if (moves) start.forEach(({ p, el, rect }, i) => {
      const land = () => setLanding((l) => l.filter((x) => x !== p.email))
      if (!el || !rect) { land(); return }
      fly(el, rect, () => root.current?.querySelector(`[data-row="${CSS.escape(p.email)}"] .sh-av`) ?? null, i * 55, land)
    })
  }

  const change = (email: string, r: Role) => { setAccess((a) => a.map((x) => (x.person.email === email ? { ...x, role: r } : x))); onChange?.(email, r) }
  const remove = (email: string) => {
    setRemoved((r) => [...r, email])
    timers.current.set(email, window.setTimeout(() => {
      timers.current.delete(email)
      setAccess((a) => a.filter((x) => x.person.email !== email)); setRemoved((r) => r.filter((x) => x !== email))
      onChange?.(email, null)
    }, 4000))
  }
  const undo = (email: string) => { clearTimeout(timers.current.get(email)); timers.current.delete(email); setRemoved((r) => r.filter((x) => x !== email)) }

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600) }
    catch { setProblem(`Copying is blocked here. The link is ${url}`) }
  }

  /* Eyes follow the pointer, or the text while you type. */
  const look = (x: number, y: number) => {
    if (calm()) return
    root.current?.querySelectorAll<SVGElement>('.sh-av').forEach((el) => {
      const r = el.getBoundingClientRect(), dx = x - r.x - r.width / 2, dy = y - r.y - r.height / 2, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 90) * 3.6
      el.querySelector<SVGElement>('.sh-gaze')!.style.transform = `translate(${(dx / d) * k}px,${(dy / d) * k}px)`
    })
  }
  const frame = useRef(0)
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const { clientX, clientY } = e
    cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => look(clientX, clientY))
  }
  useEffect(() => {
    if (!query) return
    const r = input.current!.getBoundingClientRect()
    look(r.x + Math.min(r.width, query.length * 7.5), r.y + r.height / 2)
  }, [query])

  const live = access.filter((a) => !removed.includes(a.person.email) && !landing.includes(a.person.email))
  const awake = (a: Access) => a.state !== 'invited' || joined.includes(a.person.email)
  const stack = live.slice(0, 5)
  const n = chips.length
  const action = copied ? 'Copied' : busy ? 'Sending' : n ? `Send ${n} ${n === 1 ? 'invite' : 'invites'}` : 'Copy link'

  return (
    <section ref={root} className="sh" aria-label={`Share ${title}`} onPointerMove={onMove}>
      <header className="sh-top">
        <h2>{title}</h2>
        <div className="sh-stack" data-dim={!!focus} aria-label={`${live.length} ${live.length === 1 ? 'person has' : 'people have'} access`} role="img">
          <AnimatePresence initial={false} mode="popLayout">
            {stack.map((a) => (
              <motion.span key={a.person.email} layout={calm() ? false : 'position'} data-on={focus === a.person.email}
                initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.14 } }} transition={{ type: 'spring', duration: 0.42, bounce: 0.28 }}>
                <i><Avatar person={a.person} asleep={!awake(a)} size={26} /></i>
              </motion.span>
            ))}
            {live.length > 5 && <motion.span key="more" layout="position" className="sh-more" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Swap id={`${live.length}`}>+{live.length - 5}</Swap></motion.span>}
          </AnimatePresence>
        </div>
      </header>

      <div className="sh-field" data-reading={!!reading} onPointerDown={(e) => { if (e.target === e.currentTarget || (e.target as Element).classList.contains('sh-chips')) { e.preventDefault(); input.current?.focus() } }}>
        <Auto>
          {reading ? (
            <p className="sh-reading" aria-hidden="true">
              {reading.map((p, i) => <span key={i}><mark data-kind={!p.person ? 'none' : isOut(p.person) ? 'out' : 'in'} style={{ animationDelay: `${60 + i * 55}ms` }}>{p.text}</mark>{i < reading.length - 1 && ', '}</span>)}
            </p>
          ) : (
            <div className="sh-chips">
              <AnimatePresence initial={false} mode="popLayout">
                {chips.map((p, i) => (
                  <motion.span key={p.email} layout={calm() ? false : 'position'} className="sh-chip" data-chip={p.email} data-out={isOut(p)} data-armed={armed && i === n - 1} title={p.email}
                    initial={{ opacity: 0, scale: 0.9, filter: 'blur(4px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
                    transition={{ type: 'spring', duration: 0.34, bounce: 0.18, delay: Math.min(i, 5) * 0.03 }}>
                    <Avatar person={p} size={22} />{first(p)}
                    <button type="button" aria-label={`Take ${p.name} off the list`} onClick={() => drop(p)}><svg className="sh-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="m5 5 6 6M11 5l-6 6" /></svg></button>
                  </motion.span>
                ))}
              </AnimatePresence>
              <label className="sh-sr" htmlFor={`${ids}q`}>Add people by name or email</label>
              <input ref={input} id={`${ids}q`} value={query} placeholder={n ? 'Add more' : 'Add by name or email'} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy}
                role="combobox" aria-expanded={!!results.length} aria-controls={`${ids}r`} aria-activedescendant={results[active] ? `${ids}r${active}` : undefined} aria-describedby={`${ids}p`}
                onChange={(e) => { setQuery(e.target.value); setActive(0); setProblem(''); setArmed(false) }} onKeyDown={keys}
                onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/[,;\n\t]|@/.test(t)) { e.preventDefault(); void paste(t) } }} onBlur={() => setArmed(false)} />
            </div>
          )}
        </Auto>
        {!reading && <RolePicker value={role} onPick={setRole} label="Access for new people" />}
      </div>

      <Auto>
        <p className="sh-problem" id={`${ids}p`} role="status" hidden={!problem}>{problem}</p>
        {outsiders.length > 0 && role === 'edit' && (
          <div className="sh-out">
            <span>{outsiders.length === 1 ? first(outsiders[0]) : `${outsiders.length} people`} {outsiders.length === 1 ? 'is' : 'are'} outside {org.name}</span>
            <div className="sh-seg" role="radiogroup" aria-label={`Access for people outside ${org.name}`} data-at={outside}>
              {(['view', 'edit'] as Role[]).map((r) => <label key={r}><input type="radio" name={`${ids}o`} checked={outside === r} onChange={() => setOutside(r)} />{ROLE[r]}</label>)}
            </div>
          </div>
        )}
      </Auto>

      <Auto className="sh-list-wrap">
        {q && !reading && (results.length || !problem) ? (
          <ul className="sh-results" role="listbox" id={`${ids}r`} aria-label="Matches">
            {results.map((p, i) => (
              <li key={p.email} role="option" id={`${ids}r${i}`} aria-selected={i === active} aria-disabled={has(p)} onPointerMove={(e) => { if (e.movementX || e.movementY) setActive(i) /* not when the list merely appears under a resting cursor */ }} onPointerDown={(e) => e.preventDefault()} onClick={() => add(p)}>
                <Avatar person={p} size={32} />
                <span className="sh-who"><b>{p.name}</b><small>{p.email}</small></span>
                <span className="sh-tag">{has(p) ? 'Has access' : isOut(p) ? `Outside ${org.name}` : ''}</span>
              </li>
            ))}
            {!results.length && <li className="sh-none">No one called “{q.slice(0, 24)}”. Type a full email to invite them.</li>}
          </ul>
        ) : (
          <motion.ul layoutScroll className="sh-list" ref={list} onPointerLeave={() => setFocus(null)}>
            <AnimatePresence initial={false} mode="popLayout">
              {access.map((a) => {
                const { email, name } = a.person, off = removed.includes(email), wake = awake(a), air = landing.includes(email)
                return (
                  <motion.li key={email} layout={calm() ? false : 'position'} exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={calm() ? { duration: 0 } : { type: 'spring', duration: 0.38, bounce: 0 }}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setFocus(off ? null : email)} onFocus={() => setFocus(email)} onBlur={() => setFocus(null)}>
                    <div className="sh-row" data-row={email} data-off={off} data-air={air}>
                      <span className="sh-face"><Avatar person={a.person} asleep={!wake || off} size={32} /></span>
                      <span className="sh-who">
                        <b>{name}</b>
                        <small><Swap id={off ? 'off' : a.state === 'invited' ? (wake ? 'joined' : 'invited') : 'mail'}>{off ? 'Access removed' : a.state === 'invited' ? (wake ? 'Opened just now' : 'Invite sent') : email}</Swap></small>
                      </span>
                      {a.state === 'owner' ? <span className="sh-tag">Owner</span>
                        : off ? <button type="button" className="sh-undo" onClick={() => undo(email)}>Undo</button>
                        : <RolePicker value={a.role} onPick={(r) => change(email, r)} onRemove={() => remove(email)} label={`Access for ${name}`} />}
                    </div>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </Auto>

      <footer className="sh-foot">
        <label className="sh-link">
          <svg className="sh-lock" viewBox="0 0 20 20" data-open={open} aria-hidden="true"><path className="sh-shackle" d="M6.8 8.8V6.6a3.2 3.2 0 0 1 6.4 0v6" /><rect x="4.4" y="9" width="11.2" height="7.6" rx="2.4" /></svg>
          <span><Swap id={String(open)}>{open ? 'Anyone with the link can view' : 'Only invited people can open it'}</Swap></span>
          <input type="checkbox" role="switch" checked={open} onChange={(e) => setOpen(e.target.checked)} aria-label="Let anyone with the link view" /><i />
        </label>
        <button type="button" className="sh-main" disabled={busy} data-busy={busy} onClick={() => (n ? void send() : void copy())}>
          <Swap id={action}>{copied && <Check />}{action}</Swap>
        </button>
      </footer>
    </section>
  )
}
