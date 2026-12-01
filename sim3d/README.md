# Omniscia 3D search simulator (hero demo)

**Synthetic concept · sensing unvalidated.** An interactive 3D version of the deck's hospital equipment story: *Ask → Remember → Sense → Verify.* Product vision; each step is something we are testing, not proven yet.

## Run
- Open `dist/omniscia-sim3d.html` in Chrome. One offline file (three.js, fonts, the team's CAD unit inlined).
- Rebuild: `cd sim3d && npm install && npm test && npm run build`. Needs Node 20+. Reuses `../simulator/src` (engine, finance, worlds, sources) and `../film-3d/assets/omniscia_v1.glb`.
- Keys: → / Space / PageDown next, ← back, 1–8 jump, E explore, R ROI, O sources, N speaker notes, F fullscreen, Esc close. Drag to orbit, scroll to zoom, click a bay or unit for details.
- No WebGL: a message shows and every panel still works.

## Rachel's script (about 70 s, one line per beat)
1. **The need.** "A nurse needs infusion pump EQ-4471 for a transfer. The log says it went back to Bay A1, three hours ago."
2. **Today.** "Today you walk: A1, A2, A3, back to A1. Before one NHS hospital tagged equipment, the average search was about an hour. Tagging 298 devices took 4 people 2 weeks, and tags only find what you tagged."
3. **Ask.** "Small units are mounted in each bay and storage room: camera and radar in one box, our CAD. You ask once: where's pump EQ-4471?"
4. **Remember.** "The A1 camera saw a pump there three hours ago. That's history. There is a pump in A1, but the tag reads EQ-4417. Not ours. Someone moved our pump."
5. **Sense.** "The radar over the draped cart reports a pump-sized object under the cloth. Not an identity, no made-up confidence score. A place to check."
6. **Verify.** "One possible match, at the draped cart. Lift the drape, read the tag: EQ-4471, confirmed. Ask once. Check one spot."
7. **Limits.** "A closed metal cabinet blocks the radar, so it says blocked. If the pump isn't here, it stays unresolved. Two identical pumps stay ambiguous until a tag is read."
8. **Expansion.** "The same mounted units fit a defense depot, a warehouse, a plant storeroom. Hospitals first. Now one room, next whole buildings, later a search layer for the world."
Press N to show these lines on screen while presenting.

## What is synthetic
The floor, bays, pumps, clock, walk route and calculator defaults are illustrative. Sensing is the shared simulator's scripted toy (camera looks, tag reads, anonymous radar cues, metal blocks); not a radio simulation. The mounted unit is the team's CAD enclosure drawn larger than life so it reads on a projector; it is not a tested sensing device. Sources (with what each is NOT) are in the Sources drawer and `../simulator/src/worlds/sources.js`. The CAD 24,000 storeroom and CAD 11,700 hospital figures are illustrative examples; price is unknown, so ROI is unknown.

## Honesty checks (`npm test`, 26 tests; the shared engine has its own 33)
Story states come from real engine runs; inference input has no truth fields; `overlays.js` (everything Omniscia "knows" in 3D) never reads truth and is unchanged when hidden ids are renamed; no percentages; metal blocks; absent target stays unresolved; identical pumps stay ambiguous until read; deck economics; copy rules.

## Files
`src/worlds3d.js` (hospital floor from the deck, layout), `src/overlays.js` (inference → 3D), `src/scene.js` (Three.js), `src/main.js` (UI), `src/content.js` (all words), `tests/run.mjs`.
Explore tab (hospital, defense, warehouse, plant) and the ROI tab are secondary and less polished than the story.
