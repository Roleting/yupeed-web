// Fotos 3D con reloj controlado. node banco/ojo3d.cjs <prefijo> <grupo> [ancho alto movil]
const { chromium } = require('playwright');
const [, , pre, grupo, W = '1440', H = '900', M = ''] = process.argv; const w = +W, h = +H;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: !!M, hasTouch: !!M }); const p = await c.newPage(); p.setDefaultTimeout(5000);
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { let q = []; let t = 0; window.requestAnimationFrame = (f) => q.push(f); window.__flush = () => { t += 33.3; const a = q; q = []; a.forEach((f) => f(t)); }; });
  await p.goto('http://localhost:4600/'); await p.waitForFunction(() => window.yupeed, null, { timeout: 15000, polling: 100 });
  const tick = (k = 1) => p.evaluate((k) => { const m = window.yupeed.mundo, f = m.pintar; m.pintar = () => {}; for (let i = 0; i < k - 1; i++) window.__flush(); m.pintar = f; window.__flush(); }, k);
  const foto = async (n, pausa = 450) => { await p.waitForTimeout(pausa); await p.screenshot({ path: `${pre}-${n}.png` }); };
  const ir = async (y) => { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(60); };
  const va = async (x, ms = 550) => { await p.evaluate((x) => { location.hash = x; }, x); await p.waitForTimeout(ms); };
  const m = () => p.evaluate(() => window.yupeed.m());
  const G = {
    async pasos() { await va('automatizaciones'); await tick(60); const q = await m(); for (const i of [0, 1, 2, 3, 4]) { await ir(q.pasos + q.pasoAlto * (i + 0.5) - h / 2); await tick(60); await foto('p' + (i + 1), i ? 350 : 900); } },
    async horas() { await va('automatizaciones/ejemplo'); await tick(30); for (const i of [2, 1, 0]) { await p.evaluate((i) => document.querySelectorAll('[name=momento]')[i].click(), i); await tick(70); await foto('h' + i, 700); } },
    async entra() { await tick(40); await va('soluciones'); await tick(50); await p.evaluate(() => document.querySelector('[data-teclado] [data-solucion=automatizaciones]').click()); await tick(50); await p.evaluate(() => document.querySelector('[data-entrar]').click()); for (let i = 0; i < 6; i++) { await p.waitForTimeout(90); await tick(6); await foto('e' + i, 120); } },
    async sale() { await va('automatizaciones/tu-tiempo'); await tick(10); await ir((await m()).cierre); await tick(40); await foto('s0', 700); await p.evaluate(() => document.querySelector('#cierre .tecla').click()); for (let i = 1; i < 4; i++) { await p.waitForTimeout(140); await tick(9); await foto('s' + i, 120); } await p.evaluate(() => document.querySelector('.marca').click()); for (let i = 4; i < 8; i++) { await p.waitForTimeout(140); await tick(10); await foto('s' + i, 120); } },
    async todo() { await tick(50); await foto('t0'); await va('soluciones'); await tick(60); await foto('t1'); await va('automatizaciones'); await tick(80); await foto('t2', 900); const q = await m(); await ir(q.pasos + q.pasoAlto * 2.5 - h / 2); await tick(60); await foto('t3'); await ir(q.negocio); await tick(60); await foto('t4'); await ir(q.demo); await tick(60); await foto('t5'); await ir((await m()).cierre); await tick(40); await foto('t6'); await va('cotizar/automatizaciones', 700); await tick(70); await foto('t7', 800); },
  };
  try { await G[grupo](); } catch (e) { console.log(grupo, e.message.split('\n')[0]); }
  await b.close(); console.log('listo', grupo);
})();
