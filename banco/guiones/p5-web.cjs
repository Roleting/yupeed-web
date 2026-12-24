// Desarrollo web: nombre, impresión, ejemplo, demo y camino.
module.exports = { w: 1280, h: 800, ruta: '#web', guion: async (k) => {
  await k.salta(2200); await k.espera(300); await k.clic('[data-nombre]', 500); await k.escribe('[data-nombre]', 'Café Ñusta'); await k.espera(900);
  const T = (t, f) => k.p.evaluate(([t, f]) => { const r = document.querySelector(`[data-vista=web] [data-tramo=${t}]`).getBoundingClientRect(); return r.top + scrollY + Math.max(0, r.height - innerHeight) * f; }, [t, f]);
  await k.baja(await T('pasos', 0), 2000); await k.baja(await T('pasos', 1), 5200); await k.baja(await T('ejemplo', 0.12), 1900); await k.espera(1300); await k.baja(await T('ejemplo', 0.9), 2600);
  await k.baja(await T('demo', 0), 1700); await k.espera(300); for (const b of ['precios', 'horario', 'contacto']) await k.clic(`[data-agrega=${b}]`, 380); await k.clic('[data-entran]', 500); await k.espera(5200);
  await k.baja(await T('grafico', 0), 1500); await k.espera(1700); await k.clic('[data-aplicar]', 500); await k.espera(1900); await k.baja(await T('cierre', 0), 1500); await k.espera(1500);
} };
