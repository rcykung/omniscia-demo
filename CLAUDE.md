# Notes for Claude (and anyone editing with AI)

Read README.md first. Then:

- Do not invent numbers, customer quotes, results or partners. Missing facts stay as clearly marked placeholders.
- Inference (`simulator/src/engine.js` → `infer`) must only receive observations, never truth. Run `cd simulator && npm test` after any engine change; all tests must pass.
- Copy rules: no em dashes, plain casual phrasing, no AI-marketing words (unlock, seamless, elevate, revolutionize).
- Look: dark ink #07080b, bone #f4f4f6, one accent amber #ffb547 (the logo dot). Inter, one Instrument Serif italic word per headline, JetBrains Mono for readouts.
- Keep each demo runnable as one offline HTML file (`npm run build` writes `dist/`).
- Rebuild `dist/` before committing so the HTML files stay current.
