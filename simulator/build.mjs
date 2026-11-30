// Builds dist/omniscia-simulator.html: one self-contained file (JS + CSS + device still inlined).
// Runs offline, no network, no backend. Usage: node build.mjs
import { build } from 'esbuild';
import fs from 'node:fs';
const js = (await build({ entryPoints: ['src/app.js'], bundle: true, format: 'iife', write: false, minify: false, target: 'es2020' })).outputFiles[0].text;
const css = fs.readFileSync('src/styles.css', 'utf8');
const img = 'data:image/png;base64,' + fs.readFileSync('assets/concept-device.png').toString('base64');
const html = fs.readFileSync('index.html', 'utf8')
  .replace('<link rel="stylesheet" href="src/styles.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="src/app.js"></script>', `<script>\n${js.replaceAll('assets/concept-device.png', img).replaceAll('</script', '<\\/script')}\n</script>`);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/omniscia-simulator.html', html);
console.log('dist/omniscia-simulator.html', (html.length / 1024).toFixed(0), 'KB');
