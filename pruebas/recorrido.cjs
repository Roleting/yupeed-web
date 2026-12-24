// Recorrido de comportamiento sobre la página compilada.
// Uso: node pruebas/recorrido.cjs [puerto] [grupo...]   (sin grupos corre todos)
// Los grupos usan el modo sin 3D cuando el 3D no interviene, para que sea rápido en equipos sin GPU.
const { chromium } = require('playwright');
const URL = `http://localhost:${process.argv[2] ?? 4600}/`;
let fallas = 0;
const dice = (ok, que, extra = '') => { if (!ok) fallas++; console.log(`${ok ? 'bien ' : 'FALLA'} ${que}${extra ? `  (${extra})` : ''}`); };
const ARGS = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

async function pagina(b, ruta, o = {}) {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, ...o });
  const p = await c.newPage(); p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => dice(false, `error de página en ${ruta}`, e.message));
  await p.goto(URL + ruta); await p.waitForTimeout(450);
  return p;
}
const vista = (p) => p.evaluate(() => document.body.dataset.vistaActual);
const visibles = (p) => p.evaluate(() => [...document.querySelectorAll('[data-vista]:not([hidden])')].map((e) => e.dataset.vista).join());
const ruta = async (p, h, ms = 450) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(ms); };
const marca = (p, q) => p.evaluate((q) => { const e = document.querySelector(q); e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); e.dispatchEvent(new Event('input', { bubbles: true })); }, q);

const grupos = {
  async menu(b) {
    const p = await pagina(b, '?sin3d#automatizaciones');
    await p.click('[data-abre-menu]');
    dice(await p.evaluate(() => document.querySelector('#contenido').inert), 'con el menú abierto, lo de atrás queda inerte');
    let fuera = 0; for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.querySelector('#contenido').contains(document.activeElement))) fuera++; }
    dice(!fuera, 'el tabulador no se escapa detrás del menú');
    await p.focus('.menu a'); await p.keyboard.press('Escape');
    dice(await p.evaluate(() => document.activeElement.matches('[data-abre-menu]') && !document.querySelector('#contenido').inert), 'Escape cierra y devuelve el foco');
    await p.click('[data-abre-menu]'); await p.mouse.move(640, 760); await p.mouse.wheel(0, 500); await p.waitForTimeout(300);
    dice(await p.evaluate(() => document.querySelector('#menu').hidden), 'el menú se guarda al desplazarse');
    await p.evaluate(() => { document.querySelector('.saltar').focus(); }); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    dice((await vista(p)) === 'automatizaciones' && await p.evaluate(() => document.activeElement.id === 't-auto'), '«Ir al contenido» se queda en el mismo espacio');
    await p.click('[data-abre-menu]'); await p.click('.menu a[data-solucion=ia]'); await p.waitForTimeout(700);
    dice(await p.evaluate(() => document.activeElement.id === 't-ia' && document.body.dataset.vistaActual === 'ia'), 'el menú normal entra directo a esa solución');
    await p.click('[data-abre-menu]'); await p.click('.menu__demo[data-solucion=automatizaciones]'); await p.waitForTimeout(700);
    dice((await vista(p)) === 'automatizaciones' && (await p.evaluate(() => location.hash)) === '#automatizaciones/demo', 'y también directo a su demo');
  },
  async rutas(b) {
    const p = await pagina(b, '?sin3d');
    for (const [h, v] of [['#automatizaciones/demo', 'automatizaciones'], ['#cotizar', 'cotizar'], ['#soluciones', 'inicio'], ['#automatizaciones', 'automatizaciones'], ['#inicio', 'inicio'], ['#no-existe', 'inicio'], ['#automatizaciones/1', 'automatizaciones'], ['#%', 'inicio']]) { await ruta(p, h); dice((await visibles(p)) === v, `ruta ${h}`); }
    await ruta(p, '#automatizaciones'); await ruta(p, '#automatizaciones/demo');
    await p.waitForFunction(() => Math.abs(document.querySelector('#demo').getBoundingClientRect().top) < 40, null, { timeout: 6000 }).catch(() => {});
    dice(await p.evaluate(() => document.activeElement.id === 't-demo' && Math.abs(document.querySelector('#demo').getBoundingClientRect().top) < 40), 'el enlace a la demo lleva la vista y el foco');
    await ruta(p, '#inicio'); await ruta(p, '#cotizar'); await p.goBack(); await p.waitForTimeout(450);
    dice((await visibles(p)) === 'inicio', 'el botón Atrás del navegador vuelve');
    await p.evaluate(() => { for (const h of ['#cotizar', '#automatizaciones', '#inicio', '#cotizar', '#automatizaciones/demo']) location.hash = h; }); await p.waitForTimeout(900);
    dice((await visibles(p)) === 'automatizaciones', 'cambios de ruta muy seguidos terminan en el último');
    await ruta(p, '#inicio'); await p.click('.portada a[href="#cotizar"]'); await p.waitForTimeout(90); await p.click('.marca'); await p.waitForTimeout(800);
    dice((await visibles(p)) === 'inicio' && (await p.evaluate(() => location.hash)) === '#inicio', 'arrepentirse a los 0,1 s deja la dirección y la pantalla de acuerdo');
    const q = await pagina(b, '?sin3d#%'); dice((await visibles(q)) === 'inicio', 'una dirección ilegible no detiene la página');
    const r = await pagina(b, '?sin3d#automatizaciones/ejemplo');
    dice(await r.evaluate(() => Math.abs(document.querySelector('#ejemplo').getBoundingClientRect().top) < 40), 'sin 3D, el enlace directo cae en su sitio');
    await r.evaluate(() => scrollTo(0, document.querySelector('#tu-tiempo').offsetTop)); await r.waitForTimeout(700); const y0 = await r.evaluate(() => scrollY); await r.reload(); await r.waitForTimeout(600);
    dice(Math.abs((await r.evaluate(() => scrollY)) - y0) < 60, 'al recargar sigues en el mismo punto');
    await r.click('.cabecera a[href="#cotizar"]', { force: true }).catch(() => {}); await ruta(r, '#cotizar'); await r.goBack(); await r.waitForTimeout(600);
    dice(Math.abs((await r.evaluate(() => scrollY)) - y0) < 60 && (await visibles(r)) === 'automatizaciones', 'con Atrás vuelves al punto donde estabas');
  },
  async demo(b) {
    const p = await pagina(b, '?sin3d#automatizaciones/demo');
    const chat = () => p.evaluate(() => [...document.querySelectorAll('.burbuja')].map((x) => x.textContent || 'escribiendo'));
    const corre = async (ms = 16000) => { await p.click('[data-correr]'); await p.waitForSelector('[data-resultado]:not([hidden])', { timeout: ms }); return p.textContent('[data-res-titulo]'); };
    dice(/esperando/.test(await corre()), 'el flujo incompleto deja al cliente esperando');
    dice(await p.evaluate(() => [...document.querySelectorAll('.modulo__ordena button:not(:disabled)')].every((x) => getComputedStyle(x).visibility === 'visible')), 'tras la prueba se puede mover y quitar pasos');
    dice(await p.evaluate(() => Math.abs(document.querySelector('#tu-tiempo').getBoundingClientRect().top - document.querySelector('.ap-demo').getBoundingClientRect().bottom) < 2), 'el resultado empuja lo que sigue sin taparlo');
    for (const s of ['agenda', 'avisar', 'recordar']) await p.click(`[data-agrega=${s}]`);
    dice(/Ponlo a prueba/.test(await p.textContent('[data-reto]')), 'al cambiar el flujo, Zip deja de repetir el resultado anterior');
    await p.focus('[aria-label="Mover Sacar los datos después"]'); await p.keyboard.press('Enter'); await p.focus('[aria-label="Mover Sacar los datos antes"]'); await p.keyboard.press('Enter');
    dice(await p.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Mover Sacar los datos después'), 'al llegar al borde el foco pasa a la otra flecha');
    await p.click('[data-correr]'); await p.waitForFunction(() => /Más tarde/.test(document.querySelector('[data-chat]').textContent), null, { timeout: 14000 });
    await p.click('[data-reiniciar]'); await p.waitForTimeout(1600);
    dice((await chat()).length === 1, 'reiniciar a media corrida no deja burbujas sueltas', (await chat()).join(' | '));
  },
  async casos(b) {
    const p = await pagina(b, '?sin3d#automatizaciones/demo');
    for (const s of ['agenda', 'avisar']) await p.click(`[data-agrega=${s}]`);
    for (const [k, txt] of [['raro', 'no inventó'], ['incompleto', 'Reserva confirmada']]) {
      await marca(p, `[name=caso][value=${k}]`); await p.click('[data-correr]'); await p.waitForSelector('[data-resultado]:not([hidden])', { timeout: 16000 });
      const t = await p.textContent('[data-res-titulo]'); dice(t.includes(txt), `mensaje ${k}: «${t}»`);
    }
    await marca(p, '[name=rubro][value=dental]'); await p.waitForTimeout(100);
    dice(/quiero una cita/.test(await p.textContent('[data-chat]')) && (await p.textContent('[data-negocio]')) === 'una clínica dental', 'al cambiar de rubro cambian la demo y el ejemplo');
  },
  async cotizador(b) {
    const p = await pagina(b, '?sin3d#cotizar/automatizaciones');
    dice(/Automatizaciones/.test(await p.textContent('[data-marcados]')), 'el servicio llega marcado desde el apartado');
    dice(await p.evaluate(() => document.querySelector('[data-vuelve]').hidden), '«Otra solución» no tapa el formulario');
    await p.click('[data-marcados] button'); await p.reload(); await p.waitForTimeout(450);
    dice(!(await p.isVisible('[data-marcados]')), 'el servicio que quitas no vuelve al recargar');
    await p.click('[data-sigue]'); dice((await p.textContent('[data-paso="0"] [data-error]')).length > 5, 'sin respuesta no avanza y explica por qué');
    await marca(p, '[value="Responder más rápido"]'); await p.click('[data-sigue]'); await marca(p, '[name=negocio][value=Otro]'); await p.fill('#c-otro', 'Florería'); await p.click('[data-sigue]');
    await p.click('[data-sigue]'); dice((await p.textContent('[data-paso="2"] [data-error]')).length > 5, 'pide nombre y contacto');
    await p.fill('#c-nombre', 'Prueba'); await p.fill('#c-contacto', '900 111 222'); await p.click('[data-sigue]'); await p.waitForTimeout(150);
    let t = await p.inputValue('#c-texto');
    dice(/florería/i.test(t) && /responder más rápido/i.test(t) && /Prueba/.test(t) && /900 111 222/.test(t), 'el mensaje reúne las respuestas', t.replace(/\n/g, ' / '));
    dice(/no se envía nada/.test(await p.textContent('#cotizar [data-estado]')), 'dice claramente que no se envía nada');
    await p.fill('#c-texto', `${t}\nNota mía`); await p.reload(); await p.waitForTimeout(450);
    dice(/Nota mía/.test(await p.inputValue('#c-texto')), 'lo que escribes a mano en el mensaje sobrevive a recargar');
    await p.click('[data-ir="2"]'); await p.fill('#c-contacto', '900 333 444'); await p.click('[data-sigue]'); await p.waitForTimeout(150);
    dice(await p.isVisible('[data-choque]') && /Nota mía/.test(await p.inputValue('#c-texto')), 'si cambias un dato después, avisa y no borra lo tuyo');
    await p.click('[data-actualiza]'); t = await p.inputValue('#c-texto');
    dice(/900 333 444/.test(t) && !(await p.isVisible('[data-choque]')), 'al actualizar, el mensaje lleva el dato nuevo');
    await p.click('[data-ir="2"]'); await p.fill('#c-nombre', ''); await p.click('[data-ir="3"]'); await p.waitForTimeout(150);
    dice(await p.isVisible('[data-paso="2"]') && (await p.textContent('[data-paso="2"] [data-error]')).length > 5, 'no se llega al resumen sin nombre, ni por los pasos de arriba');
  },
  async copiar(b) {
    const datos = JSON.stringify({ d: { objetivo: ['Responder más rápido'], servicio: [], negocio: 'Tienda', otro: '', hoy: '', presupuesto: '', plazo: '', nombre: 'Prueba', contacto: '900111222', empresa: '', detalle: '' }, p: 3, l: 3 });
    const abre = async (o) => { const c = await b.newContext({ viewport: { width: 1280, height: 800 }, ...o }); await c.addInitScript((d) => sessionStorage.setItem('yupeed-cotizacion', d), datos); const p = await c.newPage(); await p.goto(`${URL}?sin3d#cotizar`); await p.waitForTimeout(450); return p; };
    const p = await abre({ permissions: ['clipboard-read', 'clipboard-write'] }); await p.click('[data-sigue]'); await p.waitForTimeout(200);
    dice(/Copiada/.test(await p.textContent('#cotizar [data-estado]')) && /Prueba/.test(await p.evaluate(() => navigator.clipboard.readText())), 'copia de verdad la consulta');
    const q = await abre({}); await q.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('bloqueado')); }); await q.click('[data-sigue]'); await q.waitForTimeout(200);
    dice(!/Listo/.test(await q.textContent('[data-globo]')) && /no permitió/.test(await q.textContent('#cotizar [data-estado]')), 'si no se pudo copiar, Zip no dice que sí');
  },
  async horas(b) {
    const p = await pagina(b, '?sin3d#automatizaciones/tu-tiempo');
    const pon = (n, v) => p.evaluate(([n, v]) => { const e = document.querySelector(`[name=${n}]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [n, v]);
    await pon('mensajes', 1); dice((await p.textContent('#tu-tiempo [data-cuenta]')).startsWith('1 mensaje ×'), 'singular correcto en la cuenta');
    await pon('mensajes', 12); await pon('minutos', 4); await pon('dias', 10);
    dice((await p.textContent('[data-horas]')).trim() === '8 h' && /una jornada/.test(await p.getAttribute('[data-muro]', 'aria-label')), '12 × 4 × 10 = 8 h, una jornada');
  },
  async anchos(b) {
    const malos = [], cortados = [];
    await Promise.all([[320, 568], [360, 640], [390, 844], [430, 932], [600, 960], [744, 1133], [820, 1180], [844, 390], [1024, 768], [1180, 820], [1366, 768], [1920, 1080], [2560, 1440]].map(async ([w, h]) => {
      const p = await pagina(b, '?sin3d', { viewport: { width: w, height: h } });
      for (const r of ['#inicio', '#soluciones', '#distrito', '#automatizaciones', '#cotizar/automatizaciones']) {
        await ruta(p, r, 420);
        await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => 0))));
        const s = await p.evaluate(() => { const v = document.querySelector('[data-vista]:not([hidden])'); const c = [...v.querySelectorAll('button, a, h1, h2, p, label, input:not([type=checkbox]):not([type=radio])')].filter((e) => e.offsetParent && !e.closest('.oculto')).filter((e) => { const q = e.getBoundingClientRect(); return q.width > 1 && (q.right > innerWidth + 1 || q.left < -1); }).map((e) => `${e.tagName} «${e.textContent.trim().slice(0, 24)}»`); return { w: document.documentElement.scrollWidth, c }; });
        if (s.w > w) malos.push(`${w}×${h} ${r}: ${s.w}`); if (s.c.length) cortados.push(`${w}×${h} ${r}: ${s.c.slice(0, 3).join(', ')}`);
      }
      await p.context().close();
    }));
    dice(!malos.length, 'sin desborde horizontal en 13 tamaños y 5 espacios', malos.join('; '));
    dice(!cortados.length, 'ningún texto ni botón sale de la pantalla', cortados.join('; '));
  },
  async lugar(b) {
    const p = await pagina(b, '?sin3d#automatizaciones/demo', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const enPantalla = (q) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 0; }, q);
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500); const a = await enPantalla('#demo');
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); dice(a && await enPantalla('#demo'), 'al girar el teléfono, ida y vuelta, sigues en la demo');
  },
  async calma(b) {
    const p = await pagina(b, '?sin3d', { reducedMotion: 'reduce' });
    const t = () => p.evaluate(() => [document.documentElement.classList.contains('calma'), document.querySelector('[data-movimiento] span').textContent, getComputedStyle(document.querySelector('.cabecera')).transitionProperty]);
    let [c, x, tr] = await t(); dice(c && /apagadas/.test(x) && tr === 'none', 'respeta el movimiento reducido del sistema');
    await p.click('[data-abre-menu]'); await p.click('[data-movimiento]'); [c, x, tr] = await t();
    dice(!c && /encendidas/.test(x) && tr !== 'none', 'si enciendes las animaciones, se encienden de verdad');
    await p.reload(); await p.waitForTimeout(400); [c] = await t(); dice(!c, 'y la elección se recuerda');
  },
  async adjunto(b) {
    const p = await pagina(b, '?sin3d#web/demo');
    await p.click('[data-agrega=precios]'); await p.click('[data-agrega=contacto]'); await ruta(p, '#cotizar/web', 700);
    dice(/lo que armaste/.test(await p.textContent('[data-globo]')), 'Zip dice que la demo viaja contigo');
    await marca(p, '[value="Conseguir más clientes"]'); await p.click('[data-sigue]'); await marca(p, '[name=negocio][value=Tienda]'); await p.click('[data-sigue]'); await p.fill('#c-nombre', 'Prueba'); await p.fill('#c-contacto', '900111222'); await p.click('[data-sigue]'); await p.waitForTimeout(150);
    dice(/Precios, Tu botón de contacto/.test(await p.inputValue('#c-texto')), 'lo que armaste en la demo aparece en el mensaje');
    await p.click('[aria-label^="Quitar lo que armé"]'); await p.waitForTimeout(100); dice(!/Página que armé/.test(await p.inputValue('#c-texto')), 'y se puede quitar');
    const q = await pagina(b, '?sin3d#cotizar/web'); dice(!/lo que armaste/.test(await q.textContent('[data-globo]')), 'si no usaste la demo, no se inventa nada');
  },
  async distrito(b) {
    const p = await pagina(b, '?sin3d#distrito');
    dice(await p.isVisible('#dis-lista') && (await p.locator('#dis-lista a').count()) === 8, 'sin 3D el distrito es una lista con sus ocho lugares');
    await p.click('#dis-lista a[href="#web"]'); await p.waitForTimeout(700);
    dice((await vista(p)) === 'web' && /distrito/.test(await p.textContent('[data-vuelve]')), 'desde la lista se entra al espacio y el botón ofrece volver al distrito');
    const q = await pagina(b, '#distrito'); await q.waitForFunction(() => window.yupeed?.mundo.tiene('distrito'), null, { timeout: 25000 }); await q.waitForTimeout(1200);
    const n = () => q.evaluate(() => +document.querySelector('.dis [data-cuenta]').textContent), hasta = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await q.waitForTimeout(150); } return false; };
    dice((await n()) === 8, 'empieza con ocho mensajes sin responder');
    const toca = (s) => q.evaluate((s) => document.querySelector(s).click(), s); await toca('[data-abre-lista]'); await toca('[data-ir=comercio]'); dice(await hasta(async () => (await n()) === 7), 'Zip corre a la tienda y responde su mensaje');
    dice(await hasta(() => q.evaluate(() => !document.querySelector('[data-tarjeta]').classList.contains('sale') && document.querySelector('[data-t-entrar]').getAttribute('href') === '#comercio')), 'y aparece la puerta a esa solución');
    await q.evaluate(() => document.querySelector('[data-mundo]').focus()); await q.keyboard.down('ArrowLeft'); dice(await hasta(async () => (await n()) === 6), 'con las flechas también se llega (al restaurante)'); await q.keyboard.up('ArrowLeft');
    await q.reload(); await q.waitForFunction(() => window.yupeed?.mundo.tiene('distrito'), null, { timeout: 25000 }); dice(await hasta(async () => (await n()) === 6), 'al volver otro día las luces siguen encendidas');
  },
  async portada(b) {
    const p = await pagina(b, '?sin3d#conceptos');
    dice(await p.evaluate(() => Math.abs(document.querySelector('#conceptos').getBoundingClientRect().top) < 5), 'el enlace a los conceptos cae en su tramo');
    await p.click('[data-concepto="2"]'); await p.waitForTimeout(150);
    dice((await p.textContent('[data-c-nombre]')) === 'El que cuenta' && (await p.getAttribute('[data-c-probar]', 'href')) === '#sistemas/demo', 'cada concepto lleva a su demo');
    await p.click('[data-persona="0"]'); await p.click('[data-persona="2"]'); dice(/Rodrigo y Diego ya están\. Falta uno/.test(await p.textContent('[data-equipo-dice]')), 'el equipo cuenta quién falta');
    await p.click('[data-persona="1"]'); dice(/Zip camina/.test(await p.textContent('[data-equipo-dice]')), 'con los tres, Zip camina');
    dice((await p.locator('.pie nav a').count()) === 5 && !/@|\+51|wa\.me/.test(await p.textContent('.pie')), 'el pie enlaza todo y no muestra un contacto sin confirmar');
  },
  // Con el 3D encendido
  async tramos(b) {
    const p = await pagina(b, ''); await p.waitForFunction(() => window.yupeed, null, { timeout: 25000 });
    const sub = () => p.evaluate(() => window.yupeed.mundo.subActual), hasta = async (f, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await p.waitForTimeout(150); } return false; };
    for (const [h, s] of [['ciudad', 'distrito'], ['conceptos', 'conceptos'], ['equipo', 'equipo'], ['empezar', 'final'], ['soluciones', null]]) { await p.evaluate((h) => { const e = document.getElementById(h); scrollTo(0, e.getBoundingClientRect().top + scrollY + 40); }, h); dice(await hasta(async () => (await sub()) === s && (s === null || await p.evaluate((s) => window.yupeed.mundo.actual === window.yupeed.mundo.escenaDe(s) && !!window.yupeed.mundo.actual, s))), `al llegar a #${h} la escena es ${s ?? 'el teclado del menú'}`); }
  },
  async directo(b) {
    await Promise.all([['ejemplo', { negocio: 1, demo: 0 }, 'gato'], ['demo', { negocio: 1, demo: 1 }, 'automatizaciones']].map(async ([h, t, forma]) => {
      const p = await pagina(b, `#automatizaciones/${h}`); await p.waitForFunction(() => window.yupeed, null, { timeout: 25000 }); await p.waitForTimeout(1500);
      const v = await p.evaluate(() => ({ t: window.yupeed.mundo.tramo, forma: window.yupeed.mundo.zip.forma, guardado: document.querySelector('[data-vuelve]').classList.contains('guardado') }));
      dice(v.t.negocio === t.negocio && v.t.demo === t.demo && v.forma === forma && v.guardado === (h === 'demo'), `con 3D, el enlace directo a «${h}» abre su escena`, `${v.forma}, demo ${v.t.demo}`);
      await p.context().close();
    }));
  },
  async zip(b) {
    const p = await pagina(b, ''); await p.waitForFunction(() => window.yupeed, null, { timeout: 20000 });
    const e = () => p.evaluate(() => ({ forma: window.yupeed.mundo.zip.forma, ficha: document.querySelector('[data-ficha-nombre]').textContent }));
    const cuando = async (f, que) => { let v; for (let i = 0; i < 50; i++) { v = await e(); if (f(v)) break; await p.waitForTimeout(200); } dice(f(v), que, `${v.forma} / ${v.ficha}`); };
    for (let i = 0; i < 16; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => !!document.activeElement.dataset.solucion && !!document.activeElement.closest('[data-teclado]'))) break; }
    dice(await p.evaluate(() => !!document.activeElement.closest('[data-teclado]')), 'con 3D, el tabulador llega a las teclas desde la portada');
    await p.waitForTimeout(400); await p.keyboard.press('ArrowRight'); await cuando((v) => v.forma === 'comercio' && v.ficha === 'Comercio electrónico', 'las flechas cambian a Zip y la ficha a la vez');
    await ruta(p, '#cotizar', 900); await cuando((v) => v.forma === 'gato', 'en el cotizador Zip es gato');
    await ruta(p, '#soluciones', 900); await cuando((v) => v.forma === 'comercio' && v.ficha === 'Comercio electrónico', 'al volver, Zip y la ficha coinciden');
    await ruta(p, '#inicio', 900); await cuando((v) => v.forma === 'gato', 'en la portada Zip vuelve a ser gato');
  },
};
(async () => {
  const b = await chromium.launch(ARGS), t0 = Date.now(), pedidos = process.argv.slice(3);
  const lista = Object.entries(grupos).filter(([n]) => !pedidos.length || pedidos.includes(n));
  await Promise.all(lista.map(async ([n, f]) => { try { await f(b); } catch (e) { dice(false, `grupo ${n}`, e.message.split('\n')[0]); } }));
  await b.close(); console.log(fallas ? `${fallas} fallas` : 'todo bien', `${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(fallas ? 1 : 0);
})();
