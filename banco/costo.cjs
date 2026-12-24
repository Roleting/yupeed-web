// Costo de CPU por cuadro (sin contar la GPU), dibujos, triángulos y peso descargado.
const { chromium } = require('playwright'); const zlib = require('zlib'); const fs = require('fs'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [n, w, h, movil] of [['escritorio', 1440, 900, false], ['móvil', 390, 844, true]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil }); const p = await c.newPage();
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await p.goto('http://localhost:4600/'); await p.waitForFunction(() => window.yupeed, null, { timeout: 15000, polling: 100 });
    const r = await p.evaluate(() => {
      const m = window.yupeed.mundo, mide = (k = 240) => { for (let i = 0; i < 40; i++) m.actualizar(0.016); const v = []; for (let i = 0; i < k; i++) { const t = performance.now(); m.actualizar(0.016); v.push(performance.now() - t); } v.sort((a, b) => a - b); return { media: +(v.reduce((a, b) => a + b) / k).toFixed(3), p95: +v[Math.floor(k * 0.95)].toFixed(3) }; };
      const o = {}; o.portada = mide(); m.asentar(1); m.p = 1; o.teclado = mide(); m.elegir('medida'); o.transformando = mide(60);
      m.pintar(); o.dibujos = m.r.info.render.calls; o.triangulos = m.r.info.render.triangles; o.geometrias = m.r.info.memory.geometries; o.texturas = m.r.info.memory.textures;
      m.irA('automatizaciones'); m.tramo.linea = 1; m.tramo.s = 2; o.apartado = mide(); m.pintar(); o.dibujosAp = m.r.info.render.calls; o.triangulosAp = m.r.info.render.triangles; return o;
    });
    console.log(n, JSON.stringify(r)); await c.close();
  }
  await b.close();
  const todo = []; const anda = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const f = path.join(d, e.name); if (e.isDirectory()) anda(f); else todo.push(f); }); anda('dist2');
  let bruto = 0, gz = 0; for (const f of todo) { const x = fs.readFileSync(f); const t = zlib.gzipSync(x).length; bruto += x.length; gz += Math.min(t, x.length); }
  console.log('peso', todo.length, 'archivos', (bruto / 1024).toFixed(0), 'KB,', (gz / 1024).toFixed(0), 'KB comprimidos');
  for (const f of todo.map((f) => [f, zlib.gzipSync(fs.readFileSync(f)).length]).sort((a, b) => b[1] - a[1]).slice(0, 7)) console.log('  ', f[0].replace('dist2/', ''), (f[1] / 1024).toFixed(0) + ' KB');
})();
