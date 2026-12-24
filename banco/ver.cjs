// Fotos de un espacio con el reloj controlado.
// node banco/ver.cjs <prefijo> <id> [ancho alto] [movil] [--puerto 4600] [--query '?sin3d'] [--dpr 1] [--guion "código"]
// Sin guion recorre todos los tramos del espacio. En el guion hay: va(hash) en(tramo, fraccion) foto(nombre) tick(n) clic(selector) escribe(selector, texto) espera(ms) p (página de Playwright)
const { chromium } = require('playwright');
const a = process.argv.slice(2), op = {}; for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { op[a[i].slice(2)] = a[i + 1]; a.splice(i, 2); i--; }
const [pre, id, W = '1440', H = '900', M = ''] = a, w = +W, h = +H, puerto = op.puerto || 4600;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(op.dpr || 1), isMobile: !!M, hasTouch: !!M, reducedMotion: op.calma ? 'reduce' : 'no-preference' });
  const p = await c.newPage(); p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(1, 3).join(' ')));
  p.on('console', (m) => (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|swiftshader|ReadPixels/i.test(m.text())) || /Yupeed/.test(m.text())) && console.log('[' + m.type() + ']', m.text().slice(0, 600)));
  await p.addInitScript(() => { let q = [], t = 0; window.requestAnimationFrame = (f) => q.push(f); window.__flush = () => { t += 33.3; const a = q; q = []; a.forEach((f) => f(t)); }; });
  await p.goto(`http://localhost:${puerto}/${op.query || ''}`);
  await p.waitForFunction(() => window.yupeed || document.documentElement.classList.contains('sin-3d'), null, { timeout: 20000, polling: 100 });
  const tick = (k = 1) => p.evaluate((k) => { const m = window.yupeed?.mundo; if (!m) { for (let i = 0; i < k; i++) window.__flush(); return; } const f = m.pintar; m.pintar = () => {}; for (let i = 0; i < k - 1; i++) window.__flush(); m.pintar = f; window.__flush(); }, k);
  const espera = (ms) => p.waitForTimeout(ms);
  const va = async (x, ms = 900) => { await p.evaluate((x) => { location.hash = x; }, x); for (let i = 0; i < 6; i++) { await espera(ms / 6); await tick(6); } await tick(40); };
  const en = async (t, f = 0, n = 60) => { await p.evaluate(([t, f]) => { const e = document.querySelector(`[data-vista]:not([hidden]) [data-tramo="${t}"]`), r = e.getBoundingClientRect(); window.scrollTo(0, r.top + scrollY + Math.max(0, r.height - innerHeight) * f); }, [t, f]); await espera(70); await tick(n); };
  const foto = async (n, o = {}) => { await espera(o.pausa ?? 300); await p.screenshot({ path: `${pre}-${n}.png` }); };
  const clic = (s, i = 0) => p.evaluate(([s, i]) => document.querySelectorAll(s)[i].click(), [s, i]);
  const escribe = async (s, t) => p.evaluate(([s, t]) => { const e = document.querySelector(s); e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, [s, t]);
  const t0 = Date.now();
  try {
    if (op.guion) await new (Object.getPrototypeOf(async () => {}).constructor)('p', 'va', 'en', 'foto', 'tick', 'clic', 'escribe', 'espera', 'w', 'h', op.guion)(p, va, en, foto, tick, clic, escribe, espera, w, h);
    else {
      await va(id);
      const ts = await p.evaluate(() => [...document.querySelectorAll('[data-vista]:not([hidden]) [data-tramo]')].map((e) => [e.dataset.tramo, e.offsetHeight / innerHeight]));
      for (const [t, k] of ts) { const n = k > 2.6 ? [0.12, 0.38, 0.64, 0.95] : k > 1.6 ? [0.3, 0.9] : [0]; for (const f of n) { await en(t, f); await foto(t + (n.length > 1 ? '-' + Math.round(f * 100) : '')); } }
    }
  } catch (e) { console.log('[guion]', e.message.split('\n').slice(0, 3).join(' ')); }
  console.log('listo', Date.now() - t0, 'ms'); await b.close();
})();
