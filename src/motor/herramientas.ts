import { arco, caja, cilindro, deformar, esfera, tecla, type Forma } from './formas';
import type { ClaveColor } from './piezas';

export type V3 = [number, number, number];
export interface Parte {
  /** Si falta, la pieza conserva su forma original (orejas, rayo). */
  f?: Forma;
  p: V3;
  r?: V3;
  /** Frente, reverso y cantos. */
  c: [ClaveColor, ClaveColor?, ClaveColor?];
  /** Hueso de la herramienta que la mueve. */
  h?: string;
  /** Pieza concreta de Zip que debe ocupar este lugar. */
  pieza?: string;
  /** Dirección desde la que encaja. */
  n?: V3;
  luz?: number;
  e?: number;
}
export interface Rostro { p: V3; r?: V3; esc: number; sep: number; h?: string; sonrisa?: boolean; sy?: number }
export interface HuesoH { piv: V3; padre?: string }
export interface PoseHueso { p: V3; r: V3; s: number }
export interface ContextoH { t: number; mirada: [number, number]; pulso: number; objetivo?: V3; cierre?: number; calma?: boolean; carga?: number; extra: Record<string, number | undefined> }
export interface Herramienta {
  id: string;
  partes: Parte[];
  rostro: Rostro;
  huesos?: Record<string, HuesoH>;
  animar?: (h: Record<string, PoseHueso>, c: ContextoH) => void;
  escala?: number;
  y?: number;
}

const G: ClaveColor = 'grafito';
const L: ClaveColor = 'lavanda';
const B: ClaveColor = 'blanco';
const I: ClaveColor = 'lila';
const V: ClaveColor = 'violeta';
const M: ClaveColor = 'metal';
const S: ClaveColor = 'sombra';
const PI = Math.PI;

/** Rejilla de placas que forman una superficie. */
function placas(nx: number, ny: number, w: number, h: number, z: number, hz: number, r: number, c: Parte['c'], ex: Partial<Parte> = {}, junta = 0.006): Parte[] {
  const out: Parte[] = [];
  const f = caja(w / nx / 2 - junta, h / ny / 2 - junta, hz, r);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++)
      out.push({ f, c, ...ex, p: [(ex.p?.[0] ?? 0) - w / 2 + (w / nx) * (i + 0.5), (ex.p?.[1] ?? 0) - h / 2 + (h / ny) * (j + 0.5), z] });
  return out;
}

const orejas = (x: number, y: number, z = 0, e = 0.8, h?: string, giro = 0.16): Parte[] => [
  { pieza: 'orejaI', p: [-x, y, z], r: [0, 0, giro], c: [G, G, G], h, e, n: [0, 1, 0] },
  { pieza: 'orejaD', p: [x, y, z], r: [0, 0, -giro], c: [G, G, G], h, e, n: [0, 1, 0] },
];

const onda = (t: number, f = 1, o = 0) => Math.sin((t * f + o) * PI * 2);
const pulso = (t: number, periodo: number, desfase: number, ancho: number) => {
  const x = ((((t - desfase) % periodo) + periodo) % periodo) / ancho;
  return x > 1 ? 0 : Math.sin(x * PI);
};

/* ---------------------------------------------------------------- Ventana */
function web(): Herramienta {
  // Triángulo del cursor: el lado superior de la caja se cierra en la punta.
  const flecha = deformar(caja(1, 1, 0.045, 0.02), (x, y, z) => {
    const s = 0.04 + 0.96 * ((1 - y) / 2), t = (x + 1) / 2;
    return [s * t * 0.3, -s * (0.44 * (1 - t) + 0.31 * t), z];
  });
  return {
    id: 'web',
    huesos: { cursor: { piv: [0, 0, 0] }, foto: { piv: [-0.46, -0.12, 0] }, boton: { piv: [0, 0, 0] }, t0: { piv: [0, 0, 0] }, t1: { piv: [0, 0, 0] }, t2: { piv: [0, 0, 0] } },
    partes: [
      ...placas(4, 3, 2.24, 1.56, -0.08, 0.07, 0.05, [G, L, L], { n: [0, 0, -1] }),
      { f: caja(0.56, 0.14, 0.12, 0.06), p: [-0.56, 0.64, 0.02], c: [G, G, G], n: [0, 1, 0] },
      { f: caja(0.56, 0.14, 0.12, 0.06), p: [0.56, 0.64, 0.02], c: [G, G, G], n: [0, 1, 0] },
      { f: caja(0.055, 0.64, 0.11, 0.05), p: [-1.065, -0.14, 0.02], c: [G, G, G], n: [-1, 0, 0] },
      { f: caja(0.055, 0.64, 0.11, 0.05), p: [1.065, -0.14, 0.02], c: [G, G, G], n: [1, 0, 0] },
      { f: caja(1.12, 0.055, 0.11, 0.05), p: [0, -0.725, 0.02], c: [G, G, G], n: [0, -1, 0] },
      { f: cilindro(0.045, 0.03, 0.012), p: [-0.93, 0.64, 0.15], c: [L, L, L], n: [0, 0, 1] },
      { f: cilindro(0.045, 0.03, 0.012), p: [-0.79, 0.64, 0.15], c: [B, B, B], n: [0, 0, 1] },
      { f: cilindro(0.045, 0.03, 0.012), p: [-0.65, 0.64, 0.15], c: [M, M, M], n: [0, 0, 1] },
      { f: caja(0.42, 0.045, 0.02, 0.02), p: [0.35, 0.64, 0.14], c: [S, S, S], n: [0, 0, 1] },
      ...placas(4, 2, 2.04, 1.18, 0.02, 0.045, 0.02, [B, L, B], { p: [0, -0.1, 0] }, 0.003),
      { f: caja(0.44, 0.45, 0.05, 0.06), p: [-0.47, -0.1, 0.1], c: [G, L, L], h: 'foto', n: [0, 0, 1] },
      { f: caja(0.36, 0.05, 0.03, 0.03), p: [0.52, 0.26, 0.09], c: [G, G, G], h: 't0', n: [1, 0, 0] },
      { f: caja(0.36, 0.028, 0.02, 0.02), p: [0.52, 0.1, 0.085], c: [M, M, M], h: 't1', n: [1, 0, 0] },
      { f: caja(0.26, 0.028, 0.02, 0.02), p: [0.42, 0.0, 0.085], c: [M, M, M], h: 't1', n: [1, 0, 0] },
      { f: caja(0.31, 0.028, 0.02, 0.02), p: [0.47, -0.1, 0.085], c: [M, M, M], h: 't2', n: [1, 0, 0] },
      { f: caja(0.24, 0.095, 0.045, 0.09), p: [0.4, -0.38, 0.1], c: [L, L, L], h: 'boton', n: [0, 0, 1] },
      { f: flecha, p: [0.42, -0.36, 0.3], r: [0, 0, 0.06], c: [G, G, G], h: 'cursor', n: [1, -1, 1] },
      { f: caja(0.04, 0.115, 0.045, 0.02), p: [0.595, -0.76, 0.3], r: [0, 0, 0.46], c: [G, G, G], h: 'cursor', n: [1, -1, 1] },
      ...orejas(0.78, 0.9, 0, 0.72),
    ],
    rostro: { p: [-0.47, -0.08, 0.175], esc: 0.72, sep: 0.86, h: 'foto' },
    animar(h, c) {
      const k = c.extra.clic ?? pulso(c.t, 3.2, 1.2, 0.36);
      h.cursor.p = [onda(c.t, 1 / 6.4) * 0.1 + c.mirada[0] * 0.08, onda(c.t, 1 / 6.4, 0.25) * 0.07 + c.mirada[1] * 0.06 - k * 0.02, 0.06 - k * 0.1];
      h.boton.p = [0, 0, -k * 0.045];
      const s = pulso(c.t, 3.2, 1.45, 0.8);
      h.foto.p = [0, s * 0.03, s * 0.07];
      h.t0.p = [0, 0, pulso(c.t, 3.2, 1.5, 0.6) * 0.06];
      h.t1.p = [0, 0, pulso(c.t, 3.2, 1.62, 0.6) * 0.05];
      h.t2.p = [0, 0, pulso(c.t, 3.2, 1.74, 0.6) * 0.05];
    },
  };
}

/* ------------------------------------------------------------------ Bolsa */
function comercio(): Herramienta {
  const w = 1.36, a = 1.3, d = 0.66, y0 = -0.27;
  const asa = (z: number): Parte[] => [
    { f: arco(0.3, 0.042, PI / 2, PI), p: [0, y0 + a / 2, z], c: [L, L, L], h: 'asas', n: [0, 1, 0] },
    { f: arco(0.3, 0.042, 0, PI / 2), p: [0, y0 + a / 2, z], c: [L, L, L], h: 'asas', n: [0, 1, 0] },
  ];
  return {
    id: 'comercio',
    huesos: { asas: { piv: [0, 0.36, 0] }, etiqueta: { piv: [0.46, -0.36, 0.42] }, c0: { piv: [0, 0, 0] }, c1: { piv: [0, 0, 0] }, c2: { piv: [0, 0, 0] } },
    partes: [
      ...placas(2, 2, w, a, d / 2, 0.05, 0.05, [G, L, G], { p: [0, y0, 0], n: [0, 0, 1] }, 0.002),
      ...placas(2, 2, w, a, -d / 2, 0.05, 0.05, [G, L, G], { p: [0, y0, 0], n: [0, 0, -1] }, 0.002),
      ...[-1, 1].flatMap((s) => [-1, 1].map((q): Parte => ({ f: caja(0.05, a / 4 - 0.006, d / 2 - 0.05, 0.045), p: [s * (w / 2 - 0.05), y0 + (q * a) / 4, 0], c: [L, L, L], n: [s, 0, 0] }))),
      { f: caja(w / 2 - 0.04, 0.05, d / 2 - 0.02, 0.04), p: [0, y0 - a / 2 + 0.05, 0], c: [G, G, G], n: [0, -1, 0] },
      { f: caja(w / 2 + 0.02, 0.05, 0.035, 0.03), p: [0, y0 + a / 2, d / 2 + 0.02], c: [L, L, L], n: [0, 1, 0] },
      { f: caja(w / 2 + 0.02, 0.05, 0.035, 0.03), p: [0, y0 + a / 2, -d / 2 - 0.02], c: [L, L, L], n: [0, 1, 0] },
      ...asa(d / 2 - 0.02), ...asa(-d / 2 + 0.02),
      { f: caja(0.2, 0.2, 0.2, 0.04), p: [-0.36, y0 + a / 2 + 0.12, 0], r: [0, 0.3, 0.12], c: [B, B, B], h: 'c0', n: [0, 1, 0] },
      { f: caja(0.05, 0.205, 0.205, 0.02), p: [-0.36, y0 + a / 2 + 0.12, 0], r: [0, 0.3, 0.12], c: [V, V, V], h: 'c0', n: [0, 1, 0] },
      { f: caja(0.16, 0.24, 0.14, 0.04), p: [0.05, y0 + a / 2 + 0.16, -0.02], r: [0, -0.2, -0.05], c: [G, L, L], h: 'c1', n: [0, 1, 0] },
      { f: cilindro(0.15, 0.24, 0.04), p: [0.4, y0 + a / 2 + 0.12, 0], r: [PI / 2, 0, 0.1], c: [I, I, I], h: 'c2', n: [0, 1, 0] },
      { f: caja(0.19, 0.25, 0.028, 0.04), p: [0.5, -0.56, d / 2 + 0.13], r: [0, 0, -0.16], c: [L, L, L], h: 'etiqueta', n: [0, 0, 1] },
      { f: cilindro(0.03, 0.035, 0.01), p: [0.465, -0.38, d / 2 + 0.14], c: [G, G, G], h: 'etiqueta', n: [0, 0, 1] },
      { f: caja(0.085, 0.022, 0.02, 0.02), p: [0.55, -0.58, d / 2 + 0.17], r: [0, 0, 0.72], c: [G, G, G], h: 'etiqueta', n: [0, 0, 1] },
      { f: caja(0.045, 0.022, 0.02, 0.02), p: [0.455, -0.615, d / 2 + 0.17], r: [0, 0, -0.85], c: [G, G, G], h: 'etiqueta', n: [0, 0, 1] },
      ...orejas(0.5, 0.56, d / 2 - 0.02, 0.62, undefined, 0.2),
    ],
    rostro: { p: [0, -0.04, d / 2 + 0.075], esc: 0.9, sep: 0.95 },
    animar(h, c) {
      h.asas.r = [c.extra.asas ?? onda(c.t, 0.35) * 0.09, 0, 0];
      h.etiqueta.r = [0, 0, onda(c.t, 0.55) * 0.12 + c.mirada[0] * 0.15];
      for (let i = 0; i < 3; i++) { const n = c.extra.lleno, s = n === undefined ? 1 : Math.min(1, Math.max(0, n - i)); h[`c${i}`].s = s; h[`c${i}`].p = [0, n === undefined ? pulso(c.t, 3.6, i * 0.5, 0.7) * 0.2 : (1 - s) * 0.5, 0]; }
    },
  };
}

/* ---------------------------------------------------------------- Tablero */
function sistemas(): Herramienta {
  const alturas = [1, 2, 2, 3, 4];
  const bloques: Parte[] = [];
  const huesos: Record<string, HuesoH> = { dona: { piv: [-0.66, -0.2, 0.12] } };
  alturas.forEach((n, i) => {
    huesos[`b${i}`] = { piv: [0, 0, 0] };
    for (let k = 0; k < n; k++)
      bloques.push({ f: caja(0.075, 0.075, 0.06, 0.025), p: [0.12 + i * 0.185, -0.5 + k * 0.165, 0.13], c: k === n - 1 ? [L, L, L] : i % 2 ? [I, I, I] : [B, B, B], h: `b${i}`, n: [0, 0, 1] });
  });
  return {
    id: 'sistemas',
    huesos,
    y: 0.08,
    partes: [
      ...placas(4, 3, 2.24, 1.42, -0.06, 0.07, 0.05, [G, L, L], { n: [0, 0, -1] }),
      { f: caja(1.13, 0.06, 0.12, 0.05), p: [0, 0.68, 0.02], c: [G, G, G], n: [0, 1, 0] },
      { f: caja(1.13, 0.06, 0.12, 0.05), p: [0, -0.68, 0.02], c: [G, G, G], n: [0, -1, 0] },
      { f: caja(0.06, 0.7, 0.12, 0.05), p: [-1.07, 0, 0.02], c: [G, G, G], n: [-1, 0, 0] },
      { f: caja(0.06, 0.7, 0.12, 0.05), p: [1.07, 0, 0.02], c: [G, G, G], n: [1, 0, 0] },
      ...placas(4, 2, 2.06, 1.28, 0.03, 0.04, 0.02, [S, L, S], {}, 0.004),
      ...bloques,
      { f: arco(0.2, 0.06, -PI / 2, 0.5, 0.05), p: [-0.66, -0.3, 0.13], c: [L, L, L], h: 'dona', n: [0, 0, 1] },
      { f: arco(0.2, 0.06, 0.6, 2.4, 0.05), p: [-0.66, -0.3, 0.13], c: [B, B, B], h: 'dona', n: [0, 0, 1] },
      { f: arco(0.2, 0.06, 2.5, 3.4, 0.05), p: [-0.66, -0.3, 0.13], c: [V, V, V], h: 'dona', n: [0, 0, 1] },
      { f: arco(0.2, 0.06, 3.5, 4.6, 0.05), p: [-0.66, -0.3, 0.13], c: [I, I, I], h: 'dona', n: [0, 0, 1] },
      { f: cilindro(0.13, 0.13, 0.03), p: [0, -0.8, -0.06], r: [PI / 2, 0, 0], c: [L, L, L], n: [0, -1, 0] },
      { f: cilindro(0.46, 0.045, 0.03), p: [0, -0.96, -0.02], r: [PI / 2, 0, 0], c: [G, G, G], n: [0, -1, 0] },
      ...orejas(0.76, 0.86, 0, 0.72),
    ],
    rostro: { p: [0, 0.22, 0.085], esc: 0.86, sep: 1 },
    animar(h, c) {
      alturas.forEach((_, i) => { h[`b${i}`].p = [0, 0, (c.extra.pulso ?? pulso(c.t, 3.4, 0.3 + i * 0.16, 0.7)) * 0.13]; });
      h.dona.r = [0, 0, c.t * 0.5];
      h.dona.p = [0, -0.1, 0];
    },
  };
}

/* --------------------------------------------------------- Brazo robótico */
export const BRAZO = { a: 0.86, b: 0.86, c: 0.62, base: [-0.42, -0.62, 0] as V3 };

function brazo(): Herramienta {
  const disco = (r: number, hz: number, c: ClaveColor, z = 0) => ({ f: cilindro(r, hz, 0.025), c: [c, c, c] as Parte['c'], z });
  const eje = (p: V3, h: string, r = 0.17): Parte[] => [
    { f: cilindro(r, 0.2, 0.03), p, c: [L, L, L], h, n: [0, 0, 1] },
    { f: cilindro(r * 0.55, 0.03, 0.012), p: [p[0], p[1], 0.215], c: [B, B, B], h, n: [0, 0, 1] },
    { f: cilindro(r * 0.55, 0.03, 0.012), p: [p[0], p[1], -0.215], c: [M, M, M], h, n: [0, 0, -1] },
  ];
  const [bx, by] = BRAZO.base;
  const A = BRAZO.a, Bb = BRAZO.b, Cc = BRAZO.c;
  // Postura de referencia: brazo A vertical, B horizontal a la derecha, C hacia abajo.
  const j1: V3 = [bx, by + A, 0], j2: V3 = [bx + Bb, by + A, 0], mu: V3 = [bx + Bb, by + A - Cc, 0];
  const dientes: Parte[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    dientes.push({ f: caja(0.042, 0.035, 0.055, 0.014), p: [mu[0] + Math.cos(a) * 0.185, mu[1] - 0.36 + Math.sin(a) * 0.185, 0], r: [0, 0, a], c: [B, B, B], h: 'engrane', n: [0, -1, 0] });
  }
  void disco;
  return {
    id: 'automatizaciones',
    huesos: {
      torre: { piv: [bx, 0, 0] },
      hombro: { piv: [bx, by, 0], padre: 'torre' },
      codo: { piv: j1, padre: 'hombro' },
      cabeza: { piv: [j1[0] + 0.43, j1[1], 0], padre: 'codo' },
      ante: { piv: j2, padre: 'codo' },
      dedoI: { piv: [mu[0] - 0.13, mu[1] - 0.06, 0], padre: 'ante' },
      dedoD: { piv: [mu[0] + 0.13, mu[1] - 0.06, 0], padre: 'ante' },
      engrane: { piv: [mu[0], mu[1] - 0.36, 0], padre: 'ante' },
    },
    partes: [
      { f: cilindro(0.62, 0.05, 0.03), p: [bx, -0.9, 0], r: [-PI / 2, 0, 0], c: [G, G, G], n: [0, -1, 0] },
      { f: cilindro(0.53, 0.04, 0.03), p: [bx, -0.81, 0], r: [-PI / 2, 0, 0], c: [G, G, G], n: [0, -1, 0] },
      { f: cilindro(0.56, 0.012, 0.008), p: [bx, -0.852, 0], r: [-PI / 2, 0, 0], c: [L, L, L], n: [0, -1, 0], luz: 0.5 },
      { f: caja(0.24, 0.2, 0.07, 0.06), p: [bx, by - 0.04, 0.2], c: [G, L, G], h: 'torre', n: [0, 0, 1] },
      { f: caja(0.24, 0.2, 0.07, 0.06), p: [bx, by - 0.04, -0.2], c: [G, L, G], h: 'torre', n: [0, 0, -1] },
      { f: cilindro(0.19, 0.14, 0.03), p: [bx, by, 0], c: [L, L, L], h: 'hombro', n: [0, 0, 1] },
      { f: cilindro(0.11, 0.03, 0.012), p: [bx, by, 0.285], c: [B, B, B], h: 'torre', n: [0, 0, 1] },
      { f: cilindro(0.11, 0.03, 0.012), p: [bx, by, -0.285], c: [M, M, M], h: 'torre', n: [0, 0, -1] },
      // Brazo A
      { f: caja(0.13, A / 2 - 0.12, 0.13, 0.06), p: [bx, by + A / 2, 0], c: [G, L, G], h: 'hombro', n: [-1, 0, 0] },
      { f: caja(0.028, A / 2 - 0.22, 0.02, 0.015), p: [bx, by + A / 2, 0.135], c: [L, L, L], h: 'hombro', n: [0, 0, 1], luz: 0.35 },
      ...eje(j1, 'codo', 0.18),
      // Cabeza sobre el brazo B, con el rostro de Zip
      { f: caja(0.43, 0.07, 0.1, 0.05), p: [j1[0] + 0.43, j1[1], 0], c: [G, L, G], h: 'codo', n: [0, 0, -1] },
      { f: cilindro(0.1, 0.14, 0.02), p: [j1[0] + 0.43, j1[1], 0], c: [L, L, L], h: 'codo', n: [0, 0, -1] },
      ...placas(2, 2, 0.84, 0.56, 0.2, 0.08, 0.07, [G, L, G], { p: [j1[0] + 0.43, j1[1] + 0.05, 0], h: 'cabeza', n: [0, 0, 1] }, 0.001),
      ...placas(2, 2, 0.84, 0.56, -0.2, 0.08, 0.07, [G, L, G], { p: [j1[0] + 0.43, j1[1] + 0.05, 0], h: 'cabeza', n: [0, 0, -1] }, 0.002),
      { f: caja(0.38, 0.24, 0.17, 0.05), p: [j1[0] + 0.43, j1[1] + 0.05, 0.04], c: [G, G, G], h: 'cabeza', n: [0, 0, 1] },
      { f: caja(0.42, 0.05, 0.2, 0.05), p: [j1[0] + 0.43, j1[1] + 0.295, 0], c: [G, L, G], h: 'cabeza', n: [0, 1, 0] },
      { f: caja(0.42, 0.05, 0.2, 0.05), p: [j1[0] + 0.43, j1[1] - 0.195, 0], c: [G, L, G], h: 'cabeza', n: [0, -1, 0] },
      ...orejas(0.27, j1[1] + 0.4, 0, 0.58, 'cabeza', 0.12).map((o): Parte => ({ ...o, p: [o.p[0] + j1[0] + 0.43, o.p[1], 0] })),
      ...eje(j2, 'ante', 0.16),
      // Antebrazo y muñeca
      { f: caja(0.1, 0.16, 0.11, 0.05), p: [j2[0], j2[1] - 0.22, 0], c: [G, L, G], h: 'ante', n: [1, 0, 0] },
      { f: caja(0.108, 0.035, 0.118, 0.03), p: [j2[0], j2[1] - 0.36, 0], c: [L, L, L], h: 'ante', n: [1, 0, 0] },
      { f: cilindro(0.1, 0.06, 0.02), p: [mu[0], mu[1] + 0.12, 0], r: [PI / 2, 0, 0], c: [M, M, M], h: 'ante', n: [0, 1, 0] },
      { f: caja(0.2, 0.07, 0.12, 0.05), p: [mu[0], mu[1] + 0.02, 0], c: [G, G, G], h: 'ante', n: [0, 1, 0] },
      // Pinza
      { f: caja(0.045, 0.13, 0.08, 0.035), p: [mu[0] - 0.22, mu[1] - 0.14, 0], r: [0, 0, -0.55], c: [G, L, G], h: 'dedoI', n: [-1, 0, 0] },
      { f: caja(0.042, 0.13, 0.075, 0.035), p: [mu[0] - 0.245, mu[1] - 0.35, 0], r: [0, 0, 0.35], c: [G, L, G], h: 'dedoI', n: [-1, 0, 0] },
      { f: caja(0.045, 0.13, 0.08, 0.035), p: [mu[0] + 0.22, mu[1] - 0.14, 0], r: [0, 0, 0.55], c: [G, L, G], h: 'dedoD', n: [1, 0, 0] },
      { f: caja(0.042, 0.13, 0.075, 0.035), p: [mu[0] + 0.245, mu[1] - 0.35, 0], r: [0, 0, -0.35], c: [G, L, G], h: 'dedoD', n: [1, 0, 0] },
      // Engranaje
      { f: cilindro(0.165, 0.055, 0.015), p: [mu[0], mu[1] - 0.36, 0], c: [B, B, B], h: 'engrane', n: [0, -1, 0] },
      { f: cilindro(0.06, 0.064, 0.01), p: [mu[0], mu[1] - 0.36, 0], c: [V, V, V], h: 'engrane', n: [0, -1, 0] },
      ...dientes,
    ],
    rostro: { p: [j1[0] + 0.43, j1[1] + 0.07, 0.3], esc: 0.62, sep: 0.96, h: 'cabeza' },
    animar(h, c) {
      // Cinemática inversa: la muñeca busca el objetivo con la pinza hacia abajo.
      const o = c.objetivo ?? [
        bx + Bb + 0.1 + c.mirada[0] * 0.42 + (c.calma ? 0 : onda(c.t, 0.16) * 0.08),
        by + A - Cc + 0.2 + c.mirada[1] * 0.26 + (c.calma ? 0 : onda(c.t, 0.23, 0.3) * 0.05),
        0,
      ];
      o[1] = Math.max(o[1], -0.3);
      const giro = Math.atan2(-o[2], o[0] - bx);
      const alcance = Math.hypot(o[0] - bx, o[2]);
      const x = alcance, y = o[1] + Cc - by;
      const D = Math.min(A + Bb - 0.02, Math.max(0.35, Math.hypot(x, y)));
      const k = Math.acos(Math.min(1, Math.max(-1, (A * A + D * D - Bb * Bb) / (2 * A * D))));
      const q = Math.acos(Math.min(1, Math.max(-1, (A * A + Bb * Bb - D * D) / (2 * A * Bb))));
      const dir = Math.atan2(y, x);
      const ha = dir + k - PI / 2; // giro del brazo A desde la vertical
      const cb = q - PI + PI / 2; // giro relativo de B respecto de su referencia
      h.torre.r = [0, giro, 0];
      h.hombro.r = [0, 0, ha];
      h.codo.r = [0, 0, cb];
      h.cabeza.r = [-c.mirada[1] * 0.12, c.mirada[0] * 0.2, -(ha + cb) * 0.82];
      h.ante.r = [0, 0, -(ha + cb)];
      h.engrane.s = 1 - (c.carga ?? 0);
      const cierre = c.cierre ?? 0.75 + (c.calma ? 0 : onda(c.t, 0.4) * 0.1);
      h.dedoI.r = [0, 0, -(1 - cierre) * 0.6];
      h.dedoD.r = [0, 0, (1 - cierre) * 0.6];
      h.engrane.r = [0, 0, c.t * 0.9];
    },
  };
}

/* ------------------------------------------------------------------- Chip */
function ia(): Herramienta {
  const partes: Parte[] = [];
  const huesos: Record<string, HuesoH> = {};
  const w = 1.42;
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const h = `p${j * 3 + i}`;
      huesos[h] = { piv: [0, 0, 0] };
      partes.push({ f: caja(w / 6 - 0.012, w / 6 - 0.012, 0.09, 0.04), p: [(i - 1) * (w / 3), (j - 1) * (w / 3), 0.06], c: [G, L, L], h, n: [0, 0, 1] });
    }
  partes.push(...placas(2, 2, w + 0.12, w + 0.12, -0.07, 0.06, 0.05, [G, L, V], { n: [0, 0, -1] }));
  const pin = caja(0.12, 0.05, 0.045, 0.04);
  for (let s = 0; s < 4; s++)
    for (let k = 0; k < 4; k++) {
      const a = (s * PI) / 2, u = (k - 1.5) * 0.33, r = w / 2 + 0.12, h = `s${s}${k}`;
      huesos[h] = { piv: [0, 0, 0] };
      partes.push({ f: pin, p: [Math.cos(a) * r - Math.sin(a) * u, Math.sin(a) * r + Math.cos(a) * u, -0.05], r: [0, 0, a], c: k % 2 ? [L, L, L] : [I, I, I], h, n: [Math.cos(a), Math.sin(a), 0] });
    }
  for (const [x, y] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) partes.push({ f: cilindro(0.035, 0.02, 0.01), p: [x * 0.6, y * 0.6, 0.16], c: [L, L, L], n: [0, 0, 1] });
  // Las orejas ocupan el lugar de dos contactos superiores
  const libres = partes.filter((p) => !(p.h === 's10' || p.h === 's13'));
  libres.push(...orejas(0.5, w / 2 + 0.16, 0, 0.66, undefined, 0.14));
  return {
    id: 'ia',
    huesos,
    partes: libres,
    rostro: { p: [0, 0.03, 0.19], esc: 0.92, sep: 1 },
    animar(h, c) {
      for (let k = 0; k < 9; k++) {
        const i = k % 3, j = Math.floor(k / 3), centro = i === 1 && j === 1;
        h[`p${k}`].p = [0, 0, j === 1 ? 0 : onda(c.t, 0.45, (i + j) * 0.17) * 0.05 * (centro ? 0 : 1)];
      }
      for (let s = 0; s < 4; s++)
        for (let k = 0; k < 4; k++) {
          const a = (s * PI) / 2, z = c.extra.piensa ?? 0, e = pulso(c.t * (1 + z * 1.6), 1.9, (s * 4 + k) * 0.118, 0.42) * (0.06 + z * 0.05);
          h[`s${s}${k}`].p = [Math.cos(a) * e, Math.sin(a) * e, 0];
        }
    },
  };
}

/* ------------------------------------------------ Caja / terminal de venta */
function comercial(): Herramienta {
  const teclas: Parte[] = [];
  const huesos: Record<string, HuesoH> = { papel: { piv: [0, 0, 0] }, tarjeta: { piv: [0, 0, 0] } };
  const f = tecla(0.105, 0.08, 0.05, 0.035, 0.86);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4; i++) {
      const h = `k${j * 4 + i}`;
      huesos[h] = { piv: [0, 0, 0] };
      teclas.push({ f, p: [-0.4 + i * 0.267, -0.34 - j * 0.2, 0.27], c: i === 3 ? [L, L, L] : [B, B, B], h, n: [0, 0, 1] });
    }
  return {
    id: 'comercial',
    huesos,
    partes: [
      ...placas(2, 3, 1.3, 1.5, 0.12, 0.09, 0.06, [G, L, G], { p: [0, -0.14, 0], n: [0, 0, 1] }, 0.002),
      ...placas(2, 3, 1.3, 1.5, -0.14, 0.09, 0.06, [G, L, G], { p: [0, -0.14, 0], n: [0, 0, -1] }, 0.002),
      { f: caja(0.06, 0.75, 0.2, 0.05), p: [-0.66, -0.14, 0], c: [L, L, L], n: [-1, 0, 0] },
      { f: caja(0.06, 0.75, 0.2, 0.05), p: [0.66, -0.14, 0], c: [L, L, L], n: [1, 0, 0] },
      { f: caja(0.56, 0.25, 0.04, 0.05), p: [0, 0.27, 0.225], c: [S, S, L], n: [0, 0, 1] },
      { f: caja(0.44, 0.035, 0.06, 0.03), p: [0, 0.62, 0.0], c: [S, S, S], n: [0, 1, 0] },
      ...teclas,
      ...[0, 1, 2].map((k): Parte => ({ f: caja(0.36, 0.115, 0.012, 0.01), p: [0, 0.62 + k * 0.228, 0.0], c: [B, B, B], h: 'papel', n: [0, 1, 0] })),
      { f: caja(0.24, 0.014, 0.01, 0.008), p: [-0.06, 1.13, 0.018], c: [G, G, G], h: 'papel', n: [0, 0, 1] },
      { f: caja(0.18, 0.012, 0.01, 0.008), p: [-0.12, 1.02, 0.018], c: [M, M, M], h: 'papel', n: [0, 0, 1] },
      { f: caja(0.2, 0.012, 0.01, 0.008), p: [-0.1, 0.94, 0.018], c: [M, M, M], h: 'papel', n: [0, 0, 1] },
      { f: caja(0.09, 0.022, 0.012, 0.01), p: [0.2, 0.86, 0.018], c: [L, L, L], h: 'papel', n: [0, 0, 1] },
      { f: caja(0.3, 0.2, 0.014, 0.012), p: [0.78, -0.02, 0.14], r: [0, 0, 0.12], c: [V, L, L], h: 'tarjeta', n: [1, 0, 0] },
      { f: caja(0.1, 0.035, 0.012, 0.01), p: [0.86, 0.06, 0.158], r: [0, 0, 0.12], c: [B, B, B], h: 'tarjeta', n: [1, 0, 0] },
      ...orejas(0.52, 0.76, 0, 0.62, undefined, 0.14),
    ],
    rostro: { p: [0, 0.29, 0.27], esc: 0.74, sep: 1 },
    animar(h, c) {
      const k = Math.floor((c.t % 3.6) / 0.3);
      const sec = [5, 2, 8, 11, 0, 9, 6, 3, -1, -1, -1, -1];
      for (let i = 0; i < 12; i++) h[`k${i}`].p = [0, 0, sec[k] === i ? -0.05 * Math.sin((((c.t % 3.6) / 0.3) % 1) * PI) : 0];
      if (c.extra.tecla !== undefined) for (let i = 0; i < 12; i++) h[`k${i}`].p = [0, 0, i === c.extra.tecla ? -0.06 : 0];
      const s = (c.t % 3.6) / 3.6;
      h.papel.p = [0, -0.34 + 0.34 * (c.extra.papel ?? Math.min(1, Math.floor(s * 9) / 6)), 0];
      const g = c.extra.tarjeta ?? pulso(c.t, 3.6, 2.6, 0.9);
      h.tarjeta.p = [g * 0.16, 0, 0];
    },
  };
}

/* ------------------------------------------------------------- Conexiones */
function integraciones(): Herramienta {
  const angs = [PI * 0.09, PI * 0.91, -PI / 2];
  const R = 1.0;
  const huesos: Record<string, HuesoH> = {};
  const partes: Parte[] = [
    ...placas(2, 2, 0.98, 0.98, 0.09, 0.1, 0.09, [G, L, G], { n: [0, 0, 1] }, 0.001),
    ...placas(2, 2, 0.98, 0.98, -0.1, 0.09, 0.09, [G, L, L], { n: [0, 0, -1] }, 0.001),
    ...orejas(0.31, 0.6, 0, 0.6, undefined, 0.12),
  ];
  angs.forEach((a, k) => {
    const h = `m${k}`;
    huesos[h] = { piv: [0, 0, 0] };
    const d: V3 = [Math.cos(a), Math.sin(a), 0];
    const en = (r: number, z = 0, u = 0, v = 0): V3 => [d[0] * r + u, d[1] * r + v, z];
    partes.push(
      { f: caja(0.24, 0.07, 0.07, 0.06), p: en(0.62), r: [0, 0, a], c: [G, L, G], h, n: d },
      { f: caja(0.22, 0.02, 0.015, 0.012), p: en(0.62, 0.075), r: [0, 0, a], c: [L, L, L], h, n: d, luz: 0.9 },
      { f: caja(0.3, 0.3, 0.11, 0.1), p: en(R), c: [G, G, G], h, n: d },
      { f: caja(0.235, 0.235, 0.03, 0.06), p: en(R, 0.105), c: [L, L, L], h, n: [0, 0, 1] },
    );
    if (k === 0) partes.push({ f: caja(0.03, 0.11, 0.03, 0.025), p: en(R, 0.15, 0.04, 0.01), r: [0, 0, -0.75], c: [G, G, G], h, n: [0, 0, 1] }, { f: caja(0.03, 0.06, 0.03, 0.025), p: en(R, 0.15, -0.065, -0.03), r: [0, 0, 0.8], c: [G, G, G], h, n: [0, 0, 1] });
    if (k === 1) for (const x of [-1, 0, 1]) partes.push({ f: esfera(0.034), p: en(R, 0.145, x * 0.105), c: [G, G, G], h, n: [0, 0, 1] });
    if (k === 2) for (const x of [-1, 1]) for (const y of [-1, 1]) partes.push({ f: caja(0.05, 0.05, 0.03, 0.02), p: en(R, 0.145, x * 0.075, y * 0.075), c: [G, G, G], h, n: [0, 0, 1] });
  });
  return {
    id: 'integraciones',
    huesos,
    y: 0.46,
    escala: 0.94,
    partes,
    rostro: { p: [0, 0.03, 0.215], esc: 0.68, sep: 1 },
    animar(h, c) {
      angs.forEach((a, k) => {
        const s = c.extra.sep !== undefined ? c.extra.sep * 0.42 : pulso(c.t, 3.9, k * 1.3, 1.1) * 0.2;
        h[`m${k}`].p = [Math.cos(a) * s, Math.sin(a) * s, s * 0.25];
        h[`m${k}`].r = [s * 0.6 * Math.sin(a), -s * 0.6 * Math.cos(a), 0];
      });
    },
  };
}

/* -------------------------------------------------------- Cubo a la medida */
function medida(): Herramienta {
  const partes: Parte[] = [];
  const q = 0.5;
  const col: ClaveColor[] = [G, L, G, G, G, B, G, V, G];
  for (let y = 0; y < 3; y++)
    for (let z = 0; z < 3; z++)
      for (let x = 0; x < 3; x++) {
        if (x === 1 && y === 1 && z === 1) continue;
        const k = x + z * 3;
        const frente = y === 1 && z === 2;
        const c: ClaveColor = frente ? G : col[(k * (y + 2) + y * 5) % 9];
        partes.push({ f: caja(q / 2 - 0.012, q / 2 - 0.012, q / 2 - 0.012, 0.06), p: [(x - 1) * q, (y - 1) * q - 0.12, (z - 1) * q], c: [c, c, c], h: `c${y}`, n: [x - 1, y - 1, z - 1] });
      }
  partes.push(...orejas(0.42, 0.74, 0.05, 0.62, 'c2', 0.16));
  return {
    id: 'medida',
    huesos: { c0: { piv: [0, -0.62, 0] }, c1: { piv: [0, -0.12, 0] }, c2: { piv: [0, 0.38, 0] } },
    partes,
    rostro: { p: [0, -0.08, 0.765], esc: 0.88, sep: 1, h: 'c1' },
    animar(h, c) {
      const paso = (t: number) => { const i = Math.floor(t), f = t - i, e = f < 0.45 ? 0 : (f - 0.45) / 0.55; return i + e * e * (3 - 2 * e); };
      h.c2.r = [0, c.extra.c2 ?? paso(c.t * 0.42) * (PI / 2), 0];
      h.c1.r = [0, c.extra.c1 ?? 0, 0];
      h.c0.r = [0, c.extra.c0 ?? -paso(c.t * 0.42 + 0.5) * (PI / 2), 0];
    },
  };
}

export const HERRAMIENTAS: Record<string, () => Herramienta> = {
  web, comercio, sistemas, automatizaciones: brazo, ia, comercial, integraciones, medida,
};
export type IdHerramienta = keyof typeof HERRAMIENTAS;
