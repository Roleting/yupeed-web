// Compila la web para servirla dentro de una carpeta, como GitHub Pages. Uso: node tools/pages.mjs [/yupeed-web] [salida]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const base = (process.argv[2] ?? '/yupeed-web').replace(/\/$/, ''), sale = process.argv[3] ?? 'dist/pages';
execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--base', `${base}/`, '--outDir', sale], { stdio: 'inherit' });
const cambia = (f, extra = (s) => s) => writeFileSync(f, extra(readFileSync(f, 'utf8').replace(/(["'`(])\/(img\/|favicon\.svg)/g, `$1${base}/$2`)));
// Los datos del 3D se piden con data-base (src/motor/recursos.ts).
cambia(`${sale}/index.html`, (s) => s.replace('<html ', `<html data-base="${base}" `));
for (const f of readdirSync(`${sale}/_astro`)) if (/\.(js|css)$/.test(f)) cambia(`${sale}/_astro/${f}`);
writeFileSync(`${sale}/.nojekyll`, ''); // sin esto GitHub ignora la carpeta _astro
console.log('listo en', sale);
