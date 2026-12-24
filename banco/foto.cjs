// node banco/foto.cjs salida.png "codigo async que recibe {zip,esc,eo,pinta}"
const { chromium } = require('playwright');
(async () => {
  const [, , out, code, url = 'http://localhost:4400/banco/index.html'] = process.argv;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log('[' + m.type() + ']', m.text().slice(0, 900)));
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.goto(url);
  const t = Date.now();
  const res = await p.evaluate(async (c) => { const b = await window.listo; return await (new Function('b', 'return (async()=>{const {zip,esc,eo,pinta}=b;' + c + '})()'))(b); }, code);
  if (res !== undefined) console.log(JSON.stringify(res));
  await p.screenshot({ path: out });
  console.log('ok', Date.now() - t, 'ms');
  await b.close();
})();
