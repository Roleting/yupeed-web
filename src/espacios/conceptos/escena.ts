import * as THREE from 'three';
import { Espacio, type Cuadro } from '../../motor/espacio';
import { caja } from '../../motor/formas';
import { PASO, type Patron } from '../../motor/suelo';
import { Lamina, materialPiezas, unirTrozos } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { CONCEPTOS } from './contenido';
import { estado } from './estado';

const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
/** Medio lado de la caja y teclas entre un pedestal y otro. */
const L = 1.16, K = 14, D = K * PASO, ALTO = 0.46;
const N = CONCEPTOS.length, px = (i: number) => i * D;

/** Cajas sobre teclas: Zip salta dentro, la caja se sacude, sus paredes caen y él está convertido en el prototipo. */
export default class Conceptos extends Espacio {
  private mat = materialPiezas();
  private paredes!: THREE.InstancedMesh;
  private tapas!: THREE.InstancedMesh;
  private rotulos: Lamina[] = [];
  /** 0 cerrada, 1 paredes en el suelo. */
  private abierta = new Float32Array(N);
  private boca = new Float32Array(N);
  private i = -1;
  private t = 9;
  private desde = new THREE.Vector3();
  private giro = 0; private vGiro = 0; private tira = false;

  iniciar() {
    const pared = unirTrozos([{ f: caja(L, L, 0.05, 0.05), p: [0, L, 0], c: 'blanco' }, { f: caja(0.13, L, 0.055, 0.02), p: [0, L, 0], c: 'lavanda' }, { f: caja(L, 0.05, 0.056, 0.03), p: [0, 0.05, 0], c: 'grafito' }]);
    const tapa = unirTrozos([{ f: caja(L, 0.28, 0.045, 0.04), p: [0, 0.28, 0], c: 'blanco' }, { f: caja(0.13, 0.28, 0.05, 0.02), p: [0, 0.28, 0], c: 'lavanda' }]);
    this.paredes = new THREE.InstancedMesh(pared, this.mat, N * 4); this.tapas = new THREE.InstancedMesh(tapa, this.mat, N * 4);
    this.paredes.frustumCulled = this.tapas.frustumCulled = false;
    this.grupo.add(this.paredes, this.tapas);
    CONCEPTOS.forEach((c) => {
      const l = new Lamina(1.72, 0.92, 170);
      l.dibujar((x, w, h) => {
        x.fillStyle = '#151318'; x.beginPath(); x.roundRect(0, 0, w, h, 0.12); x.fill();
        x.fillStyle = '#F7F5FC'; x.textBaseline = 'middle'; let s = 0.25; do x.font = `700 ${s}px ${F}`; while (x.measureText(c.nombre).width > w - 0.3 && (s -= 0.01) > 0.1);
        x.fillText(c.nombre, 0.15, h * 0.4); x.fillStyle = '#BFA4FA'; x.font = `400 .16px ${F}`; x.fillText('Concepto de Yupeed', 0.15, h * 0.7);
      });
      l.mesh.matrixAutoUpdate = false;
      this.rotulos.push(l); this.grupo.add(l.mesh);
    });
  }
  entrar() { this.m.suelo.ponerPatron(this.patron); this.i = -1; this.t = 9; this.giro = this.vGiro = 0; }

  /** Cada caja descansa en un pedestal de teclas; una franja encendida une el que estás viendo con el siguiente. */
  private patron: Patron = (cx, cz, t) => {
    const i = Math.round(cx / K), lx = cx - i * K, vivo = this.m.calma ? 0 : t;
    if (i >= 0 && i < N && Math.abs(lx) <= 2 && Math.abs(cz) <= 2) return [ALTO, i === this.i ? (Math.abs(lx) === 2 || Math.abs(cz) === 2 ? 1 : 0.2) : 0];
    if (cz === 0 && cx > 2 && cx < (N - 1) * K - 2) return [-0.06, 0.55 + 0.45 * Math.max(0, Math.sin(vivo * 3 - cx * 0.7))];
    return [Math.sin(cx * 0.5 + vivo * 0.8) * Math.cos(cz * 0.6 - vivo * 0.5) * 0.06, 0];
  };
  alTocar(x: number, y: number) { const i = this.cajaEn(x, y); if (i >= 0 && i !== this.i) { estado.alElegir?.(i); return true; } return false; }
  alPasar(x: number, y: number) { const i = this.cajaEn(x, y); return i >= 0 && i !== this.i; }
  private cajaEn(x: number, y: number) { const p = this.m.puntoEn(x, y, 'z', 0); return p && p.y > 0 && p.y < 3.4 ? CONCEPTOS.findIndex((_, i) => Math.abs(p.x - px(i)) < L + 0.3) : -1; }
  alArrastrar(dx: number, _dy: number, fase: 0 | 1 | 2) { this.tira = fase !== 2; if (fase === 1) { this.giro += dx * 0.011; this.vGiro = dx * 0.4; } }

  actualizar(c: Cuadro) {
    const { m } = this, { dt, movil, calma } = c, T = c.tramo('conceptos'), z = m.zip.grupo.position, rel = m.suelo.relieve, base = ALTO * rel;
    if (estado.actual !== this.i) { this.i = estado.actual; this.t = calma ? 9 : 0; this.desde.set(z.x, 0, z.z); this.giro = this.vGiro = 0; }
    this.t += dt;
    const t = this.t, x = px(this.i), id = CONCEPTOS[this.i].id;
    // Las cajas suben desde las teclas al entrar
    const sube = calma ? 1 : saleRebote(sujetar((T.entra - 0.5) / 0.42), 0.8);
    for (let i = 0; i < N; i++) {
      const aqui = i === this.i, abre = aqui ? saleRebote(sujetar((t - 1.15) / 0.55), 1.1) : 0, boca = aqui && t > 0.08 && t < 0.62 ? 1 : aqui && t > 1.1 ? 1 : 0;
      this.abierta[i] = aqui ? (calma ? 1 : abre) : seguir(this.abierta[i], 0, calma ? 99 : 7, dt);
      this.boca[i] = seguir(this.boca[i], aqui && t > 1.1 ? 1 : boca, calma ? 99 : 14, dt);
      const tiembla = aqui && t > 0.6 && t < 1.18 ? Math.sin(t * 46) * 0.05 * (1.18 - t) * 1.8 : 0, aplasta = aqui && t > 0.55 && t < 0.95 ? Math.sin(((t - 0.55) / 0.4) * Math.PI) * 0.12 : 0;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, w = this.abierta[i] * (Math.PI / 2 - 0.03);
        // Pared: bisagra en el borde de abajo. Tapa: bisagra en el borde de arriba de su pared.
        A.makeTranslation(px(i) + tiembla * 1.6, base + 0.02 - (1 - sube) * 4, 0).multiply(B.makeRotationY(a + tiembla)).multiply(B.makeScale(1, 1 - aplasta, 1)).multiply(B.makeTranslation(0, 0, L - 0.05)).multiply(B.makeRotationX(w));
        this.paredes.setMatrixAt(i * 4 + k, A);
        if (k === 0) { this.rotulos[i].mesh.matrix.copy(A).multiply(B.makeTranslation(0, L * 1.02, 0.064)); this.rotulos[i].mesh.visible = this.abierta[i] < 0.9; }
        const cierra = -(Math.PI / 2) * (1 - this.boca[i]) * (1 - 0.012 * k) + this.boca[i] * 0.55;
        C.copy(A).multiply(B.makeTranslation(0, L * 2, 0)).multiply(B.makeRotationX(cierra)); this.tapas.setMatrixAt(i * 4 + k, C);
      }
    }
    this.paredes.instanceMatrix.needsUpdate = this.tapas.instanceMatrix.needsUpdate = true;

    // Zip: salta de caja en caja y sale convertido
    const vuela = sujetar(t / 0.56), dentro = t > 0.5, forma = dentro ? id : 'gato';
    const [x0, x1, , y1] = m.zip.medidas(id), eT = Math.min(1.55, 3 / (x1 - x0), 2.75 / (y1 + 0.94)), cx = ((x0 + x1) / 2) * eT;
    if (!this.tira) { this.giro += this.vGiro * dt; this.vGiro *= Math.exp(-2.6 * dt); this.giro = seguir(this.giro, Math.round(this.giro / (Math.PI * 2)) * Math.PI * 2, Math.abs(this.vGiro) < 0.4 ? 1.3 : 0, dt); }
    const vaiven = calma || t < 2.2 ? 0 : Math.sin((t - 2.2) * 0.6) * 0.28;
    m.zip.salto = calma ? 0 : dentro ? 0 : Math.sin(vuela * Math.PI) * 0.9;
    if (!dentro) {
      const e = entraSale(vuela);
      m.actor({ forma, x: mezclar(this.desde.x, x, e), z: 0, y: Math.sin(vuela * Math.PI) * 3.4 + mezclar(0.1, base, e), escala: mezclar(1.1, 0.8, e), giro: x >= this.desde.x ? 0.7 : -0.7, rapidez: 60, sombra: [1.1, 0.6] });
    } else m.actor({ forma, x: x - cx * suave(0.9, 1.5, t), z: 0, y: base, escala: calma ? eT : mezclar(0.8, eT, saleRebote(sujetar((t - 0.95) / 0.6), 0.9)), giro: vaiven + this.giro, rapidez: 14, sombra: [1.7, 0.7] });

    m.ambiente(0.72);
    const mitad = movil ? 0 : 0.2;
    m.camara({ pos: [x + mitad + (movil ? 0 : 1.1), movil ? 4.4 : 3.3, movil ? 13.6 : 10.4], mira: [x + mitad, 1.4, 0], hueco: 'conceptos', volumen: [x - 1.95, x + 1.95, 0, 3.5, -0.6, 1.2], como: { max: 1.35, ax: 0.5, ay: 0.72 }, niebla: movil ? [15, 27] : [11, 22], paralaje: [0.7, 0.3] });
    m.anclar(x, 1);
    m.corrida = T.fuera;
  }
}
const A = new THREE.Matrix4(), B = new THREE.Matrix4(), C = new THREE.Matrix4();
