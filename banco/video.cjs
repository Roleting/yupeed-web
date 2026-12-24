// Graba la página cuadro a cuadro con reloj virtual (este entorno no tiene GPU).
// node banco/video.cjs guion.cjs salida.mp4 [puerto]
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
(async () => {
  const [, , guion, salida, puerto = '4600'] = process.argv; const G = require(path.resolve(guion)); const FPS = +(process.env.FPS || G.fps || 30), DT = 1000 / FPS;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: G.w, height: G.h }, deviceScaleFactor: G.escala ?? 1, isMobile: !!G.movil, hasTouch: !!G.movil });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.addInitScript(() => {
    let t = 0, id = 1, rafs = []; const tm = new Map();
    window.requestAnimationFrame = (f) => { rafs.push(f); return id++; }; window.requestIdleCallback = (f) => window.setTimeout(f, 20);
    window.setTimeout = (f, ms = 0, ...a) => { const i = id++; tm.set(i, [t + ms, () => f(...a)]); return i; }; window.clearTimeout = (i) => tm.delete(i);
    performance.now = () => t; window.__t = () => t;
    window.__avanza = (dt) => { const fin = t + dt; for (;;) { let k = null, m = Infinity; for (const [i, [w]] of tm) if (w <= fin && w < m) { m = w; k = i; } if (k === null) break; const f = tm.get(k)[1]; tm.delete(k); t = Math.max(t, m); f(); } t = fin; const a = rafs; rafs = []; a.forEach((f) => f(t)); };
  });
  await p.goto(`http://localhost:${puerto}/${G.ruta ?? ''}`);
  await p.evaluate((movil) => {
    const d = document.createElement('div'); d.id = 'cursorv';
    d.style.cssText = movil ? 'position:fixed;z-index:99;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgb(191 164 250/.55);border:2px solid #151318;opacity:0;pointer-events:none' : 'position:fixed;z-index:99;width:24px;height:30px;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 30%27%3E%3Cpath d=%27M2 2v21l5.6-5 3.7 8.6 4-1.8-3.7-8.4H19z%27 fill=%27%23fff%27 stroke=%27%23151318%27 stroke-width=%272%27/%3E%3C/svg%3E")';
    document.body.append(d);
  }, !!G.movil);
  const cdp = await c.newCDPSession(p); await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: G.ritmo ?? 0.09 });
  for (let i = 0; i < 400 && !(await p.evaluate(() => !!window.yupeed)); i++) { await p.waitForTimeout(100); }
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'medium', '-movflags', '+faststart', salida], { stdio: ['pipe', 'inherit', 'inherit'] });
  let mx = G.w * 0.6, my = G.h * 0.45, n = 0; const t0 = Date.now(); const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const cuadro = async () => { await p.evaluate((dt) => window.__avanza(dt), DT); const im = await p.screenshot({ type: 'jpeg', quality: 90 }); if (!ff.stdin.write(im)) await new Promise((r) => ff.stdin.once('drain', r)); n++; };
  const cursor = (x, y, o = 1, s = 1) => p.evaluate(([x, y, o, s]) => { const d = document.getElementById('cursorv'); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.opacity = o; d.style.transform = `scale(${s})`; }, [x, y, o, s]);
  const centro = async (s) => { if (Array.isArray(s)) return s; const q = await p.locator(s).first().boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
  const K = {
    p, salta: async (ms) => { for (let i = 0; i < Math.round(ms / DT); i++) { await p.evaluate((dt) => window.__avanza(dt), DT); if (i % 6 === 0) await p.waitForTimeout(4); } await p.waitForTimeout(400); },
    espera: async (ms) => { for (let i = 0; i < Math.round(ms / DT); i++) await cuadro(); },
    mueve: async (s, ms = 600) => { const [x, y] = await centro(s), a = mx, bb = my, k = Math.max(1, Math.round(ms / DT)); for (let i = 1; i <= k; i++) { const e = ease(i / k); mx = a + (x - a) * e; my = bb + (y - bb) * e; if (!G.movil) await p.mouse.move(mx, my); await cursor(mx, my, G.movil ? 0 : 1); await cuadro(); } },
    clic: async (s, ms = 500) => { if (!G.movil) { await K.mueve(s, ms); await cursor(mx, my, 1, 0.8); await cuadro(); await p.mouse.down(); await p.mouse.up(); await cursor(mx, my); await cuadro(); } else { const [x, y] = await centro(s); for (const o of [0.5, 1, 1]) { await cursor(x, y, o, 1.3 - o * 0.3); await cuadro(); } await p.touchscreen.tap(x, y); for (const o of [0.7, 0.35, 0]) { await cursor(x, y, o, 1 + (1 - o) * 0.4); await cuadro(); } } },
    baja: async (y, ms = 1500) => { const a = await p.evaluate(() => scrollY), z = typeof y === 'number' ? y : await p.evaluate(([q, m]) => { const e = document.querySelectorAll(q)[0], r = e.getBoundingClientRect(); return m === 'centro' ? r.top + scrollY + r.height / 2 - innerHeight / 2 : r.top + scrollY + (m || 0); }, y), k = Math.round(ms / DT); for (let i = 1; i <= k; i++) { await p.evaluate((v) => window.scrollTo(0, v), a + (z - a) * ease(i / k)); await cuadro(); } },
    escribe: async (s, t) => { await p.locator(s).focus(); for (const l of t) { await p.keyboard.type(l); await cuadro(); await cuadro(); } },
  };
  try { await G.guion(K); } catch (e) { console.log('[guion]', e.message.split('\n').slice(0, 2).join(' ')); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(salida, n, 'cuadros', ((Date.now() - t0) / 1000).toFixed(0) + 's', ((Date.now() - t0) / n).toFixed(0) + 'ms/cuadro'); await b.close();
})();
