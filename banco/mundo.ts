import { Mundo } from '../src/motor/mundo';
import { RUBROS } from '../src/contenido/rubros';
const c = document.querySelector('canvas')!;
(window as any).listo = (async () => {
  const m = new Mundo(c as HTMLCanvasElement);
  await m.iniciar();
  m.resolucion(1);
  const vw = innerWidth, vh = innerHeight;
  const cols = m.movil ? 2 : 4, w = m.movil ? 172 : 288, h = m.movil ? 50 : 72, gx = m.movil ? 10 : 18, gy = m.movil ? 8 : 14;
  const filas = 8 / cols, tw = cols * w + (cols - 1) * gx;
  m.rects = Array.from({ length: 8 }, (_, i) => ({ x: (vw - tw) / 2 + (i % cols) * (w + gx), y: vh - 26 - (filas - Math.floor(i / cols)) * (h + gy), w, h }));
  m.alColor = (k) => (document.body.style.background = `rgb(${k.clone().convertLinearToSRGB().toArray().map((v) => Math.round(v * 255)).join(',')})`);
  const corre = (n: number, dt = 1 / 30) => { for (let i = 0; i < n; i++) m.actualizar(dt); m.pintar(); };
  m.linea.ponerRubro(RUBROS[0]);
  const va = (t: any, n = 40) => { Object.assign(m.tramo, t); m.linea.asentar(m.tramo.s); m.asentarApartado(); corre(n); };
  return { m, corre: Object.assign(corre, { va }), zip: m.zip, esc: 0, eo: 0, pinta: 0 };
})();
