module.exports = { w: 390, h: 844, escala: 2, movil: true, guion: async (k) => {
  await k.espera(1900); await k.clic([190, 430]); await k.espera(700);
  await k.baja(['#soluciones', 0], 2600); await k.baja(await k.p.evaluate(() => window.yupeed.m().eleccion + 60), 400); await k.espera(700);
  for (const s of ['comercio', 'ia', 'medida', 'automatizaciones']) { await k.clic(`[data-teclado] [data-solucion=${s}]`); await k.espera(1650); }
  await k.clic('[data-entrar]'); await k.espera(2500);
} };
