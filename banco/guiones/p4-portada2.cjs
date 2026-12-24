// Conceptos, equipo y cierre.
module.exports = { w: 1280, h: 800, ruta: '#ciudad', guion: async (k) => {
  await k.salta(1500); await k.baja(['#conceptos', 60], 1700); await k.espera(2300); await k.clic('[data-concepto="1"]', 600); await k.espera(3300);
  const y = await k.p.evaluate(() => document.querySelector('#equipo').getBoundingClientRect().top + scrollY); await k.baja(y - 900, 900); await k.baja(y + 40, 1500); await k.espera(900);
  for (const i of [0, 1, 2]) { await k.clic(`[data-persona="${i}"]`, 480); await k.espera(650); } await k.espera(1100);
  await k.baja(['#empezar', 0], 1700); await k.espera(900); await k.mueve('#empezar [data-cta]', 700); await k.espera(1700);
} };
