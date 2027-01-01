export type Group = 'Buttons' | 'Toggles' | 'Loaders' | 'Widgets' | 'Small apps'
/** `page` is the component's own page, drawn `w` by `h`. `css` is added to the preview only. `dir` and `from` say where its code starts, when that is not src/<id>/main. */
export type Piece = { id: string; name: string; text: string; group: Group; w: number; h: number; page: string; image: string; css?: string; dir?: string; from?: string[] }
type More = Partial<Pick<Piece, 'page' | 'css' | 'dir' | 'from'>>
const p = (group: Group, id: string, name: string, text: string, w: number, h: number, more: More = {}): Piece => ({ id, name, text, group, w, h, page: `${id}.html`, image: `/portfolio/pieces/${id}.webp`, ...more })

/** One button from the set of ten, on its own. */
const press = (id: string, kind: string, name: string, text: string) => p('Buttons', id, name, text, 480, 300, { page: `touch.html#${kind}`, css: '.mute{display:none}', dir: 'touch', from: ['touch/TouchButton.tsx', `touch/kinds/${kind}.ts`, 'touch/page.css'] })
const rest = ['tiles', 'glass', 'jelly', 'wrap', 'fog'], acts = ['wax', 'frost', 'paper', 'sand', 'neon', 'foam', 'lcd', 'rings', 'cloth'], noTabs = '.names{display:none!important}', noNav = '#root{grid-template-rows:minmax(0,1fr)!important}#root>nav{display:none!important}'
const loader = (dir: string, kind: string, name: string, text: string) => p('Loaders', kind, name, text, 1200, 820, { page: `${dir}.html#${kind}`, css: noTabs, dir })

export const pieces: Piece[] = [
  p('Buttons', 'morpho', 'Set me free', 'A soft button that breaks into butterflies.', 900, 700),
  p('Buttons', 'crumple', 'Hold to delete', 'Hold the button and watch where it goes.', 480, 460),
  press('sync', 'water', 'Sync', 'A goldfish pond that stirs while it syncs.'),
  press('record', 'ferro', 'Record', 'Liquid magnet that turns into a live waveform.'),
  press('star', 'star', 'Star', 'A night sky. Falling stars fill it with gold.'),
  press('download', 'mercury', 'Download', 'Liquid metal drains, then fills as the file arrives.'),
  press('send', 'soap', 'Send', 'A soap bubble that carries your message off.'),
  p('Toggles', 'swish', 'Basketball', 'Shoot the sun through the hoop and it lands as the moon.', 1200, 860),
  p('Loaders', 'crayon', 'Crayon', 'A crayon that colours itself away while you wait.', 1200, 820, { page: 'dawdle.html#crayon', css: noTabs, dir: 'dawdle' }),
  p('Loaders', 'hatch', 'Hatch', 'A hen with eight eggs to lay before you are done.', 1200, 820, { page: 'hearth.html#hatch', css: noTabs, dir: 'hearth' }),
  p('Small apps', 'rollout', 'Rollout', 'Ship an update to a few visitors first, as a parcel of dots.', 1000, 860),
  p('Small apps', 'context', 'Context', 'An AI chat’s memory as sand. Press it smaller by playing Tetris.', 1000, 860),

  p('Buttons', 'flight', 'Flight', 'The same butterflies, filmed up close.', 900, 620),
  p('Buttons', 'zip', 'Zip', 'A sticky button that swallows your files and zips itself shut.', 1000, 784),
  p('Buttons', 'verbs', 'Verbs', 'Nine buttons whose own letters do the work.', 1180, 700),
  p('Buttons', 'press', 'Five more to press', 'Tiles, glass, jelly, bubble wrap and fog.', 900, 500, { page: `touch.html#${rest}`, css: '.mute{display:none}', dir: 'touch', from: ['touch/TouchButton.tsx', ...rest.map((k) => `touch/kinds/${k}.ts`), 'touch/page.css'] }),
  p('Buttons', 'act', 'Act', 'Nine buttons whose material does the job.', 1100, 760, { css: '.drop,.gone{display:none!important}', dir: 'touch', from: ['touch/TouchButton.tsx', ...acts.map((k) => `touch/kinds/${k}.ts`), 'touch/page.css'] }),
  p('Buttons', 'slide', 'Slide', 'Four buttons you slide: a present, a letter, a frosted window and a needle.', 1100, 800),
  p('Toggles', 'vinyl', 'Vinyl', 'Turn music on by moving the record across.', 540, 460),
  p('Toggles', 'sequin', 'Sequin', 'Dark mode on reversible sequins. Brush them over.', 1300, 860),
  p('Toggles', 'brim', 'Brim', 'The knob is a drop of the next theme, and it fills the page.', 1200, 800),
  p('Toggles', 'quiet', 'Quiet', 'Pull the blind to choose who can reach you.', 560, 860, { page: 'ink.html#quiet', css: noNav, dir: 'ink', from: ['ink/Blind.tsx', 'ink/ink.css'] }),
  loader('dawdle', 'sardines', 'Sardines', 'They go to bed in their tin, one by one.'),
  loader('hearth', 'long', 'Long dog', 'A dog in a jumper stretches until his supper.'),
  loader('hearth', 'purl', 'Knitting cat', 'A cat knits a scarf to the last stitch.'),
  p('Loaders', 'orbs', 'Orbs', 'Fifty-four small loaders: planets, animals, holograms and beads.', 1000, 900),
  p('Loaders', 'ember', 'Ember', 'A progress bar made of light. Stay for 100%.', 1480, 1000),
  p('Loaders', 'dawn', 'Dawn', 'The history of the universe, from 0 to 100%.', 1200, 860),
  p('Widgets', 'relief', 'Relief', 'Quick settings moulded from one piece.', 1000, 1230, { css: '.board{--c:226px!important}' }),
  p('Widgets', 'dew', 'Dew', 'Ten home screen widgets in liquid glass.', 1240, 900),
  p('Widgets', 'glance', 'Glance', 'Nine live widgets you can play with.', 1440, 860),
  p('Widgets', 'blocks', 'Blocks', 'Website blocks that show data as liquid.', 1320, 930),
  p('Widgets', 'money', 'Money', 'Seven finance cards on one account.', 1080, 1000),
  p('Widgets', 'ward', 'Ward', 'Nine security cards, from a malware scan to Face ID.', 1300, 970, { css: '.mute{display:none!important}' }),
  p('Widgets', 'knack', 'Knack', 'Six ordinary controls, each with the one thing it was missing.', 1360, 1864),
  p('Small apps', 'calendar', 'Calendar', 'Plan your week, your team and your time off.', 1440, 900, { page: import.meta.env.VITE_QUEST ?? 'index.html', dir: '', from: ['App.tsx', 'main.tsx'] }),
  p('Small apps', 'letter', 'Letter', 'Fold it, seal it and post it.', 760, 900, { page: 'ink.html#letter', css: noNav, dir: 'ink', from: ['ink/Letter.tsx', 'ink/ink.css'] }),
  p('Small apps', 'stay', 'Stay', 'Book a room by dragging from arrival to departure.', 760, 900, { page: 'ink.html#stay', css: noNav, dir: 'ink', from: ['ink/Stay.tsx', 'ink/ink.css'] }),
  p('Small apps', 'till', 'Card checkout', 'Pay by card and tear off the receipt.', 600, 1000),
  p('Small apps', 'coffee', 'Coffee order', 'Build a coffee and watch the cup fill.', 760, 1220),
  p('Small apps', 'room', 'Headroom', 'A storage cleaner where every dot is 400 MB.', 1060, 660),
  p('Small apps', 'lend', 'Lend', 'Hand someone your phone to show one photo, and only that one.', 640, 940),
  p('Small apps', 'attached', 'Attached', 'Forget the file, and the word “attached” opens to ask for it.', 760, 600),
  p('Small apps', 'dutch', 'Dutch', 'Split a bill by dragging the food to whoever ate it.', 860, 720),
  p('Small apps', 'chime', 'Chime', 'Give every alert its own tone, on a plate you can strike.', 1000, 774),
  p('Small apps', 'share', 'Share', 'Paste a list, choose access, send.', 680, 560),
  p('Small apps', 'snooze', 'Snooze', 'Drag a face to put its message to sleep.', 680, 560),
  p('Small apps', 'trace', 'Trace', 'Load a truck and follow its route across a globe.', 1300, 900),
  p('Small apps', 'payload', 'Payload', 'Load a truck by hand, then watch it drive across India.', 1440, 900),
]
export const groups: Group[] = ['Buttons', 'Toggles', 'Loaders', 'Widgets', 'Small apps']
/** The only ones on the UI page, each with its code. Everything else lives in the playground, to play with and nothing more. */
const picked = ['morpho', 'crumple', 'sync', 'record', 'star', 'download', 'send', 'swish', 'crayon', 'hatch', 'rollout', 'context']
export const shown = picked.map((id) => pieces.find((p) => p.id === id)!)
