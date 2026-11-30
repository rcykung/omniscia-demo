# Omniscia: four-scenario concept simulator

**Synthetic concept. Sensing unvalidated.** A self-guided browser demo of one search workflow in four settings: healthcare equipment, defense logistics, warehouse inventory and industrial operations. One shared engine, one evidence model, four configuration files.

## Run it
- **Easiest:** open `dist/omniscia-simulator.html` in any browser. It's one self-contained file and works offline.
- **Edit the source:** serve the folder (ES modules need a server), e.g. `npx serve .` or `python3 -m http.server`, then open `index.html`.
- **Rebuild the single file:** `npm install` then `node build.mjs`.
- **Tests:** `node tests/run.mjs` (writes `tests/results.json`).

No backend, login, AI API, sensor connection or network calls.

## Files
| File | What it is |
|---|---|
| `src/engine.js` | Shared engine: truth → observation → inference → outcome, evidence states, seed 213 |
| `src/worlds/healthcare.js` etc. | One config per world: zones, catalog, record, fixtures, buyer, alternative, boundary, calculator defaults |
| `src/worlds/sources.js` | Source register (H1, D1, W1, I1 …) with what each figure is and is NOT |
| `src/finance.js` | Calculators. Imports nothing, so macro figures cannot flow in |
| `src/guided.js` | The 90-second guided route (real engine actions, not a video) |
| `src/media.config.js`, `assets/manifest.json` | Optional media slots, all empty except the CAD still |
| `src/app.js`, `src/styles.css` | Interface |

## How the engine stays honest
- **Truth is separate.** `buildTruth()` holds real positions, unseen moves and absence. Only `observe()` (and the evaluator overlay) reads it.
- **Inference only sees observations.** `infer()` gets the query, catalog features, observations and user decisions. A test checks that no truth fields leak, and that renaming hidden IDs changes nothing.
- **Deterministic.** Observation IDs come from seed + scene hash + action signature. Repeating an action returns the same observation and adds no evidence.
- **Evidence states:** No evidence · Last seen · Possible region · Ambiguous · Visible candidate · User confirmed · Unsupported/blocked · Tracking lost · Not found in inspected region.
- Lookalikes stay ambiguous until an identifier is read. A last-seen record never moves. Metal blocks the toy cue, unknown barriers are unsupported. Absent targets end unresolved. Confirmation needs a matching identifier.
- The "synthetic cue scan" is a scripted toy. It gives anonymous regions with no confidence percentage. It is not a radio simulator and not MITO/mmNorm code. The optional analytic stress-test mode in the brief was skipped to protect completion.

## Economics
Three separate panels: **Published context** (display only), **This synthetic run**, **Editable local opportunity**. Calculators start as "unknown". "Load illustrative assumptions" fills them, marked amber. Unknown price means net/ROI unavailable, not zero-cost. Industry figures are never summed or multiplied by demo results.

## Adding media later (optional)
Generate only after approval. Download the approved clip into `assets/`, set `file`, `origin`, `prompt`, `model` and `approved: true` for its slot in `src/media.config.js`, then run `node build.mjs`. The clip plays once, muted, when a world opens in Explore mode, with a Skip button. If it fails, it falls back to the map. No provider is connected.

## 90-second route
Guided pitch → Next (or →):
1. Intro
2. Healthcare: stale record → lookalike → cue → verified tag
3. Warehouse: short shipment, honest unresolved
4. Defense: record correction ≠ recovery
5. Industrial: metal blocked → authorized opening → only the search segment shrinks
6. How it connects
