import { caja } from '../../motor/formas';
import { HERRAMIENTAS, type Herramienta, type Parte } from '../../motor/herramientas';
import { mezclar, suave } from '../../motor/util';

/** Zip convertido en caja de envío: la bolsa se rearma, sus cuatro tapas se pliegan y la cinta la cierra. */
export const FORMA_CAJA = 'comercio-caja';
/** Medio ancho, alto de pared, medio fondo y altura del borde, en unidades de Zip (el suelo está en -0.94). */
export const MC = { hx: 0.8, alto: 1.06, hz: 0.6, borde: 0.12 };
const PI = Math.PI;

function zipCaja(): Herramienta {
  const { hx, alto, hz, borde } = MC, cy = borde - alto / 2, partes: Parte[] = [];
  const f = caja(hx / 2 - 0.002, alto / 4 - 0.002, 0.045, 0.045), lado = caja(0.045, alto / 4 - 0.004, hz - 0.045, 0.04);
  for (const s of [1, -1]) for (const i of [-1, 1]) for (const j of [-1, 1]) partes.push({ f, p: [(i * hx) / 2, cy + (j * alto) / 4, s * (hz - 0.045)], c: s > 0 ? ['grafito', 'lavanda', 'grafito'] : ['lavanda', 'grafito', 'grafito'], n: [0, 0, s] });
  for (const s of [1, -1]) for (const j of [-1, 1]) partes.push({ f: lado, p: [s * (hx - 0.045), cy + (j * alto) / 4, 0], c: ['lavanda', 'lavanda', 'lavanda'], n: [s, 0, 0] });
  partes.push({ f: caja(hx - 0.05, 0.045, hz - 0.05, 0.04), p: [0, borde - alto + 0.045, 0], c: ['grafito', 'grafito', 'grafito'], n: [0, -1, 0] });
  // Tapas: de pie en su postura de referencia; cada hueso está en su bisagra.
  const lar = caja(hx / 2 - 0.004, hz / 2 - 0.004, 0.026, 0.024), cor = caja(0.026, 0.25, hz - 0.06, 0.024);
  const cae = caja(0.014, 0.16, 0.085, 0.012), larga = caja(hx / 2 + 0.004, 0.014, 0.085, 0.012);
  for (const i of [-1, 1]) {
    partes.push({ f: lar, p: [(i * hx) / 2, borde + hz / 2, hz - 0.03], c: ['grafito', 'lavanda', 'lavanda'], h: 'tf', n: [0, 1, 0.4] });
    partes.push({ f: lar, p: [(i * hx) / 2, borde + hz / 2, -hz + 0.03], c: ['lavanda', 'grafito', 'lavanda'], h: 'tb', n: [0, 1, -0.4] });
    partes.push({ f: cor, p: [i * (hx - 0.03), borde + 0.25, 0], c: ['lavanda', 'lavanda', 'lavanda'], h: i < 0 ? 'tl' : 'tr', n: [i, 1, 0] });
    partes.push({ f: cae, p: [i * (hx + 0.008), borde - 0.12, 0], c: ['blanco', 'blanco', 'blanco'], h: 'cinta', n: [i, 0, 0] });
    partes.push({ f: larga, p: [(i * hx) / 2, borde + 0.045, 0], c: ['blanco', 'blanco', 'blanco'], h: 'cinta', n: [0, 1, 0] });
  }
  partes.push({ pieza: 'orejaI', p: [-0.55, borde + 0.17, hz - 0.03], r: [0, 0, 0.2], c: ['grafito', 'grafito', 'grafito'], e: 0.62, n: [0, 1, 0] }, { pieza: 'orejaD', p: [0.55, borde + 0.17, hz - 0.03], r: [0, 0, -0.2], c: ['grafito', 'grafito', 'grafito'], e: 0.62, n: [0, 1, 0] });
  return {
    id: FORMA_CAJA, partes,
    huesos: { tf: { piv: [0, borde, hz - 0.03] }, tb: { piv: [0, borde, -hz + 0.03] }, tl: { piv: [-hx + 0.03, borde, 0] }, tr: { piv: [hx - 0.03, borde, 0] }, cinta: { piv: [0, borde, 0] } },
    rostro: { p: [-0.12, -0.2, hz + 0.02], esc: 0.9, sep: 1 },
    animar(h, c) {
      // tapas: 0 abiertas, 1 cerradas. Primero las cortas, después las largas.
      const k = c.extra.tapas ?? 1, a = suave(0, 0.55, k), b = suave(0.35, 0.95, k);
      h.tl.r = [0, 0, mezclar(0.62, -PI / 2, a)]; h.tr.r = [0, 0, mezclar(-0.62, PI / 2, a)];
      h.tb.r = [mezclar(-0.45, PI / 2, b), 0, 0]; h.tf.r = [mezclar(0.02, -PI / 2, suave(0.45, 1, k)), 0, 0];
      h.tl.p = h.tr.p = [0, -0.03 * a, 0];
      h.cinta.s = c.extra.cinta ?? 1;
    },
  };
}
/** La forma se registra desde aquí: el motor la trata como una herramienta más. */
export const registrarCaja = () => { HERRAMIENTAS[FORMA_CAJA] ??= zipCaja; };
