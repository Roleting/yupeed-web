// Apartado: el mensaje pasa por cinco estaciones.
module.exports = { w: 1280, h: 800, ruta: '#automatizaciones', guion: async (k) => {
  await k.salta(2600); await k.mueve([700, 640], 30); await k.espera(500);
  const m = await k.p.evaluate(() => window.yupeed.m());
  for (let i = 0; i < 5; i++) { await k.baja(m.pasos + m.pasoAlto * (i + 0.5) - 400, i ? 1700 : 1500); await k.espera(i === 0 ? 900 : 1000); }
  await k.baja(m.negocio, 1700); await k.espera(700);
} };
