// Ejemplo por horas y demo: falla, se arregla y funciona.
module.exports = { w: 1280, h: 800, ruta: '#automatizaciones/ejemplo', guion: async (k) => {
  await k.salta(2600);
  await k.clic('[data-momentos] label:nth-child(2)', 500); await k.espera(1500);
  await k.clic('[data-momentos] label:nth-child(1)', 350); await k.espera(1700);
  await k.baja(['#demo', 0], 1700); await k.espera(500);
  await k.clic('[data-correr]', 600); await k.espera(5200);
  await k.clic('[data-agrega=agenda]', 500); await k.espera(500);
  await k.clic('[data-agrega=avisar]', 400); await k.espera(500);
  await k.clic('[data-correr]', 500); await k.espera(7700);
  await k.baja(await k.p.evaluate(() => document.querySelector('[data-resultado]').getBoundingClientRect().bottom + scrollY - innerHeight + 70), 1200); await k.espera(700);
  for (const n of [1, 2, 3, 4, 5]) { const s = `.carriles__marca:text-is("${n}")`; if (await k.p.locator(s).count()) { await k.mueve(s, 260); await k.espera(420); } }
} };
