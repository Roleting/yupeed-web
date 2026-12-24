const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 700, height: 420 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log(e.message)); await p.goto('http://localhost:4400/banco/index.html');
  await p.evaluate(async () => { const { zip, esc, r } = await window.listo; for (let i = 0; i < 30; i++) zip.actualizar(0.03); r.setPixelRatio(2); r.setSize(700, 420); r.setScissorTest(false); const c = window.__cam; c.aspect = 700 / 420; c.fov = 9; c.position.set(0.6, 1.1, 7); c.lookAt(0.05, 0.42, 0.4); c.updateProjectionMatrix(); r.setViewport(0, 0, 700, 420); esc.background = null; r.setClearColor(0xffffff); r.render(esc, c); });
  await p.screenshot({ path: process.argv[2] }); await b.close(); })();
