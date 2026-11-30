# Omniscia concept film

A film you play with the scrollbar. Each scroll beat runs one real action through the simulator engine (`../omniscia-sim/src/engine.js`): the camera eases to the zone being checked, lookalikes get struck out, and the matching tag lights up amber. Press **Play** (or Space) and it scrolls itself in about 100 seconds, so it can be projected like a video. Scrolling or arrow keys pause it.

- Run: open `dist/omniscia-film.html` (one self-contained file).
- Edit words: `src/content.js` (chapters, beats, captions). Logic: `src/film.js`. Look: the `<style>` block in `index.html`.
- Rebuild: `npm install && node build.mjs`. It reuses the engine in `../simulator`.
- Film length: `FILM_SECONDS` in `src/film.js`.

Synthetic concept, sensing unvalidated. Facilities and identifiers are fictional.
