// Lo que todo espacio debe cumplir. node pruebas/espacio.cjs <id> [puerto] [grupos: rutas,anchos,sin3d,calma,costo,teclado,fugas]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [, , id, puerto = '4600', grupos = 'rutas,anchos,sin3d,calma,costo,teclado,fugas'] = process.argv;
const ANCLAS = ['como-funciona', 'ejemplo', 'demo', 'grafico', 'cierre'];
const axe = fs.readFileSync(path.join(__dirname, '../node_modules/axe-core/axe.min.js'), 'utf8');
let ok = 0, mal = 0; const di = (b, t, x = '') => { if (b) ok++; else { mal++; console.log('  FALLA', t, x); } }; const aviso = (t) => console.log('  aviso', t);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const abrir = async (o = {}, q = '', hash = '#' + id) => {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(8000); p.errores = [];
    p.on('pageerror', (e) => p.errores.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.errores.push(m.text()));
    // El 3D no se pinta (ahorra tiempo), pero sus cálculos corren igual.
    await p.addInitScript(() => { let q = [], t = 0; window.requestAnimationFrame = (f) => q.push(f); window.__flush = (n = 1) => { for (let i = 0; i < n; i++) { t += 33.3; const a = q; q = []; a.forEach((f) => f(t)); } }; setInterval(() => { const m = window.yupeed?.mundo; if (m && !m.__sin) { m.__sin = 1; m.__pintar = m.pintar.bind(m); m.pintar = () => {}; } window.__flush(3); }, 40); });
    await p.goto(`http://localhost:${puerto}/${q}${hash}`);
    await p.waitForFunction(() => window.yupeed || document.documentElement.classList.contains('sin-3d'), null, { timeout: 25000, polling: 80 });
    await p.waitForFunction((id) => !document.querySelector(`[data-vista="${id}"]`).hidden, id, { polling: 80 }).catch(() => {}); await p.waitForTimeout(350);
    return p;
  };
  const recorre = (p, n = 14) => p.evaluate(async (n) => { const h = document.documentElement.scrollHeight - innerHeight; for (let i = 0; i <= n; i++) { scrollTo(0, (h * i) / n); await new Promise((r) => setTimeout(r, 45)); } }, n);
  const G = {
    async rutas() {
      const p = await abrir({}, '', '');
      await p.evaluate((id) => { location.hash = id; }, id);
      await p.waitForFunction((id) => document.body.dataset.vistaActual === id, id, { polling: 60, timeout: 6000 }).catch(() => {});
      di(await p.evaluate((id) => document.body.dataset.vistaActual === id, id), 'el enlace abre el espacio');
      await p.waitForTimeout(300);
      di(await p.evaluate(() => document.activeElement?.tagName === 'H1'), 'el foco llega al título h1');
      di(await p.evaluate(() => /Yupeed/.test(document.title) && !/Del caos/.test(document.title)), 'título de la pestaña propio');
      for (const a of ANCLAS) {
        const hay = await p.evaluate(([id, a]) => !!document.querySelector(`[data-vista="${id}"] [data-ancla="${a}"]`), [id, a]); di(hay, `existe data-ancla="${a}"`); if (!hay) continue;
        await p.evaluate(([id, a]) => { location.hash = `${id}/${a}`; }, [id, a]);
        // El desplazamiento suave termina cuando la página deja de moverse.
        for (let i = 0, y0 = -1; i < 20; i++) { await p.waitForTimeout(160); const y1 = await p.evaluate(() => scrollY); if (y1 === y0 && i > 2) break; y0 = y1; }
        const y = await p.evaluate(([id, a]) => document.querySelector(`[data-vista="${id}"] [data-ancla="${a}"]`).getBoundingClientRect().top, [id, a]);
        const fin = await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 3);
        di(Math.abs(y) < 5 || fin, `#${id}/${a} llega a su tramo`, y);
      }
      const cta = await p.evaluate((id) => { const a = document.querySelector(`[data-vista="${id}"] [data-ancla="cierre"] a[href="#cotizar/${id}"]`); a?.click(); return !!a; }, id); di(cta, 'el cierre lleva a cotizar este servicio'); await p.waitForTimeout(900);
      di(await p.evaluate((id) => document.body.dataset.vistaActual === 'cotizar' && document.querySelector(`[name="servicio"][value="${id}"]`).checked, id), 'el servicio llega marcado al cotizador');
      await p.goBack(); await p.waitForTimeout(900); di(await p.evaluate((id) => document.body.dataset.vistaActual === id, id), 'Atrás vuelve al espacio');
      di(!p.errores.length, 'sin errores en consola', p.errores.slice(0, 3).join(' | ')); await p.context().close();
    },
    async anchos() {
      for (const [w, h, t] of [[320, 568, 1], [390, 844, 1], [768, 1024, 1], [844, 390, 1], [1024, 768, 0], [1366, 625, 0], [1440, 900, 0], [1920, 1080, 0]]) {
        const p = await abrir({ viewport: { width: w, height: h }, isMobile: !!t, hasTouch: !!t }); await recorre(p, 8);
        const r = await p.evaluate((id) => {
          const v = document.querySelector(`[data-vista="${id}"]`), W = document.documentElement.clientWidth, fuera = [], chicos = [], tapados = [];
          for (const e of v.querySelectorAll('h1,h2,h3,p,button,a,input,label,li,dt,dd,figcaption')) {
            const c = e.getBoundingClientRect(); if (!c.width || !c.height || e.closest('[aria-hidden="true"],svg,.oculto,[data-puede-salir]') || getComputedStyle(e).visibility === 'hidden') continue;
            if (c.left < -2 || c.right > W + 2) fuera.push(`${e.tagName}.${e.className} «${(e.textContent || '').trim().slice(0, 24)}» ${Math.round(c.left)}..${Math.round(c.right)}`);
            if (e.matches('button,a.tecla,input:not([type=range]):not([type=radio]):not([type=checkbox])') && Math.min(c.width, c.height) < 30) chicos.push(`${e.tagName}.${e.className} ${Math.round(c.width)}x${Math.round(c.height)}`);
          }
          return { ancho: document.documentElement.scrollWidth - W, fuera: fuera.slice(0, 5), chicos: [...new Set(chicos)].slice(0, 5) };
        }, id);
        di(r.ancho <= 1, `${w}x${h}: sin desborde horizontal`, r.ancho); di(!r.fuera.length, `${w}x${h}: ningún texto ni botón fuera de la pantalla`, r.fuera.join(' | ')); di(!r.chicos.length, `${w}x${h}: botones de buen tamaño`, r.chicos.join(' | '));
        di(!p.errores.length, `${w}x${h}: sin errores`, p.errores.slice(0, 2).join(' | ')); await p.context().close();
      }
    },
    async sin3d() {
      for (const [w, h] of [[1440, 900], [390, 844]]) {
        const p = await abrir({ viewport: { width: w, height: h } }, '?sin3d'); await recorre(p, 6); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(200);
        const v = await p.evaluate((id) => [...document.querySelectorAll(`[data-vista="${id}"] > section`)].filter((s) => { const f = getComputedStyle(s).backgroundColor; return f === 'rgba(0, 0, 0, 0)' && !s.querySelector('[data-luz]'); }).map((s) => s.className), id);
        di(!v.length, `sin 3D ${w}: cada tramo tiene su fondo (data-luz o data-tapa)`, v.join(', '));
        await p.addScriptTag({ content: axe });
        const a = await p.evaluate(async (id) => { const r = await window.axe.run(document.querySelector(`[data-vista="${id}"]`), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }); return r.violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}`); }, id);
        di(!a.length, `sin 3D ${w}: accesibilidad (axe WCAG 2.2 AA)`, '\n    ' + a.join('\n    ')); di(!p.errores.length, `sin 3D ${w}: sin errores`, p.errores.slice(0, 2).join(' | ')); await p.context().close();
      }
    },
    async calma() {
      const p = await abrir({ reducedMotion: 'reduce' }); await recorre(p); di(await p.evaluate(() => document.documentElement.classList.contains('calma')), 'respeta movimiento reducido');
      const q = await p.evaluate(async () => { const m = window.yupeed?.mundo; if (!m) return null; const g = m.zip.grupo.position.clone(); window.__flush(30); return g.distanceTo(m.zip.grupo.position); }); di(q !== null && q < 0.02, 'con movimiento reducido Zip se queda quieto', q); di(!p.errores.length, 'calma: sin errores', p.errores.slice(0, 2).join(' | ')); await p.context().close();
    },
    async costo() {
      for (const [n, o] of [['escritorio', {}], ['móvil', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
        const p = await abrir(o); await p.waitForTimeout(500);
        const r = await p.evaluate(async (id) => {
          const m = window.yupeed.mundo, sal = []; m.resolucion(0.5);
          for (const s of document.querySelectorAll(`[data-vista="${id}"] [data-tramo]:not([data-tapa])`)) {
            scrollTo(0, s.getBoundingClientRect().top + scrollY + Math.max(0, s.offsetHeight - innerHeight) * 0.5); await new Promise((r) => setTimeout(r, 260));
            const v = []; for (let i = 0; i < 90; i++) { const t = performance.now(); m.actualizar(0.016); v.push(performance.now() - t); } v.sort((a, b) => a - b);
            m.__pintar(); const I = m.r.info; sal.push({ t: s.dataset.tramo, ms: +v[45].toFixed(2), p95: +v[85].toFixed(2), dib: I.render.calls, tri: Math.round(I.render.triangles / 1000), tex: I.memory.textures });
          } return sal;
        }, id);
        r.forEach((x) => { const t = `${n} ${x.t}: ${x.ms} ms (p95 ${x.p95}), ${x.dib} dibujos, ${x.tri} mil triángulos, ${x.tex} texturas`; console.log('   ', t); di(x.ms < 2.2, `${t}: cálculo por cuadro alto`); di(x.dib <= 45, `${t}: demasiados dibujos`); di(x.tri <= 320, `${t}: demasiados triángulos`); }); await p.context().close();
      }
    },
    async teclado() {
      const p = await abrir({}, '?sin3d'); const vistos = []; await p.evaluate((id) => document.querySelector(`[data-vista="${id}"] h1`).focus(), id);
      for (let i = 0; i < 90; i++) { await p.keyboard.press('Tab'); const e = await p.evaluate((id) => { const a = document.activeElement, v = document.querySelector(`[data-vista="${id}"]`); if (!v.contains(a)) return null; const c = a.getBoundingClientRect(), s = getComputedStyle(a), h = a.nextElementSibling ? getComputedStyle(a.nextElementSibling) : s; return { n: `${a.tagName}.${a.className} ${(a.textContent || a.name || '').trim().slice(0, 20)}`, ver: c.width > 0 && c.bottom > 0 && c.top < innerHeight, foco: s.outlineStyle !== 'none' || h.outlineStyle !== 'none', fin: !!a.closest('[data-ancla="cierre"]') }; }, id); if (!e) break; vistos.push(e); }
      di(vistos.some((e) => e.fin), 'con Tab se llega hasta el cierre', vistos.length + ' paradas'); const sinFoco = vistos.filter((e) => !e.foco), ocultos = vistos.filter((e) => !e.ver); di(!sinFoco.length, 'todo control muestra su foco', sinFoco.slice(0, 3).map((e) => e.n).join(' | ')); di(!ocultos.length, 'el foco siempre se ve en pantalla', ocultos.slice(0, 3).map((e) => e.n).join(' | ')); await p.context().close();
    },
    async fugas() {
      const p = await abrir({}); const g = () => p.evaluate(() => { window.yupeed.mundo.__pintar(); const I = window.yupeed.mundo.r.info.memory; return [I.geometries, I.textures]; }); await p.evaluate(() => window.yupeed.mundo.resolucion(0.5)); await recorre(p); const a = await g();
      for (let i = 0; i < 3; i++) { await p.evaluate(() => { location.hash = 'soluciones'; }); await p.waitForTimeout(700); await p.evaluate((id) => { location.hash = id; }, id); await p.waitForTimeout(900); await recorre(p, 8); } const z = await g();
      di(z[0] <= a[0] + 12 && z[1] <= a[1] + 4, 'entrar y salir no acumula memoria', `${a} → ${z}`); di(!p.errores.length, 'entrar y salir: sin errores', p.errores.slice(0, 2).join(' | '));
      const t = await p.evaluate((id) => { const v = document.querySelector(`[data-vista="${id}"]`).innerText; return ['—', ' · ', '→'].filter((x) => v.includes(x)); }, id); if (t.length) aviso('hay signos que el manual evita: ' + t.join(' ')); await p.context().close();
    },
  };
  for (const g of grupos.split(',')) { const t0 = Date.now(); try { await G[g](); } catch (e) { mal++; console.log('  FALLA', g, e.message.split('\n')[0]); } console.log(`${g}: ${((Date.now() - t0) / 1000).toFixed(1)} s`); }
  await b.close(); console.log(`${id}: ${ok} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
})();
