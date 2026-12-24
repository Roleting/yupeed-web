import * as THREE from 'three';
import { arco, caja, cilindro, deformar, esfera, N, type Forma } from '../../motor/formas';
import { COLOR, type ClaveColor } from '../../motor/piezas';
import type { Trozo } from '../../motor/taller';
import { suave, sujetar } from '../../motor/util';

/**
 * Los seis productos de la tienda, hechos con las mismas piezas que Zip: cajas redondeadas, cilindros, esferas y arcos.
 * Todos se apoyan en y = 0, miran hacia +z y miden cerca de una unidad.
 */
export type IdForma = 'gorra' | 'lentes' | 'mochila' | 'zapatilla' | 'taza' | 'polo';
/** Trozo con menos vértices: `n` es cuántas líneas de la rejilla de 8 se usan (la góndola repite cada producto muchas veces). */
interface TrozoL extends Trozo { n?: 4 | 6 | 8; red?: boolean }
const LINEAS: Record<number, [number[], number[]]> = {
  8: [[0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]],
  6: [[0, 1, 2, 5, 6, 7], [0, 1, 3, 4, 6, 7]],
  4: [[0, 2, 5, 7], [0, 2, 5, 7]],
};

/** Une trozos en una malla con color por vértice, como `unirTrozos`, pero cada uno con la rejilla que necesita. */
export function unirLigero(trozos: TrozoL[], fino = false): THREE.BufferGeometry {
  const sel = trozos.map((t) => LINEAS[fino ? 8 : t.n ?? 6][t.red ? 1 : 0]);
  const V = sel.reduce((s, l) => s + 6 * l.length ** 2, 0), T = sel.reduce((s, l) => s + 36 * (l.length - 1) ** 2, 0);
  const P = new Float32Array(V * 3), Nn = new Float32Array(V * 3), C = new Float32Array(V * 3), L = new Float32Array(V), I = new Uint32Array(T);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  let v = 0, i = 0;
  trozos.forEach((t, k) => {
    m.compose(new THREE.Vector3(...(t.p ?? [0, 0, 0])), q.setFromEuler(e.set(...(t.r ?? [0, 0, 0]))), uno);
    const l = sel[k], n = l.length, c = COLOR[t.c];
    for (let f = 0; f < 6; f++) {
      const b = v;
      for (const y of l) for (const x of l) {
        const o = (f * N * N + y * N + x) * 3;
        a.fromArray(t.f.p, o).applyMatrix4(m).toArray(P, v * 3);
        a.fromArray(t.f.n, o).applyQuaternion(q).toArray(Nn, v * 3);
        c.toArray(C, v * 3); L[v++] = t.luz ?? 0;
      }
      for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const g = b + y * n + x; I[i++] = g; I[i++] = g + 1; I[i++] = g + n + 1; I[i++] = g; I[i++] = g + n + 1; I[i++] = g + n; }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)).setAttribute('normal', new THREE.BufferAttribute(Nn, 3)).setAttribute('color', new THREE.BufferAttribute(C, 3)).setAttribute('aEmite', new THREE.BufferAttribute(L, 1));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

type P3 = [number, number, number];
const PI = Math.PI;
const cj = (h: P3, r: number, p: P3, c: ClaveColor, x: Partial<TrozoL> = {}): TrozoL => ({ f: caja(h[0], h[1], h[2], r), p, c, n: 4, ...x });
const cl = (r: number, h: number, b: number, p: P3, c: ClaveColor, x: Partial<TrozoL> = {}): TrozoL => ({ f: cilindro(r, h, b), p, c, n: 6, red: true, ...x });
const de = (f: Forma, p: P3, c: ClaveColor, x: Partial<TrozoL> = {}): TrozoL => ({ f, p, c, n: 8, ...x });
const PIE: P3 = [-PI / 2, 0, 0];
/** Rayo de Zip en tres trazos, sobre un plano que mira a +z. */
const rayo = (p: P3, e: number, c: ClaveColor, r: P3 = [0, 0, 0]): TrozoL[] => {
  const g = new THREE.Euler(...r), a = (x: number, y: number): P3 => { const v = new THREE.Vector3(x * e, y * e, 0).applyEuler(g); return [p[0] + v.x, p[1] + v.y, p[2] + v.z]; };
  return [cj([0.062 * e, 0.21 * e, 0.03 * e], 0.02 * e, a(-0.03, 0.15), c, { r: [r[0], r[1], r[2] - 0.55] }), cj([0.17 * e, 0.055 * e, 0.03 * e], 0.02 * e, a(0, 0), c, { r }), cj([0.062 * e, 0.21 * e, 0.03 * e], 0.02 * e, a(0.03, -0.15), c, { r: [r[0], r[1], r[2] - 0.55] })];
};

interface Tinte { a: ClaveColor; b: ClaveColor; d: ClaveColor }

function gorra({ a, b, d }: Tinte): TrozoL[] {
  // Copa: media esfera con el frente más alto. Visera: disco ancho que cae hacia los lados.
  const copa = deformar(esfera(0.47, 0.46, 0.5), (x, y, z) => [x, y < 0 ? y * 0.1 : y * (1.02 + 0.16 * z), z]);
  const visera = (k: number, g: number) => deformar(esfera(0.45 * k, g, 0.47 * k), (x, y, z) => [x, y - 0.4 * x * x - 0.1 * Math.max(0, z) ** 2, z]);
  return [
    de(copa, [0, 0.07, 0], a, { red: true }),
    de(visera(1, 0.03), [0, 0.115, 0.46], a, { red: true }), de(visera(1.03, 0.022), [0, 0.086, 0.462], b, { red: true }),
    cl(0.055, 0.025, 0.02, [0, 0.545, 0], b, { r: PIE, n: 4 }),
    { f: arco(0.474, 0.012, 0.02, PI - 0.02), p: [0, 0.07, 0], c: d, n: 6 },
    { f: deformar(arco(0.49, 0.012, 0.02, PI - 0.02), (x, y, z) => [x, y * (1.02 + 0.16 * x), z]), p: [0, 0.07, 0], r: [0, -PI / 2, 0], c: d, n: 6 },
    cj([0.15, 0.12, 0.022], 0.05, [0, 0.27, 0.462], b, { r: [-0.42, 0, 0], n: 6 }), ...rayo([0, 0.274, 0.487], 0.42, a, [-0.42, 0, 0]),
  ];
}

function lentes({ a, b, d }: Tinte): TrozoL[] {
  // Montura de ojo de gato: las esquinas de afuera suben.
  const ojo = (hx: number, hy: number, hz: number, r: number, s: number) => deformar(caja(hx, hy, hz, r), (x, y, z) => { const k = Math.hypot(x / hx, y / hy) > 0 ? 1 : 0; return [x * (1 - 0.1 * (y / hy) ** 2 * k), y + Math.max(0, x * s) * Math.max(0, y + 0.08) * 1.25, z]; });
  const lado = (s: number): TrozoL[] => [
    { f: ojo(0.32, 0.27, 0.05, 0.25, s), p: [s * 0.37, 0.29, 0], c: a, n: 8 },
    { f: ojo(0.248, 0.2, 0.03, 0.18, s), p: [s * 0.37, 0.29, 0.034], c: b, n: 8 },
    cj([0.016, 0.1, 0.006], 0.006, [s * 0.37 - 0.07, 0.32, 0.066], 'blanco', { r: [0, 0, -0.6] }), cj([0.008, 0.065, 0.006], 0.006, [s * 0.37 - 0.005, 0.29, 0.066], 'blanco', { r: [0, 0, -0.6] }),
    cj([0.026, 0.04, 0.34], 0.026, [s * 0.68, 0.46, -0.32], a), cj([0.026, 0.038, 0.11], 0.026, [s * 0.68, 0.4, -0.72], d, { r: [-0.6, 0, 0] }),
  ];
  return [...lado(-1), ...lado(1), { f: arco(0.075, 0.03, 0.1, PI - 0.1), p: [0, 0.33, 0.01], c: a, n: 6 }];
}

function mochila({ a, b, d }: Tinte): TrozoL[] {
  const cuerpo = deformar(caja(0.42, 0.52, 0.25, 0.2), (x, y, z) => { const t = (y + 0.52) / 1.04, k = 1 - 0.14 * t * t; return [x * k, y, z * (1 - 0.2 * t * t)]; });
  return [
    de(cuerpo, [0, 0.52, 0], a),
    de(deformar(caja(0.42, 0.52, 0.25, 0.2), (x, y, z) => [x * 0.95, y * 0.045, z * 0.925]), [0, 0.7, 0], b),
    cj([0.31, 0.2, 0.1], 0.09, [0, 0.27, 0.27], b, { n: 6 }), cj([0.22, 0.014, 0.012], 0.01, [0, 0.38, 0.366], d), cj([0.022, 0.045, 0.014], 0.012, [0.19, 0.345, 0.378], 'blanco'),
    { f: arco(0.115, 0.032, 0, PI), p: [0, 1.02, 0], c: b, n: 6 },
    cj([0.045, 0.14, 0.018], 0.014, [0, 0.575, 0.243], b, { r: [-0.08, 0, 0] }), cj([0.062, 0.05, 0.024], 0.02, [0, 0.54, 0.258], 'blanco'),
    ...[-1, 1].flatMap((s): TrozoL[] => [{ f: arco(0.31, 0.05, -PI / 2, PI / 2, 0.075), p: [s * 0.27, 0.52, -0.2], r: [0, PI / 2, 0], c: b, n: 6 }, cj([0.05, 0.14, 0.13], 0.05, [s * 0.41, 0.2, 0], d)]),
    ...rayo([0, 0.24, 0.372], 0.5, a),
  ];
}

const pie = (z: number) => 0.172 + 0.05 * Math.sin(sujetar((z + 0.12) / 0.7) * PI) + 0.012 * Math.sin(sujetar((z + 0.56) / 0.4) * PI);
/** Cierra talón y punta en redondo: 1 en el medio, baja hacia los extremos. */
const redondo = (z: number, l: number) => { const p = sujetar((Math.abs(z) - (l - 0.24)) / 0.24); return Math.sqrt(1 - 0.86 * p * p); };
function zapatilla({ a, b, d }: Tinte): TrozoL[] {
  // La punta mira a +z. Suela con la punta levantada, capellada que baja del talón a los dedos.
  const suela = (h: number, k: number) => deformar(caja(0.2, h, 0.56, Math.min(h, 0.07)), (x, y, z) => [(x / 0.2) * pie(z) * k * redondo(z, 0.56), y + 0.36 * Math.max(0, z - 0.24) ** 2, z * k]);
  const alto = (z: number) => 0.2 + 0.27 * (1 - suave(-0.16, 0.36, z)) + 0.05 * suave(-0.3, -0.5, z) - 0.03 * suave(0.36, 0.5, z);
  const capa = deformar(caja(0.17, 0.2, 0.5, 0.13), (x, y, z) => { const t = (y + 0.2) / 0.4; return [(x / 0.17) * (pie(z) - 0.014) * (1 - 0.34 * t * t) * redondo(z, 0.53), 0.1 + t * alto(z) + 0.36 * Math.max(0, z - 0.24) ** 2, z]; });
  const cuello = deformar(arco(0.12, 0.034, 0, PI * 2 - 0.001), (x, y, z) => [x * 0.86, y * 1.34, z]);
  const cord = (z: number, y: number): TrozoL => cj([0.1, 0.018, 0.024], 0.018, [0, y, z], 'blanco', { r: [0.62, 0, 0] });
  return [
    de(suela(0.075, 1), [0, 0.075, 0], 'blanco'), de(deformar(suela(0.075, 1.02), (x, y, z) => [x, y * 0.25 + 0.27 * Math.max(0, z - 0.24) ** 2, z]), [0, 0.125, 0], b), de(capa, [0, 0, 0], a),
    de(deformar(esfera(0.196, 0.165, 0.2), (x, y, z) => [x, Math.max(y, -0.03), z]), [0, 0.165, 0.345], 'blanco', { red: true }),
    { f: cuello, p: [0, 0.555, -0.27], r: [PI / 2 - 0.06, 0, 0], c: b, n: 6 }, cl(0.105, 0.02, 0.01, [0, 0.548, -0.27], 'pizarra', { r: PIE, n: 4 }),
    cj([0.082, 0.15, 0.03], 0.03, [0, 0.55, -0.075], b, { r: [-0.34, 0, 0] }),
    cord(0.02, 0.515), cord(0.09, 0.462), cord(0.16, 0.405),
    cj([0.05, 0.11, 0.024], 0.02, [0, 0.43, -0.505], b),
    ...[-1, 1].flatMap((s) => rayo([s * 0.168, 0.3, -0.1], 0.52, b, [0, s * PI / 2, s * 0.12])), cj([0.03, 0.02, 0.03], 0.01, [0, 0.12, -0.55], d),
  ];
}

function taza({ a, b, d }: Tinte): TrozoL[] {
  // Taza con orejitas: el guiño a Zip está en el borde.
  const oreja = deformar(caja(0.1, 0.1, 0.035, 0.03), (x, y, z) => [x * (1 - 0.72 * ((y + 0.1) / 0.2)), y, z]);
  return [
    { f: cilindro(0.31, 0.36, 0.05, 0.33), p: [0, 0.36, 0], r: PIE, c: a, n: 8, red: true },
    cl(0.285, 0.012, 0.008, [0, 0.72, 0], d, { r: PIE }), { f: arco(0.316, 0.03, 0, PI * 2 - 0.001), p: [0, 0.715, 0], r: [PI / 2, 0, 0], c: b, n: 8 },
    { f: deformar(arco(0.18, 0.05, -PI / 2, PI / 2), (x, y, z) => [x * 1.1, y * 1.16, z]), p: [0.3, 0.38, 0], c: b, n: 6 },
    { f: oreja, p: [-0.19, 0.77, 0.235], r: [0, -0.68, 0.12], c: b, n: 4 }, { f: oreja, p: [0.19, 0.77, 0.235], r: [0, 0.68, -0.12], c: b, n: 4 },
    { f: cilindro(0.323, 0.022, 0.01), p: [0, 0.115, 0], r: PIE, c: b, n: 8, red: true }, ...rayo([0, 0.38, 0.318], 0.62, b),
  ];
}

function polo({ a, b, d }: Tinte): TrozoL[] {
  // Doblado y recostado para que el cuello se vea: se arma plano y se inclina al final.
  const incl = 1.02, g = new THREE.Euler(incl, 0, 0), sube = 0.5 * Math.sin(incl) + 0.03;
  const en = (t: TrozoL): TrozoL => {
    const p = new THREE.Vector3(...(t.p ?? [0, 0, 0])).applyEuler(g), q = new THREE.Quaternion().setFromEuler(g).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(t.r ?? [0, 0, 0])))), r = new THREE.Euler().setFromQuaternion(q);
    return { ...t, p: [p.x, p.y + sube, p.z], r: [r.x, r.y, r.z] };
  };
  const tela = (h: number) => deformar(caja(0.43, h, 0.5, h), (x, y, z) => [x * (1 - 0.05 * suave(-0.2, -0.5, z)), y + 0.02 * Math.cos(x * 6) * suave(0.5, 0.2, Math.abs(z)), z]);
  const punta = deformar(caja(0.17, 0.028, 0.075, 0.024), (x, y, z) => [x, y, z + x * 0.34]);
  const plano: TrozoL[] = [
    de(tela(0.06), [0, 0.04, 0.012], b, { n: 6 }), de(tela(0.065), [0, 0.135, 0], a, { n: 6 }),
    // Mangas dobladas hacia atrás: dos quiebres a los lados
    cj([0.016, 0.012, 0.36], 0.01, [-0.315, 0.205, 0.08], d, { r: [0, 0.1, 0] }), cj([0.016, 0.012, 0.36], 0.01, [0.315, 0.205, 0.08], d, { r: [0, -0.1, 0] }),
    // Cuello, abertura y botones
    { f: deformar(arco(0.15, 0.045, 0, PI, 0.05), (x, y, z) => [x * 1.12, y * 0.62, z]), p: [0, 0.215, -0.36], r: [-PI / 2, 0, 0], c: b, n: 8 },
    { f: deformar(cilindro(0.15, 0.012, 0.01), (x, y, z) => [x, y * 0.62 - 0.02, z]), p: [0, 0.19, -0.35], r: PIE, c: 'sombra', n: 6, red: true },
    { f: punta, p: [0.115, 0.232, -0.235], r: [0, 0.62, 0], c: b, n: 4 }, { f: deformar(caja(0.17, 0.028, 0.075, 0.024), (x, y, z) => [x, y, z - x * 0.34]), p: [-0.115, 0.232, -0.235], r: [0, -0.62, 0], c: b, n: 4 },
    cj([0.05, 0.014, 0.17], 0.012, [0, 0.205, -0.02], b), cl(0.02, 0.012, 0.006, [0, 0.224, -0.05], 'blanco', { r: PIE, n: 4 }), cl(0.02, 0.012, 0.006, [0, 0.224, 0.06], 'blanco', { r: PIE, n: 4 }),
    ...rayo([0.2, 0.208, 0.02], 0.36, b, PIE),
  ];
  return plano.map(en);
}

const FORMAS: Record<IdForma, (t: Tinte) => TrozoL[]> = { gorra, lentes, mochila, zapatilla, taza, polo };
/** Colores de cada producto. El primero es el que se exhibe en la góndola. */
export const TINTES: Record<IdForma, Record<string, Tinte>> = {
  gorra: { grafito: { a: 'grafito', b: 'lavanda', d: 'pizarra' }, lavanda: { a: 'lavanda', b: 'grafito', d: 'violeta' } },
  lentes: { grafito: { a: 'grafito', b: 'lavanda', d: 'lavanda' }, blanco: { a: 'blanco', b: 'violeta', d: 'lila' } },
  mochila: { lavanda: { a: 'lavanda', b: 'grafito', d: 'violeta' }, grafito: { a: 'grafito', b: 'lavanda', d: 'pizarra' } },
  zapatilla: { grafito: { a: 'grafito', b: 'lavanda', d: 'violeta' }, lavanda: { a: 'lavanda', b: 'grafito', d: 'violeta' } },
  taza: { blanco: { a: 'blanco', b: 'lavanda', d: 'grafito' }, grafito: { a: 'grafito', b: 'lavanda', d: 'sombra' } },
  polo: { lavanda: { a: 'lavanda', b: 'grafito', d: 'violeta' }, blanco: { a: 'blanco', b: 'lavanda', d: 'metal' } },
};
export const FORMAS_ID = Object.keys(FORMAS) as IdForma[];
/** Geometría de un producto. `fino`: con todas las líneas, para verlo de cerca. */
export function producto(id: IdForma, color?: string, fino = false): THREE.BufferGeometry {
  const t = TINTES[id];
  return unirLigero(FORMAS[id](t[color ?? Object.keys(t)[0]] ?? Object.values(t)[0]), fino);
}
