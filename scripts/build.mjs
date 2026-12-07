import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const V = pkg.version;
rmSync('www', { recursive: true, force: true });
mkdirSync('www', { recursive: true });
cpSync('public', 'www', { recursive: true });
for (const f of ['www/index.html', 'www/sw.js']) writeFileSync(f, readFileSync(f, 'utf8').replaceAll('__V__', V));
await build({
  entryPoints: { app: 'src/main.js' }, bundle: true, format: 'esm', splitting: false, minify: true, sourcemap: false,
  target: ['chrome90', 'safari15'], outdir: 'www', loader: { '.png': 'dataurl' },
  define: { __APP_VERSION__: JSON.stringify(V) },
});
writeFileSync('www/.nojekyll', '');
console.log('built', V);
