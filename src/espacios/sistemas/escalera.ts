import * as THREE from 'three';
import type { V3 } from '../../motor/espacio';
import { COLOR } from '../../motor/piezas';
import { entraSale } from '../../motor/util';
import { cajaBisel, Instancias } from './solidos';

/**
 * La escalera imposible: ventas, stock, compras, caja y otra vez ventas. Siempre sube y siempre vuelve al inicio.
 * Solo se cierra desde un punto: el de la vista isométrica. Desde cualquier otro lado son tramos sueltos.
 */
const TRAMOS: [number, number, number][] = [[1, 0, 5], [0, 1, 5], [-1, 0, 3], [0, -1, 3]];
export const PELDANOS = 16;
const S = 1.2, SUBE = (2 * S) / PELDANOS, ALTO = 0.62, T3 = 0.86;
/** Centro del dibujo en la pantalla (derecha, arriba) y en profundidad, medido desde el primer peldaño. */
const UC = 0.707 * S, VC = -1.53 * S - 0.3, WC = 3.5 * S;
const R = new THREE.Vector3(1, 0, -1).normalize(), U = new THREE.Vector3(-1, 2, -1).normalize(), F = new THREE.Vector3(1, 1, 1).normalize();
const TONOS = [COLOR.blanco, COLOR.lila, COLOR.lavanda, COLOR.violeta];
const CAMINO: { x: number; z: number; t: number }[] = [];
{ let x = 0, z = 0; TRAMOS.forEach(([a, b, n], t) => { for (let i = 0; i < n; i++) { CAMINO.push({ x, z, t }); x += a; z += b; } }); CAMINO.push({ x, z, t: 0 }); }

export class Escalera {
  readonly grupo = new THREE.Group();
  private peldanos = new Instancias(cajaBisel(S / 2 - 0.012, ALTO / 2, S / 2 - 0.012, 0.03), PELDANOS, [S / 2, ALTO / 2, S / 2], { rugoso: 0.45 });
  private cajas = new Instancias(cajaBisel(0.2, 0.18, 0.2, 0.028), 8, [0.2, 0.18, 0.2], { cinta: 'lavanda' });
  private torre = new Instancias(cajaBisel(T3, 0.4, T3, 0.03), 12, [T3, 0.4, T3], { rugoso: 0.6 });
  /** Punto que mira la cámara y distancia a la que todo encaja. */
  readonly centro = new THREE.Vector3(0, 5.2, 0);
  /** Cima de la torre, donde se sienta Zip. */
  readonly cima = new THREE.Vector3();
  private avance = 0;

  constructor(private lejos: number) {
    this.grupo.add(this.peldanos.mesh, this.cajas.mesh, this.torre.mesh);
    this.cima.copy(this.centro).addScaledVector(R, 0.02).addScaledVector(U, -0.42 * S).addScaledVector(F, 0.7 * S);
    for (let k = 0; k < PELDANOS; k++) { const s = this.lugar(k, -ALTO / 2, V); this.peldanos.pon(k, V.x, V.y, V.z, s); this.peldanos.tono(k, TONOS[CAMINO[k].t], 0.05, k % 2 ? 0.84 : 1); }
    this.peldanos.subir(PELDANOS);
    let n = 0;
    for (let y = this.cima.y - 0.4; y > -0.5 && n < 12; y -= 0.812) { this.torre.pon(n, this.cima.x, y, this.cima.z, 1); this.torre.tono(n, n ? COLOR.pizarra : COLOR.lavanda, n ? 0.16 : 0.12, n ? 1.5 : 1); n++; }
    this.torre.subir(n);
  }
  /** Punto del recorrido (con decimales) llevado al mundo. Se corrige la perspectiva: devuelve la escala que lo hace encajar. */
  private lugar(q: number, dy: number, out: THREE.Vector3): number {
    const i = Math.min(PELDANOS - 1, Math.floor(q)), f = q - i, a = CAMINO[i], b = CAMINO[i + 1];
    const x = (a.x + (b.x - a.x) * f) * S, z = (a.z + (b.z - a.z) * f) * S, y = q * SUBE + dy;
    const u = (x - z) * Math.SQRT1_2 - UC, v = (2 * y - x - z) / Math.sqrt(6) - VC, w = (x + y + z) / Math.sqrt(3) - WC, s = (this.lejos - w) / this.lejos;
    out.copy(this.centro).addScaledVector(R, u * s).addScaledVector(U, v * s).addScaledVector(F, w);
    return s;
  }
  /** Cámara en órbita alrededor del dibujo. giro = 0 es el único lugar desde donde encaja. */
  vista(giro: number, baja: number): V3 {
    const a = Math.PI / 4 + giro, e = 0.61548 + baja, { x, y, z } = this.centro;
    return [x + this.lejos * Math.cos(e) * Math.sin(a), y + this.lejos * Math.sin(e), z + this.lejos * Math.cos(e) * Math.cos(a)];
  }
  /** Cajas que dan la vuelta solas. prisa: sube el ritmo mientras se señala el botón. */
  actualizar(dt: number, calma: boolean, prisa: number) {
    if (!calma) this.avance = (this.avance + dt * (0.55 + prisa * 1.1)) % PELDANOS;
    const n = 6;
    for (let k = 0; k < n; k++) {
      const q = (this.avance + (k * PELDANOS) / n) % PELDANOS, i = Math.floor(q), f = q - i, e = entraSale(Math.min(1, f * 1.5)), s = this.lugar(i + e, 0.18 + Math.sin(e * Math.PI) * 0.32, V);
      this.cajas.pon(k, V.x, V.y, V.z, s); this.cajas.tono(k, COLOR.grafito, 0.2);
    }
    this.cajas.subir(n);
  }
}
const V = new THREE.Vector3();
