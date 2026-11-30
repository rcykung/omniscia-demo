// Builds dist/omniscia-film.html: one self-contained file (JS, CSS, device still inlined). Fonts load from Google Fonts with system fallbacks.
import { build } from 'esbuild';
import fs from 'node:fs';
const js = (await build({ entryPoints: ['src/film.js'], bundle: true, format: 'iife', write: false, target: 'es2020', minify: true })).outputFiles[0].text;
const img = 'data:image/png;base64,' + fs.readFileSync('../simulator/assets/concept-device.png').toString('base64');
const html = fs.readFileSync('index.html', 'utf8')
  .replace('<script type="module" src="src/film.js"></script>', () => `<script>\n${js.replaceAll('assets/concept-device.png', img).replaceAll('</script', '<\\/script')}\n</script>`);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/omniscia-film.html', html);
console.log('dist/omniscia-film.html', (html.length / 1024).toFixed(0), 'KB');
