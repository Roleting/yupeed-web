// Costo por cuadro, dibujos y triángulos de cualquier vista. node banco/costo2.cjs <puerto> <hash[:tramo:fraccion]>...
const { chromium } = require('playwright');
(async () => {
  const [, , puerto, ...pts] = process.argv, b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [n, o] of [['escritorio', { viewport: { width: 1440, height: 900 } }], ['móvil', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const c = await b.newContext(o), p = await c.newPage();
    await p.addInitScript(() => { let q = [], t = 0; window.requestAnimationFrame = (f) => q.push(f); setInterval(() => { const m = window.yupeed?.mundo; if (m && !m.__p) { m.__p = m.pintar.bind(m); m.pintar = () => {}; } for (let i = 0; i < 3; i++) { t += 33; const a = q; q = []; a.forEach((f) => f(t)); } }, 40); });
    await p.goto(`http://localhost:${puerto}/`); await p.waitForFunction(() => window.yupeed, null, { timeout: 25000, polling: 80 });
    for (const x of pts) {
      const [h, t, f] = x.split(':'); await p.evaluate((h) => { location.hash = h; }, h); await p.waitForTimeout(1100);
      if (t) { await p.evaluate(([t, f]) => { const e = document.querySelector(`[data-vista]:not([hidden]) [data-tramo="${t}"]`), r = e.getBoundingClientRect(); scrollTo(0, r.top + scrollY + Math.max(0, r.height - innerHeight) * f); }, [t, +f || 0]); await p.waitForTimeout(900); }
      const r = await p.evaluate(() => { const m = window.yupeed.mundo, v = []; m.resolucion(0.5); for (let i = 0; i < 120; i++) { const t = performance.now(); m.actualizar(0.016); v.push(performance.now() - t); } v.sort((a, b) => a - b); m.__p(); const I = m.r.info; return `${v[60].toFixed(2)} ms (p95 ${v[114].toFixed(2)}), ${I.render.calls} dibujos, ${(I.render.triangles / 1000).toFixed(0)} mil triángulos, ${I.memory.textures} texturas, ${I.programs.length} programas`; });
      console.log(n, x, r);
    }
    await c.close();
  }
  await b.close();
})();
