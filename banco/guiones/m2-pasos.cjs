module.exports = { w: 390, h: 844, escala: 2, movil: true, ruta: '#automatizaciones', guion: async (k) => {
  await k.salta(2600); await k.espera(300);
  const m = await k.p.evaluate(() => window.yupeed.m());
  for (let i = 0; i < 5; i++) { await k.baja(m.pasos + m.pasoAlto * (i + 0.5) - 422, 1350); await k.espera(700); }
  await k.baja(m.negocio, 1400); await k.espera(500); await k.clic('[data-momentos] label:nth-child(1)'); await k.espera(1300);
} };
