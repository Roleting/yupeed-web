import * as THREE from 'three';
import { caja } from '../../motor/formas';
import type { Mundo } from '../../motor/mundo';
import { PASO } from '../../motor/suelo';
import { caja2d } from '../../motor/taller';
import { mezclar, saleRebote, seguir, sujetar } from '../../motor/util';
import { CATALOGO, type IdProducto } from './logica';
import { producto, TINTES, unirLigero } from './productos';

/** Un producto cada 3 teclas; peldaños de 2 filas. El surtido se repite cada 18 teclas: la góndola no termina. */
export const SEP = 3 * PASO, PERIODO = 6 * SEP, FRENTE = -2, PELDANOS = 4, CON_PRODUCTO = 3;
export const altoP = (k: number) => 0.62 + k * 1.3;
export const zP = (k: number) => (FRENTE - 0.5 - 2 * k) * PASO;
const ORDEN: IdProducto[] = ['gorra', 'mochila', 'zapatilla', 'taza', 'polo', 'lentes'], DESF = [5, 2, 0, 3];
export const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Qué producto toca en la columna `c` (contada desde la base) del peldaño `k`. */
export const productoEn = (c: number, k: number) => ORDEN[mod(c + DESF[k % 4], 6)];
/** Altura extra de la tecla que sirve de pedestal, y giro con el que se exhibe. */
export const PEDESTAL: Record<IdProducto, number> = { gorra: 0.24, lentes: 0.4, mochila: 0, zapatilla: 0.2, taza: 0.14, polo: 0 };
export const GIRO: Record<IdProducto, number> = { gorra: -0.5, lentes: -0.28, mochila: -0.4, zapatilla: -1.12, taza: -0.3, polo: -0.16 };
const RADIO: Record<IdProducto, number> = { gorra: 0.62, lentes: 0.62, mochila: 0.66, zapatilla: 0.6, taza: 0.5, polo: 0.6 };
const TAM = 1.16, CAP = 24, PI = Math.PI;
const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif';

/** Producto con su color: «gorra» es el que se exhibe; «gorra/lavanda», otra opción del catálogo. */
type Clave = string;
const CLAVES: Clave[] = CATALOGO.flatMap((p) => [p.id, ...(p.que === 'color' ? p.opciones.map((o) => o.id).filter((c) => c !== Object.keys(TINTES[p.id])[0]).map((c) => `${p.id}/${c}`) : [])]);
export const claveDe = (id: IdProducto, color?: string): Clave => (color && CLAVES.includes(`${id}/${color}`) ? `${id}/${color}` : id);
const idDe = (k: Clave) => k.split('/')[0] as IdProducto;

interface Vuelo { id: Clave; de: THREE.Vector3; giro: number; t: number; sitio: number }

export class Gondola {
  readonly grupo = new THREE.Group();
  private mallas = {} as Record<Clave, THREE.InstancedMesh>;
  private n = {} as Record<Clave, number>;
  private tablas: THREE.Mesh;
  private precios: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private aCelda: THREE.InstancedBufferAttribute;
  /** Sitios vacíos: cuánto falta para que vuelvan a llenarse. */
  private vacios = new Map<string, number>();
  private vuelos: Vuelo[] = [];
  /** Los tres últimos productos que asoman de la bolsa. */
  private dentro: ({ id: Clave; k: number } | null)[] = [null, null, null];
  private turno = 0;
  /** Origen del surtido en el mundo: siempre un múltiplo del periodo. */
  base = 0;
  /** Hasta dónde llega la góndola por la derecha, medido desde la base. */
  fin = 999;
  sobre = '';
  private crece = new Map<string, number>();
  alCaer: ((id: IdProducto) => void) | null = null;

  constructor(private m: Mundo, mat: THREE.Material) {
    for (const k of CLAVES) {
      const im = new THREE.InstancedMesh(producto(idDe(k), k.split('/')[1]), mat, k.includes('/') ? 6 : CAP);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.count = 0;
      this.mallas[k] = im; this.grupo.add(im);
    }
    // Contrahuellas: dan cuerpo de mueble a los peldaños de teclas.
    const t = [];
    for (let k = 0; k < PELDANOS; k++) { const y0 = k ? altoP(k - 1) - 0.1 : -0.2, y1 = altoP(k) - 0.17; t.push({ f: caja(13, (y1 - y0) / 2, 0.05, 0.04), p: [0, (y0 + y1) / 2, (FRENTE - 2 * k) * PASO + 0.2] as [number, number, number], c: 'violeta' as const, n: 4 as const }); }
    // Costado: cierra el mueble donde termina.
    for (let k = 0; k <= PELDANOS; k++) { const y1 = altoP(Math.min(k, PELDANOS - 1)) - 0.17; t.push({ f: caja(0.05, (y1 + 0.2) / 2, PASO + 0.01, 0.03), p: [12.96, (y1 - 0.2) / 2, zP(k)] as [number, number, number], c: 'violeta' as const, n: 4 as const }); }
    this.tablas = new THREE.Mesh(unirLigero(t), mat); this.tablas.frustumCulled = false;
    this.grupo.add(this.tablas);
    // Etiquetas de precio: una sola textura con las seis y una sola llamada de dibujo.
    const c = document.createElement('canvas'); c.width = 256; c.height = 6 * 96;
    const x = c.getContext('2d')!;
    CATALOGO.forEach((p, i) => { x.fillStyle = '#F7F5FC'; caja2d(x, 4, i * 96 + 4, 248, 88, 22); x.fill(); x.fillStyle = '#151318'; x.font = `700 54px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`S/ ${p.precio}`, 128, i * 96 + 51); });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const g = new THREE.PlaneGeometry(0.74, 0.28), mp = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
    this.aCelda = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 1); this.aCelda.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCelda', this.aCelda);
    mp.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCelda;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2(uv.x, (5. - aCelda + uv.y) / 6.);'); };
    this.precios = new THREE.InstancedMesh(g, mp, CAP * 3); this.precios.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.precios.frustumCulled = false; this.precios.count = 0;
    this.grupo.add(this.precios);
  }

  /** Altura real de una tecla en este instante: lo que se apoya en ella sube y baja con las ondas. */
  tecla(cx: number, cz: number, si: number): number {
    const s = this.m.suelo, y = (s as unknown as { y?: Float32Array }).y;
    return y ? y[mod(cz, s.filas) * s.cols + mod(cx, s.cols)] : si;
  }
  /** Relieve de una tecla de la góndola: [altura, tinte]. x en teclas desde la base. */
  relieve(x: number, cz: number): [number, number] {
    const k = Math.floor((FRENTE - cz) / 2);
    if (k >= PELDANOS) return [k === PELDANOS ? altoP(PELDANOS - 1) : 0, 0];
    if (mod(x, 3) || k >= CON_PRODUCTO) return [altoP(k), 0];
    return [altoP(k) + PEDESTAL[productoEn(Math.round(x / 3), k)], 1];
  }
  vaciar() { this.dentro = [null, null, null]; this.vuelos.length = 0; this.turno = 0; }
  /** De la bolsa nunca asoma más de lo que la persona lleva. */
  limitar(n: number) { let hay = this.dentro.filter(Boolean).length; for (let i = 0; i < 3 && hay > n; i++) if (this.dentro[i]) { this.dentro[i] = null; hay--; } }
  limpiarSitios() { this.vacios.clear(); this.crece.clear(); this.sobre = ''; }
  private sitio(c: number, k: number, out: THREE.Vector3) {
    const cx = Math.round((this.base + c * SEP) / PASO), id = productoEn(c, k), y = altoP(k) + PEDESTAL[id];
    return out.set(this.base + c * SEP, mezclar(this.tecla(cx, FRENTE - 2 * k, y), this.tecla(cx, FRENTE - 1 - 2 * k, y), 0.5), zP(k));
  }
  /** Sitio de la góndola bajo un punto de la pantalla, o ''. */
  bajo(px: number, py: number, camX: number, medio: number): string {
    const r = this.m.rayoEn(px, py).ray; let mejor = '', d0 = 1e9;
    this.recorre(camX, medio, (c, k, id) => {
      if (this.vacios.has(`${c},${k}`)) return;
      this.sitio(c, k, A); A.y += 0.5 * TAM;
      if (r.distanceToPoint(A) < RADIO[id] * TAM && A.distanceTo(r.origin) < d0) { d0 = A.distanceTo(r.origin); mejor = `${c},${k}`; }
    });
    return mejor;
  }
  private recorre(camX: number, medio: number, f: (c: number, k: number, id: IdProducto) => void) {
    const a = Math.ceil((camX - medio - this.base) / SEP), b = Math.min(Math.floor((camX + medio - this.base) / SEP), Math.floor((this.fin - 0.8) / SEP));
    for (let k = 0; k < CON_PRODUCTO; k++) for (let c = a; c <= b; c++) f(c, k, productoEn(c, k));
  }
  /** Zip escoge algo cercano que todavía no lleva. `r` va de 0 a 1. */
  escoger(camX: number, medio: number, r: number): string {
    const lleva = new Set([...this.dentro.map((d) => d?.id), ...this.vuelos.map((v) => v.id)]), l: string[] = [];
    for (const nuevo of [true, false]) { this.recorre(camX, medio * 0.42, (c, k, id) => { if (!this.vacios.has(`${c},${k}`) && (!nuevo || !lleva.has(id))) l.push(`${c},${k}`); }); if (l.length) break; }
    return l[Math.min(l.length - 1, Math.floor(r * l.length))] ?? '';
  }
  /** Un producto deja su sitio y vuela hacia la bolsa. */
  sacar(sitio: string): IdProducto | null {
    const [c, k] = sitio.split(',').map(Number);
    if (!sitio || this.vacios.has(sitio)) return null;
    const id = productoEn(c, k), p = this.sitio(c, k, new THREE.Vector3());
    this.vacios.set(sitio, 1.5); this.lanzar(id, p, GIRO[id]);
    return id;
  }
  lanzar(id: Clave, de: THREE.Vector3, giro = 0) {
    if (this.vuelos.length > 2) this.aterriza(this.vuelos.shift()!);
    this.vuelos.push({ id, de: de.clone(), giro, t: 0, sitio: this.turno++ % 3 });
  }
  private aterriza(v: Vuelo) { this.dentro[v.sitio] = { id: v.id, k: 0 }; this.alCaer?.(idDe(v.id)); }
  get volando() { return this.vuelos.length > 0; }

  private poner(id: Clave) { const i = this.n[id], m = this.mallas[id]; if (i < m.instanceMatrix.count) { m.setMatrixAt(i, M); this.n[id] = i + 1; } }
  /** Un producto suelto en este cuadro (después de `actualizar` y antes de `cerrar`). */
  suelto(id: Clave, x: number, y: number, z: number, rx: number, ry: number, rz: number, e: number) { if (e > 0.01) { M.compose(A.set(x, y, z), Q.setFromEuler(R.set(rx, ry, rz)), E3.setScalar(e)); this.poner(id); } }

  /** `salvo`: sitio que ahora ocupa el producto protagonista. `ver`: 0 a 1, tamaño general. */
  actualizar(dt: number, camX: number, medio: number, calma: boolean, t: number, estante: boolean, salvo = '') {
    for (const id of CLAVES) this.n[id] = 0;
    let e = 0;
    this.vacios.forEach((v, k) => { if (v - dt <= 0) { this.vacios.delete(k); if (!calma) this.crece.set(k, 0); } else this.vacios.set(k, v - dt); });
    this.crece.forEach((v, k) => { if (v >= 1) this.crece.delete(k); else this.crece.set(k, v + dt / 0.5); });
    this.tablas.visible = estante;
    if (estante) {
      this.tablas.position.x = Math.min(camX, this.base + this.fin - 13);
      this.recorre(camX, medio, (c, k, id) => {
        const s = `${c},${k}`;
        this.sitio(c, k, A);
        E3.set(this.base + c * SEP, A.y - PEDESTAL[id] - 0.42, (FRENTE - 2 * k) * PASO + 0.262);
        if (e < CAP * 3) { M.makeTranslation(E3.x, E3.y, E3.z); this.precios.setMatrixAt(e, M); this.aCelda.setX(e++, CATALOGO.findIndex((p) => p.id === id)); }
        if (this.vacios.has(s) || s === salvo) return;
        const enc = s === this.sobre ? 1 : 0, g = this.crece.get(s), tam = TAM * (g === undefined ? 1 : Math.max(0.001, saleRebote(sujetar(g), 1.6)));
        Q.setFromEuler(R.set(0, GIRO[id] + (enc && !calma ? Math.sin(t * 5) * 0.22 : 0), 0));
        M.compose(A.setY(A.y + enc * 0.16), Q, E3.setScalar(tam * (1 + enc * 0.08)));
        this.poner(id);
      });
    }
    // Lo que vuela y lo que ya asoma de la bolsa se cuelgan de Zip.
    const z = this.m.zip.grupo; z.updateMatrixWorld();
    for (let i = this.vuelos.length - 1; i >= 0; i--) {
      const v = this.vuelos[i]; v.t += calma ? 1 : dt / 0.95;
      if (v.t >= 1) { this.vuelos.splice(i, 1); this.aterriza(v); continue; }
      const u = v.t, w = u * u * (3 - 2 * u);
      this.asoma(v.id, v.sitio, 0, B, Q2);
      A.lerpVectors(v.de, B, w); A.y += Math.sin(Math.min(1, u * 1.06) * Math.PI) * (1.5 + Math.max(0, B.y - v.de.y) * 0.3) * (1 - 0.2 * u); A.z += Math.sin(u * Math.PI) * 0.9;
      Q.setFromEuler(R.set(-u * Math.PI * 2, v.giro, 0)).slerp(Q2, sujetar((u - 0.7) / 0.3));
      M.compose(A, Q, E3.setScalar(mezclar(TAM, ESC_BOLSA * z.scale.x, w))); this.poner(v.id);
    }
    this.dentro.forEach((d, i) => {
      if (!d) return;
      d.k = calma ? 1 : seguir(d.k, 1, 7, dt);
      this.asoma(d.id, i, d.k, A, Q); M.compose(A, Q, E3.setScalar(ESC_BOLSA * z.scale.x)); this.poner(d.id);
    });
    this.precios.count = e; this.precios.visible = e > 0;
    if (e) { this.precios.instanceMatrix.needsUpdate = true; this.aCelda.needsUpdate = true; }
  }
  cerrar() { for (const id of CLAVES) { const m = this.mallas[id], n = this.n[id]; m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; } }
  /** Lugar de cada producto dentro de la bolsa, en el mundo. k: 0 recién entra, 1 acomodado. */
  private asoma(clave: Clave, i: number, k: number, p: THREE.Vector3, q: THREE.Quaternion) {
    const z = this.m.zip.grupo, id = idDe(clave);
    const [y, zz, rx, ry] = ASOMA[id];
    p.set((i - 1) * 0.36, mezclar(-0.15, y, k), zz + (i === 1 ? -0.05 : 0.02)).applyMatrix4(z.matrixWorld);
    q.setFromEuler(R2.set(rx, ry, (i - 1) * -0.14)).premultiply(z.quaternion);
  }
}
const ESC_BOLSA = 0.56;
/** Cómo asoma cada uno de la bolsa sin atravesarla: altura, fondo, inclinación y giro. La zapatilla cae de punta; la visera descansa en el borde. */
const ASOMA: Record<IdProducto, [number, number, number, number]> = { gorra: [0.4, -0.06, -0.12, -0.25], lentes: [0.34, 0.16, 0.1, 0], mochila: [0.08, -0.02, 0, -0.12], zapatilla: [0.42, 0, 1.25, PI / 2], taza: [0.14, 0, 0, -0.2], polo: [0.08, -0.05, 0, 0] };
const R2 = new THREE.Euler(0, 0, 0, 'YXZ');
const A = new THREE.Vector3(), B = new THREE.Vector3(), E3 = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), R = new THREE.Euler();
