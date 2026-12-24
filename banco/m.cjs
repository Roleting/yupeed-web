// node banco/m.cjs prefijo ancho alto "codigo con await foto('x')"
const { chromium } = require('playwright');
(async () => {
  const [, , pre, w, h, code, url = 'http://localhost:4400/banco/mundo.html'] = process.argv;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|ReadPixels/i.test(m.text()) && console.log('[' + m.type() + ']', m.text().slice(0, 1200)));
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  let n = 0; const t = Date.now();
  await p.exposeFunction('foto', async (s) => { await p.screenshot({ path: `${pre}-${s}.png` }); n++; });
  await p.goto(url);
  const r = await p.evaluate(async (c) => { const b = await window.listo; const espera = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const foto = async (s) => { await espera(); await window.foto(s); }; return await (new Function('b', 'foto', 'return (async()=>{const {m,corre,zip}=b;' + c + '})()'))(b, foto); }, code);
  if (r !== undefined) console.log(JSON.stringify(r));
  console.log('ok', n, 'fotos', Date.now() - t, 'ms'); await b.close();
})();
