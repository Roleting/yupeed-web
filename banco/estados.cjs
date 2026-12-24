// Fotos de estados difíciles: carga lenta, errores, choque del mensaje, después de la prueba.
// node banco/estados.cjs <prefijo> [grupo...]
const { chromium } = require('playwright');
const [, , pre, ...pedidos] = process.argv; const URL = 'http://localhost:4600/';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const abre = async (ruta, w, h, o = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, ...o }); const p = await c.newPage(); p.setDefaultTimeout(5000); if (o.lento) await p.route('**/datos/**', () => {}); await p.goto(URL + ruta); await p.waitForTimeout(o.lento ? 1900 : 500); return p; };
  const foto = (p, n) => p.screenshot({ path: `${pre}-${n}.png` });
  const G = {
    async carga() {
      for (const [n, r, w, h] of [['c-cot', '#cotizar', 1280, 800], ['c-sol', '#soluciones', 1280, 800], ['c-ini', '', 1280, 800], ['c-ap', '#automatizaciones', 1280, 800], ['c-solm', '#soluciones', 390, 844], ['c-inim', '', 390, 844]]) await foto(await abre(r, w, h, { lento: true }), n);
    },
    async cotiza() {
      const p = await abre('?sin3d#cotizar/automatizaciones', 1280, 800);
      await p.click('[data-sigue]'); await p.click('[data-sigue]'); await p.waitForTimeout(600); await foto(p, 'q-error');
      await p.click('[data-paso="1"] .respuesta:nth-child(1)'); await p.click('[data-sigue]'); await p.fill('#c-nombre', 'Ana'); await p.fill('#c-contacto', '900 111 222'); await p.click('[data-sigue]'); await p.waitForTimeout(500);
      await p.fill('#c-texto', 'Hola, soy Ana y quiero que me ayuden.'); await p.click('[data-ir="2"]'); await p.fill('#c-contacto', '900 333 444'); await p.click('[data-sigue]'); await p.waitForTimeout(600); await foto(p, 'q-choque');
      const q = await abre('?sin3d#cotizar/automatizaciones', 320, 568, { isMobile: true, hasTouch: true }); await q.waitForTimeout(500); await foto(q, 'q-320');
    },
    async demo() {
      const p = await abre('?sin3d#automatizaciones/demo', 1280, 800);
      await p.click('[data-correr]'); await p.waitForSelector('[data-resultado]:not([hidden])', { timeout: 9000 }); await p.waitForTimeout(400); await foto(p, 'd-tras');
    },
    async menu() {
      const p = await abre('', 1440, 900); await p.waitForFunction(() => window.yupeed, null, { timeout: 20000 }); await p.click('[data-abre-menu]'); await p.hover('.menu a[data-solucion=comercio]'); await p.waitForTimeout(6000); await foto(p, 'm-asoma');
      await p.keyboard.press('Escape'); await p.waitForTimeout(6000); await foto(p, 'm-cierra');
    },
  };
  await Promise.all(Object.entries(G).filter(([n]) => !pedidos.length || pedidos.includes(n)).map(async ([n, f]) => { try { await f(); } catch (e) { console.log(n, e.message.split('\n')[0]); } }));
  await b.close(); console.log('listo');
})();
