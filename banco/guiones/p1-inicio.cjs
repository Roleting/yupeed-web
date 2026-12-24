// Portada, caída y menú con Zip.
module.exports = { w: 1280, h: 800, guion: async (k) => {
  await k.espera(1700); await k.mueve([980, 200], 600); await k.mueve([1090, 520], 700); await k.mueve([760, 690], 700); await k.espera(350); await k.mueve([640, 420], 500);
  await k.baja(['#soluciones', 0], 2600); await k.baja(await k.p.evaluate(() => window.yupeed.m().eleccion + 90), 400); await k.espera(700);
  for (const [s, ms] of [['comercio', 1450], ['ia', 1450], ['medida', 1500], ['web', 1500]]) { await k.mueve(`[data-teclado] [data-solucion=${s}]`, 380); await k.espera(ms); }
} };
