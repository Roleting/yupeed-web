import * as THREE from 'three';
import { edificio, type MaterialEdificio } from '../../motor/edificios';
import { caja, cilindro, esfera } from '../../motor/formas';
import type { Mundo } from '../../motor/mundo';
import { caja2d, Lamina } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, suave, sujetar } from '../../motor/util';
import { altoP, GIRO, PEDESTAL, zP } from './gondola';
import { BOLSA, DIRECCION, LLEGADA, PUERTA } from './guion';
import { producto, unirLigero } from './productos';

const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif', PI = Math.PI;
/** x, y, z, rumbo, inclinación hacia la punta. */
type Pisada = [number, number, number, number, number?];
const h1 = altoP(1), h0 = altoP(0), z1 = zP(1), z0 = zP(0), g0 = GIRO.zapatilla;
/** El par baja las gradas caminando: cada pie tiene su lista de pisadas. */
const BAJA: [Pisada[], Pisada[]] = [
  [[0.1, h1 + PEDESTAL.zapatilla, z1 + 0.22, g0], [0.66, h1, z1 + 0.36, 0.75], [1.14, h0, z0 + 0.26, 0.4], [1.62, 0, -0.42, 1.0], [2.98, 0, 0.26, PI / 2], [BOLSA + 0.3, 1.66, -0.1, PI / 2, 1.3]],
  [[-0.1, h1 + PEDESTAL.zapatilla, z1 - 0.22, g0], [0.86, h1, z1 - 0.02, 0.9], [0.82, h0, z0 + 0.34, 0.2], [2.24, 0, -0.1, 1.4], [3.6, 0, -0.16, PI / 2], [BOLSA - 0.26, 1.58, 0.12, PI / 2, 1.42]],
];
const EN_CAJA: [Pisada, Pisada] = [[0.04, 0.13, -0.02, PI / 2], [-0.04, 0.13, -0.48, -PI / 2]];
const ENTRA: [Pisada[], Pisada[]] = [
  [[LLEGADA, 0.13, 0.55, PI / 2], [LLEGADA + 1.75, 0, 0.62, 1.9], [PUERTA - 0.12, 0.2, -0.66, 2.7], [PUERTA + 0.2, 0.06, -1.9, PI], [PUERTA + 0.2, 0.06, -2.7, PI]],
  [[LLEGADA, 0.13, -0.05, PI / 2], [LLEGADA + 1.35, 0, 0.2, 1.8], [PUERTA - 0.52, 0.2, -0.3, 2.5], [PUERTA - 0.2, 0.06, -1.6, PI], [PUERTA - 0.2, 0.06, -2.7, PI]],
];

/** Todo lo que recorre el pedido: el par de zapatillas, la etiqueta pegada en la caja, el barrio y la puerta del cliente. */
export class Viaje {
  readonly grupo = new THREE.Group();
  readonly par: THREE.Mesh[];
  private barrio = new THREE.Group();
  private hoja: THREE.Mesh;
  private etiqueta = new Lamina(0.66, 0.5, 420);
  constructor(private m: Mundo, mat: THREE.Material, private matE: MaterialEdificio) {
    const g = producto('zapatilla', 'grafito', true);
    this.par = [0, 1].map(() => { const x = new THREE.Mesh(g, mat); this.grupo.add(x); return x; });
    const t = (h: [number, number, number], p: [number, number, number], c: Parameters<typeof unirLigero>[0][0]['c'], luz = 0, r = 0.05, giro = 0) => ({ f: caja(h[0], h[1], h[2], r), p, c, luz, n: 4 as const, r: [0, 0, giro] as [number, number, number] });
    const PIE: [number, number, number] = [-PI / 2, 0, 0], casa = new THREE.Mesh(unirLigero([
      // Fachada con el hueco de la puerta, techo, interior encendido
      t([0.42, 1.8, 0.32], [-1.08, 1.8, 0], 'blanco', 0, 0.06), t([1.5, 1.8, 0.32], [2.16, 1.8, 0], 'blanco', 0, 0.06), t([0.68, 0.6, 0.32], [0, 3.0, 0], 'blanco', 0, 0.04),
      t([2.84, 0.14, 0.56], [1.08, 3.7, 0.06], 'grafito', 0, 0.08), t([2.56, 0.1, 0.42], [1.08, 3.9, 0], 'violeta', 0, 0.07),
      t([0.7, 1.24, 0.03], [0, 1.2, -1.3], 'lila', 0.95), t([0.7, 0.04, 0.7], [0, 0.03, -0.72], 'lila', 0.35), t([0.03, 1.24, 0.6], [-0.68, 1.2, -0.75], 'lavanda', 0.5), t([0.03, 1.24, 0.6], [0.68, 1.2, -0.75], 'lavanda', 0.5),
      // Marco, peldaño, tapete, farol y timbre
      t([0.07, 1.24, 0.38], [-0.68, 1.22, 0], 'grafito'), t([0.07, 1.24, 0.38], [0.68, 1.22, 0], 'grafito'), t([0.75, 0.07, 0.38], [0, 2.44, 0], 'grafito'),
      t([1.02, 0.09, 0.5], [0, 0.09, 0.72], 'lila'), t([0.6, 0.02, 0.3], [0, 0.195, 0.76], 'violeta', 0, 0.02),
      { f: cilindro(0.13, 0.1, 0.03, 0.09), p: [-1.02, 2.2, 0.46], r: PIE, c: 'lavanda', luz: 0.8, n: 6, red: true }, t([0.03, 0.03, 0.12], [-1.02, 2.33, 0.38], 'grafito'), t([0.06, 0.1, 0.03], [0.98, 1.3, 0.34], 'grafito'), { f: cilindro(0.028, 0.02, 0.01), p: [0.98, 1.3, 0.38], c: 'lavanda', luz: 0.6, n: 4 },
      // Ventana y maceta
      t([0.78, 0.66, 0.06], [2.36, 1.75, 0.32], 'grafito', 0, 0.06), t([0.68, 0.56, 0.05], [2.36, 1.75, 0.35], 'lila', 0.7, 0.05), t([0.03, 0.58, 0.05], [2.36, 1.75, 0.38], 'grafito', 0, 0.02), t([0.7, 0.03, 0.05], [2.36, 1.75, 0.38], 'grafito', 0, 0.02), t([0.86, 0.06, 0.14], [2.36, 1.04, 0.42], 'grafito'),
      { f: cilindro(0.2, 0.2, 0.03, 0.26), p: [1.5, 0.2, 0.78], r: PIE, c: 'grafito', n: 6, red: true }, { f: esfera(0.36, 0.4, 0.34), p: [1.5, 0.72, 0.78], c: 'lavanda', n: 8 }, { f: esfera(0.22, 0.24, 0.22), p: [1.72, 1.02, 0.84], c: 'violeta', n: 6, red: true }, { f: esfera(0.2, 0.22, 0.2), p: [1.3, 1.0, 0.7], c: 'lila', n: 6, red: true },
    ]), mat);
    const puerta = new THREE.Group(); puerta.position.set(PUERTA, 0, -1.5);
    const gh = unirLigero([t([0.6, 1.17, 0.05], [0.61, 1.22, 0], 'grafito', 0, 0.05), t([0.42, 0.4, 0.03], [0.61, 1.78, 0.045], 'lavanda', 0, 0.05), t([0.42, 0.4, 0.03], [0.61, 0.7, 0.045], 'sombra', 0, 0.05), { f: esfera(0.06), p: [1.08, 1.2, 0.1], c: 'blanco', n: 6, red: true }]);
    this.hoja = new THREE.Mesh(gh, mat); this.hoja.position.set(-0.61, 0, 0.1);
    const n = new Lamina(0.5, 0.26, 200); n.dibujar((x, w, h) => { x.fillStyle = '#151318'; caja2d(x, 0, 0, w, h, 0.07); x.fill(); x.fillStyle = '#F7F5FC'; x.font = `700 .17px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('340', w / 2, h / 2 + 0.01); });
    n.mesh.position.set(1.02, 1.72, 0.34);
    puerta.add(casa, this.hoja, n.mesh); this.grupo.add(puerta, this.barrio);
    // La misma guía de la página, en chico, pegada en la caja
    this.etiqueta.dibujar((x, w, h) => {
      x.fillStyle = '#F7F5FC'; caja2d(x, 0, 0, w, h, 0.05); x.fill(); x.fillStyle = '#BFA4FA'; caja2d(x, 0.03, 0.03, w - 0.06, 0.1, 0.03); x.fill();
      x.fillStyle = '#151318'; x.textBaseline = 'middle'; x.font = `700 .062px ${F}`; x.fillText('Guía de envío', 0.055, 0.083); x.font = `700 .05px ${F}`; x.fillText('Zapatillas negras, 38', 0.045, 0.18); x.fillText(DIRECCION, 0.045, 0.25);
      for (let i = 0, a = 0.045; a < w - 0.06; i++) { const b = [0.012, 0.006, 0.018, 0.008, 0.012][i % 5]; x.fillRect(a, 0.31, b, 0.14); a += b + [0.008, 0.012, 0.007][i % 3]; }
    });
    this.etiqueta.mesh.matrixAutoUpdate = false; this.grupo.add(this.etiqueta.mesh);
  }
  async iniciar() {
    const pone = async (id: string, x: number, z: number, e: number, g = 0) => { const o = new THREE.Mesh(await edificio(id), this.matE); o.position.set(x, 0.16, z); o.scale.setScalar(e); o.rotation.y = g; this.barrio.add(o); };
    await Promise.all([pone('distribuidora', 12.2, -4.6, 1.5, 0.1), pone('Parque', 16.4, -4.2, 1.45), pone('inmobiliaria', 20.4, -5.2, 1.35, -0.1)]);
  }

  private pisar(o: THREE.Object3D, l: Pisada[], w: number, salto: number) {
    const i = Math.min(l.length - 2, Math.max(0, Math.floor(w))), u = sujetar(w - i), k = u * u * (3 - 2 * u), a = l[i], b = l[i + 1], cae = Math.abs(a[1] - b[1]);
    o.position.set(mezclar(a[0], b[0], k), mezclar(a[1], b[1], b[1] < a[1] ? k * k : 1 - (1 - k) ** 2) + Math.sin(u * PI) * (salto + cae * 0.18), mezclar(a[2], b[2], k));
    // En el aire la punta sube y después baja, como un pie de verdad
    o.rotation.set((a[4] ?? 0) + ((b[4] ?? 0) - (a[4] ?? 0)) * suave(0.45, 1, u) - Math.sin(u * PI * 2) * 0.32 * (b[4] ? 0.2 : 1), mezclar(a[3], b[3], k), 0, 'YXZ');
  }
  /**
   * camina 0..1: del estante a la bolsa · guarda 0..1: se acomoda en la caja · caja: x de la caja · sale 0..1: de la caja a la casa
   * puerta 0..1 · etiqueta 0..1
   */
  actualizar(p: { ver: boolean; par: number; camina: number; guarda: number; cajaX: number; tapada: boolean; sale: number; puerta: number; etiqueta: number; zoom: number }) {
    this.grupo.visible = p.ver;
    if (!p.ver) return;
    this.hoja.rotation.y = p.puerta * 1.95;
    this.matE.luz.value = 0.35;
    const w = p.camina * 5.12;
    this.par.forEach((o, i) => {
      o.scale.setScalar(1.16);
      o.rotation.order = 'YXZ';
      if (p.sale > 0) {
        // Cada pie arranca después del otro
        const v = sujetar(p.sale * 4.6 - i * 0.42, 0, 4);
        const k = Math.floor(v), f = v - k; this.pisar(o, ENTRA[i], Math.min(4, k + suave(0.05, 0.75, f)), 0.5);
        o.scale.setScalar(1.16 * (1 - suave(3.4, 3.95, v)));
        o.visible = v < 3.95; return;
      }
      const v = sujetar(w - i * 0.5, 0, 5), k = Math.floor(v), f = v - k;
      this.pisar(o, BAJA[i], Math.min(5, k + suave(0.02, 0.66, f)), k >= 4 ? 0.95 : 0.34);
      if (p.guarda > 0) {
        const e = EN_CAJA[i], q = entraSale(p.guarda);
        o.position.set(mezclar(o.position.x, p.cajaX + e[0], q), mezclar(o.position.y, e[1], q * q), mezclar(o.position.z, e[2], q));
        o.rotation.set(mezclar(o.rotation.x, 0, q), mezclar(o.rotation.y, e[3], q), 0, 'YXZ');
      }
      // El segundo zapato aparece cuando lo eligen: en el estante solo se exhibía uno.
      if (i) o.scale.setScalar(1.16 * Math.max(0.001, saleRebote(sujetar(p.par), 1.4)));
      o.visible = !p.tapada && (i === 0 ? p.par > 0 : p.par > 0.02);
    });
    const L = this.etiqueta.mesh; L.visible = p.etiqueta > 0.01;
    if (L.visible) {
      const s = mezclar(2.2, 1, p.etiqueta); this.m.zip.grupo.updateMatrixWorld();
      L.matrix.copy(this.m.zip.grupo.matrixWorld).multiply(MT.compose(VT.set(0.42, -0.67, 0.66 + (1 - p.etiqueta) * 0.9), QT.setFromEuler(ET.set(0, 0, -0.07 - (1 - p.etiqueta) * 0.7)), ST.set(s * 0.86, s * 0.86, s * 0.86)));
      // La malla vive dentro del grupo de esta escena, que está corrido hasta la base de la góndola.
      L.matrix.premultiply(IT.copy(this.grupo.matrixWorld).invert());
      L.material.opacity = suave(0, 0.3, p.etiqueta);
    }
  }
}
const MT = new THREE.Matrix4(), IT = new THREE.Matrix4(), VT = new THREE.Vector3(), QT = new THREE.Quaternion(), ET = new THREE.Euler(), ST = new THREE.Vector3();
