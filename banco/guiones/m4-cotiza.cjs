// Cotizador en el teléfono: del servicio ya marcado al resumen.
module.exports = { w: 390, h: 844, escala: 2, movil: true, ruta: '#cotizar/automatizaciones', guion: async (k) => {
  const boton = async (ms) => { await k.baja(await k.p.evaluate(() => Math.max(0, document.querySelector('[data-sigue]').getBoundingClientRect().bottom + scrollY - innerHeight + 24)), ms); await k.clic('[data-sigue]'); };
  await k.salta(1800); await k.espera(700);
  await k.clic('.respuesta:has([value="Gestionar reservas"])'); await k.espera(500);
  await boton(500); await k.espera(1000);
  await k.clic('[data-paso="1"] .respuestas .respuesta:nth-child(1)'); await k.espera(400);
  await boton(400); await k.espera(700);
  await k.escribe('#c-nombre', 'Ana (ejemplo)'); await k.escribe('#c-contacto', '900 000 000'); await k.espera(700);
  await boton(400); await k.espera(1500);
  await k.baja(['.campo:has(#c-texto)', -260], 900); await k.espera(1300);
} };
