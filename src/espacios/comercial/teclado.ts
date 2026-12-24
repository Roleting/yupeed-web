import * as THREE from 'three';
import { caja } from '../../motor/formas';
import { letrero } from '../../motor/letras';
import { PASO } from '../../motor/suelo';
import { unirTrozos } from '../../motor/taller';
import { azar } from '../../motor/util';

/** Un número gigante: bloque de 5 x 7 teclas del suelo con su cifra dibujada. */
export interface Bloque { d: number; cx: number; cz: number }
export const BW = 5, BH = 7, SX = 6, SZ = 8;
/** Apaisado, dos hileras con Zip detrás del 3. De pie, como en una calculadora: Zip ocupa el lugar entre la C (borrar, 10) y el 0. */
export const APAISADO: Bloque[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d, i) => ({ d, cx: ((i % 5) - 2) * SX, cz: i < 5 ? 0 : SZ }));
export const DE_PIE: Bloque[] = [...[7, 8, 9, 4, 5, 6, 1, 2, 3].map((d, i) => ({ d, cx: ((i % 3) - 1) * SX, cz: Math.floor(i / 3) * SZ })), { d: 0, cx: SX, cz: -SZ }, { d: 10, cx: -SX, cz: -SZ }];

const R = 24, N = R * 2 + 1;
/** Qué hay en cada celda del teclado numérico, resuelto una sola vez. */
export class Numerico {
  readonly bloques: Bloque[];
  /** -2 fuera, -1 junta entre teclas, 0 a 10 el bloque (por posición en `bloques`). */
  private zona = new Int8Array(N * N).fill(-2);
  private tinta = new Uint8Array(N * N);
  /** Altura y encendido de cada bloque. Los mueve la escena. */
  readonly alto = new Float32Array(11).fill(0.5);
  readonly tinte = new Float32Array(11);
  /** Cuerpo de cada tecla gigante: lo que la hace parecer maciza. */
  readonly cuerpos: THREE.InstancedMesh;
  private y = new Float32Array(11); private v = new Float32Array(11);
  constructor(readonly dePie: boolean) {
    this.bloques = dePie ? DE_PIE : APAISADO;
    const pon = (cx: number, cz: number, f: (i: number) => void) => { if (Math.abs(cx) <= R && Math.abs(cz) <= R) f((cz + R) * N + cx + R); };
    this.bloques.forEach((b, k) => {
      const l = letrero(b.d > 9 ? 'C' : String(b.d)), x0 = b.cx - 1, z0 = b.cz - 2;
      for (let j = -4; j <= 4; j++) for (let i = -3; i <= 3; i++) pon(b.cx + i, b.cz + j, (o) => { if (Math.abs(i) <= 2 && Math.abs(j) <= 3) { this.zona[o] = k; this.tinta[o] = +l.en(b.cx + i - x0, b.cz + j - z0); } else if (this.zona[o] === -2) this.zona[o] = -1; });
    });
    const g = unirTrozos([{ f: caja((BW * PASO) / 2 - 0.03, 3, (BH * PASO) / 2 - 0.03, 0.12), c: 'lavanda' }]);
    this.cuerpos = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), this.bloques.length);
    this.cuerpos.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.cuerpos.frustumCulled = false;
    const r = azar(3);
    for (let k = 0; k < 11; k++) this.y[k] = -r();
  }
  zonaEn(cx: number, cz: number) { return Math.abs(cx) <= R && Math.abs(cz) <= R ? this.zona[(cz + R) * N + cx + R] : -2; }
  tintaEn(cx: number, cz: number) { return this.tinta[(cz + R) * N + cx + R] === 1; }
  /** Bloque bajo un punto del mundo, o -1. */
  en(x: number, z: number) { const k = this.zonaEn(Math.round(x / PASO), Math.round(z / PASO)); return k < 0 ? -1 : k; }
  centro(k: number, o: THREE.Vector3) { const b = this.bloques[k]; return o.set(b.cx * PASO, this.y[k], b.cz * PASO); }
  altura(k: number) { return this.y[k]; }
  /** Los cuerpos siguen a sus teclas con el mismo resorte del suelo. */
  mover(dt: number) {
    dt = Math.min(dt, 0.05);
    for (let k = 0; k < this.bloques.length; k++) {
      this.v[k] += (this.alto[k] - this.y[k]) * 130 * dt; this.v[k] *= Math.exp(-12 * dt); this.y[k] += this.v[k] * dt;
      const b = this.bloques[k];
      this.cuerpos.setMatrixAt(k, M.makeTranslation(b.cx * PASO, this.y[k] - 3.13, b.cz * PASO));
    }
    this.cuerpos.instanceMatrix.needsUpdate = true;
  }
}
const M = new THREE.Matrix4();
