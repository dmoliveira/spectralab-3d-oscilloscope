# Assets and provenance

The OS-8800 is an original fictional teaching instrument. Its maker's mark, chassis, dial scales, engraved legends, curves, backdrop and documentation art are part of this project.

| Asset | Source | Rebuild |
|---|---|---|
| Bench and laboratory | [`scripts/bench.mjs`](../scripts/bench.mjs), seeded noise, gradient lighting, vector props, blur and wood-grain functions rasterised by Sharp | `npm run art` |
| Night shift and Daylight rooms | [`scripts/rooms.mjs`](../scripts/rooms.mjs), original seeded window, skyline, plant, worktop and lighting layers rasterised by Sharp | `node scripts/rooms.mjs` |
| Instrument finishes, stickers, pocket meter and gradient backgrounds | Local [colour palettes](../src/appearance.ts), [Canvas prints](../src/stickers.ts), [SVG scale](../src/meter.tsx) and [CSS](../src/bench.css) | App start or selection |
| [Nine illustrated stickers](../public/stickers.webp) | Supplied 1254 × 1254 JPEG contact sheet, in the original 01–09 order. [Cutout script](../scripts/stickers.mjs) separates the printed borders from the grey background, shadows and numbers. | `node scripts/stickers.mjs path/to/original.jpg` |
| Mechanical sounds | [Procedural Web Audio](../src/audio/foley.ts), filtered noise bursts and decaying body resonances | On explicit enable |
| Device | [`src/scene`](../src/scene), procedural Three.js meshes and generated panel textures in millimetres | App start |
| Screens | [`src/displays.ts`](../src/displays.ts), measured samples, plus labelled illustrative projections | Live |
| Brand | [`public/mark.svg`](../public/mark.svg), original wave glyph | Vector source |
| Hero and gallery | Chromium screenshots of the running simulation with a typographic cover composed separately | Run `npm run dev` and, in another terminal, `node scripts/showcase.mjs` |

Images, code and lesson text in this repository are supplied under the [MIT licence](../LICENSE). No external models or image services are required. Fonts are bundled locally: Inter Variable by the Inter Project Authors and IBM Plex Mono by IBM, both SIL OFL 1.1. Lucide icons are ISC with upstream acknowledgements. Three.js, Preact and Zod are MIT licensed. The build copies the installed runtime dependency licences to `dist/third-party-licences.txt`.

The optional donation URL is the same public Stripe payment link used by [master-philosophers](https://github.com/dmoliveira/master-philosophers). GitHub badges are used in the README only.
