// Accesibilidad sin 3D de una o más rutas. node banco/axe2.cjs <puerto> <hash>...
const { chromium } = require('playwright'); const fs = require('fs'); const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  const [, , puerto, ...hs] = process.argv, b = await chromium.launch(); let mal = 0;
  await Promise.all([[1440, 900], [390, 844]].flatMap(([w, h]) => hs.map(async (x) => {
    const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); await p.goto(`http://localhost:${puerto}/?sin3d#${x}`); await p.waitForTimeout(900);
    await p.addScriptTag({ content: axe }); const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '').slice(0, 130)).join(' | ')}`));
    mal += r.length; console.log(w, x, r.length ? '\n  ' + r.join('\n  ') : 'bien'); await c.close();
  }))); await b.close(); process.exit(mal ? 1 : 0);
})();
