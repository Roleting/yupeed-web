/* En un teléfono real, algo que se sale ensancha la página entera y todo se ve encogido.
   Se compara con el ancho pedido, no con innerWidth: ese también crece y esconde la falla.
   Uso: node pruebas/ancho.cjs [puerto] */
const { chromium } = require('playwright');
const puerto = process.argv[2] || 4600, VISTAS = ['inicio', 'distrito', 'cotizar', 'automatizaciones', 'web', 'comercio', 'sistemas', 'ia', 'comercial', 'integraciones', 'medida'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let mal = 0;
  const mira = async (q, [w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    for (const v of VISTAS) {
      await p.goto(`http://localhost:${puerto}/${q}#${v}`); await p.waitForTimeout(q ? 350 : 1500);
      const r = await p.evaluate(async (w) => {
        let peor = innerWidth; const alto = document.documentElement.scrollHeight;
        for (let i = 0; i <= 12; i++) { scrollTo(0, (alto * i) / 12); await new Promise((r) => setTimeout(r, 40)); peor = Math.max(peor, innerWidth, document.documentElement.scrollWidth); }
        const culpa = peor > w + 1 ? [...document.querySelectorAll('.vista:not([hidden]) *')].filter((e) => { const c = e.getBoundingClientRect(); return c.width && c.right > w + 2; }).slice(0, 60).map((e) => `${e.tagName}.${String(e.className.baseVal ?? e.className).split(' ')[0]}:${Math.round(e.getBoundingClientRect().right)}`) : [];
        return { peor, culpa: [...new Set(culpa)].slice(0, 8) };
      }, w);
      if (r.peor > w + 1) { mal++; console.log('FALLA', q || '3D', w, v, r.peor, r.culpa.join(' ')); }
    }
    await p.close();
  };
  await Promise.all([mira('?sin3d', [390, 844]), mira('?sin3d', [360, 640]), mira('', [390, 844])]);
  console.log(mal ? `${mal} fallas` : 'todo bien'); await b.close(); process.exit(mal ? 1 : 0);
})();
