import * as THREE from 'three';
import type { Volumen } from '../../motor/encuadre';
import { Espacio, type Cuadro, type TomaE, type V3 } from '../../motor/espacio';
import { PASO, type Patron } from '../../motor/suelo';
import { entraSale, mezclar, seguir, suave, sujetar } from '../../motor/util';
import { Barras, ND, Vuelo } from './barras';
import { Escalera } from './escalera';
import { estado } from './estado';
import { enPiso, PISOS } from './guion';
import { cortoDia, jornadas, PRODUCTOS } from './logica';
import { CALLE, LOCAL, Patio, PILA, TECHO, ZONA } from './patio';
import { L, Pisos, W } from './pisos';

/** Vista isométrica: la misma dirección en todo el espacio, muy lejos y con lente larga. Solo el cierre se anima a girarla. */
const LEJOS = 52, K = LEJOS / Math.sqrt(3), FOV = 10, G45 = Math.PI / 4;
const iso = (x: number, y: number, z: number): V3 => [x + K, y + K, z + K];
/** Primera columna y primera fila del teclado en la entrada: ahí termina el tablero y se levanta el título. */
const BORDE = { ancho: [-10, -10], alto: [-8, -18] };
const SEMANA_DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
/** Puntos que la página puede seguir con un rótulo. */
export type Punto = 'barra' | 'zip' | 'piso0' | 'piso1' | 'piso2' | 'piso3' | 'papel0' | 'papel1' | 'papel2' | 'pedido' | 'pila' | 'camion' | 'falta';

export default class Sistemas extends Espacio {
  private barras = new Barras();
  private vuelo = new Vuelo();
  private pisos = new Pisos();
  private patio = new Patio();
  private escalera = new Escalera(LEJOS);
  private modo: 'semana' | 'demo' | '' = '';
  private pulso = 0;
  private noche = 0;
  private torre = 0;
  private patioV = 0;
  private bloque = 0;
  private giro = 0;
  private lugarZip = new THREE.Vector3();
  private columnas = ND;

  async iniciar() {
    await this.patio.iniciar();
    this.grupo.add(this.barras.grupo, this.vuelo.inst.mesh, this.pisos.grupo, this.patio.grupo, this.escalera.grupo);
  }
  entrar() {
    this.m.suelo.ponerPatron(this.patron);
    this.m.suelo.uniforms.uCanto.value = 0.06;
    this.modo = ''; this.barras.ver = 0; this.vuelo.vaciar(); this.noche = 0; this.giro = 0;
  }
  salir() { this.barras.senal = null; }
  alMedir() { this.modo = ''; }

  /** El teclado abre hueco a lo que nace de él y se enciende por la fila y el día que se leen. */
  private patron: Patron = (cx, cz) => {
    if (this.barras.ver > 0.02) {
      const { nd } = this.barras;
      if (this.barras.hueco(cx, cz)) return [-1.3, 0];
      const l = this.barras.cruz(cx, cz);
      if (l) return [0.03, l];
    }
    if (this.bloque > 0.02 && Math.abs(cx * PASO) < W + 0.2 && Math.abs(cz * PASO) < L + 0.2) return [-1.2 * this.bloque, 0];
    if (this.patioV > 0.35) { const p = this.patio.patron(cx); if (p) return p; }
    if (this.torre) {
      const d = Math.max(Math.abs(cx * PASO - this.escalera.cima.x), Math.abs(cz * PASO - this.escalera.cima.z));
      return d < 1.1 ? [-1.2, 0] : [Math.max(0, 1 - (d - 1.1) / 3) * 0.5, d < 1.9 ? 0.8 : 0];
    }
    return [0, 0];
  };

  /* ------------------------------------------------ Lo que pide la página */
  /** Sale una caja de una barra y Zip la registra. */
  sale(p: number, d: number, n = 1) {
    this.barras.punta(p, d, A);
    for (let i = 0; i < Math.min(n, 6); i++) this.vuelo.lanzar(B.copy(A).setY(A.y + 0.15), this.lugarZip, { dura: 0.75, alto: 1.5, tarda: i * 0.09, fin: 0.1, llega: () => this.registra() });
  }
  /** Vuelve a la barra lo que se anuló. */
  vuelve(p: number, d: number, n = 1) {
    this.barras.punta(p, d, A);
    for (let i = 0; i < Math.min(n, 6); i++) this.vuelo.lanzar(this.lugarZip, A, { dura: 0.7, alto: 1.4, tarda: i * 0.08, fin: 0.6 });
    this.registra();
  }
  /** Llega una compra: las cajas caen del cielo sobre su barra. */
  repone(p: number, d: number, n: number, tarda = 0) {
    this.barras.punta(p, d, A);
    for (let i = 0; i < Math.min(n, 7); i++) this.vuelo.lanzar([A.x, A.y + 7, A.z], [A.x, A.y + 0.2, A.z], { dura: 0.6, alto: 0, tarda: tarda + i * 0.09, llega: i ? undefined : () => this.m.suelo.golpe(this.barras.x(d), this.barras.z(p), 0.5) });
  }
  private registra() { this.pulso = 1; if (!this.m.calma) this.m.suelo.golpe(this.m.zip.grupo.position.x, this.m.zip.grupo.position.z, 0.28); }
  /** Pasa un día: el teclado entero se voltea a grafito y amanece otra vez. */
  anochece() { this.noche = 0.95; }
  /** Dónde está en pantalla algo de la escena, en píxeles. null si ahora no se ve. */
  donde(n: Punto): THREE.Vector3 | null {
    const { m } = this;
    if (n === 'barra') { const b = estado.barra; if (!b || this.barras.ver < 0.7) return null; this.barras.punta(b.p, b.d, P); }
    else if (n === 'zip') { P.copy(m.zip.grupo.position); P.y += m.zip.grupo.scale.x * 0.8; }
    else if (n.startsWith('piso')) this.pisos.esquina(+n[4], +n[4] > 1 ? -1 : 1, P);
    else if (n.startsWith('papel')) this.pisos.papel(+n[5], P, m.movil);
    else this.patio.punto(n as 'pedido', P);
    return m.aPantalla(P, P);
  }
  /** Los pisos ya están separados: se pueden rotular. */
  get abierto() { return this.pisos.abierto; }

  alTocar(x: number, y: number) {
    if (this.modo === 'semana' && this.barras.ver > 0.6) {
      const q = this.barras.cual(this.m.rayoEn(x, y).ray);
      if (q) { estado.alTocarBarra?.(q.p, q.d); return true; }
    }
    const p = this.m.puntoEn(x, y);
    if (p && !this.m.tocaZip(x, y)) { this.m.suelo.golpe(p.x, p.z, 0.7); return true; }
    return false;
  }
  alPasar(x: number, y: number) {
    if (this.modo !== 'semana' || this.barras.ver < 0.6) return false;
    estado.barra = this.barras.cual(this.m.rayoEn(x, y).ray);
    return !!estado.barra;
  }
  alArrastrar(dx: number, _dy: number, fase: 0 | 1 | 2) { if (fase === 1) estado.giro = sujetar(estado.giro - dx * 0.006, -1.5, 1.5); else if (fase === 2) estado.giro = 0; }

  actualizar(c: Cuadro) {
    const { m } = this, { dt, movil, calma } = c;
    const P0 = c.tramo('capas'), E = c.tramo('ejemplo'), D = c.tramo('demo'), C = c.tramo('cierre');
    const cierra = C.entra > 0.02, capas = entraSale(suave(0.12, 0.85, P0.entra)), ej = entraSale(suave(0.1, 0.92, E.entra)), demo = entraSale(suave(0.05, 0.85, D.entra)), t = P0.dentro;
    // ---- Tablero: la semana de la entrada y, después, los días de la demo
    const modo = demo > 0.4 && !cierra ? 'demo' : 'semana';
    if (modo !== this.modo) {
      const antes = this.modo; this.modo = modo; this.columnas = movil ? 5 : ND; this.barras.senal = null; estado.barra = null;
      if (antes) this.barras.ver = 0;
      if (modo === 'semana') { this.barras.primera = 0; this.barras.configurar(this.columnas, SEMANA_DIAS, false, 0.21); this.barras.poner(estado.semana); this.barras.asentar(); } else this.ponerDemo(true);
    }
    if (modo === 'semana') { this.barras.poner(estado.semana, (_p, d) => Math.max(0, d - (estado.barra?.d ?? 0)) * 0.07); this.barras.senal = estado.barra; this.barras.alerta = estado.alerta; } else { this.barras.alerta = null; this.barras.senal = null; }
    const quiere = cierra ? 0 : modo === 'semana' ? 1 - suave(0.04, 0.5, P0.entra) : suave(0.55, 0.75, demo);
    this.barras.ver = calma ? quiere : modo === 'semana' && P0.entra > 0 ? Math.min(quiere, this.barras.ver + dt / 1.1) : Math.min(quiere, this.barras.ver + dt / 1.5);
    this.barras.grupo.visible = this.barras.ver > 0.01;
    if (this.barras.grupo.visible) this.barras.actualizar(dt, c.t, calma);
    this.vuelo.actualizar(dt, calma);
    // ---- Pisos, patio y escalera: cada uno solo existe mientras toca
    this.bloque = capas > 0.5 && ej < 0.9 && !cierra ? suave(0.02, 0.1, t) * (1 - suave(0.7, 0.9, ej)) : 0;
    this.pisos.grupo.visible = P0.entra > 0.06 && ej < 0.9 && !cierra;
    if (this.pisos.grupo.visible) this.pisos.actualizar(c, t, P0.entra, ej);
    this.patioV = cierra ? 0 : calma ? +(ej > 0.5) * +(demo < 0.4) : sujetar((ej - 0.45) / 0.5) * (1 - suave(0.1, 0.5, demo));
    this.patio.grupo.visible = this.patioV > 0.01; this.patio.ver = this.patioV;
    if (this.patio.grupo.visible) this.patio.actualizar(c, estado.pedido, estado.sistema);
    this.torre = cierra ? 1 : 0; this.escalera.grupo.visible = cierra;
    if (cierra) this.escalera.actualizar(dt, calma, estado.boton);

    // ---- Luz: grafito, plano morado, patio de noche, día para la demo y otra vez grafito
    this.noche = Math.max(0, this.noche - dt);
    m.ambiente(cierra ? 0 : demo > 0.35 ? (this.noche > 0 && !calma ? 0 : 0.72) : ej > 0.4 ? 0 : capas > 0.3 ? 0.4 : 0, this.noche > 0 || cierra ? 7 : 3.2);

    // ---- Zip, el tablero
    this.pulso = Math.max(0, this.pulso - dt * 1.8);
    const mandos = m.zip.extra as Record<string, number | undefined>; mandos.pulso = this.pulso > 0 ? Math.sin(this.pulso * Math.PI) : undefined;
    const b = this.barras, zx = movil ? 0.5 : b.x(4) + 0.4, zz = b.z(0) - (movil ? 3.2 : 2.5), eZ = movil ? 1.05 : 1.35;
    const f = Math.floor((t - PISOS[0]) / ((PISOS[1] - PISOS[0]) / 4));
    if (f === 0) { const q = enPiso(t, 0); if (q > 0.3 && q < 0.8) mandos.pulso = Math.sin(((q - 0.3) / 0.5) * Math.PI); }
    if (cierra) { const z = this.escalera.cima; m.actor({ forma: 'gato', x: z.x, z: z.z, y: z.y, escala: 0.95, giro: G45 - 0.1, rapidez: 99, animo: estado.boton ? 'feliz' : 'normal', sombra: [0.1, 0] }); }
    else if (demo > 0.45) m.actor({ forma: 'sistemas', x: zx, z: zz, escala: eZ, giro: G45 - 0.35, rapidez: 7 });
    else if (ej > 0.5) m.actor({ forma: estado.sistema ? 'sistemas' : 'gato', x: LOCAL.x, z: LOCAL.z, y: TECHO, escala: 1.2, giro: G45 - 0.2, rapidez: 6, sombra: [0.1, 0], animo: estado.sistema ? 'normal' : 'dormido' });
    else if (capas > 0.35) m.actor({ forma: 'sistemas', x: -0.62, z: -0.42, y: this.pisos.cima, escala: mezclar(1.25, 0.92, this.pisos.abierto), giro: G45 - 0.2, rapidez: calma ? 99 : 16, sombra: [1.6, 0.5 * (1 - this.pisos.abierto)] });
    else m.actor({ forma: 'sistemas', x: zx, z: zz, escala: eZ, giro: G45 - 0.35 });
    this.lugarZip.copy(m.zip.grupo.position); this.lugarZip.y += 0.3;

    // ---- Cámara
    if (cierra) {
      const llega = 1 - entraSale(suave(0.12, 0.96, C.entra)), meta = llega * -0.95 + estado.giro;
      this.giro = calma ? estado.giro : seguir(this.giro, meta, estado.giro ? 12 : 7, dt);
      const e = this.escalera, { x, y, z } = e.centro, v: Volumen = [x - 2.7, x + 2.7, y - 2.4, y + 2.6, z - 2.7, z + 2.7];
      m.corrida = Math.min(0, C.y);
      m.camara({ pos: e.vista(this.giro, this.giro * -0.16), mira: [x, y, z], fov: FOV, hueco: 'cierre', volumen: v, como: { max: 1.35, ax: 0.5, ay: 0.5 }, niebla: [LEJOS + 4, LEJOS + 14], paralaje: [0, 0] });
      m.anclar(x, z);
      return;
    }
    m.corrida = demo > 0.5 ? Math.max(0, D.y) : 0;
    const zipV = (x: number, z: number, e: number, y = 0): Volumen => { const q = m.volumenDe('sistemas', x, z, e); return [x - 0.78 * e, x + 0.78 * e, y, y + q[3], z - 0.78 * e, z + 0.78 * e]; };
    const base = { fov: FOV, niebla: [LEJOS - 1, LEJOS + 15] as [number, number], paralaje: [0.5, 0.3] as [number, number] };
    const y3 = this.pisos.y[3], y0 = this.pisos.cima, alt = Math.max(2.2, y0 + 1.7), junto = 1 - this.pisos.abierto;
    // En vertical la cámara baja con la venta, piso por piso.
    const fijo = sujetar((t - PISOS[0]) / (PISOS[1] - PISOS[0])) * 4, cual = Math.min(3, Math.floor(fijo)), va = entraSale(sujetar((fijo - cual - 0.72) / 0.28)), yF = mezclar(this.pisos.y[cual], this.pisos.y[Math.min(3, cual + 1)], va), ve = movil ? this.pisos.abierto * (1 - suave(0.95, 1, t)) : 0;
    const vPisos: Volumen = [-W, W, mezclar(y3 - 0.3, yF - 0.5, ve), mezclar(alt, yF + 1.9, ve), -L, L];
    const { x: mx, z: mz } = this.muro, muroV: Volumen = [mx, mx, 0, this.altoTitulo, mz + 0.35, mz + 0.35 + this.largo];
    const tomas: TomaE[] = [
      { ...base, pos: iso(0.9, 0.9, 0.2), mira: [0.9, 0.9, 0.2], hueco: 'entrada', volumen: [...b.volumen, zipV(zx, zz, eZ), muroV], como: { max: 1.6, ax: 0.5, ay: 0.5 } },
      { ...base, k: capas, pos: iso(0, 3, 0), mira: [0, 3, 0], hueco: 'capas', volumen: junto > 0.5 ? [-W - 1, W + 1, 0, 4.4, -L - 1, L + 1] : vPisos, como: { max: 1.5, ax: 0.5, ay: movil ? 0.5 : 0.62 }, niebla: [LEJOS + 0.5, LEJOS + 9], paralaje: [0.9, 0.5] },
      { ...base, k: ej, pos: iso(0, 1, 0), mira: [0, 1, 0], hueco: 'ejemplo', volumen: [[LOCAL.x - 1.9, LOCAL.x + 1.9, 0, 2.6, LOCAL.z - 1.9, LOCAL.z + 1.9], zipV(LOCAL.x, LOCAL.z, 1.2, TECHO), [ZONA.x - 1.3, ZONA.x + 1.3, 0, 1.3, ZONA.z - 0.9, ZONA.z + 0.9], [PILA.x - 1.2, CALLE + 0.6, 0, 1.1, PILA.z - 0.9, 0.7]], como: { max: 1.5, ax: 0.5, ay: 0.55 }, niebla: [LEJOS + 1, LEJOS + 15] },
      { ...base, k: demo, pos: iso(0.9, 0.9, 0.2), mira: [0.9, 0.9, 0.2], hueco: 'demo', volumen: [...b.volumen, zipV(zx, zz, eZ)], como: { max: 1.4, ax: 0.5, ay: 0.5 } },
    ];
    m.camara(...tomas);
    // En la entrada el teclado es un tablero con cantos a la vista; al bajar se centra de nuevo.
    m.anclar(this.muro.ax * (1 - capas), this.muro.az * (1 - capas));
  }
  /** El canto donde se para el título, y el centro que deja ahí el borde del teclado. */
  get muro() { const { cols, filas } = this.m.suelo, [bx, bz] = this.m.movil ? BORDE.alto : BORDE.ancho; return { x: (bx - 0.5) * PASO, z: (bz - 0.5) * PASO, ax: (bx + (cols - 1) / 2) * PASO, az: (bz + (filas - 1) / 2) * PASO }; }
  /**
   * Matriz CSS que para un texto sobre el canto izquierdo del tablero, como letras de pie en un plano.
   * ancho y alto: los del texto en píxeles.
   */
  letrero(ancho: number, alto: number, out: number[]) {
    const { m } = this, { x, z } = this.muro, largo = this.largo, e = largo / ancho, z0 = z + 0.35 + largo;
    this.altoTitulo = alto * e;
    m.aPantalla(P.set(x, alto * e, z0), A); m.aPantalla(P.set(x, alto * e, z0 - largo), B); m.aPantalla(P.set(x, 0, z0), P);
    out[0] = (B.x - A.x) / ancho; out[1] = (B.y - A.y) / ancho; out[2] = (P.x - A.x) / alto; out[3] = (P.y - A.y) / alto; out[4] = A.x; out[5] = A.y;
    return out;
  }
  /** Lo que mide el título en el mundo. En vertical va en dos renglones. */
  private get largo() { return this.m.movil ? 11.6 : 15; }
  private altoTitulo = 1.4;

  /** Los últimos días de la demo, con hoy en la última columna. */
  ponerDemo(yaEsta = false) {
    if (this.modo !== 'demo') return;
    const d = estado.demo, nd = this.columnas; this.barras.primera = Math.max(0, nd - d.dia);
    const desde = d.dia - nd, dias = Array.from({ length: nd }, (_, i) => (desde + 1 + i > 0 ? (desde + 1 + i === d.dia ? 'Hoy' : cortoDia(desde + 1 + i)) : ''));
    this.barras.configurar(nd, dias, true, 0.155);
    this.barras.poner(PRODUCTOS.map((p) => { const J = jornadas(d, p.id); return dias.map((_, i) => J[desde + i]?.cierra ?? 0); }), yaEsta ? undefined : (_p, k) => (nd - 1 - k) * 0.03);
    if (yaEsta) this.barras.asentar();
  }
  /** Columna de hoy en el tablero de la demo. */
  get hoy() { return this.columnas - 1; }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();
