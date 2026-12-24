// Portada, caída de las teclas y Zip como navegación.
module.exports = { w: 1280, h: 800, guion: async (k) => {
  await k.espera(1900);
  await k.mueve([980, 200], 700); await k.mueve([1090, 520], 800); await k.mueve([760, 700], 800); await k.espera(300);
  await k.mueve([940, 690], 500); await k.espera(500);
  await k.mueve([640, 420], 600);
  await k.baja(['#soluciones', 0], 3000); await k.baja(await k.p.evaluate(() => window.yupeed.m().eleccion + 90), 500); await k.espera(900);
  for (const [s, ms] of [['web', 1700], ['comercio', 1700], ['sistemas', 1700], ['ia', 1700], ['comercial', 1700], ['integraciones', 1700], ['medida', 1800], ['automatizaciones', 1900]]) { await k.mueve(`[data-teclado] [data-solucion=${s}]`, 420); await k.espera(ms); }
  await k.clic('[data-entrar]', 600); await k.mueve([700, 640], 500); await k.espera(2500);
} };
