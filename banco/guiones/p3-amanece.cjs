// Último mensaje: amanece en el distrito.
module.exports = { w: 1280, h: 800, ruta: '#distrito', guion: async (k) => {
  await k.salta(1500); for (const s of ['comercio', 'automatizaciones', 'web', 'ia', 'integraciones', 'sistemas', 'comercial']) { await k.p.evaluate((s) => document.querySelector(`[data-ir=${s}]`).click(), s); await k.salta(3200); }
  await k.p.evaluate(() => document.querySelector('[data-ir=medida]').click()); await k.espera(5200); await k.clic('[data-mapa]', 500); await k.espera(2200);
} };
