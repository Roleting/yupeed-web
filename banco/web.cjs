// node banco/web.cjs prefijo "ancho x alto" "codigo Node: tick(n) ir(y) foto(n) p (page)" [movil] [query]
const { chromium, devices } = require('playwright');
(async () => {
  const [, , pre, tam, code, movil = '', query = '', extra = ''] = process.argv; const [w, h] = tam.split('x').map(Number);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: !!movil, hasTouch: !!movil, ...(extra ? JSON.parse(extra) : {}) });
  const p = await c.newPage(); p.setDefaultTimeout(4000); let n = 0; const t0 = Date.now();
  p.on('console', (m) => (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|swiftshader|ReadPixels/i.test(m.text()))) && console.log('[' + m.type() + ']', m.text().slice(0, 700)));
  p.on('pageerror', (e) => console.log('[pageerror]', e.message, (e.stack || '').split('\n')[1] || ''));
  await p.addInitScript(() => { let q = []; let t = 0; window.requestAnimationFrame = (f) => q.push(f); window.__flush = () => { t += 33.3; const a = q; q = []; a.forEach((f) => f(t)); }; });
  await p.goto('http://localhost:4500/' + query);
  if (!/sin3d/.test(query)) await p.waitForFunction(() => window.yupeed || document.documentElement.classList.contains('sin-3d'), null, { timeout: 15000, polling: 100 });
  const tick = (k = 1) => p.evaluate((k) => { const m = window.yupeed?.mundo; const f = m && m.pintar; if (m) m.pintar = () => {}; for (let i = 0; i < k - 1; i++) window.__flush(); if (m) m.pintar = f.bind(m); window.__flush(); }, k);
  const ir = async (y) => { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(60); };
  const foto = async (s, o = {}) => { await p.waitForTimeout(o.pausa ?? 350); await p.screenshot({ path: `${pre}-${s}.png`, ...o }); n++; };
  try { await new (Object.getPrototypeOf(async () => {}).constructor)('p', 'tick', 'ir', 'foto', 'w', 'h', code)(p, tick, ir, foto, w, h); } catch (e) { console.log('[prueba]', e.message.split('\n').slice(0, 3).join(' ')); }
  console.log('ok', n, 'fotos', Date.now() - t0, 'ms'); await b.close();
})();
