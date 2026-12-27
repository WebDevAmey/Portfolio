import { pieces as wall, type Piece as Tile } from '../lab/pieces'

export type Project = { id: string; name: string; kind: string; text: string; image: string; alt: string; site: string; source?: string }
export const projects: Project[] = [
  { id: 'hoveraui', name: 'HoveraUI', kind: 'Component library', image: 'hoveraui', alt: 'The HoveraUI component gallery', site: 'https://hovera-ui.vercel.app', source: 'https://github.com/WebDevAmey/HoveraUI', text: 'A library of 66 React components, each finished down to its motion and keyboard behaviour. You copy the source, so it is yours to change.' },
  { id: 'flight-deck', name: 'Flight Deck', kind: 'Drone mission planner', image: 'flight', alt: 'The Flight Deck landing page with a survey route on a contour map', site: 'https://mission-planner-eight.vercel.app', source: 'https://github.com/WebDevAmey/mission-planner', text: 'Draw an area on a map and get a drone mission you can fly. It plans the survey lanes, checks terrain and no-fly zones, and exports to Mission Planner and QGroundControl.' },
  { id: 'textlab', name: 'Textlab', kind: 'Text effects', image: 'textlab', alt: 'The Textlab homepage, with the headline Type that moves', site: 'https://typeforge-ten.vercel.app', source: 'https://github.com/WebDevAmey/textdesigns', text: 'Seventy text effects for React. Every one has a live preview, installs as source with one command, and comes with a calm version for people who prefer less motion.' },
  { id: 'glazed', name: 'Glazed Icons', kind: 'Icon set', image: 'glazed', alt: 'The Glazed Icons homepage with glossy app icons', site: 'https://glazed-icons.vercel.app', source: 'https://github.com/WebDevAmey/Glazed-Icons', text: '2,083 glossy icons in 19 colours, for feature grids, launchers and empty states. Copy them as SVG, React or Tailwind. Free to use, even in paid work.' },
  { id: 'ovrt', name: 'Ovrt', kind: 'Shopify assistant', image: 'ovrt', alt: 'The Ovrt landing page', site: 'https://ovrt.in', text: 'One AI that knows your Shopify store. It puts a number on abandoned checkouts, failed payments and refunds, and answers customers by email and WhatsApp.' },
]

/** Everything on the Quest wall, plus two that live on their own pages. */
export type Piece = Omit<Tile, 'x' | 'y' | 'tint'> & { text: string; image: string }
const about: Record<string, string> = {
  calendar: 'A calendar for planning your week, your team and your time off.', vinyl: 'Turn music on by moving the record across.', calibre: 'Set an alarm by turning the crown, or just type it.',
  crumple: 'Hold the button and watch where it goes.', letter: 'Fold it, seal it and post it.', ember: 'A progress bar made of light. Stay for 100%.', stay: 'Book a room by dragging from arrival to departure.', quiet: 'Pull the blind to choose who can reach you.',
  bloom: 'A focus timer. Every petal is five minutes.', till: 'Pay by card and tear off the receipt.', swipe: 'Six buttons, each with a gesture of its own.', brand: 'Six buttons made of the things they are about.', room: 'A storage cleaner where every dot is 400 MB.', coffee: 'Build a coffee and watch the cup fill.', share: 'Paste a list, choose access, send.', snooze: 'Drag a face to put its message to sleep.',
}
const extra: Piece[] = [
  { id: 'split', name: 'Split', text: 'Share a bill by snapping a chocolate bar.', page: 'split.html', image: '/portfolio/split.webp', w: 760, h: 900 },
  { id: 'morpho', name: 'Morpho', text: 'A soft button that breaks into butterflies.', page: 'morpho.html', image: '/portfolio/morpho.webp', w: 900, h: 700 },
]
const all: Record<string, Piece> = Object.fromEntries([...wall.map(({ id, name, page, css, w, h }) => ({ id, name, page, css, w, h, text: about[id] ?? '', image: `/lab/${id}.webp` })), ...extra].map((p) => [p.id, p]))
export const shelf = [['calibre', 'calendar', 'vinyl', 'letter', 'till', 'morpho', 'crumple', 'room', 'bloom'], ['ember', 'coffee', 'share', 'split', 'swipe', 'stay', 'brand', 'quiet', 'snooze']].map((r) => r.map((id) => all[id]))
export const playground: Piece = { id: 'lab', name: 'Quest playground', text: 'Every piece, live on one endless canvas.', page: 'lab.html', image: '/lab/calendar.webp', w: 9999, h: 9999 }

export type Row = { title: string; note: string; href: string }
const gh = 'https://github.com/WebDevAmey/', md = 'https://medium.com/@ameytarmale7/'
export const built: Row[] = [
  { title: 'minikv', note: 'Raft key-value store', href: `${gh}minikv` },
  { title: 'Gatekeep', note: 'Rate limiter, 16,000 req/s', href: `${gh}Gatekeep` },
  { title: 'minisearch', note: 'Full-text search engine', href: `${gh}minisearch` },
  { title: 'Personal OS', note: 'AI day planner', href: `${gh}Personal-OS` },
  { title: 'ResearchGraph', note: 'Research agent with citations', href: `${gh}ResearchGraph` },
]
export const written: Row[] = [
  { title: 'The silent margin leaks', note: 'June 2026', href: `${md}the-silent-margin-leaks-how-to-isolate-and-fix-sudden-revenue-drops-on-shopify-861ebaab2fc7` },
  { title: 'Beyond simple chatbots', note: 'June 2026', href: `${md}beyond-simple-chatbots-deploying-a-context-aware-ai-customer-support-agent-guided-by-store-rules-7f2253233d7f` },
  { title: 'The machines that prove they are not lying', note: 'April 2026', href: `${md}the-machines-that-prove-they-are-not-lying-an-introduction-to-zero-knowledge-virtual-machines-8ab8c404aef5` },
  { title: 'Why we keep going', note: 'November 2025', href: `${md}why-we-keep-going-f468e037eb66` },
]
export const tools = 'TypeScript, React, Next.js, Tailwind, Motion, Node, Express, Python, LangGraph, MongoDB, PostgreSQL, Prisma and Redis'
/** Apple's own preview clip, played from Apple, with a link to the whole song beside it. */
export const song = {
  title: 'High on Life', by: 'Martin Garrix, feat. Bonn', href: 'https://music.apple.com/us/album/high-on-life-feat-bonn/1416740613?i=1416740913',
  clip: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/80/1d/43/801d43b5-119c-ec82-4870-ca0d4790fdd0/mzaf_13326355349152042468.plus.aac.p.m4a',
  art: 'https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/58/a2/33/58a23353-b253-405c-b930-d5f3e6b87476/886447232422.jpg/160x160bb.jpg',
}
export const email = 'ameytarmale7@gmail.com'
export const links = { x: 'https://x.com/ameytwts', github: 'https://github.com/WebDevAmey', linkedin: 'https://www.linkedin.com/in/amey-tarmale-64b499241', medium: 'https://medium.com/@ameytarmale7' }

export const silks = { garnet: [158, 18, 52], sapphire: [27, 63, 184], emerald: [8, 104, 74], tangerine: [201, 66, 6] } as const
export type SilkName = keyof typeof silks
