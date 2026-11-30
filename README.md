# Omniscia demos

Three demos for the Omniscia pitch. Each opens as a single HTML file in `dist/` and works offline.

| Folder | What it is | Open this |
|---|---|---|
| `simulator/` | Interactive four-setting search simulator (healthcare, warehouse, defense logistics, industrial). Shared engine, tests, calculators. | `simulator/dist/omniscia-simulator.html` |
| `film-3d/` | 3D hardware film of the real SolidWorks assembly: explode, layer tour, rebuild, x-ray. | `film-3d/dist/omniscia-3d.html` |
| `film-search/` | Scroll film of the four settings, driven by the simulator engine. | `film-search/dist/omniscia-film.html` |

Synthetic concept. Sensing unvalidated. Facilities, assets and identifiers are fictional.

## Working on it

Needs Node 20+.

```bash
cd simulator && npm install && npm test && npm run build
cd film-3d && npm install && npm run build
cd film-search && npm install && npm run build   # uses ../simulator/src
```

- Words live in one file per project: `simulator/src/worlds/*.js`, `film-3d/src/content.js`, `film-search/src/content.js`.
- `film-search` imports the engine from `simulator/`, so engine changes show up in both after a rebuild.
- To update the 3D model after a CAD change, see `film-3d/README.md` (STEP → GLB tools in `film-3d/tools/`).
- Each project's own README has the details. `simulator/BUILD_STATUS.md` lists what is tested and what isn't.

## Rules that keep the demo honest
- No invented statistics, customers, pilots or savings. Every published figure carries its source and what it does NOT show (`simulator/src/worlds/sources.js`).
- Inference never reads ground truth. `npm test` in `simulator/` checks this.
- Keep "Synthetic concept · sensing unvalidated" and "CAD concept, not a tested sensing device" on screen.
- The waitlist link is `https://omniscia-waitlist.vercel.app`.
