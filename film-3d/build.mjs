// Builds dist/omniscia-3d.html: one self-contained file. The GLB model is bundled as bytes.
import { build } from 'esbuild';
import fs from 'node:fs';
const js = (await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', write: false, target: 'es2020', minify: true, loader: { '.glb': 'binary' } })).outputFiles[0].text;
const html = fs.readFileSync('index.html', 'utf8').replace('<script type="module" src="src/main.js"></script>', () => `<script>\n${js.replaceAll('</script', '<\\/script')}\n</script>`);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/omniscia-3d.html', html);
console.log('dist/omniscia-3d.html', (html.length / 1024 / 1024).toFixed(2), 'MB');
