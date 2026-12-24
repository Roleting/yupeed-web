import * as THREE from 'three';
import { VERTS, caja, esfera, type Forma } from './formas';
import { COLOR, MallaPiezas, type ClaveColor } from './piezas';
import { HERRAMIENTAS, type ContextoH, type Herramienta, type PoseHueso, type V3 } from './herramientas';
import { binario, json } from './recursos';
import { asignar, azar, entraSale, mezclar, saleRebote, seguir, suave, sujetar } from './util';

export const TOTAL = 96;
interface MetaPieza { nombre: string; grupo: string; centro: V3; medio: V3 }
interface Meta { n: number; escala: number; piezas: MetaPieza[] }
type Malla = { p: number[]; n: number[]; i: number[] };

/* ------------------------------------------------------------- Esqueleto */
interface Hueso { nombre: string; padre: number; piv: THREE.Vector3; p: V3; r: V3; s: number; P: THREE.Vector3; Q: THREE.Quaternion }
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();

class Esqueleto {
  huesos: Hueso[] = [];
  mapa: Record<string, Hueso> = {};
  indice: Record<string, number> = {};
  constructor(def: Record<string, { piv: V3; padre?: string }>) {
    for (const [nombre, d] of Object.entries(def)) {
      const h: Hueso = { nombre, padre: d.padre ? this.indice[d.padre] : -1, piv: new THREE.Vector3(...d.piv), p: [0, 0, 0], r: [0, 0, 0], s: 1, P: new THREE.Vector3(), Q: new THREE.Quaternion() };
      this.indice[nombre] = this.huesos.length;
      this.huesos.push(h);
      this.mapa[nombre] = h;
    }
  }
  resolver() {
    for (const h of this.huesos) {
      _q.setFromEuler(_e.set(h.r[0], h.r[1], h.r[2], 'YXZ'));
      if (h.padre < 0) {
        h.Q.copy(_q);
        h.P.set(h.piv.x + h.p[0], h.piv.y + h.p[1], h.piv.z + h.p[2]);
      } else {
        const m = this.huesos[h.padre];
        h.Q.copy(m.Q).multiply(_q);
        h.P.set(h.piv.x - m.piv.x + h.p[0], h.piv.y - m.piv.y + h.p[1], h.piv.z - m.piv.z + h.p[2]).applyQuaternion(m.Q).add(m.P);
      }
    }
  }
}

/* --------------------------------------------------------------- Estados */
interface Estado {
  id: string;
  fila: Int16Array;
  col: Float32Array; // 9 por pieza
  luz: Float32Array;
  esc: Float32Array;
  /** Dirección de salida o encaje de cada pieza, en el espacio de su hueso. */
  dir: THREE.Vector3[];
  hueso: Int16Array;
  loc: THREE.Vector3[]; // posición relativa al pivote del hueso
  rot: THREE.Quaternion[];
  esq: Esqueleto;
  rostro: (out: PoseRostro) => void;
  y: number;
  escala: number;
  def?: Herramienta;
}
interface PoseRostro { p: THREE.Vector3[]; q: THREE.Quaternion[]; e: number[] }
const nuevaPoseRostro = (): PoseRostro => ({ p: [0, 1, 2].map(() => new THREE.Vector3()), q: [0, 1, 2].map(() => new THREE.Quaternion()), e: [1, 1, 1] });

export type Animo = 'normal' | 'feliz' | 'guino' | 'dormido' | 'atento';

export class Zip {
  readonly grupo = new THREE.Group();
  readonly malla: MallaPiezas;
  private meta!: Meta;
  private estados = new Map<string, Estado>();
  private A!: Estado;
  private B: Estado | null = null;
  private cola: string | null = null;
  private prog = 0;
  private duracion = 1.25;
  private orden = new Float32Array(TOTAL);
  private giro: THREE.Vector3[] = [];
  private vueltas = new Float32Array(TOTAL);
  /** Desplazamiento con resorte de cada pieza (cursor, toques, estallidos). */
  private off = Array.from({ length: TOTAL }, () => new THREE.Vector3());
  private vel = Array.from({ length: TOTAL }, () => new THREE.Vector3());
  private tw = new Float32Array(TOTAL);
  private twv = new Float32Array(TOTAL);
  private pos = Array.from({ length: TOTAL }, () => new THREE.Vector3());
  private rostroG: { g: THREE.Group; arco?: THREE.Mesh; ojo?: THREE.Object3D; pupila?: THREE.Mesh; c: THREE.Vector3; inv: THREE.Quaternion }[] = [];
  private pa = nuevaPoseRostro();
  private pb = nuevaPoseRostro();
  matOjo!: THREE.MeshStandardMaterial;
  matSonrisa!: THREE.MeshStandardMaterial;

  /** Entradas de control. */
  mirada = new THREE.Vector2();
  private miradaS = new THREE.Vector2();
  private separado = 0;
  salto = 0;
  estallido = 0;
  saludo = 0;
  aplaste = 0;
  objetivo: V3 | null = null;
  cierre: number | undefined;
  /** Mandos de la herramienta actual. Sin valor, ella se anima sola. Se vacían al cambiar de espacio.
   * web: clic · comercio: lleno (0 a 3 productos), asas · sistemas: pulso · ia: piensa · comercial: papel, tecla (0 a 11, -1 ninguna), tarjeta
   * integraciones: sep (0 junto, 1 separado) · medida: c0, c1, c2 (giro de cada capa en radianes) */
  extra: Record<string, number> = {};
  /** Zip separado en tres: desplazamiento de cada parte del gato. En cero, está entero. */
  readonly partes = { cabeza: new THREE.Vector3(), torso: new THREE.Vector3(), cola: new THREE.Vector3() };
  /** 1 cuando la pinza lleva un mensaje en lugar del engranaje. */
  carga = 0;
  calma = false;
  animo: Animo = 'normal';
  private animoS = 0;
  private parpadeo = 0;
  private prox = 2;
  private t = 0;
  luzGlobal = 0;
  junta = 0;
  alTerminar: ((id: string) => void) | null = null;

  private constructor() {
    this.malla = new MallaPiezas(TOTAL, 512);
    this.grupo.add(this.malla.mesh);
  }

  static async cargar(): Promise<Zip> {
    const z = new Zip();
    const [meta, bin, cara] = await Promise.all([
      json<Meta>('/datos/zip-piezas.json'),
      binario('/datos/zip-piezas.bin'),
      json<Record<string, Malla>>('/datos/zip-rostro.json'),
    ]);
    z.meta = meta;
    z.armar(bin);
    z.armarRostro(cara);
    z.A = z.gato();
    z.estados.set('gato', z.A);
    const r = azar(11);
    for (let i = 0; i < TOTAL; i++) {
      z.giro.push(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize());
      z.vueltas[i] = (r() > 0.5 ? 1 : -1) * (r() > 0.7 ? 2 : 1);
    }
    z.actualizar(0.016);
    return z;
  }

  private piezas: MetaPieza[] = [];
  private placa: boolean[] = [];
  private filaPorNombre: Record<string, number> = {};

  private armar(bin: ArrayBuffer) {
    const n = this.meta.piezas.length;
    const P = new Int16Array(bin, 0, n * VERTS * 3);
    const Nn = new Int8Array(bin, n * VERTS * 3 * 2, n * VERTS * 3);
    const k = this.meta.escala / 32767;
    this.piezas = this.meta.piezas.slice();
    for (let i = 0; i < n; i++) {
      const f: Forma = { p: new Float32Array(VERTS * 3), n: new Float32Array(VERTS * 3) };
      for (let v = 0; v < VERTS * 3; v++) {
        f.p[v] = P[i * VERTS * 3 + v] * k;
        f.n[v] = Nn[i * VERTS * 3 + v] / 127;
      }
      this.filaPorNombre[this.piezas[i].nombre] = this.malla.registrar(f);
    }
    const extra = (nombre: string, grupo: string, centro: V3, f: Forma, medio: V3) => {
      this.piezas.push({ nombre, grupo, centro, medio });
      this.filaPorNombre[nombre] = this.malla.registrar(f);
    };
    extra('nucleo', 'cabeza', [0, 0.185, 0.1], esfera(0.3, 0.24, 0.26), [0.3, 0.24, 0.26]);
    extra('traseraI', 'musloI', [-0.36, -0.72, -0.2], esfera(0.17, 0.14, 0.23), [0.17, 0.14, 0.23]);
    extra('traseraD', 'musloD', [0.36, -0.72, -0.2], esfera(0.17, 0.14, 0.23), [0.17, 0.14, 0.23]);
    const cubo = caja(0.085, 0.085, 0.085, 0.022);
    const fila = this.malla.registrar(cubo);
    const r = azar(5);
    let c = 0;
    while (this.piezas.length < TOTAL) {
      const nombre = `cubo${c++}`;
      this.piezas.push({ nombre, grupo: 'torso', centro: [(r() - 0.5) * 0.34, -0.36 + (r() - 0.5) * 0.4, -0.16 + (r() - 0.5) * 0.3], medio: [0.085, 0.085, 0.085] });
      this.filaPorNombre[nombre] = fila;
    }
  }

  private armarRostro(cara: Record<string, Malla>) {
    this.matOjo = new THREE.MeshStandardMaterial({ color: COLOR.lavanda, roughness: 0.42, emissive: COLOR.lavanda, emissiveIntensity: 0.22 });
    const negro = new THREE.MeshStandardMaterial({ color: 0x030206, roughness: 0.18 });
    this.matSonrisa = new THREE.MeshStandardMaterial({ color: COLOR.blanco, roughness: 0.4, emissive: COLOR.blanco, emissiveIntensity: 0.18 });
    const geo = (m: Malla, c: THREE.Vector3, q: THREE.Quaternion) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.p), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.n), 3));
      g.setIndex(m.i);
      g.translate(-c.x, -c.y, -c.z);
      g.applyQuaternion(q);
      return g;
    };
    const def: [string, V3, number][] = [
      ['Ojo_I', [-0.35, 0.105, 0.665], -0.36],
      ['Ojo_D', [0.35, 0.105, 0.665], 0.36],
      ['Sonrisa', [0, -0.045, 0.7], 0],
    ];
    for (const [nombre, c, ang] of def) {
      const cen = new THREE.Vector3(...c);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -ang);
      const g = new THREE.Group();
      const ojo = new THREE.Group();
      ojo.add(new THREE.Mesh(geo(cara[nombre], cen, q), nombre === 'Sonrisa' ? this.matSonrisa : this.matOjo));
      let pupila: THREE.Mesh | undefined;
      let arco: THREE.Mesh | undefined;
      if (nombre !== 'Sonrisa') {
        pupila = new THREE.Mesh(geo(cara[nombre + '_pupila'], cen, q), negro);
        ojo.add(pupila);
        const t = new THREE.TorusGeometry(0.17, 0.021, 8, 22, Math.PI * 0.74);
        t.rotateZ(Math.PI * 0.13);
        t.scale(1, 0.72, 1);
        t.translate(0, -0.07, 0.012);
        arco = new THREE.Mesh(t, this.matOjo);
        arco.visible = false;
        g.add(arco);
      }
      g.add(ojo);
      this.grupo.add(g);
      this.rostroG.push({ g, ojo, pupila, arco, c: cen, inv: q.clone().invert() });
    }
  }

  /* ----------------------------------------------------- Estado del gato */
  private gato(): Estado {
    const cola = (n: string): V3 => this.piezas.find((p) => p.nombre === n)!.centro;
    const j0 = cola('nudo0'), j1 = cola('nudo1'), j2 = cola('nudo2');
    const esq = new Esqueleto({
      raiz: { piv: [0, -0.94, 0] },
      torso: { piv: [0, -0.12, 0.02], padre: 'raiz' },
      cabeza: { piv: [0, 0.02, 0.06], padre: 'raiz' },
      orejaI: { piv: [-0.5, 0.42, 0.05], padre: 'cabeza' },
      orejaD: { piv: [0.5, 0.42, 0.05], padre: 'cabeza' },
      pataI: { piv: [-0.22, -0.34, 0.16], padre: 'torso' },
      pataD: { piv: [0.22, -0.34, 0.16], padre: 'torso' },
      garraI: { piv: [-0.23, -0.72, 0.24], padre: 'pataI' },
      garraD: { piv: [0.23, -0.72, 0.24], padre: 'pataD' },
      musloI: { piv: [-0.3, -0.6, -0.1], padre: 'torso' },
      musloD: { piv: [0.3, -0.6, -0.1], padre: 'torso' },
      cola: { piv: [-0.2, -0.59, -0.26], padre: 'torso' },
      cola1: { piv: [-0.45, -0.59, -0.31], padre: 'cola' },
      cola2: { piv: [-0.77, -0.55, -0.33], padre: 'cola1' },
      rayo0: { piv: j0, padre: 'cola2' },
      rayo1: { piv: j1, padre: 'rayo0' },
      rayo2: { piv: j2, padre: 'rayo1' },
    });
    const deCola: Record<string, string> = { cola0: 'cola', cola1: 'cola1', cola2: 'cola2', nudo0: 'cola2', tramo0: 'rayo0', nudo1: 'rayo0', tramo1: 'rayo1', nudo2: 'rayo1', tramo2: 'rayo2' };
    const est = this.vacio('gato', esq);
    this.placa = this.piezas.map((p) => /^(cabeza|torso)\d/.test(p.nombre));
    this.piezas.forEach((p, i) => {
      const h = /^(oreja|muslo|garra)/.test(p.nombre) ? p.nombre : /^dedo/.test(p.nombre) ? 'garra' + p.nombre[4] : p.grupo === 'cola' ? deCola[p.nombre] : p.grupo;
      const hi = esq.indice[h];
      est.hueso[i] = hi;
      est.fila[i] = this.filaPorNombre[p.nombre];
      est.loc[i].set(...p.centro).sub(esq.huesos[hi].piv);
      const lav = p.grupo === 'cola';
      const placa = /^(cabeza|torso)\d/.test(p.nombre);
      const nuc = p.nombre === 'nucleo' || p.nombre.startsWith('cubo');
      this.pintar(est, i, lav || nuc ? 'lavanda' : 'grafito', placa ? 'lavanda' : undefined, placa ? 'violeta' : undefined);
      if (p.nombre.startsWith('cubo') && i % 3) this.pintar(est, i, i % 3 === 1 ? 'grafito' : 'blanco');
      const c = p.grupo === 'cabeza' ? _v.set(0, 0.185, 0.1) : _v.set(0, -0.4, -0.12);
      est.dir[i].set(...p.centro).sub(c).normalize();
      if (p.nombre.startsWith('oreja')) est.dir[i].set(Math.sign(p.centro[0]) * 0.4, 1, 0).normalize();
    });
    est.rostro = (o) => {
      const c = esq.mapa.cabeza;
      this.rostroG.forEach((r, k) => {
        o.p[k].copy(r.c).sub(c.piv).applyQuaternion(c.Q).add(c.P);
        o.q[k].copy(c.Q).multiply(r.inv);
        o.e[k] = 1;
      });
    };
    return est;
  }

  private vacio(id: string, esq: Esqueleto): Estado {
    return {
      id, esq, y: 0, escala: 1,
      fila: new Int16Array(TOTAL), col: new Float32Array(TOTAL * 9), luz: new Float32Array(TOTAL), esc: new Float32Array(TOTAL).fill(1), hueso: new Int16Array(TOTAL),
      dir: Array.from({ length: TOTAL }, () => new THREE.Vector3(0, 0, 1)), loc: Array.from({ length: TOTAL }, () => new THREE.Vector3()), rot: Array.from({ length: TOTAL }, () => new THREE.Quaternion()),
      rostro: () => {},
    };
  }

  private pintar(e: Estado, i: number, a: ClaveColor, b?: ClaveColor, c?: ClaveColor) {
    COLOR[a].toArray(e.col, i * 9);
    COLOR[b ?? a].toArray(e.col, i * 9 + 3);
    COLOR[c ?? b ?? a].toArray(e.col, i * 9 + 6);
  }

  /* ------------------------------------------------ Estado de herramienta */
  private formaFila = new Map<Forma, number>();
  private estado(id: string): Estado {
    const hecho = this.estados.get(id);
    if (hecho) return hecho;
    const def = HERRAMIENTAS[id]();
    const huesos: Record<string, { piv: V3; padre?: string }> = { raiz: { piv: [0, 0, 0] } };
    for (const [n, h] of Object.entries(def.huesos ?? {})) huesos[n] = { piv: h.piv, padre: h.padre ?? 'raiz' };
    const esq = new Esqueleto(huesos);
    const e = this.vacio(id, esq);
    e.def = def;
    e.y = def.y ?? 0;
    e.escala = def.escala ?? 1;
    const n = def.partes.length;
    if (n > TOTAL) throw new Error(`${id}: ${n} partes, máximo ${TOTAL}`);
    const vol = (m: V3) => Math.log(m[0] * m[1] * m[2] + 1e-5);
    const costo = new Float64Array(n * TOTAL);
    def.partes.forEach((pt, a) => {
      let mv = 0;
      if (pt.f) {
        const m: V3 = [0, 0, 0];
        for (let k = 0; k < VERTS; k++) for (let q = 0; q < 3; q++) m[q] = Math.max(m[q], Math.abs(pt.f.p[k * 3 + q]));
        mv = vol(m);
      }
      const lav = pt.c[0] === 'lavanda' || pt.c[0] === 'violeta';
      this.piezas.forEach((z, b) => {
        let c = pt.f ? Math.abs(mv - vol(z.medio)) * 0.32 : 0;
        c += Math.hypot(pt.p[0] - z.centro[0], pt.p[1] - z.centro[1], pt.p[2] - z.centro[2]) * 0.8;
        if ((z.grupo === 'cola' || z.nombre === 'nucleo') !== lav) c += 0.35;
        if (pt.pieza) c = pt.pieza === z.nombre ? -100 : 100;
        else if (z.nombre.startsWith('oreja')) c += 60;
        costo[a * TOTAL + b] = c;
      });
    });
    const parteDe = asignar(costo, n, TOTAL);
    const usadas = new Uint8Array(TOTAL);
    def.partes.forEach((pt, a) => {
      const i = parteDe[a];
      usadas[i] = 1;
      const hi = esq.indice[pt.h ?? 'raiz'];
      e.hueso[i] = hi;
      let fila = pt.f ? this.formaFila.get(pt.f) : this.filaPorNombre[pt.pieza!];
      if (fila === undefined) this.formaFila.set(pt.f!, (fila = this.malla.registrar(pt.f!)));
      e.fila[i] = fila;
      e.loc[i].set(...pt.p).sub(esq.huesos[hi].piv);
      if (pt.r) e.rot[i].setFromEuler(_e.set(...pt.r, 'XYZ'));
      this.pintar(e, i, ...pt.c);
      e.luz[i] = pt.luz ?? 0;
      e.esc[i] = pt.e ?? 1;
      e.dir[i].set(...(pt.n ?? ([0, 0, 1] as V3))).normalize();
    });
    // Las piezas sin lugar quedan guardadas dentro de la herramienta.
    for (let i = 0; i < TOTAL; i++)
      if (!usadas[i]) {
        e.fila[i] = this.A.fila[i];
        e.esc[i] = 0;
        e.hueso[i] = 0;
        e.loc[i].set(def.rostro.p[0], def.rostro.p[1], 0);
        e.col.copyWithin(i * 9, i * 9, i * 9 + 9);
        for (let q = 0; q < 9; q++) e.col[i * 9 + q] = this.estados.get('gato')!.col[i * 9 + q];
      }
    const R = def.rostro;
    const rq = new THREE.Quaternion().setFromEuler(_e.set(...(R.r ?? ([0, 0, 0] as V3)), 'XYZ'));
    e.rostro = (o) => {
      const h = esq.mapa[R.h ?? 'raiz'];
      const des: V3[] = [[-0.35 * R.sep, 0.03, 0], [0.35 * R.sep, 0.03, 0], [0, -0.13, -0.01]];
      des.forEach((d, k) => {
        _v.set(d[0], d[1], d[2]).multiplyScalar(R.esc).applyQuaternion(rq);
        o.p[k].set(R.p[0] - h.piv.x, R.p[1] - h.piv.y, R.p[2] - h.piv.z).add(_v).applyQuaternion(h.Q).add(h.P);
        o.q[k].copy(h.Q).multiply(rq);
        o.e[k] = R.esc;
      });
    };
    this.estados.set(id, e);
    return e;
  }

  /** Ancho y alto que ocupa cada forma en reposo: x0, x1, y0, y1 (unidades de Zip, suelo en -0.94). */
  private cotas = new Map<string, [number, number, number, number]>([['gato', [-0.98, 0.78, -0.94, 0.98]], ['automatizaciones', [-1.04, 0.92, -0.95, 1.09]]]);
  medidas(id: string): [number, number, number, number] {
    const hecho = this.cotas.get(id);
    if (hecho) return hecho;
    const { def } = this.estado(id), c: [number, number, number, number] = [9, -9, 9, -9];
    const { escala = 1, y = 0 } = def!;
    for (const p of def!.partes) {
      _q.setFromEuler(_e.set(...(p.r ?? ([0, 0, 0] as V3)), 'XYZ'));
      for (let k = 0; k < (p.f ? VERTS : 1); k += 7) {
        if (p.f) _v.set(p.f.p[k * 3], p.f.p[k * 3 + 1], p.f.p[k * 3 + 2]).multiplyScalar(p.e ?? 1).applyQuaternion(_q); else _v.set(0, 0.25 * (p.e ?? 1), 0);
        const x = (p.p[0] + _v.x) * escala, yy = (p.p[1] + _v.y) * escala + y;
        c[0] = Math.min(c[0], x); c[1] = Math.max(c[1], x); c[2] = Math.min(c[2], yy); c[3] = Math.max(c[3], yy);
      }
    }
    this.cotas.set(id, c);
    return c;
  }

  /** Prepara las herramientas en ratos libres para que el primer cambio no salte cuadros. */
  *precargar() {
    for (const id of Object.keys(HERRAMIENTAS)) { this.estado(id); yield id; }
  }

  get forma() { return (this.B ?? this.A).id; }
  get enCambio() { return this.B !== null; }

  transformar(id: string, opciones: { directo?: boolean; desde?: THREE.Vector3; duracion?: number } = {}) {
    if (opciones.directo) {
      this.A = this.estado(id);
      this.B = null;
      this.cola = null;
      this.prog = 0;
      this.alTerminar?.(id);
      return;
    }
    if (this.B) {
      this.cola = id === this.B.id ? null : id;
      return;
    }
    if (id === this.A.id) return;
    this.B = this.estado(id);
    this.prog = 0;
    this.duracion = opciones.duracion ?? 1.25;
    // La cascada empieza cerca del punto tocado (o de la cola, su fuente de energía).
    const o = opciones.desde ?? _v.set(-0.9, -0.3, -0.2);
    let mx = 0;
    for (let i = 0; i < TOTAL; i++) mx = Math.max(mx, (this.orden[i] = this.pos[i].distanceTo(o)));
    for (let i = 0; i < TOTAL; i++) this.orden[i] = sujetar(this.orden[i] / mx + (((i * 37) % 11) / 11 - 0.5) * 0.16);
  }

  /** Empuja las piezas cercanas a un punto (coordenadas locales de Zip). */
  tocar(punto: THREE.Vector3, fuerza = 1, radio = 0.7) {
    const e = this.B ?? this.A;
    for (let i = 0; i < TOTAL; i++) {
      const d = this.pos[i].distanceTo(punto);
      const k = Math.max(0, 1 - d / radio);
      if (!k) continue;
      this.vel[i].addScaledVector(e.dir[i], k * k * 3.4 * fuerza);
      this.twv[i] += k * k * 5 * fuerza * this.vueltas[i];
    }
  }

  estallar(fuerza = 1) {
    const e = this.B ?? this.A;
    for (let i = 0; i < TOTAL; i++) {
      this.vel[i].addScaledVector(e.dir[i], (2.6 + ((i * 13) % 7) * 0.35) * fuerza);
      this.twv[i] += this.vueltas[i] * 7 * fuerza;
    }
  }

  private pose(e: Estado, i: number, p: THREE.Vector3, q: THREE.Quaternion) {
    const h = e.esq.huesos[e.hueso[i]];
    p.copy(e.loc[i]).applyQuaternion(h.Q).add(h.P);
    q.copy(h.Q).multiply(e.rot[i]);
  }

  private animarGato(dt: number) {
    const m = this.estados.get('gato')!.esq.mapa;
    const t = this.t;
    const s = this.salto;
    const vivo = this.calma ? 0 : 1;
    const res = Math.sin(t * 2.1) * vivo;
    const mx = this.miradaS.x, my = this.miradaS.y;
    m.raiz.p[1] = 0;
    // Cuerpo: del asiento a la zancada. El torso gira hacia atrás y las patas se estiran.
    m.torso.r = [mezclar(res * 0.012, 1.22 + Math.sin(t * 1.3) * 0.03 * vivo, s), mx * 0.08 * (1 - s), 0];
    m.torso.p = [0, res * 0.006, mezclar(0, -0.22, s)];
    m.cabeza.r = [mezclar(-my * 0.31, -my * 0.2 + 0.05, s) + (this.animo === 'atento' ? -0.06 : 0), mx * 0.54, mezclar(-mx * 0.05 + Math.sin(t * 0.9) * 0.015 * vivo, Math.sin(t * 1.1) * 0.03 * vivo, s) + this.saludo * 0.12];
    m.cabeza.p = [0, res * 0.014 + (this.animo === 'feliz' ? Math.abs(Math.sin(t * 7)) * 0.03 * vivo : 0), 0];
    // Zancada: una pata se estira al frente y la otra acompaña, abiertas a los lados.
    m.pataI.r = [mezclar(0, -2.12 + Math.sin(t * 1.3) * 0.08 * vivo, s), mezclar(0, 0.1, s), mezclar(0, -0.16, s)];
    m.pataD.r = [mezclar(0, -2.28 - Math.sin(t * 1.3 + 0.6) * 0.08 * vivo, s), mezclar(0, 0.1, s), mezclar(0, 0.5, s)];
    m.pataI.p = [mezclar(0, 0.0, s), mezclar(0, 0.16, s), mezclar(0, 0.02, s)];
    m.pataD.p = [mezclar(0, 0.2, s), mezclar(0, 0.0, s), mezclar(0, 0.0, s)];
    m.garraI.r = [mezclar(0, 0.75, s), 0, mezclar(0, 0.1, s)];
    m.garraD.r = [mezclar(0, 0.8, s), 0, mezclar(0, -0.2, s)];
    if (this.saludo > 0.001) {
      const k = this.saludo;
      m.pataD.r = [mezclar(m.pataD.r[0], -0.5, k), 0, mezclar(m.pataD.r[2], 2.25 + Math.sin(t * 9) * 0.22, k)];
      m.pataD.p = [mezclar(m.pataD.p[0], 0.26, k), mezclar(m.pataD.p[1], 0.02, k), mezclar(m.pataD.p[2], 0.12, k)];
    }
    m.musloI.r = [mezclar(0, 0.35, s), 0, mezclar(0, 0.15, s)];
    m.musloD.r = [mezclar(0, 0.05, s), 0, mezclar(0, -0.15, s)];
    m.cola.r = [mezclar(0, -1.35, s), mezclar(0, 0.35, s), (Math.sin(t * 1.7) * 0.07 + mx * 0.05) * vivo + mezclar(0, -1.15, s)];
    m.cola.p = [mezclar(0, 0.42, s), 0, mezclar(0, 0.1, s)];
    m.cola1.r = [0, 0, Math.sin(t * 1.7 - 0.6) * 0.022 * vivo];
    m.cola2.r = [0, 0, Math.sin(t * 1.7 - 1.1) * 0.022 * vivo];
    m.rayo0.r = [0, 0, Math.sin(t * 1.7 - 1.6) * 0.05 * vivo];
    m.rayo1.r = [0, 0, Math.sin(t * 1.7 - 2) * 0.05 * vivo];
    m.rayo2.r = [0, 0, Math.sin(t * 1.7 - 2.4) * 0.05 * vivo];
    const { cabeza, torso, cola } = this.partes;
    this.separado = Math.min(1, Math.max(cabeza.length(), torso.length(), cola.length()) * 6);
    if (this.separado > 0) for (const [h, o, r] of [[m.cabeza, cabeza, null], [m.torso, torso, null], [m.cola, cola, torso]] as const) { h.p[0] += o.x - (r?.x ?? 0); h.p[1] += o.y - (r?.y ?? 0); h.p[2] += o.z - (r?.z ?? 0); }
    const tic = Math.max(0, Math.sin(t * 0.7) - 0.985) * 40 * vivo;
    m.orejaI.r = [0, 0, tic * Math.sin(t * 30) * 0.16 + (this.animo === 'dormido' ? 0.2 : 0)];
    m.orejaD.r = [0, 0, -(this.animo === 'atento' ? -0.08 : 0) - (this.animo === 'dormido' ? 0.2 : 0)];
    void dt;
  }

  actualizar(dt: number) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.miradaS.x = seguir(this.miradaS.x, this.mirada.x, 7, dt);
    this.miradaS.y = seguir(this.miradaS.y, this.mirada.y, 7, dt);
    const { A, B } = this;
    this.animarGato(dt);
    const ctx: ContextoH = { t: this.t, mirada: [this.miradaS.x, this.miradaS.y], pulso: 0, objetivo: this.objetivo ?? undefined, cierre: this.cierre, calma: this.calma, carga: this.carga, extra: this.extra };
    for (const e of B ? [A, B] : [A]) {
      e.def?.animar?.(e.esq.mapa as unknown as Record<string, PoseHueso>, ctx);
      e.esq.resolver();
    }
    if (B) {
      const rapido = this.cola ? 2.6 : 1;
      this.prog = Math.min(1, this.prog + (dt / this.duracion) * rapido);
    }
    const { aForma, aFuera, aDentro, aCanto, aLuz, mesh } = this.malla;
    const pa = P1, pb = P2, qa = Q1, qb = Q2;
    const gatoCol = this.estados.get('gato')!;
    const rezago = 0.42;
    const g = this.prog * (1 + rezago);
    for (let i = 0; i < TOTAL; i++) {
      this.pose(A, i, pa, qa);
      let esc = A.esc[i] * A.esq.huesos[A.hueso[i]].s;
      let luz = A.luz[i];
      let filaB = A.fila[i];
      let m = 0;
      let kc = 0;
      let abre = A === gatoCol && this.placa[i] ? Math.max(this.separado, Math.min(1, this.junta * 14)) : 1;
      if (A === gatoCol) {
        // Piezas guardadas dentro de Zip mientras está sentado.
        const nom = this.piezas[i].nombre;
        if (nom.startsWith('trasera')) esc = suave(0.3, 0.8, this.salto);
        else if (nom.startsWith('cubo')) esc = suave(0.02, 0.5, this.estallido);
        if (this.estallido > 0.001) { this.deshacer(i, pa, qa); if (this.piezas[i].grupo === 'torso') abre = Math.max(abre, this.estallido); }
      }
      if (B) {
        const u = sujetar(g - this.orden[i] * rezago);
        this.pose(B, i, pb, qb);
        const viaje = entraSale(sujetar((u - 0.1) / 0.72));
        const suelta = Math.sin(sujetar(u / 0.5) * Math.PI);
        const encaja = 1 - saleRebote(sujetar((u - 0.62) / 0.38), 2.2);
        DA.copy(A.dir[i]).applyQuaternion(qa);
        DB.copy(B.dir[i]).applyQuaternion(B.esq.huesos[B.hueso[i]].Q);
        const arco = Math.sin(viaje * Math.PI);
        ARC.copy(pa).add(pb).multiplyScalar(0.5);
        ARC.z += 0.45;
        const la = ARC.length() || 1;
        ARC.multiplyScalar((0.5 + ((i * 7) % 5) * 0.06) / la);
        pa.addScaledVector(DA, suelta * 0.26);
        pb.addScaledVector(DB, encaja * 0.34);
        pa.lerp(pb, viaje).addScaledVector(ARC, arco);
        qa.slerp(qb, viaje);
        const spin = entraSale(sujetar((u - 0.12) / 0.6)) * this.vueltas[i] * Math.PI * 2;
        qa.multiply(_q.setFromAxisAngle(this.giro[i], spin));
        m = suave(0.24, 0.66, u);
        kc = suave(0.3, 0.6, u);
        filaB = B.fila[i];
        const eb = B.esc[i] * B.esq.huesos[B.hueso[i]].s;
        // Dentro del vuelo todas las piezas se ven; al final cada una toma su tamaño.
        esc = mezclar(Math.max(esc, arco * 0.7), eb, suave(0.55, 0.95, u));
        abre = !this.placa[i] || (A !== gatoCol && B !== gatoCol) ? 1 : B === gatoCol ? 1 - suave(0.9, 1, u) : suave(0, 0.08, u);
        luz = mezclar(luz, B.luz[i], kc) + Math.sin(u * Math.PI) * 0.35 + Math.exp(-Math.pow((u - 0.93) / 0.05, 2)) * 0.8;
      }
      // Resortes de cada pieza
      const o = this.off[i], v = this.vel[i];
      v.addScaledVector(o, -150 * dt).multiplyScalar(Math.exp(-11 * dt));
      o.addScaledVector(v, dt);
      this.twv[i] = (this.twv[i] - this.tw[i] * 120 * dt) * Math.exp(-9 * dt);
      this.tw[i] += this.twv[i] * dt;
      const des = o.length();
      if (des > 1e-4 || Math.abs(this.tw[i]) > 1e-4) {
        const h = (B ?? A).esq.huesos[(B ?? A).hueso[i]];
        pa.add(_v.copy(o).applyQuaternion(h.Q));
        qa.multiply(_q.setFromAxisAngle(this.giro[i], this.tw[i]));
        luz += Math.min(0.7, des * 3.5);
        abre = Math.max(abre, Math.min(1, des * 30));
      }
      this.pos[i].copy(pa);
      MAT.compose(pa, qa, ESC.setScalar(Math.max(esc, 1e-4)));
      mesh.setMatrixAt(i, MAT);
      aForma.setXYZ(i, A.fila[i], filaB, m);
      const ca = A.col, cb = B ? B.col : A.col, k = i * 9;
      const c = (j: number) => ca[k + j] + (cb[k + j] - ca[k + j]) * kc;
      aFuera.setXYZ(i, c(0), c(1), c(2));
      aDentro.setXYZ(i, c(3), c(4), c(5));
      aCanto.setXYZ(i, c(6), c(7), c(8));
      aLuz.setXY(i, luz + this.luzGlobal, abre);
    }
    this.malla.uniforms.uJunta.value = Math.max(this.junta, B ? Math.sin(Math.min(1, this.prog * 1.4) * Math.PI) * 0.05 : 0);
    this.malla.subir();
    this.moverRostro(dt);
    const y = B ? mezclar(A.y, B.y, entraSale(this.prog)) : A.y;
    const e = B ? mezclar(A.escala, B.escala, entraSale(this.prog)) : A.escala;
    const ap = this.aplaste;
    this.malla.mesh.position.y = y;
    this.malla.mesh.scale.setScalar(e);
    void ap;
    if (B && this.prog >= 1) {
      this.A = B;
      this.B = null;
      this.prog = 0;
      const id = this.A.id;
      const sig = this.cola;
      this.cola = null;
      if (sig) this.transformar(sig, { duracion: 1.05 });
      else this.alTerminar?.(id);
    }
  }

  /** El lomo de Zip se deshace en piezas (la estela del salto). */
  private deshacer(i: number, p: THREE.Vector3, q: THREE.Quaternion) {
    const z = this.piezas[i];
    if (z.grupo !== 'torso') return;
    const s = (i * 0.618) % 1;
    const atras = z.nombre.startsWith('cubo') ? 1 : sujetar((-0.05 - z.centro[2]) / 0.3) * (z.centro[1] < -0.3 ? 1 : 0.5);
    const k = this.estallido * atras;
    if (k <= 0) return;
    const f = (this.t * (this.calma ? 0 : 0.16) + s) % 1;
    const lejos = z.nombre.startsWith('cubo') ? f : 0.18 + 0.06 * Math.sin(this.t * 1.4 + s * 6);
    p.x += (0.25 + s * 1.5) * lejos * k * 1.1;
    p.y += (Math.sin(s * 40) * 0.5 + 0.28) * lejos * k;
    p.z -= (0.3 + (1 - s) * 0.9) * lejos * k;
    q.multiply(_q.setFromAxisAngle(this.giro[i], (this.t * (this.calma ? 0 : 0.8) + s * 6) * k * lejos * 2.4));
  }

  private moverRostro(dt: number) {
    const { A, B } = this;
    A.rostro(this.pa);
    let abre = 1;
    if (B) {
      B.rostro(this.pb);
      const u = sujetar((this.prog - 0.12) / 0.66);
      const v = entraSale(u);
      for (let k = 0; k < 3; k++) {
        this.pa.p[k].lerp(this.pb.p[k], v);
        this.pa.p[k].z += Math.sin(v * Math.PI) * 0.55;
        this.pa.q[k].slerp(this.pb.q[k], v);
        this.pa.e[k] = mezclar(this.pa.e[k], this.pb.e[k], v);
      }
      abre = this.prog < 0.5 ? 1 - suave(0.04, 0.14, this.prog) : saleRebote(sujetar((this.prog - 0.8) / 0.18), 2);
    }
    // Parpadeo
    if (!this.calma) {
      this.prox -= dt;
      if (this.prox < 0) { this.prox = 2.2 + ((this.t * 7.3) % 3); this.parpadeo = 1; }
    }
    this.parpadeo = Math.max(0, this.parpadeo - dt * 6.5);
    const par = 1 - Math.sin(this.parpadeo * Math.PI) * 0.94;
    const y0 = B ? mezclar(A.y, B.y, entraSale(this.prog)) : A.y, e0 = B ? mezclar(A.escala, B.escala, entraSale(this.prog)) : A.escala;
    const feliz = this.animo === 'feliz' || this.animo === 'dormido' ? 1 : 0;
    this.animoS = seguir(this.animoS, feliz || this.animo === 'guino' ? 1 : 0, 14, dt);
    this.rostroG.forEach((r, k) => {
      r.g.position.copy(this.pa.p[k]).multiplyScalar(e0);
      r.g.position.y += y0;
      r.g.quaternion.copy(this.pa.q[k]);
      r.g.scale.setScalar(this.pa.e[k] * e0);
      if (k < 2) {
        const usaArco = this.animo === 'guino' ? k === 1 : true;
        const a = usaArco ? this.animoS : 0;
        const ab = Math.max(0.02, abre * par);
        r.ojo!.scale.set(1, a < 0.5 ? ab * (1 - a * 1.9) : 0.02, 1);
        r.ojo!.visible = a < 0.5;
        r.arco!.visible = a >= 0.5;
        r.arco!.scale.set(1, (a - 0.5) * 2 * abre * (this.animo === 'dormido' ? -1 : 1), 1);
        r.pupila!.position.set(this.miradaS.x * 0.032, this.miradaS.y * 0.02, 0);
      } else r.g.scale.multiplyScalar(Math.max(0.02, abre));
    });
  }

  /** Centro aproximado y radio, para seleccionar a Zip con el cursor. */
  get centro() { return this.pos; }
}

const P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), DA = new THREE.Vector3(), DB = new THREE.Vector3(), ARC = new THREE.Vector3(), ESC = new THREE.Vector3();
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), MAT = new THREE.Matrix4();
