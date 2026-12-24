import * as THREE from 'three';
import { edificio, materialEdificio } from '../../motor/edificios';
import { PASO, type Patron } from '../../motor/suelo';
import { MEZCLA, TRES, UNO, type Mosaico } from './losas';
import { materialPiezas } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { estado } from './estado';
import { Masa } from './masa';
import { CUANTOS, onda, PROVEEDORES, TOPE, type Entrega } from './quesera';

const T = PASO;
/** Recepción, donde se mide cada porongo; losa de los apartados; camioneta. */
const REC = new THREE.Vector3(3 * T, 0, 0), APARTE = new THREE.Vector3(3 * T, 0, -3 * T), CAMION = new THREE.Vector3(5.75 * T, 0, 1.2 * T), TERMO = new THREE.Vector3(4.25 * T, 0, -1.35 * T);
const BARRAS = 15;
/** Relieve del bloque: andenes atrás, la losa de apartados en alto y catorce teclas esperando su porongo. */
export const ALTURA = (cx: number, cz: number): number => {
  const gx = Math.round(cx / 3), gz = Math.round(cz / 3);
  if (gx === 1 && gz === -1) return 0.34;
  if (gz === -2) return gx === 2 ? 1.02 : gx === 1 ? 0.7 : gx === 0 ? 0.36 : 0.12;
  if (gx === 2 && gz === -1) return 0.62;
  if (gx <= -1 && gz === -1) return 0.12;
  return 0;
};
/** Patio en losas grandes, con dos filas de teclas sueltas para los porongos. Fuera del bloque, a medida. */
export const PATIO: Mosaico = (cx, cz, o) => (Math.abs(cx) > 7 || Math.abs(cz) > 7 ? MEZCLA : cz >= 2 && cz <= 4 && cx <= 1 ? UNO : TRES)(cx, cz, o);
const lugar = (j: number, o: THREE.Vector3) => o.set((-7 + (j % 7) * 1) * T, 0, (j < 7 ? 2 : 4) * T);
const enCamion = (j: number, o: THREE.Vector3) => o.set(CAMION.x + (j % 2 ? 0.27 : -0.27), 0.5, CAMION.z + 2.0 - Math.floor(j / 2) * 0.56);

/** Planta de quesos de ejemplo sobre la tapa del cubo: catorce porongos que bajan de la camioneta, se miden y se anotan solos. */
export class Maqueta {
  readonly grupo = new THREE.Group();
  readonly atento = new THREE.Vector3();
  /** Hay un porongo en movimiento: Zip lo sigue con la mirada. */
  activa = false;
  private mat = materialPiezas(); private matE = materialEdificio(); private matT = materialPiezas();
  private fija!: THREE.Mesh; private camion!: THREE.Mesh; private planta!: THREE.Mesh; private columna!: THREE.Mesh;
  private porongos!: THREE.InstancedMesh; private barras!: THREE.InstancedMesh; private globo!: THREE.Mesh;
  /** Segundos desde que llegó cada porongo; -1 si sigue en la camioneta. */
  private tp = new Float32Array(CUANTOS).fill(-1);
  private hecho = new Uint8Array(CUANTOS);
  private ult = -1; private tU = 99; private ondas: number[] = new Array(BARRAS).fill(0.2);
  private rebota = 0; private tR = 99; private tibio = 0.2;
  golpe: ((x: number, z: number, f: number) => void) | null = null;
  duda: (() => void) | null = null;

  async iniciar() {
    const g = this.grupo;
    this.planta = new THREE.Mesh(await edificio('distribuidora'), this.matE); this.planta.position.set(-5.1 * T, 0, -4.4 * T); this.planta.rotation.y = 0.2; g.add(this.planta);
    // Termómetro, cerco y dos vacas
    const m = new Masa();
    m.caja([TERMO.x, 0.06, TERMO.z], [0.26, 0.07, 0.2], 0.05, 'sombra').caja([TERMO.x, 0.98, TERMO.z], [0.17, 0.86, 0.07], 0.07, 'blanco').caja([TERMO.x, 0.98, TERMO.z + 0.05], [0.06, 0.76, 0.03], 0.03, 'sombra');
    m.caja([TERMO.x + 0.15, 0.24 + (TOPE / 30) * 1.5, TERMO.z + 0.07], [0.13, 0.026, 0.03], 0.02, 'violeta');
    const vaca = (x: number, y: number, z: number, a: number, e: number) => {
      const c = Math.cos(a), s = Math.sin(a), q = (dx: number, dy: number, dz: number): [number, number, number] => [x + (dx * c + dz * s) * e, y + dy * e, z + (-dx * s + dz * c) * e], h = (p: number, r: number, t: number): [number, number, number] => [p * e, r * e, t * e], r: [number, number, number] = [0, a, 0];
      m.caja(q(0, 0.4, 0), h(0.36, 0.19, 0.19), 0.09 * e, 'blanco', { r }).caja(q(0.12, 0.46, 0.02), h(0.13, 0.15, 0.2), 0.06 * e, 'grafito', { r }).caja(q(-0.22, 0.42, -0.02), h(0.08, 0.13, 0.195), 0.05 * e, 'grafito', { r });
      for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.caja(q(i * 0.25, 0.12, k * 0.11), h(0.055, 0.13, 0.055), 0.03 * e, 'blanco', { r });
      m.caja(q(0.46, 0.56, 0), h(0.14, 0.13, 0.13), 0.06 * e, 'blanco', { r }).caja(q(0.58, 0.5, 0), h(0.07, 0.08, 0.1), 0.04 * e, 'lila', { r }).caja(q(0.42, 0.66, 0.16), h(0.05, 0.03, 0.07), 0.02 * e, 'grafito', { r }).caja(q(0.42, 0.66, -0.16), h(0.05, 0.03, 0.07), 0.02 * e, 'grafito', { r });
    };
    vaca(5.9 * T, 1.02, -5.9 * T, -2.5, 0.92); vaca(2.6 * T, 0.7, -6.0 * T, -0.5, 0.8);
    this.fija = new THREE.Mesh(m.geo(), this.mat); g.add(this.fija);
    // Camioneta: larga, para que se vean los catorce porongos
    const k = new Masa();
    k.caja([0, 0.38, 0.05], [0.62, 0.07, 2.42], 0.05, 'violeta').caja([0, 0.3, 0.3], [0.5, 0.08, 2.9], 0.05, 'sombra');
    for (const s of [-1, 1]) k.caja([s * 0.6, 0.55, 0.05], [0.035, 0.05, 2.4], 0.03, 'lavanda').caja([s * 0.6, 0.48, 2.4], [0.035, 0.13, 0.05], 0.02, 'lavanda').caja([s * 0.6, 0.48, -2.3], [0.035, 0.13, 0.05], 0.02, 'lavanda').caja([s * 0.6, 0.48, 0.05], [0.035, 0.13, 0.05], 0.02, 'lavanda');
    k.caja([0, 0.72, 3.02], [0.6, 0.42, 0.5], 0.14, 'lavanda').caja([0, 0.9, 3.36], [0.5, 0.2, 0.2], 0.07, 'grafito').caja([0, 0.46, 3.56], [0.58, 0.16, 0.12], 0.06, 'lavanda').caja([-0.36, 0.5, 3.68], [0.1, 0.06, 0.02], 0.02, 'blanco', { luz: 1 }).caja([0.36, 0.5, 3.68], [0.1, 0.06, 0.02], 0.02, 'blanco', { luz: 1 });
    for (const z of [2.9, -0.9, -1.75]) for (const s of [-1, 1]) k.torno([s * 0.5, 0.21, z], [[0.02, -0.09], [0.21, -0.08], [0.21, 0.08], [0.1, 0.09, 'metal'], [0.02, 0.1]], 'grafito', { r: [0, 0, -s * Math.PI / 2] }, 16);
    this.camion = new THREE.Mesh(k.geo(), this.mat); g.add(this.camion);
    // Porongos
    const p = new Masa().torno([0, 0, 0], [[0.02, 0], [0.215, 0.01], [0.23, 0.05], [0.23, 0.36], [0.2, 0.43], [0.125, 0.5], [0.125, 0.55], [0.17, 0.555, 'lavanda'], [0.17, 0.62], [0.13, 0.65], [0.02, 0.655]], 'blanco', {}, 18).caja([0.2, 0.46, 0], [0.028, 0.07, 0.04], 0.02, 'metal').caja([-0.2, 0.46, 0], [0.028, 0.07, 0.04], 0.02, 'metal').torno([0, 0.2, 0], [[0.232, -0.025], [0.238, 0], [0.232, 0.025]], 'lavanda', {}, 18);
    this.porongos = new THREE.InstancedMesh(p.geo(), this.mat, CUANTOS); this.porongos.frustumCulled = false; this.porongos.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CUANTOS * 3).fill(1), 3); g.add(this.porongos);
    // Columna del termómetro y audio
    this.columna = new THREE.Mesh(new Masa().caja([0, 0.5, 0], [0.045, 0.5, 0.03], 0.02, 'blanco', { luz: 0.5 }).geo(), this.matT); this.columna.position.set(TERMO.x, 0.24, TERMO.z + 0.075); g.add(this.columna);
    this.globo = new THREE.Mesh(new Masa().caja([0, 0, 0], [1.12, 0.36, 0.07], 0.3, 'grafito').caja([-0.2, -0.36, 0], [0.12, 0.12, 0.05], 0.04, 'grafito', { r: [0, 0, 0.785] }).geo(), this.mat); g.add(this.globo);
    this.barras = new THREE.InstancedMesh(new Masa().caja([0, 0, 0], [0.034, 0.26, 0.03], 0.03, 'lavanda', { luz: 0.55 }).geo(), this.mat, BARRAS); this.barras.frustumCulled = false; g.add(this.barras);
    for (const o of [this.fija, this.camion, this.planta]) o.frustumCulled = false;
  }
  reiniciar() { this.tp.fill(-1); this.hecho.fill(0); this.ult = -1; this.tU = 99; }

  /** Las catorce teclas que esperan y las que ya tienen porongo. */
  readonly patron: Patron = (cx, cz) => {
    const h = ALTURA(cx, cz), j = cz === 2 ? cx + 7 : cz === 4 ? cx + 14 : -1;
    if (j >= 0 && cx <= -1) return [this.hecho[j] === 1 ? 0.04 : -0.07, this.hecho[j] === 1 ? 1 : 0.16];
    const gx = Math.round(cx / 3), gz = Math.round(cz / 3);
    if (gx === 1 && gz === 0) return [0.03, this.tU < 2 ? 1 : 0.4];
    if (gx === 1 && gz === -1) return [h, this.hecho.some((v) => v === 2) ? 0.75 : 0.12];
    return [h, gz === -2 || (gx === 2 && gz === -1) ? 0.5 + gx * 0.1 : 0];
  };

  /** entra: 0 guardada bajo el teclado, 1 armada. rel: relieve del teclado (menor en teléfono). */
  actualizar(dt: number, t: number, entra: number, calma: boolean, rel: number, haciaPagina: (o: THREE.Vector3) => boolean) {
    const g = this.grupo; g.visible = entra > 0.01;
    this.activa = false;
    // Llegadas nuevas
    const L = estado.llegadas;
    if (L.length < CUANTOS && this.tp[L.length] >= 0) this.reiniciar();
    for (let j = 0; j < CUANTOS; j++) {
      if (j < L.length) { if (this.tp[j] < 0) { this.tp[j] = calma || L.length - j > 2 ? 9 : 0; this.ult = j; this.tU = calma ? 9 : 0; this.oir(L[j]); if (L[j].aparte && !calma) this.duda?.(); } else this.tp[j] = Math.min(9, this.tp[j] + dt); }
      else this.tp[j] = -1;
    }
    this.tU += dt;
    if (estado.intentos !== this.rebota) { this.rebota = estado.intentos; this.tR = calma ? 9 : 0; if (estado.intentos) this.oir(PROVEEDORES[L.length % CUANTOS]); }
    this.tR += dt;
    if (!g.visible) return;
    // Todo brota del bloque, cada cosa a su turno
    const brota = (a: number) => (calma ? +(entra > 0.5) : saleRebote(sujetar((entra - a) / 0.42), 1.1));
    this.planta.scale.setScalar(Math.max(0.001, brota(0.3) * 1.36)); this.planta.position.y = 0.12 * rel;
    this.fija.scale.set(1, Math.max(0.001, brota(0.42)), 1); this.fija.position.y = 0;
    const llega = calma ? 1 : entraSale(sujetar((entra - 0.4) / 0.6));
    this.camion.position.set(CAMION.x, 0, CAMION.z + (1 - llega) * 1.5); this.camion.scale.setScalar(Math.max(0.001, brota(0.36)));
    this.columna.visible = entra > 0.85; this.matE.luz.value = 0.5;
    // ---- Porongos
    for (let j = 0; j < CUANTOS; j++) {
      const s = this.tp[j], f = L[j];
      enCamion(j, A); A.z += (1 - llega) * 1.5; let q = brota(0.44 + j * 0.01), giro = 0, est = 1;
      const fila = L.length, intenta = j === fila && this.tR < 1.9;
      if (s >= 0) {
        lugar(j, B); if (f?.aparte) { B.copy(APARTE); B.x += (j % 3 - 1) * 0.5; B.y = 0.34 * rel; }
        const a = sujetar(s / 0.5), b = sujetar((s - 1.55) / 0.55), alza = f?.aparte ? 1.5 : 1.1;
        if (b <= 0) { salto(A, REC, a, 1.0); est = aplasta(a); } else { P.copy(REC); salto(P, B, b, alza); A.copy(P); est = aplasta(b); giro = b * 4; }
        const listo = f?.aparte ? 2 : 1;
        if (b >= 1 && this.hecho[j] !== listo) { this.hecho[j] = listo; if (!calma && s < 3) this.golpe?.(B.x, B.z, f?.aparte ? 0.7 : 0.4); }
        if (b < 1) { this.activa = true; this.atento.copy(A); }
      } else {
        this.hecho[j] = 0;
        // Con el programa ajeno: baja, no lo dejan pasar y vuelve a subir.
        if (intenta) { const a = sujetar(this.tR / 0.45), b = sujetar((this.tR - 1.3) / 0.5); P.copy(A); if (b <= 0) { salto(P, REC, a, 0.9); if (a >= 1) P.x += Math.sin(this.tR * 38) * 0.06 * (1.3 - this.tR); A.copy(P); est = aplasta(a); } else { P.copy(REC); salto(P, A, b, 0.9); A.copy(P); } this.activa = true; this.atento.copy(A); }
      }
      M.compose(A, Q.setFromEuler(E.set(0, giro, 0)), S.set(q * (2 - est), q * est, q * (2 - est)));
      this.porongos.setMatrixAt(j, M);
      const v = f?.aparte && s > 1 ? 1 : 0; COL.setRGB(mezclar(1, 0.5, v), mezclar(1, 0.36, v), 1);
      this.porongos.setColorAt(j, COL);
    }
    this.porongos.instanceMatrix.needsUpdate = true; this.porongos.instanceColor!.needsUpdate = true;
    // ---- Termómetro
    const u = L[this.ult], mide = u && this.tU > 0.45 ? u.grados : 4;
    this.tibio = calma ? mide / 30 : seguir(this.tibio, mide / 30, 7, dt);
    this.columna.scale.y = Math.max(0.03, this.tibio * 1.5);
    const pasa = this.tibio * 30 > TOPE + 0.4; this.matT.color.setRGB(pasa ? 0.5 : 0.62, pasa ? 0.3 : 0.45, 1);
    // ---- Audio: suena sobre la recepción y después vuela a la página para volverse fila
    const ajeno = this.tR < 1.6, tA = ajeno ? this.tR : this.tU, sale = ajeno ? 0 : sujetar((tA - 1.35) / 0.55), k = sujetar((tA - 0.3) / 0.25) * (ajeno ? 1 - sujetar((tA - 1.35) / 0.25) : 1);
    const verA = k > 0.01 && sale < 1 && !calma;
    this.globo.visible = this.barras.visible = verA;
    if (verA) {
      P.set(REC.x - 0.1, 1.75 + Math.sin(t * 3) * 0.03, REC.z);
      if (ajeno && tA > 0.75) P.x += Math.sin(tA * 34) * 0.12 * (1.35 - tA);
      const v = entraSale(sale);
      if (sale > 0 && haciaPagina(C)) { P.lerp(C, v); P.y += Math.sin(v * Math.PI) * 0.7; }
      const e = saleRebote(k, 1.4) * mezclar(1, 0.55, v), plano = 1 - v * 0.8;
      this.globo.position.copy(P); this.globo.rotation.set(-0.2, 0.18, 0); this.globo.scale.set(e, e * plano, e);
      for (let i = 0; i < BARRAS; i++) {
        const vivo = 0.35 + 0.65 * Math.abs(Math.sin(t * 9 + i * 1.3)), h = mezclar(this.ondas[i] * vivo, 0.16, v);
        O.set((i - (BARRAS - 1) / 2) * 0.128 * e, 0, 0.09 * e).applyEuler(this.globo.rotation).add(P);
        M.compose(O, Q.setFromEuler(this.globo.rotation), S.set(e, Math.max(0.05, h) * e, e)); this.barras.setMatrixAt(i, M);
      }
      this.barras.instanceMatrix.needsUpdate = true;
    }
  }
  private oir(e: Entrega) { this.ondas = onda(e, BARRAS); }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), COL = new THREE.Color();
/** Lleva un punto de su sitio a otro en un salto de altura h. */
function salto(de: THREE.Vector3, a: THREE.Vector3, t: number, h: number) { const e = suave(0, 1, t); de.set(mezclar(de.x, a.x, e), mezclar(de.y, a.y, e) + Math.sin(t * Math.PI) * h, mezclar(de.z, a.z, e)); }
/** Se estira en el aire y se aplasta al caer. */
const aplasta = (t: number) => (t <= 0 || t >= 1 ? 1 : 1 + Math.sin(t * Math.PI) * 0.12);
