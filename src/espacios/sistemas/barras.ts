import * as THREE from 'three';
import { COLOR } from '../../motor/piezas';
import { PASO } from '../../motor/suelo';
import { Lamina } from '../../motor/taller';
import { entraSale, seguir, sujetar } from '../../motor/util';
import { PRODUCTOS } from './logica';
import { cajaBisel, Instancias, tocaCaja, type P3 } from './solidos';

export const FUENTE = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
export const NP = 4, ND = 7;
const MAX = 18, N = NP * ND;
/** Un tono por producto: de noche van del blanco al violeta; de día, del grafito a la lila. */
const NOCHE = [COLOR.blanco, COLOR.lila, COLOR.lavanda, COLOR.violeta], DIA = ['#1d1826', '#4d3a8f', '#7f5fd6', '#b294f5'].map((c) => new THREE.Color(c));
const LILA = new THREE.Color('#cdb7fc'), TAPA = new THREE.Color('#2f2744'), TAPA_V = new THREE.Color('#7a5bd0'), TAPA_D = new THREE.Color('#f7f5fc');

/** Tablero: cada fila es un producto, cada columna un día. Las barras son teclas apiladas que suben del suelo. */
export class Barras {
  readonly grupo = new THREE.Group();
  private cuerpo = new Instancias(cajaBisel(0.295, 0.5, 0.295, 0.04), N * MAX + 1, [0.295, 0.5, 0.295], { rugoso: 0.42 });
  private tapas = new Instancias(cajaBisel(0.5, 0.11, 0.27, 0.05), ND + NP * 2, [0.5, 0.11, 0.27], { rugoso: 0.5 });
  private dias = new Lamina(ND * 2 * PASO, 0.62, 110, 8);
  private productos = new Lamina(1.9, NP * 2 * PASO, 180, 8);
  private h = new Float32Array(N); private v = new Float32Array(N); private meta = new Float32Array(N); private luego = new Float32Array(N); private espera = new Float32Array(N);
  private luz = new Float32Array(N); private luzT = new Float32Array(ND + NP);
  private textoDias = '';
  /** Columnas visibles, alto de una unidad y si el teclado está de día. */
  nd = ND; u = 0.2; deDia = false;
  /** Primera columna con datos: las anteriores no se dibujan. */
  primera = 0;
  /** 0 a 1: ola con la que suben (o bajan) todas. */
  ver = 0;
  senal: { p: number; d: number } | null = null;
  alerta: { p: number; d: number } | null = null;

  constructor() {
    for (const l of [this.dias, this.productos]) { l.mesh.rotation.x = -Math.PI / 2; l.mesh.renderOrder = 3; }
    this.grupo.add(this.cuerpo.mesh, this.tapas.mesh, this.dias.mesh, this.productos.mesh);
  }
  x(d: number) { return (2 * d - (this.nd - 1)) * PASO; }
  z(p: number) { return (2 * p - 3) * PASO; }
  alto(p: number, d: number) { return this.h[p * ND + d] * this.u; }
  /** Punta de una barra, para apoyar algo o colgar un rótulo. */
  punta(p: number, d: number, out: THREE.Vector3) { return out.set(this.x(d), Math.max(0.05, this.alto(p, d)), this.z(p)); }
  get volumen(): [number, number, number, number, number, number][] {
    const a = this.x(this.primera) - 0.35, b = this.x(this.nd - 1) + 2.35, z = this.z(3);
    return [[a, b, 0, 0.2, this.z(0) - 0.35, z + 1.7], [a, a + 2.6, 0, 2.4, this.z(0), z], [a, b - 2, 0, 1.6, this.z(0), z]];
  }

  configurar(nd: number, dias: string[], deDia: boolean, u: number) {
    this.nd = nd; this.deDia = deDia; this.u = u;
    const t = `${nd}${deDia}${dias.join()}`;
    if (t === this.textoDias) return;
    this.textoDias = t;
    const tinta = deDia ? '#151318' : '#F7F5FC';
    this.dias.dibujar((c, w, h) => { c.fillStyle = tinta; c.font = `700 .36px ${FUENTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < nd; i++) c.fillText(dias[i] ?? '', w / 2 + this.x(i), h / 2 + 0.015); });
    this.productos.dibujar((c, w) => { c.fillStyle = tinta; c.font = `700 .4px ${FUENTE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; PRODUCTOS.forEach((p, i) => c.fillText(p.nombre, w / 2, (i * 2 + 1) * PASO + 0.02)); });
  }
  /** Nuevas alturas. `tarda(p, d)`: segundos que espera cada barra, para que el cambio corra por la fila. */
  poner(valores: number[][], tarda?: (p: number, d: number) => number) {
    for (let p = 0; p < NP; p++) for (let d = 0; d < ND; d++) {
      const i = p * ND + d, n = d < this.nd ? valores[p]?.[d] ?? 0 : 0;
      if (this.luego[i] === n) continue;
      this.luego[i] = n; this.espera[i] = tarda?.(p, d) ?? 0;
    }
  }
  /** Al instante, sin resortes. */
  asentar() { for (let i = 0; i < N; i++) { this.meta[i] = this.luego[i]; this.espera[i] = 0; } }

  /** Barra que toca un rayo. */
  cual(r: THREE.Ray): { p: number; d: number } | null {
    let mejor = Infinity, q: { p: number; d: number } | null = null;
    for (let p = 0; p < NP; p++) for (let d = this.primera; d < this.nd; d++) {
      const x = this.x(d), z = this.z(p), k = tocaCaja(r.origin, r.direction, x - 0.36, x + 0.36, 0, Math.max(0.12, this.alto(p, d)) + 0.06, z - 0.36, z + 0.36);
      if (k < mejor) { mejor = k; q = { p, d }; }
    }
    return q;
  }
  /** Tecla del suelo que ocupa una barra o un rótulo: se hunde para dejarle sitio. */
  hueco(cx: number, cz: number): boolean { const d = cx + this.nd - 1, p = cz + 3; return p >= 0 && p < 8 && d >= 0 && d < this.nd * 2 && p % 2 === 0 && d % 2 === 0 && d >= this.primera * 2; }
  /** Fila y columna de la barra señalada, encendidas en el suelo como quien lee un plano. */
  cruz(cx: number, cz: number): number {
    const s = this.senal; if (!s) return 0;
    const X = 2 * s.d - (this.nd - 1), Z = 2 * s.p - 3;
    if (cz === Z && cx > X && cx < this.nd + 1) return 0.55;
    if (cx === X && cz > Z && cz < 5) return 0.55;
    return 0;
  }

  actualizar(dt: number, t: number, calma: boolean) {
    const { nd, u } = this, tonos = this.deDia ? DIA : NOCHE;
    let k = 0;
    for (let p = 0; p < NP; p++) for (let d = this.primera; d < nd; d++) {
      const i = p * ND + d;
      if (this.espera[i] > 0) this.espera[i] -= dt; else this.meta[i] = this.luego[i];
      const orden = (d + p * 0.6) / (nd + 0.8), sube = calma ? +(this.ver > 0.5) : entraSale(sujetar((this.ver * 1.7 - orden * 0.7)));
      const viva = !!this.senal && this.senal.p === p && this.senal.d === d, mal = !!this.alerta && this.alerta.p === p && this.alerta.d === d;
      this.luz[i] = calma ? +viva : seguir(this.luz[i], viva ? 1 : 0, 14, dt);
      const destino = this.meta[i] * sube + this.luz[i] * 0.35;
      if (calma) { this.h[i] = destino; this.v[i] = 0; }
      else { this.v[i] += (destino - this.h[i]) * 150 * dt; this.v[i] *= Math.exp(-13 * dt); this.h[i] += this.v[i] * dt; }
      const h = this.h[i], x = this.x(d), z = this.z(p), l = this.luz[i];
      for (let s = 0; s < MAX; s++) {
        const y = (h - s - 0.5) * u;
        if (y < -u * 0.6) break;
        this.cuerpo.pon(k, x, y, z, 1, u * 0.965, 1);
        // Cada tecla de la pila recibe un poco menos de luz cuanto más abajo está.
        const sombra = 0.6 + 0.4 * sujetar((y / u + 1) / 5);
        TONO.copy(tonos[p]).lerp(this.deDia ? COLOR.blanco : LILA, l);
        this.cuerpo.tono(k++, TONO, l * (this.deDia ? 0.1 : 0.42), sombra + l * 0.2);
      }
      if (mal) {
        const pulso = calma ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(t * 6));
        this.cuerpo.pon(k, x, 0.03, z, 1.06, 0.1, 1.06); this.cuerpo.tono(k++, COLOR.lavanda, pulso * 1.3);
      }
    }
    this.cuerpo.subir(k);
    // Rótulos: teclas con leyenda. Se encienden la fila y el día que se leen.
    const a = calma ? +(this.ver > 0.5) : entraSale(sujetar(this.ver * 1.6 - 0.5)), y = 0.05 - (1 - a) * 0.5, base = this.deDia ? TAPA_D : TAPA;
    let n = 0;
    for (let d = this.primera; d < nd; d++) { const l = (this.luzT[d] = seguir(this.luzT[d], this.senal?.d === d ? 1 : 0, calma ? 99 : 14, dt)); this.tapas.pon(n, this.x(d), y - 0.03, this.z(3) + 2 * PASO, 1.08, 1, 1.1); this.tapas.tono(n++, TONO.copy(base).lerp(this.deDia ? COLOR.violeta : TAPA_V, l * (this.deDia ? 0.4 : 1)), 0.08 + l * 0.2); }
    const px = this.x(nd - 1) + 2.1 * PASO + 0.36;
    for (let p = 0; p < NP; p++) { const l = (this.luzT[ND + p] = seguir(this.luzT[ND + p], this.senal?.p === p ? 1 : 0, calma ? 99 : 14, dt)); this.tapas.pon(n, px, y - 0.03, this.z(p), 1.8, 1, 1.28); this.tapas.tono(n++, TONO.copy(base).lerp(this.deDia ? COLOR.violeta : TAPA_V, l * (this.deDia ? 0.4 : 1)), 0.08 + l * 0.2); }
    this.tapas.subir(n);
    this.dias.mesh.position.set(0, y + 0.085, this.z(3) + 2 * PASO); this.productos.mesh.position.set(px, y + 0.085, 0);
    this.dias.mesh.visible = this.productos.mesh.visible = a > 0.3;
    this.dias.mesh.material.opacity = this.productos.mesh.material.opacity = sujetar((a - 0.3) / 0.6);
  }
}
const TONO = new THREE.Color();

interface Viaje { a: THREE.Vector3; b: THREE.Vector3; t: number; dura: number; alto: number; giro: number; fin: number; vivo: boolean; llega: (() => void) | null }
/** Cajas en el aire: las que salen con una venta y las que trae una compra. */
export class Vuelo {
  readonly inst: Instancias;
  private lista: Viaje[] = [];
  constructor(n = 28) {
    this.inst = new Instancias(cajaBisel(0.17, 0.15, 0.17, 0.025), n, [0.17, 0.15, 0.17], { cinta: 'violeta' });
    for (let i = 0; i < n; i++) this.lista.push({ a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0, dura: 1, alto: 1, giro: 0, fin: 1, vivo: false, llega: null });
  }
  /** fin: tamaño con el que llega (0 si lo recibe Zip). */
  lanzar(a: P3 | THREE.Vector3, b: P3 | THREE.Vector3, o: { dura?: number; alto?: number; tarda?: number; fin?: number; llega?: () => void } = {}) {
    const v = this.lista.find((x) => !x.vivo); if (!v) { o.llega?.(); return; }
    if (Array.isArray(a)) v.a.set(...a); else v.a.copy(a);
    if (Array.isArray(b)) v.b.set(...b); else v.b.copy(b);
    v.dura = o.dura ?? 0.8; v.t = -(o.tarda ?? 0) / v.dura; v.alto = o.alto ?? 1.4; v.fin = o.fin ?? 1; v.llega = o.llega ?? null; v.giro = (Math.random() > 0.5 ? 1 : -1) * Math.PI / 2; v.vivo = true;
  }
  vaciar() { for (const v of this.lista) { v.vivo = false; v.llega = null; } this.inst.subir(0); }
  actualizar(dt: number, calma: boolean) {
    let k = 0;
    for (const v of this.lista) {
      if (!v.vivo) continue;
      v.t += dt / v.dura;
      if (v.t >= 1 || calma) { v.vivo = false; const f = v.llega; v.llega = null; f?.(); continue; }
      if (v.t < 0) continue;
      const t = v.t, e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, s = Math.min(1, t * 7) * (1 + (v.fin - 1) * sujetar((t - 0.72) / 0.28));
      this.inst.pon(k, v.a.x + (v.b.x - v.a.x) * e, v.a.y + (v.b.y - v.a.y) * e + Math.sin(t * Math.PI) * v.alto, v.a.z + (v.b.z - v.a.z) * e, s, s, s, v.giro * e);
      this.inst.tono(k++, COLOR.blanco, 0.12);
    }
    this.inst.subir(k);
  }
}
