// Cálculo de horas, cierre y cotizador con el servicio ya marcado.
module.exports = { w: 1280, h: 800, ruta: '#automatizaciones/tu-tiempo', guion: async (k) => {
  await k.salta(1500); await k.espera(500);
  const pon = async (n, a, b, ms) => { const p = Math.round(ms / 33); await k.mueve(`[name=${n}]`, 350); for (let i = 1; i <= p; i++) { await k.p.evaluate(([n, v]) => { const e = document.querySelector(`[name=${n}]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [n, Math.round(a + (b - a) * i / p)]); await k.espera(33); } };
  await pon('mensajes', 12, 28, 1000); await k.espera(500); await pon('minutos', 3, 5, 500); await k.espera(900);
  await k.baja(['#cierre', 0], 1900); await k.espera(1700);
  await k.clic('#cierre .tecla', 600); await k.espera(1700);
  await k.clic('.respuesta:has([value="Responder más rápido"])', 500); await k.espera(500);
  await k.clic('[data-sigue]', 450); await k.espera(900);
  await k.clic('[data-paso="1"] .respuestas .respuesta:nth-child(1)', 450); await k.espera(450);
  await k.clic('[data-sigue]', 400); await k.espera(700);
  await k.clic('#c-nombre', 400); await k.escribe('#c-nombre', 'Ana (ejemplo)'); await k.clic('#c-contacto', 300); await k.escribe('#c-contacto', '900 000 000'); await k.espera(300);
  await k.clic('[data-sigue]', 400); await k.espera(2600);
} };
