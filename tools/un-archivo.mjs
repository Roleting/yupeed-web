// Junta la compilación en un solo HTML que se abre sin servidor. Uso: node tools/un-archivo.mjs [carpeta] [salida]
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dist = process.argv[2] ?? 'dist', salida = process.argv[3] ?? 'entrega/yupeed-piloto-v3.html';
let html = readFileSync(`${dist}/index.html`, 'utf8');
const js = await build({ entryPoints: ['src/app/principal.ts'], bundle: true, format: 'esm', minify: true, target: 'es2022', write: false, legalComments: 'none' });
const b64 = (f) => readFileSync(f).toString('base64');
const datos = {};
for (const f of readdirSync('public/datos')) datos[`/datos/${f}`] = b64(`public/datos/${f}`);
for (const f of readdirSync('public/img')) if (/^(s-|zip\.)/.test(f)) datos[`/img/${f}`] = b64(`public/img/${f}`);
html = html.replace(/<script type="module"[^>]*>[\s\S]*?<\/script>/g, '');
html = html.replace(/\/img\/([\w-]+\.webp)/g, (_, f) => `data:image/webp;base64,${b64(`public/img/${f}`)}`);
html = html.replace(/href="\/favicon\.svg"/, `href="data:image/svg+xml;base64,${b64('public/favicon.svg')}"`);
const codigo = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
html = html.replace('</body>', () => `<script>window.__YP__=${JSON.stringify(datos)}</script>\n<script type="module">${codigo}</script>\n</body>`);
mkdirSync(salida.split('/').slice(0, -1).join('/') || '.', { recursive: true });
writeFileSync(salida, html);
const faltan = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
console.log(salida, (html.length / 1048576).toFixed(2), 'MB', faltan.length ? 'RUTAS SIN INCRUSTAR: ' + faltan.join(', ') : 'sin rutas externas');
