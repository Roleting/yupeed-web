import * as THREE from 'three';
import { edificio, materialEdificio } from '../../motor/edificios';
import type { Cuadro } from '../../motor/espacio';
import { COLOR } from '../../motor/piezas';
import { PASO } from '../../motor/suelo';
import { materialPiezas, unirTrozos } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, sujetar } from '../../motor/util';
import { ALMACEN, PEDIDO, responder } from './logica';
import { camion } from './pisos';
import { cajaBisel, Instancias, marco, trazos } from './solidos';

const C = 0.185, SEP = 0.385, MAX = PEDIDO.max;
/** Centros en el mundo: local, pila de lo que hay, marca del pedido y calle por donde llega la compra. */
export const LOCAL = new THREE.Vector3(-2.31, 0, -2.31), PILA = new THREE.Vector3(1.65, 0, -2.31), ZONA = new THREE.Vector3(0, 0, 1.65), CALLE = 4.29;
/** Altura del techo: ahí se para Zip, como el letrero del negocio. */
export const TECHO = 2.5;
const FX = 6, FZ = 4, PX = 6, PZ = 4;

/** El almacén de una distribuidora de ejemplo: lo que hay, lo que piden y lo que falta. */
export class Patio {
  readonly grupo = new THREE.Group();
  private cajas = new Instancias(cajaBisel(C, C * 0.92, C, 0.026), MAX + 4, [C, C * 0.92, C], { cinta: 'violeta' });
  private mat = materialEdificio(); private matC = materialPiezas();
  private local!: THREE.Mesh; private carro = new THREE.Mesh(unirTrozos(camion()), this.matC);
  private minimo: THREE.Mesh; private marca: THREE.Mesh; private calle: THREE.Mesh;
  /** Pedido suavizado: las cajas pasan una por una. */
  private n = PEDIDO.inicial; private llega = 0; private luz = 1;
  ver = 0;

  constructor() {
    const a = PILA.x - (FX * SEP) / 2 - 0.08, b = PILA.x + (FX * SEP) / 2 + 0.08, z = PILA.z - (FZ * SEP) / 2 - 0.08;
    // Las primeras dos filas son el mínimo: doce cajas que siempre deberían quedar.
    this.minimo = trazos(marco(a, b, z, z + 2 * SEP + 0.1, 0.03, 0.022, [0.12, 0.08]), '#cdb7fc');
    const w = (PX * SEP) / 2 + 0.14, h = (PZ * SEP) / 2 + 0.14;
    this.marca = trazos(marco(ZONA.x - w, ZONA.x + w, ZONA.z - h, ZONA.z + h, 0.03, 0.03), '#f7f5fc');
    this.carro.rotation.y = Math.PI / 2; this.carro.scale.setScalar(1.6); this.carro.position.set(CALLE, 0, -12);
    this.calle = trazos([{ a: [CALLE - 1.3, 0.02, -14], b: [CALLE - 1.3, 0.02, 14], g: 0.018 }, { a: [CALLE + 1.3, 0.02, -14], b: [CALLE + 1.3, 0.02, 14], g: 0.018 }, { a: [CALLE, 0, -14], b: [CALLE, 0, 14], g: 0.03, raya: [0.7, 0.55] }], '#8f6fe0');
    this.grupo.add(this.cajas.mesh, this.carro, this.minimo, this.marca, this.calle);
  }
  async iniciar() {
    this.local = new THREE.Mesh(await edificio('distribuidora'), this.mat);
    this.local.position.copy(LOCAL);
    this.grupo.add(this.local);
  }
  /** La calle es un carril hundido en el teclado. */
  patron(cx: number): [number, number] | null { return Math.abs(cx * PASO - CALLE) < 1.2 ? [-0.16, 0] : null; }
  /** Punto para los rótulos. */
  punto(n: 'pedido' | 'pila' | 'camion' | 'falta', out: THREE.Vector3): THREE.Vector3 {
    const r = responder(Math.round(this.n));
    if (n === 'pila') return out.set(PILA.x, r.quedan > 24 ? 0.8 : r.quedan ? 0.42 : 0.05, PILA.z - 0.45);
    if (n === 'camion') return out.copy(this.carro.position).add(B.set(0.3, 0.45, 0.9));
    const alto = Math.ceil(Math.max(1, n === 'falta' ? r.manana + r.resto : r.manana) / (PX * PZ)) * 2 * C;
    return n === 'falta' ? out.set(ZONA.x + 0.95, alto, ZONA.z - 0.55) : out.set(ZONA.x - 0.2, 0.05, ZONA.z + 0.92);
  }

  actualizar(c: Cuadro, pedido: number, sistema: boolean) {
    const { dt, calma } = c, a = this.ver;
    this.n = calma ? pedido : Math.abs(pedido - this.n) < 0.02 ? pedido : seguir(this.n, pedido, 5, dt);
    this.luz = calma ? +sistema : seguir(this.luz, sistema ? 1 : 0, 5, dt);
    this.mat.luz.value = 0.95 * this.luz; this.matC.luz.value = this.luz;
    const alza = saleRebote(sujetar(a * 1.4 - 0.2), 1.1);
    this.local.visible = a > 0.12; this.local.scale.set(1.62, Math.max(0.001, 1.62 * alza), 1.62);
    const r = responder(pedido), { hay } = ALMACEN, pasa = calma ? 0.5 : 5, total = Math.max(hay, Math.ceil(this.n));
    let k = 0;
    for (let i = 0; i < Math.min(MAX, total); i++) {
      // Sale primero la caja de más arriba y se acomoda en el siguiente sitio libre del pedido.
      const s = hay - 1 - i, capa = Math.floor(s / (FX * FZ)), q = s % (FX * FZ), h = Math.floor(i / (PX * PZ)), o = i % (PX * PZ);
      const bx = ZONA.x + ((o % PX) - (PX - 1) / 2) * SEP, by = C + h * 2 * C, bz = ZONA.z + (Math.floor(o / PX) - (PZ - 1) / 2) * SEP;
      const nace = sujetar(a * 2.6 - 0.9 - (i % 24) * 0.02);
      if (i >= hay) {
        // Lo que falta: solo su arista, como en un plano.
        const f = sujetar((this.n - i + 0.6) / 1.2) * nace * this.luz; if (f < 0.02) continue;
        this.cajas.pon(k, bx, by, bz, f); this.cajas.tono(k++, COLOR.lavanda, 0.55, 1, 1); continue;
      }
      const e = entraSale(sujetar((this.n - i + pasa * 0.4) / pasa));
      const ax = PILA.x + ((q % FX) - (FX - 1) / 2) * SEP, ay = C + capa * 2 * C, az = PILA.z + (Math.floor(q / FX) - (FZ - 1) / 2) * SEP;
      this.cajas.pon(k, mezclar(ax, bx, e), (mezclar(ay, by, e) + Math.sin(e * Math.PI) * 1.5) * Math.min(1, nace * 1.2), mezclar(az, bz, e), Math.max(0.001, nace));
      TONO.copy(COLOR.pizarra).lerp(e > 0.5 ? COLOR.lavanda : COLOR.blanco, this.luz * 0.97);
      this.cajas.tono(k++, TONO, (e > 0.5 ? 0.16 : 0.07) * this.luz, 1);
    }
    this.cajas.subir(k);
    // El camión trae lo que hay que pedir: aparece cuando hace falta y espera junto a la pila.
    const quiere = sistema && r.pide > 0 && a > 0.9 ? 1 : 0;
    this.llega = calma ? quiere : seguir(this.llega, quiere, quiere ? 2.4 : 3.4, dt);
    this.carro.position.z = mezclar(-13, -0.6, this.llega) - (1 - a) * 6; this.carro.visible = this.llega > 0.02 && a > 0.3;
    this.minimo.visible = a > 0.7 && this.luz > 0.5; this.marca.visible = this.calle.visible = a > 0.5;
    const p = r.tipo !== 'alcanza' && !calma ? 0.7 + 0.3 * Math.sin(c.t * 5) : 1; (this.minimo.material as THREE.MeshBasicMaterial).color.setRGB(0.6 * p, 0.47 * p, 0.95 * p);
  }
}
const TONO = new THREE.Color(), B = new THREE.Vector3();
