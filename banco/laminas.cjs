// Láminas del storyboard con la página real. node banco/laminas.cjs <carpeta> <escritorio1|escritorio2|limpias|telefono>
const { chromium } = require('playwright'); const path = require('path');
const [, , dir, parte] = process.argv; const movil = parte === 'telefono';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const [w, h] = movil ? [390, 844] : [1440, 900];
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: movil ? 1.5 : 1, isMobile: movil, hasTouch: movil }); const p = await c.newPage(); p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { let q = []; let t = 0; window.requestAnimationFrame = (f) => q.push(f); window.__flush = () => { t += 33.3; const a = q; q = []; a.forEach((f) => f(t)); }; });
  await p.goto('http://localhost:4600/'); await p.waitForFunction(() => window.yupeed, null, { timeout: 15000, polling: 100 });
  // El lienzo se pinta al doble para que las láminas salgan nítidas.
  await p.evaluate((d) => window.yupeed.mundo.resolucion(d), movil ? 2 : 1.6);
  const tick = (k = 1) => p.evaluate((k) => { const m = window.yupeed.mundo, f = m.pintar; m.pintar = () => {}; for (let i = 0; i < k - 1; i++) window.__flush(); m.pintar = f; window.__flush(); }, k);
  const nitido = () => p.evaluate((d) => { window.yupeed.mundo.resolucion(d); window.yupeed.mundo.pintar(); }, movil ? 2 : 1.6);
  const foto = async (n, pausa = 700) => { await nitido(); await p.waitForTimeout(pausa); await p.screenshot({ path: path.join(dir, `${movil ? 'm-' : ''}${n}.png`) }); };
  const ir = async (y) => { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(60); };
  const va = async (x, ms = 600) => { await p.evaluate((x) => { location.hash = x; }, x); await p.waitForTimeout(ms); };
  const m = () => p.evaluate(() => window.yupeed.m());
  const elige = (s) => p.evaluate((s) => document.querySelector(`[data-teclado] [data-solucion=${s}]`).click(), s);
  const G = {
    async escritorio1() {
      await tick(70); await foto('hero');
      const e = (await m()).eleccion; for (let i = 1; i <= 12; i++) { await ir(e * 0.05 * i); await tick(3); } await foto('cae');
      await va('soluciones'); await tick(50); await elige('comercio'); await tick(80); await foto('nav');
      await va('automatizaciones'); await tick(90); await foto('ap', 1000);
      const q = await m(); await ir(q.pasos + q.pasoAlto * 2.5 - h / 2); await tick(70); await foto('p3');
    },
    async escritorio2() {
      await va('automatizaciones/ejemplo'); await p.evaluate(() => document.querySelectorAll('[name=momento]')[1].click()); await tick(80); await foto('tarde', 1000);
      await va('automatizaciones/demo', 1800); await tick(50); await p.evaluate(() => { document.querySelector('[data-agrega=agenda]').click(); document.querySelector('[data-agrega=avisar]').click(); }); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('[data-correr]').click());
      for (let i = 0; i < 11; i++) { await p.waitForTimeout(430); await tick(9); } await foto('demo', 60);
      await va('automatizaciones/tu-tiempo'); await tick(3); await foto('tiempo', 1500);
      await ir((await m()).cierre); await tick(26); await foto('cierre');
      await va('cotizar/automatizaciones', 800); await tick(60); await p.evaluate(() => document.querySelector('[value="Gestionar reservas"]').click()); await tick(8); await foto('cot', 900);
    },
    // Cuadros sin textos: imagen inicial y final para los clips de cine.
    async limpias() {
      const solo = (si) => p.evaluate((si) => document.querySelectorAll('body > :not(canvas):not(script)').forEach((e) => (e.style.visibility = si ? 'hidden' : '')), si);
      await va('soluciones'); await tick(90); await solo(true); await foto('l-teclado'); await solo(false);
      for (const [n, k] of [['l-caos', 0.02], ['l-orden', 1]]) { await ir((await m()).eleccion * k); await tick(80); await solo(true); await foto(n); await solo(false); }
    },
    async telefono() {
      await tick(70); await foto('hero');
      await va('soluciones'); await tick(50); await elige('automatizaciones'); await tick(80); await foto('nav');
      await va('automatizaciones'); await tick(80); await foto('ap', 900);
      const q = await m(); await ir(q.pasos + q.pasoAlto * 1.5 - h / 2); await tick(70); await foto('paso');
      await ir(q.negocio); await tick(70); await foto('ejemplo');
      await va('automatizaciones/demo'); await tick(60); await foto('demo', 900);
      await va('cotizar/automatizaciones', 800); await tick(60); await foto('cot', 900);
    },
  };
  try { await G[parte](); } catch (e) { console.log(parte, e.message.split('\n')[0]); }
  await b.close(); console.log('listo', parte);
})();
