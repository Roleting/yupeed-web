module.exports = { w: 390, h: 844, escala: 2, movil: true, ruta: '#automatizaciones/demo', guion: async (k) => {
  await k.salta(2200); await k.espera(900);
  await k.baja(['[data-flujo]', -90], 1100); await k.espera(300);
  await k.clic('[data-agrega=agenda]'); await k.espera(500); await k.clic('[data-agrega=avisar]'); await k.espera(600);
  await k.baja(await k.p.evaluate(() => document.querySelector('[data-correr]').getBoundingClientRect().bottom + scrollY - innerHeight + 120), 700);
  await k.clic('[data-correr]'); await k.baja(['.banco__salida', -78], 700); await k.espera(7300);
  await k.baja(['[data-resultado]', -110], 1000); await k.espera(1300);
} };
