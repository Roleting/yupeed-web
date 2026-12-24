const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const src = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
  for (const [ruta, q] of [['', '?sin3d'], ['#soluciones', '?sin3d'], ['#automatizaciones/demo', '?sin3d'], ['#automatizaciones', '?sin3d'], ['#cotizar/automatizaciones', '?sin3d']]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    p.on('pageerror', (e) => console.log('[pageerror]', e.message));
    await p.goto('http://localhost:4600/' + q + ruta); await p.waitForTimeout(700); await p.evaluate(src);
    const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
    console.log('==', ruta || 'inicio', 'fallas', r.violations.length, 'reglas superadas', r.passes.length);
    for (const v of r.violations) console.log('  ', v.impact, v.id, '-', v.help, '|', v.nodes.length, v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '').slice(0, 150)).join(' ## '));
    await p.close();
  }
  await b.close();
})();
