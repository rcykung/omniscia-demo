# Build status · 30 Nov 2026

**What this is:** a working concept demo. It is not a sensing product, a customer pilot or a measured result.

## Engine and finance tests: `node tests/run.mjs` → 33/33 pass
Covers:
- Deterministic replay
- No truth fields in inference, and renaming hidden IDs leaves inference unchanged
- Lookalikes stay ambiguous; stale records stay historical
- Metal barriers block and unknown barriers are unsupported; both abstain
- Absent targets never force a match in any world
- Repeated scans add no evidence
- Tracking loss suspends anchors
- Confirm needs a matching identifier
- An unresolved branch in all four worlds
- Record correction ≠ recovery
- The four example calculations (CAD 11,700 / 14,400 / 6,720 / 24,000)
- Missing, invalid and currency-mismatch inputs
- Negative benefit, unknown price, net, payback and useful life
- finance.js imports nothing, so macro figures can't flow into savings

Full list: `tests/results.json`.

## Browser checks (headless Chrome, run on the built single file)
| Check | Result |
|---|---|
| Guided route runs all 13 steps with no console errors | pass |
| Desktop 1440 px layout | pass (screenshots reviewed) |
| Mobile 390 px: no horizontal overflow (scrollWidth 390) | pass |
| Keyboard: Tab to a map zone + Enter selects it; Enter on action buttons | pass |
| Mouse/touch zone selection | pass |
| Calculator: illustrative load, cost entry, net and payback figures | pass |
| Switching tabs restores each world's own run (nothing carried over) | pass |
| JSON export downloads | pass |
| Tracking-loss control | pass |
| Missing-media fallback (all clip slots empty by default) | pass |
| Non-WebGL fallback | n/a: no WebGL used, 2D SVG only |
| Reduced motion | CSS media query present; only the selection pulse animates. Visual check unrun |
| Screen reader pass | unrun |
| Changing camera orientation leaves truth unchanged | n/a: fixed top-down 2D map, no camera control |
| Imported media can't change model or finances | by construction (media config is never read by engine or finance); no runtime test |

## Known limitations
- Visibility is a declared 2D table, not ray casting. The sensing cue is a scripted toy, and the analytic radar stress-test mode was skipped.
- Each world has one fixed layout. Lookalike count, target presence, unseen move, barrier type, budget and seed are adjustable in "Explore synthetic conditions".
- Plain JS + esbuild, not React/TypeScript. This kept the build small and the output a single offline file.
- Low/base/high ranges are not implemented as separate inputs.
- Needs review: Paul (technical labels, failure behaviour), Aidan (calculator inputs and provenance), Au (guided route wording and claims).
