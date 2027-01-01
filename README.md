# Amey Tarmale, portfolio

My personal site: https://ameytarmale.vercel.app

A few quiet pages and a single thread. It says hello, writes my name, draws each project you point at, and pulls straight to play the song. The empty sides are strung like a harp. Press the colour button at the end of any page to change the thread, the strings and the links. Every component on the UI page can be tried live, and its code copied. The playground is an endless canvas with all of them scattered on it.

Built with React, TypeScript, Vite, WebGL and Motion.

## Run it

```bash
npm install
npm run dev
```

`npm run build` makes the static site in `dist`. `npm test` runs the tests.

## Where things are

| What | Where |
| --- | --- |
| Words, projects and links | `src/portfolio/content.ts` |
| Pages and addresses | `src/portfolio/Pages.tsx`, `router.ts` |
| Thread | `src/portfolio/thread.ts`, `shapes.ts`, `render.ts` |
| Strings and song | `src/portfolio/Strings.tsx`, `music.ts` |
| Quotes | `src/portfolio/quotes.ts` |
| Colour button and themes | `src/portfolio/Wheel.tsx`, `tones.ts`, `tones.css` |
| Signature | `src/portfolio/Signature.tsx`, `sign.ts` |
| List of components | `src/portfolio/pieces.ts` |
| Playground | `src/portfolio/Playground.tsx`, `scatter.ts` |
| Components | every other folder in `src`, one page each |

The song plays from Martin Garrix's own SoundCloud. No audio is stored here. Icons are [Phosphor](https://phosphoricons.com) and my own [Glazed Icons](https://github.com/WebDevAmey/Glazed-Icons).

## Inspired by

[ozzyx.xyz](https://www.ozzyx.xyz), [madebyadi.cc](https://madebyadi.cc), [kshv.me](https://www.kshv.me), [chanhdai.com](https://chanhdai.com) and [rohangotwal.com](https://rohangotwal.com). No code or assets were copied.
