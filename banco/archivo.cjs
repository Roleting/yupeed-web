const { chromium } = require('playwright');
(async () => {
  const [, , f, sal] = process.argv, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 760 } }); let red = 0; const err = []; p.on('request', (r) => { if (/^https?:/.test(r.url())) red++; }); p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
  await p.goto('file://' + f); await p.waitForFunction(() => window.yupeed, null, { timeout: 30000 }); const r = {};
  for (const [h, w] of [['distrito', 'distrito'], ['web', 'web'], ['ia', 'inicio'], ['automatizaciones/demo', 'automatizaciones'], ['cotizar', 'cotizar'], ['equipo', 'inicio']]) { await p.evaluate((h) => { location.hash = h; }, h); await p.waitForFunction((w) => document.body.dataset.vistaActual === w, w, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(1300); r[h] = await p.evaluate(() => [document.body.dataset.vistaActual, window.yupeed.mundo.subActual, window.yupeed.mundo.actual?.constructor.name ?? '-', window.yupeed.mundo.zip.forma].join('/')); if (h === 'distrito') { await p.waitForTimeout(2500); await p.screenshot({ path: sal }); } }
  console.log(JSON.stringify(r, null, 1), 'pedidos de red:', red, 'errores:', err.slice(0, 3)); await b.close();
})();
