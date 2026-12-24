// El distrito crece, Zip lo recorre y responde mensajes.
module.exports = { w: 1280, h: 800, ruta: '#soluciones', guion: async (k) => {
  await k.salta(1800); await k.baja(['#ciudad', 0], 2600); await k.baja(await k.p.evaluate(() => document.querySelector('#ciudad').getBoundingClientRect().top + scrollY + 500), 1500); await k.espera(400);
  await k.clic('#ciudad .tecla', 700); await k.espera(2900);
  await k.p.evaluate(() => document.querySelector('[data-mundo]').focus()); await k.p.keyboard.down('ArrowLeft'); await k.espera(1150); await k.p.keyboard.up('ArrowLeft'); await k.espera(1300);
  for (const s of ['automatizaciones', 'web']) { await k.p.evaluate((s) => document.querySelector(`[data-ir=${s}]`).click(), s); await k.espera(2300); }
  await k.clic('[data-mapa]', 500); await k.espera(1700);
} };
