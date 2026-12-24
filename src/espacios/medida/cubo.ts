import * as THREE from 'three';
import { VERTS, type Forma } from '../../motor/formas';
import type { ClaveColor } from '../../motor/piezas';
import { binario, json } from '../../motor/recursos';
import type { Zip } from '../../motor/zip';
import { Masa } from './masa';

/**
 * El cubo de los dos tamaños. Se mide en teclas de toldo: una tecla vale 1 y el cubo tiene 26 de lado.
 * Su cara de adelante es la fachada de un local; el toldo es una fila de siete teclas.
 */
export const LADO = 26, H = LADO / 2, U = LADO / 3;
/** Toldo: centro de la fila y separación entre teclas. */
export const TOLDO = { y: 2.35, z: H + 0.95, paso: 1.12, n: 7 };
/** Letrero, sobre las tres piezas de arriba. */
export const LETRERO = { y: 8.5, z: H + 0.72, w: 24.6, h: 3.7 };
const MEDIA = U / 2 - 0.09, R = 0.62;

interface Pieza { masa: Masa; centro: [number, number, number]; capa: number; col: number }

/** Las nueve piezas de la fachada, cada una con lo que lleva pegado. */
function fachada(conTeclas: boolean, conPared: boolean): Pieza[] {
  const o: Pieza[] = [];
  for (let capa = 0; capa < 3; capa++) for (let col = 0; col < 3; col++) {
    const m = new Masa(), x = (col - 1) * U, y = (capa - 1) * U, z = H - U / 2, f = H - 0.09; // f: plano de la pared
    if (conPared) m.caja([x, y, z], [MEDIA, MEDIA, MEDIA], R, 'grafito');
    if (capa === 2) {
      m.caja([x, LETRERO.y, f + 0.3], [MEDIA - 0.02, 2.2, 0.42], 0.28, 'blanco');
      m.caja([x, 12.0, f + 0.55], [MEDIA, 0.42, 0.78], 0.3, 'lavanda');
      for (const k of [-1, 1]) m.torno([x + k * 2.1, 11.05, f + 0.95], [[0.02, -0.34], [0.34, -0.2], [0.34, 0.12], [0.12, 0.34], [0.12, 0.6, 'sombra'], [0.02, 0.61]], 'blanco', { luz: 1 }, 12);
      if (col === 0) m.torno([x + 1.2, 12.4, f + 0.4], [[0.16, 0], [0.16, 2.6], [0.5, 2.6, 'lavanda'], [0.5, 3.4], [0.02, 3.5]], 'sombra', {}, 10);
    }
    if (capa === 1 && col === 1) {
      m.caja([x, 3.32, f + 0.5], [MEDIA - 0.08, 0.34, 0.74], 0.22, 'sombra');
      if (conTeclas) for (let k = 0; k < TOLDO.n; k++) m.caja([(k - 3) * TOLDO.paso, TOLDO.y, TOLDO.z - 0.3], [0.5, 0.5, 0.3], 0.13, k % 2 ? 'blanco' : 'lavanda');
      m.caja([x, -1.75, f + 0.02], [3.05, 2.5, 0.28], 0.2, 'blanco').caja([x, -1.95, f + 0.16], [2.6, 2.3, 0.22], 0.12, 'lila', { luz: 0.62 });
      m.caja([x, -1.9, f + 0.3], [0.12, 2.3, 0.16], 0.06, 'blanco');
    }
    if (capa === 0 && col === 1) {
      m.caja([x, -7.6, f + 0.02], [3.05, 3.2, 0.28], 0.2, 'blanco').caja([x, -7.45, f + 0.16], [2.6, 3.0, 0.22], 0.12, 'lila', { luz: 0.62 }).caja([x, -7.4, f + 0.3], [0.12, 3.0, 0.16], 0.06, 'blanco');
      m.caja([x - 0.55, -5.9, f + 0.42], [0.13, 0.75, 0.16], 0.1, 'grafito').caja([x + 0.55, -5.9, f + 0.42], [0.13, 0.75, 0.16], 0.1, 'grafito');
      m.caja([x, -11.45, f + 0.9], [3.7, 0.42, 1.35], 0.25, 'blanco').caja([x, -12.2, f + 1.3], [4.1, 0.42, 1.75], 0.25, 'lila');
    }
    if (capa === 1 && col !== 1) {
      const s = col - 1;
      m.caja([x, -0.55, f + 0.05], [3.35, 3.1, 0.34], 0.26, 'blanco').caja([x, -0.55, f + 0.22], [2.85, 2.6, 0.26], 0.14, 'lila', { luz: 0.72 });
      m.caja([x, -1.15, f + 0.55], [2.95, 0.13, 0.42], 0.08, 'blanco');
      if (s < 0) m.caja([x - 1.75, -0.45, f + 0.6], [0.62, 0.55, 0.3], 0.14, 'violeta').caja([x - 0.1, -0.2, f + 0.6], [0.5, 0.8, 0.3], 0.14, 'grafito').caja([x + 1.5, -0.55, f + 0.6], [0.72, 0.45, 0.3], 0.14, 'lavanda').caja([x - 0.9, -2.3, f + 0.55], [0.9, 0.62, 0.3], 0.16, 'grafito').caja([x + 1.2, -2.4, f + 0.55], [0.72, 0.52, 0.3], 0.16, 'violeta');
      else { for (let k = 0; k < 4; k++) m.torno([x - 1.95 + k * 1.3, -1.02, f + 0.6], [[0.02, 0], [0.4, 0.02], [0.4, 0.95], [0.18, 1.35], [0.18, 1.6, 'sombra'], [0.02, 1.62]], k % 2 ? 'grafito' : 'lavanda', {}, 12); m.caja([x - 1.1, -2.4, f + 0.55], [1.2, 0.5, 0.3], 0.16, 'violeta').caja([x + 1.5, -2.25, f + 0.55], [0.6, 0.68, 0.3], 0.16, 'grafito'); }
      m.caja([x, 3.15, f + 0.42], [3.5, 0.24, 0.66], 0.2, 'violeta');
    }
    if (capa === 0 && col === 0) { m.caja([x, -10.7, f + 0.8], [3.2, 1.05, 0.75], 0.3, 'violeta'); for (let k = 0; k < 4; k++) m.pieza(ESFERA, [x - 2.2 + k * 1.45, -9.3 + (k % 2) * 0.3, f + 0.8], k % 2 ? 'lavanda' : 'lila', { e: 0.98 + (k % 3) * 0.12 }); m.caja([x, -6.1, f], [3.3, 0.2, 0.2], 0.1, 'sombra'); }
    if (capa === 0 && col === 2) { for (const [a, b] of [[-1.4, 1], [1.1, 0.86]]) m.torno([x + a, -12.4, f + 1.0], [[0.02, 0], [1.05 * b, 0.05], [1.05 * b, 2.7 * b], [0.6 * b, 3.5 * b], [0.6 * b, 4.0 * b], [0.78 * b, 4.05 * b, 'lavanda'], [0.78 * b, 4.5 * b], [0.02, 4.55 * b]], 'blanco', {}, 16); m.caja([x, -6.1, f], [3.3, 0.2, 0.2], 0.1, 'sombra'); }
    o.push({ masa: m, centro: [x, y, z], capa, col });
  }
  return o;
}
const ESFERA = (() => { const f: Forma = { p: new Float32Array(VERTS * 3), n: new Float32Array(VERTS * 3) }; const w = (i: number) => Math.tan((((i / 7) * 2 - 1) * Math.PI) / 4); for (let c = 0, k = 0; c < 6; c++) for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++, k++) { const [a, b, d] = c === 0 ? [7, j, 7 - i] : c === 1 ? [0, j, i] : c === 2 ? [i, 7, 7 - j] : c === 3 ? [i, 0, j] : c === 4 ? [i, j, 7] : [7 - i, j, 0], v = [w(a), w(b), w(d)], l = Math.hypot(...v); for (let q = 0; q < 3; q++) { f.p[k * 3 + q] = v[q] / l; f.n[k * 3 + q] = v[q] / l; } } return f; })();

/** Placas donde se escribe una regla: una por cara. De arriba abajo, Cuando, Si y Entonces. */
export const PLACA = { w: 23.6, h: 6.5, z: H + 0.62 };
const TINTE: ClaveColor[] = ['violeta', 'blanco', 'lavanda'];
const placa = (m: Masa, capa: number, cara: number) => { const a = (cara * Math.PI) / 2, r = H + 0.14; return m.caja([Math.sin(a) * r, (capa - 1) * U, Math.cos(a) * r], [PLACA.w / 2, PLACA.h / 2, 0.44], 0.36, TINTE[capa], { r: [0, a, 0] }); };
/** Las ocho piezas de una capa y sus placas de los costados y de atrás. */
function cuerpo(capa: number): Masa {
  const m = new Masa(), y = (capa - 1) * U;
  for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) if (x !== 1 || z !== 1) m.caja([(x - 1) * U, y, (z - 1) * U], [MEDIA, MEDIA, MEDIA], R, 'grafito');
  m.caja([0, y, 0], [H - 2.4, U / 2 - 0.5, H - 2.4], 0.2, 'sombra');
  for (const c of [1, 2, 3]) placa(m, capa, c);
  return m;
}
const junta = (P: Pieza[], capa: number) => { const m = new Masa(); P.filter((p) => p.capa === capa).forEach((p) => m.suma(p.masa)); return m.geo(); };

export interface GeosCubo {
  /** Piezas sueltas de la fachada, para armarla por partes. */
  partes: { geo: THREE.BufferGeometry; centro: [number, number, number]; capa: number; col: number }[];
  /** Por capa, de abajo hacia arriba. */
  cuerpo: THREE.BufferGeometry[]; fachada: THREE.BufferGeometry[]; placa: THREE.BufferGeometry[]; texto: THREE.BufferGeometry[];
  letrero: THREE.BufferGeometry; tercios: THREE.BufferGeometry[];
}
/** Rectángulo con su trozo de textura: u0..u1 y v0..v1 (v hacia arriba). */
function lamina(w: number, h: number, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
  return g;
}
/** Los cuatro textos de una capa en una malla: la textura lleva una fila por cara. */
function textos(capa: number) {
  const P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [], y = (capa - 1) * U, w = PLACA.w / 2 - 0.25, h = PLACA.h / 2 - 0.15;
  for (let c = 0; c < 4; c++) {
    const a = (c * Math.PI) / 2, s = Math.sin(a), k = Math.cos(a), b = P.length / 3, v1 = 1 - c / 4, v0 = v1 - 0.25;
    for (const [x, q, u, v] of [[-w, h, 0, v1], [w, h, 1, v1], [-w, -h, 0, v0], [w, -h, 1, v0]]) { P.push(x * k + PLACA.z * s, y + q, -x * s + PLACA.z * k); N.push(s, 0, k); T.push(u, v); }
    I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
  return g;
}
export function geosCubo(): GeosCubo {
  const F = fachada(true, false), S = fachada(false, true), K = [0, 1, 2];
  return {
    partes: S.map((p) => ({ geo: p.masa.geo(p.centro), centro: p.centro, capa: p.capa, col: p.col })),
    cuerpo: K.map((k) => cuerpo(k).geo()), fachada: K.map((k) => junta(F, k)), placa: K.map((k) => placa(new Masa(), k, 0).geo()), texto: K.map(textos),
    letrero: lamina(LETRERO.w, LETRERO.h), tercios: K.map((k) => lamina(LETRERO.w / 3, LETRERO.h, k / 3, (k + 1) / 3)),
  };
}

/* ------------------------------------------------------------- Garras */
interface Meta { escala: number; piezas: { nombre: string; centro: [number, number, number] }[] }
/** La garra de Zip con sus tres dedos, tal como es: sirve para agarrar los dos cubos. Mira hacia +z y apoya la palma en -y. */
export async function geoGarra(): Promise<THREE.BufferGeometry> {
  const [meta, bin] = await Promise.all([json<Meta>('/datos/zip-piezas.json'), binario('/datos/zip-piezas.bin')]);
  const n = meta.piezas.length, P = new Int16Array(bin, 0, n * VERTS * 3), N = new Int8Array(bin, n * VERTS * 6, n * VERTS * 3), k = meta.escala / 32767, m = new Masa();
  meta.piezas.forEach((p, i) => {
    if (!/^(garraD|dedoD\d)$/.test(p.nombre)) return;
    const f: Forma = { p: new Float32Array(VERTS * 3), n: new Float32Array(VERTS * 3) };
    for (let v = 0; v < VERTS * 3; v++) { f.p[v] = P[i * VERTS * 3 + v] * k; f.n[v] = N[i * VERTS * 3 + v] / 127; }
    m.pieza(f, [p.centro[0] - 0.23, p.centro[1] + 0.8, p.centro[2] - 0.3], 'grafito');
  });
  return m.geo();
}

/** Un segundo Zip que hace exactamente lo mismo que el primero, a otra escala. Comparte malla y postura. */
export class Doble {
  readonly grupo: THREE.Object3D;
  private pares: [THREE.Object3D, THREE.Object3D][] = [];
  constructor(zip: Zip) {
    this.grupo = zip.grupo.clone(true);
    const a: THREE.Object3D[] = [], b: THREE.Object3D[] = [];
    zip.grupo.traverse((o) => { a.push(o); }); this.grupo.traverse((o) => { b.push(o); });
    a.forEach((o, i) => { const c = b[i]; if (o instanceof THREE.InstancedMesh) { (c as THREE.InstancedMesh).instanceMatrix = o.instanceMatrix; c.frustumCulled = false; } if (i) this.pares.push([o, c]); });
    this.grupo.visible = false;
  }
  seguir() { for (const [o, c] of this.pares) { c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.visible = o.visible; } }
}
