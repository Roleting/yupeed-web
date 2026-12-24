import * as THREE from 'three';
import { crearEntorno } from './estudio';
import { Suelo, PASO, type Patron } from './suelo';
import { Tarjetas } from './tarjetas';
import { Zip } from './zip';
import { D, ESC_BRAZO, Linea } from './linea';
import { Encuadre, lente, mezclaLente, type Caja, type Volumen } from './encuadre';
import { SIN_TRAMO, type Actor, type ClaseEspacio, type Cuadro, type Espacio, type TomaE, type Tramo } from './espacio';
import { HERRAMIENTAS } from './herramientas';
import { SOLUCIONES } from '../contenido/soluciones';
import { vertical } from '../app/pantalla';
import { entraSale, mezclar, seguir, suave, sujetar } from './util';

/** 'inicio', 'automatizaciones', 'cotizar' o el nombre de un espacio de src/espacios/registro.ts. */
export type Vista = string;
const PROPIAS = ['inicio', 'automatizaciones', 'cotizar'];
/** Momentos con cámara propia. */
type Toma = 'menu' | 'entrada' | 'linea' | 'negocio' | 'demo' | 'fin' | 'cotizar';
export type Hueco = string;
export const FUENTE = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const GRAFITO = new THREE.Color('#151318'), BLANCO = new THREE.Color('#F7F5FC'), LAVANDA = new THREE.Color('#BFA4FA'), MORADO = new THREE.Color('#4a3a78');
/** Del grafito al blanco pasando por la lavanda de la marca, nunca por gris. */
function mezclaFondo(o: THREE.Color, k: number) {
  if (k < 0.4) o.copy(GRAFITO).lerp(MORADO, k / 0.4);
  else if (k < 0.72) o.copy(MORADO).lerp(LAVANDA, (k - 0.4) / 0.32);
  else o.copy(LAVANDA).lerp(BLANCO, (k - 0.72) / 0.28);
}

/** Relieve del teclado para cada solución: el fondo también se transforma. */
export const PATRONES: Record<string, Patron> = {
  gato: (x, z, t) => {
    const d = Math.hypot(x, z);
    return [Math.sin(d * 0.55 - t * 1.1) * 0.05 * Math.min(1, d / 4), 0];
  },
  // Bloques de una página: cabecera, columnas y tarjetas
  web: (x, z) => {
    if (z > -2) return [0, 0];
    const f = -z - 3, c = Math.floor((x + 40) / 4), h = ((c * 7 + Math.floor(f / 3) * 5) % 5) / 5;
    const linea = f % 3 === 2 ? 0 : 1;
    return [linea * (0.25 + h * 1.1) * suave(0, 3, f), h > 0.75 && linea ? 0.9 : 0];
  },
  // Estantes en gradas con productos
  comercio: (x, z, t) => {
    if (z > -2) return [0, 0];
    const f = Math.floor((-z - 2) / 2);
    const prod = (-z) % 2 === 0 && (x + f * 3) % 4 === 0;
    return [f * 0.42 + (prod ? 0.32 + Math.max(0, Math.sin(t * 2 + x)) * 0.12 : 0), prod ? 1 : 0];
  },
  // Barras que suben por columnas
  sistemas: (x, z, t) => {
    if (z > -3) return [0, 0];
    const c = Math.floor((x + 60) / 2), a = 0.5 + 0.5 * Math.sin(c * 1.7 + t * 0.6);
    const fila = (x + 60) % 2 === 0 || true;
    return [fila && z < -5 && z > -9 ? 0.2 + a * 1.25 : 0, a > 0.72 && z < -5 && z > -9 ? 1 : 0];
  },
  // Un circuito que recorre el suelo; la luz avanza por él
  automatizaciones: (x, z, t) => {
    const s = circuito(x, z);
    if (s < 0) return [0, 0];
    const p = ((s - t * 7) % 26 + 26) % 26;
    return [-0.1, p < 5 ? 1 - p / 5 : 0.1];
  },
  // Pensamiento: anillos que nacen en varios puntos
  ia: (x, z, t) => {
    const a = Math.sin(Math.hypot(x - 6, z + 6) * 0.9 - t * 2.4), b = Math.sin(Math.hypot(x + 7, z + 3) * 0.9 - t * 2.1);
    const v = (a + b) * 0.5;
    return [v * 0.3 * suave(1, 5, Math.hypot(x, z)), suave(0.7, 1, v)];
  },
  // Teclado numérico: pulsaciones sueltas
  comercial: (x, z, t) => {
    const k = Math.floor(t * 5), n = (x * 73 + z * 37 + k * 11) % 41;
    return [n === 0 ? -0.12 : 0.02, n === 0 ? 1 : 0];
  },
  // Dos mitades que se separan y vuelven a encajar
  integraciones: (x, z, t) => {
    const u = suave(-0.4, 0.4, Math.sin(t * 1.1)), borde = Math.round(Math.sin(z * 1.3) * 1.5);
    const izq = x < borde;
    const cerca = Math.abs(x - borde) < 1.5;
    return [(izq ? 0.5 : -0.05) * u * suave(2, 4, Math.abs(z) + Math.abs(x)), cerca && z < 0 ? 0.85 : 0];
  },
  // Bloques que cambian de escala
  medida: (x, z, t) => {
    const a = Math.max(Math.abs(x), Math.abs(z)), g = Math.floor(a / 2);
    return [Math.max(0, g - 1) * 0.24 * (0.6 + 0.4 * Math.sin(t * 0.9 + g)), (Math.round(x) + Math.round(z)) % 5 === 0 && g > 2 ? 0.7 : 0];
  },
};
/** Longitud recorrida del circuito en una celda, o -1 si la celda no pertenece a él. */
function circuito(x: number, z: number): number {
  if (z === -4 && x >= -14 && x <= -3) return x + 14;
  if (x === -3 && z >= -4 && z <= 1) return 11 + (z + 4);
  if (z === 1 && x >= -3 && x <= 4) return 16 + (x + 3);
  if (x === 4 && z >= -6 && z <= 1) return 23 + (1 - z);
  if (z === -6 && x >= 4 && x <= 15) return 30 + (x - 4);
  return -1;
}

export interface Entrada { x: number; y: number; dentro: boolean; tactil: boolean }

export class Mundo {
  readonly r: THREE.WebGLRenderer;
  readonly escena = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(32, 1, 0.1, 70);
  zip!: Zip;
  suelo!: Suelo;
  tarjetas!: Tarjetas;
  linea = new Linea();
  vista: Vista = 'inicio';
  /** Avance dentro del apartado: entrada, recorrido (0..4), negocio y demo. */
  tramo = { linea: 0, s: 0, negocio: 0, demo: 0, fin: 0 };
  /** Momento del día en el ejemplo: 0 noche, 1 mediodía. */
  dia = 0;
  /** Objetivo del brazo durante la demo, en píxeles de pantalla. */
  apuntaA: { x: number; y: number } | null = null;
  /** Mientras la demo corre, Zip mira el paso que se ejecuta y no el cursor. */
  atiende = false;
  private chasquido = 0;
  /** 0 a 1: Zip entra de un salto cuando el 3D termina de cargar. */
  aparece = 1;
  /** Respuestas dadas en el cotizador: cada una levanta una tecla frente a Zip. */
  respuestas = 0;
  /** Huecos libres que mide la página para cada momento. */
  huecos: Partial<Record<Hueco, Caja>> = {};
  readonly encuadre = new Encuadre();
  private lenteS = lente(); private lenteM = lente(); private lenteT = lente();
  private gesto = 0;
  /** Forma que el menú normal asoma mientras se recorre. */
  vistazo: string | null = null;
  private pedida = 'gato';
  private alInstante = false;
  private gestoTipo: 'nada' | 'asiente' | 'saluda' | 'salta' | 'duda' = 'nada';
  private entraVista = 1;
  /** Desplazamiento de la escena junto con la página, en píxeles. */
  corrida = 0;
  private luzV = 0;
  vw = 1; vh = 1;
  movil = false;
  calma = false;
  /** Avance de la portada (0) al teclado (1). */
  p = 0;
  private pS = 0;
  entrada: Entrada = { x: 0, y: 0, dentro: false, tactil: false };
  private ptr = new THREE.Vector2();
  rects: { x: number; y: number; w: number; h: number }[] = [];
  readonly fondo = new THREE.Color().copy(GRAFITO);
  private base!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private clave = new THREE.DirectionalLight('#ffffff', 1.5);
  private cielo = new THREE.HemisphereLight('#ffffff', '#cfc4ea', 0);
  private contraI = new THREE.DirectionalLight('#9f7bff', 3.2);
  private contraD = new THREE.DirectionalLight('#c6b0ff', 2.6);
  private rayo = new THREE.Raycaster();
  private aplaste = 0; private vAplaste = 0;
  private yaCayo = false;
  verTarjetas = 1;
  luz = 0; // 0 oscuro, 1 claro
  private seleccion = 'gato';
  private camP = new THREE.Vector3(0, 0.3, 9);
  private camM = new THREE.Vector3();
  private camPS = new THREE.Vector3(0, 0.3, 9);
  private camMS = new THREE.Vector3();
  t = 0;
  alColor: ((c: THREE.Color, luz: number) => void) | null = null;
  extra: ((dt: number, m: Mundo) => void) | null = null;

  /* ---- Espacios con escena propia (ver espacio.ts y docs/ESPACIOS.md) */
  private espacios = new Map<string, Espacio>();
  private espacio: Espacio | null = null;
  /** Tramo de la portada con escena propia (distrito, conceptos, equipo...). */
  private sub: string | null = null;
  private salientes: { e: Espacio; t: number }[] = [];
  /** Tramos que mide la página (data-tramo), su desplazamiento y su alto de pantalla, en píxeles. */
  tramosP = new Map<string, { y: number; alto: number }>();
  scroll = 0; private scrollS = 0;
  altoP = 1;
  private tEsp = 0;
  private estrena = false;
  private dt = 0.016;
  private metaLuz = 0; private rapidezLuz = 3.2;
  private yA = 0; private giroA = new THREE.Vector3();
  private fovM = 32; private fovS = 32;
  private arribaM = new THREE.Vector3(0, 1, 0); private arribaS = new THREE.Vector3(0, 1, 0);
  private nieblaM: [number, number] = [9, 20]; private nieblaS: [number, number] = [9, 20];
  /** Punto del mundo que Zip mira. Se borra en cada cuadro: la escena lo repite mientras lo necesite. */
  atencion: THREE.Vector3 | null = null;
  /** Centro del teclado visible. Sin valor sigue a la cámara. */
  private anclaE: [number, number] | null = null;

  constructor(readonly lienzo: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.NeutralToneMapping;
    this.r.toneMappingExposure = 1.04;
    this.r.setClearColor(0x000000, 0);
  }

  async iniciar() {
    this.escena.environment = crearEntorno(this.r);
    this.escena.fog = new THREE.Fog(GRAFITO.clone(), 9, 20);
    this.clave.position.set(-3.5, 7, 6);
    this.contraI.position.set(-7, 2.5, -5);
    this.contraD.position.set(7, 3.5, -5);
    this.escena.add(this.clave, this.cielo, this.contraI, this.contraD);
    this.medir();
    this.crearSuelo();
    this.tarjetas = new Tarjetas(FUENTE, this.r.capabilities.getMaxAnisotropy());
    this.zip = await Zip.cargar();
    // Base bajo las teclas: las juntas se leen oscuras y se pierden en la niebla.
    this.base = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a2338', transparent: true }));
    this.base.position.y = -0.42;
    this.escena.add(this.tarjetas.mesh, this.zip.grupo, this.base);
    this.colocarTarjetas();
    this.suelo.patron = PATRONES.gato;
    await this.linea.iniciar();
    this.escena.add(this.linea.grupo);
  }

  /** Un monitor panorámico pide más teclas a lo ancho. Siempre impar: hay una columna central. */
  private columnas() { return Math.min(47, Math.max(35, Math.ceil((this.vw / this.vh) * 10) * 2 + 1)); }
  /** De pie el teclado es largo; apaisado, ancho. Si el equipo gira, se rehace con el mismo tema y relieve. */
  private crearSuelo() {
    const antes = this.suelo;
    this.suelo = this.movil ? new Suelo(21, 31, 68) : new Suelo(this.columnas(), 25, 150);
    if (this.movil) { this.suelo.cercania = -1.2; this.suelo.relieve = 0.5; }
    this.suelo.limiteZ = this.vista === 'inicio' && !this.sub ? (this.movil ? 1.3 : 1.75) : 99;
    if (antes) {
      this.suelo.patron = antes.patron;
      this.suelo.orden = antes.orden;
      this.suelo.fijarTema(this.vista === 'automatizaciones' || this.enEspacio ? (this.temaActual as 0 | 1) : 0);
      this.escena.remove(antes.mesh);
      antes.mesh.geometry.dispose();
      (antes.mesh.material as THREE.Material).dispose();
      antes.mesh.dispose();
    }
    this.escena.add(this.suelo.mesh);
    this.zonas();
  }

  medir() {
    this.vw = this.lienzo.clientWidth || innerWidth;
    this.vh = this.lienzo.clientHeight || innerHeight;
    const giro = this.movil !== vertical() || (!vertical() && !!this.suelo && this.suelo.cols !== this.columnas());
    this.movil = vertical();
    if (giro && this.suelo) this.crearSuelo();
    this.zonas();
    this.cam.aspect = this.vw / this.vh;
    this.cam.updateProjectionMatrix();
    this.encuadre.medir(this.cam, this.vw, this.vh);
    if (this.tarjetas) this.colocarTarjetas();
    this.espacios.forEach((e) => e.alMedir?.());
  }

  private zonas() {
    if (!this.suelo) return;
    const f = this.huecos.portada;
    const alto = f ? 0.83 - (2 * f.y) / this.vh : 0.12, bajo = f ? 1 - (2 * (f.y + f.h)) / this.vh : -0.62;
    this.suelo.zonaLimpia = this.movil ? [-1.2, alto, 1.2, 1.2] : [-1.1, -0.5, 0.14, 0.62];
    this.suelo.zonaTexto = this.movil ? [-1.2, -1.2, 1.2, bajo] : [-1.1, -0.82, -0.24, 0.62];
  }

  resolucion(dpr: number) {
    this.r.setPixelRatio(dpr);
    this.r.setSize(this.vw, this.vh, false);
  }

  private colocarTarjetas() {
    // x, y (fracción de pantalla), profundidad, tamaño, giro
    // De pie, la altura es relativa a la franja libre entre el titular y el texto.
    const f = this.movil ? this.huecos.portada : undefined;
    if (f) { const medio = f.h / this.vh; this.tarjetas.zona = { cy: 1 - (2 * f.y + f.h) / this.vh, medio, esc: sujetar(medio / 0.435, 0.72, 1.12) }; }
    else this.tarjetas.zona = { cy: this.movil ? -0.145 : 0, medio: this.movil ? 0.435 : 1, esc: 1 };
    this.tarjetas.lugares = this.movil
      ? [[-0.5, 0.56, 11, 0.44, 0.3], [0.56, 0.66, 12, 0.46, -0.3], [-0.74, 0.14, 11.4, 0.42, 0.45], [0.34, -0.78, 8.8, 0.4, -0.2], [-0.5, -0.6, 9.4, 0.4, 0.28], [0.8, 0.36, 13, 0.46, -0.45], [0.02, 0.86, 14, 0.5, 0.06], [0.82, -0.32, 11, 0.42, -0.45]]
      : [[0.13, 0.6, 11.5, 0.72, 0.25], [0.88, 0.5, 9.4, 0.62, -0.42], [0.86, -0.38, 9.0, 0.6, -0.5], [0.52, -0.8, 8.0, 0.62, -0.16], [0.06, -0.7, 11.0, 0.7, 0.2], [-0.5, 0.74, 13.5, 0.76, 0.35], [0.5, 0.72, 13.5, 0.8, -0.15], [-0.72, -0.94, 11.5, 0.66, 0.3]];
  }

  /** Única puerta para cambiar la forma de Zip: así la ficha, el fondo y él nunca se contradicen. */
  private formar(f: string) {
    const v = this.vistazo && this.vista !== 'automatizaciones' ? this.vistazo : f;
    if (v === this.pedida && !this.alInstante) return;
    this.pedida = v;
    this.zip.transformar(v, { directo: this.alInstante || this.calma });
  }

  /** Zip toma la forma de una solución y el teclado la acompaña. */
  elegir(id: string) {
    if (id === this.seleccion) return;
    this.seleccion = id;
    if (this.vista === 'inicio') this.suelo.ponerPatron(PATRONES[id] ?? PATRONES.gato);
    this.tarjetas.activa = SOLUCIONES.findIndex((s) => s.id === id);
    if (!this.calma && this.vista === 'inicio') this.suelo.golpe(0, 0.4, 0.45);
  }
  get elegida() { return this.seleccion; }

  /** Índice de la tarjeta bajo un punto de pantalla. */
  tocaTarjeta(x: number, y: number): number {
    this.rayo.setFromCamera(new THREE.Vector2((x / this.vw) * 2 - 1, 1 - (y / this.vh) * 2), this.cam);
    const h = this.rayo.intersectObject(this.tarjetas.mesh)[0];
    return h?.instanceId ?? -1;
  }

  /** Punto local de Zip bajo el cursor, o null. */
  tocaZip(x: number, y: number): THREE.Vector3 | null {
    this.rayo.setFromCamera(new THREE.Vector2((x / this.vw) * 2 - 1, 1 - (y / this.vh) * 2), this.cam);
    const g = this.zip.grupo;
    INV.copy(g.matrixWorld).invert();
    RAY.copy(this.rayo.ray).applyMatrix4(INV);
    let mejor: THREE.Vector3 | null = null, d0 = 0.24;
    for (const p of this.zip.centro) {
      const d = RAY.distanceToPoint(p);
      const cerca = d - Math.max(0, p.z) * 0.02;
      if (cerca < d0) { d0 = cerca; mejor = p; }
    }
    return mejor ? mejor.clone() : null;
  }

  private sueloBajoCursor(): THREE.Vector3 | null {
    this.rayo.setFromCamera(this.ptr, this.cam);
    const { origin: o, direction: d } = this.rayo.ray;
    if (d.y > -0.02) return null;
    return PUNTO.copy(o).addScaledVector(d, -o.y / d.y);
  }

  private inicio(dt: number) {
    const m = this.movil, p = this.pS;
    const z = this.zip, g = z.grupo;
    // Cámara: de mirar a Zip de frente en el aire, a verlo sobre el teclado.
    const q = entraSale(sujetar((p - 0.08) / 0.8));
    const px = this.ptr.x * (this.entrada.dentro ? 1 : 0.0), py = this.ptr.y * (this.entrada.dentro ? 1 : 0.0);
    this.toma('menu', CA, CB, px, py);
    if (m) {
      this.camP.set(px * 0.2, 0.1, 10.4).lerp(CA, q);
      this.camM.set(0, 0.1, 0).lerp(CB, q);
    } else {
      this.camP.set(px * 0.55, 0.25 + py * 0.3, 9.4).lerp(CA, q);
      this.camM.set(px * 0.12, 0.12, 0).lerp(CB, q);
    }
    // Zip: salto en el aire que termina con el aterrizaje.
    const vuelo = sujetar(p / 0.86);
    const e = entraSale(vuelo);
    // Cada forma mide distinto: se centra y, si hace falta, se ajusta a un tamaño común.
    // En la portada Zip es gato; ya en el teclado, la herramienta elegida.
    if (p > 0.9) this.enTeclado = true; else if (p < 0.72) this.enTeclado = false;
    this.formar(this.enTeclado ? this.seleccion : 'gato');
    const [x0, x1, , y1] = z.medidas(this.pedida), rapido = this.calma ? 999 : 5;
    this.ajuste = seguir(this.ajuste, Math.min(1, ANCHO_FORMA / (x1 - x0), ALTO_FORMA / (y1 + 0.94)), rapido, dt);
    this.centroF = seguir(this.centroF, (x0 + x1) / 2, rapido, dt);
    const f = m ? this.huecos.portada : undefined, medio = f ? f.h / this.vh : 0.435, cy = f ? 1 - (2 * f.y + f.h) / this.vh : -0.145;
    const S0 = m ? 0.92 * sujetar(medio / 0.435, 0.6, 1.16) : 1.52, S1 = (m ? 1.0 : 1.22) * this.ajuste;
    const esc = mezclar(S0, S1, e);
    // La lente deja a Zip en el hueco que la página tiene libre.
    const SM = m ? 1.0 : 1.22, V6: Volumen = [(-ANCHO_FORMA / 2) * SM, (ANCHO_FORMA / 2) * SM, 0, ALTO_FORMA * SM, -0.4, 0.5];
    this.toma('menu', CC, CD);
    this.encuadre.encajar(this.lenteM, V6, this.huecos.menu, CC, CD, m ? { max: 1.3, ax: 0.5, ay: 0.72 } : { ax: 0.5 });
    this.lenteM.z = mezclar(1, this.lenteM.z, q); this.lenteM.x *= q; this.lenteM.y *= q;
    this.suelo.escenario = m ? 99 : this.huecos.menu ? sujetar((this.huecos.menu.w / this.vh) * 2.5, 1, 2.6) : 1.8;
    const flota = (1 - e) * (this.calma ? 0 : 1);
    const hx = m ? 0.05 : 1.95, hy = m ? cy * 2.88 : 0.16;
    this.aparece = this.calma ? 1 : Math.min(1, this.aparece + dt / 1.35);
    const ap = 1 - Math.pow(1 - this.aparece, 3), lej = (1 - ap) * (1 - e);
    g.position.set(mezclar(hx, -this.centroF * S1, e) + lej * 7, mezclar(hy + Math.sin(this.t * 0.9) * 0.09 * flota, 0.94 * S1, e) + Math.sin(vuelo * Math.PI) * 0.9 + Math.sin(ap * Math.PI) * 0.8 * (1 - e) - lej * 1.5, mezclar(0.4, 0, e) - lej * 11);
    this.escena.fog && (this.suelo.escalaLibre = seguir(this.suelo.escalaLibre, this.aparece > 0.25 ? 1 : 0, 3.5, dt));
    g.rotation.set(mezclar(0.02, 0, e), mezclar(m ? -0.46 : -0.6, 0, e) + this.ptr.x * 0.1 * flota, mezclar(0.1, 0, e) + Math.sin(this.t * 0.7) * 0.02 * flota);
    z.salto = seguir(z.salto, 1 - suave(0.55, 0.84, p), 14, dt);
    z.estallido = seguir(z.estallido, (1 - suave(0.12, 0.6, p)), 10, dt);
    // Aterrizaje: onda en el teclado y compresión del cuerpo.
    if (p > 0.85 && !this.yaCayo) {
      this.yaCayo = true;
      if (!this.calma) { this.suelo.golpe(0, 0.2, 1.25); this.vAplaste = 5.2; z.estallar(0.35); }
    } else if (p < 0.7) this.yaCayo = false;
    if (p <= 0.86) { this.vAplaste *= 0.8; this.aplaste *= 0.8; }
    const a = this.aplaste;
    g.scale.set(esc * (1 + a * 0.5), esc * (1 - a), esc * (1 + a * 0.5));
    if (p > 0.86) {
      const [grx, grz] = this.aplicarGesto(dt, S1);
      g.rotation.x += grx; g.rotation.z += grz;
    }
    // Suelo
    this.suelo.orden = suave(0.12, 0.98, p) * 1;
    this.base.material.opacity = suave(0.72, 0.96, p);
    this.base.visible = p > 0.72;
    this.tarjetas.brillo.value = mezclar(0.34, 0.06, this.luz);
    this.suelo.centroCaida.set(0, 0);
    this.suelo.ancla.set(0, m ? -1.6 : -2.6);
    this.suelo.uniforms.uSombra.value.set(g.position.x, g.position.z + 0.1, mezclar(2.6, 1.5, e), suave(0.5, 0.95, p) * 0.8);
    this.suelo.uniforms.uFoco.value.w = 0;
    this.base.position.x = 0;
    const toque = p > 0.8 && this.entrada.dentro ? this.sueloBajoCursor() : null;
    if (toque) this.suelo.cursor.lerp(toque, 1 - Math.exp(-14 * dt));
    else this.suelo.cursor.set(0, 0, 99);
    if (p < 0.6 && this.entrada.dentro) {
      this.rayo.setFromCamera(this.ptr, this.cam);
      const { origin: o, direction: d } = this.rayo.ray;
      this.suelo.soplo.copy(o).addScaledVector(d, (-1.5 - o.z) / d.z);
    } else this.suelo.soplo.z = -99;
    // Ambiente: el blanco llega con las teclas, no con un fundido previo.
    this.luz = suave(0.42, 0.86, p);
  }

  /** ¿La pantalla la maneja una escena de src/espacios? */
  get enEspacio() { return this.sub !== null || !PROPIAS.includes(this.vista); }
  private get tema(): 0 | 1 {
    if (this.vista === 'automatizaciones' || this.enEspacio) return this.temaActual as 0 | 1;
    return this.pS > 0.5 || this.vista === 'cotizar' ? 0 : 1;
  }
  /** El mundo se vuelve a centrar en teclas enteras: cada cambio empieza siempre junto a Zip. */
  private recentrar() {
    const dx = Math.round(this.camMS.x / PASO) * PASO, dz = this.enEspacio ? Math.round((this.camMS.z + 0.4) / PASO) * PASO : 0;
    if (!dx && !dz) return;
    for (const v of [this.camPS, this.camMS, this.camP, this.camM, this.zip.grupo.position]) { v.x -= dx; v.z -= dz; }
    this.suelo.ancla.x -= dx; this.suelo.ancla.y -= dz;
    for (const g of [this.espacio?.grupo, ...this.salientes.map((s) => s.e.grupo)]) if (g) { g.position.x -= dx; g.position.z -= dz; }
  }

  /** Cambia de espacio: las teclas se voltean en círculo desde Zip y la cámara entra. luz: ambiente con el que recibe un espacio propio. */
  irA(v: Vista, directo = false, luz = 0) {
    if (v === this.vista && !directo && !this.sub) return;
    // La misma escena puede seguir de la portada a su propia vista (el distrito): entonces nada se mueve de sitio.
    if (!this.espacio || this.espacios.get(v) !== this.espacio) this.recentrar();
    this.enCierre = false;
    this.temaVisto = this.tema;
    this.vista = v;
    this.sub = null;
    const propio = !PROPIAS.includes(v), oscuro = v === 'automatizaciones' || (propio && luz <= 0.5);
    this.suelo.limiteZ = v === 'inicio' ? (this.movil ? 1.3 : 1.75) : 99;
    this.empezar(oscuro ? 1 : 0, directo);
    this.linea.grupo.visible = v === 'automatizaciones';
    // Las estaciones empiezan guardadas bajo el teclado.
    if (v === 'automatizaciones') { this.linea.empieza = 0; this.linea.colgado = 0; this.linea.asentar(0); }
    this.vistazo = null;
    if (v === 'automatizaciones') {
      this.suelo.orden = 1;
      this.elegir('automatizaciones');
      Object.assign(this.tramo, { linea: 0, s: 0, negocio: 0, demo: 0, fin: 0 });
      this.formar('automatizaciones');
      this.suelo.ponerPatron(this.linea.patron);
      this.zip.salto = this.zip.estallido = 0;
    } else if (v === 'inicio') this.suelo.ponerPatron(PATRONES[this.seleccion] ?? PATRONES.gato);
    else if (v === 'cotizar') {
      this.suelo.orden = 1;
      this.formar('gato');
      this.suelo.ponerPatron(this.patronCotiza);
      this.zip.salto = this.zip.estallido = 0;
    } else {
      this.metaLuz = luz;
      this.suelo.orden = 1;
      if (HERRAMIENTAS[v]) { this.elegir(v); this.formar(v); }
      this.suelo.ponerPatron(PATRONES[v] ?? PATRONES.gato);
      this.zip.salto = this.zip.estallido = 0;
    }
    this.abrir(propio ? v : null, directo);
  }

  /** Un tramo de la portada pasa a tener escena propia (o vuelve al teclado del menú con null). */
  ponerSub(s: string | null, luz = 0, directo = false) {
    if (s === this.sub || this.vista !== 'inicio') return;
    if (!this.espacio || !s || this.espacios.get(s) !== this.espacio) this.recentrar();
    this.temaVisto = this.tema;
    this.sub = s;
    this.suelo.limiteZ = s ? 99 : this.movil ? 1.3 : 1.75;
    this.suelo.orden = 1;
    this.empezar(s && luz <= 0.5 ? 1 : 0, directo);
    this.metaLuz = luz;
    if (!s) { this.suelo.ponerPatron(PATRONES[this.seleccion] ?? PATRONES.gato); this.zip.salto = this.zip.estallido = 0; }
    this.abrir(s, directo);
  }
  get subActual() { return this.sub; }

  /** Lo común a todo cambio de escena: ola de teclas desde Zip, cámara que acelera poco a poco y todo lo demás en cero. */
  private empezar(tema: 0 | 1, directo: boolean) {
    this.entraVista = directo || this.calma ? 1 : 0;
    this.luzV = this.luz;
    this.temaActual = tema;
    this.base.position.x = this.base.position.z = 0;
    if (directo || this.calma) this.suelo.fijarTema(tema);
    else if (tema !== this.suelo.meta) this.suelo.voltear(tema, this.zip.grupo.position.x, this.zip.grupo.position.z, 10.5);
    this.alInstante = directo;
    this.zip.objetivo = null;
    this.zip.carga = 0;
    this.zip.extra = {};
    for (const p of Object.values(this.zip.partes)) p.set(0, 0, 0);
    // La imagen no salta al cambiar de escena: lo que estaba corrida pasa a la lente, que se acomoda sola.
    this.lenteS.y += this.corrida;
    this.corrida = 0;
    this.estrena = true;
    this.suelo.escenario = 99;
    this.suelo.uniforms.uCanto.value = 1;
    this.escG = this.zip.grupo.scale.x;
    this.yA = 0;
    this.giroA.set(this.zip.grupo.rotation.x, this.zip.grupo.rotation.y, this.zip.grupo.rotation.z);
    this.scrollS = this.scroll;
    this.anclaE = null;
  }

  /** Guarda la escena de un espacio. Si ya se está en él, entra. */
  async preparar(clave: string, Clase: ClaseEspacio) {
    if (this.espacios.has(clave)) return;
    const e = new Clase(this);
    await e.iniciar();
    this.espacios.set(clave, e);
    this.escena.add(e.grupo);
    // Compila los materiales con la escena apagada (three recorre también lo invisible): la entrada no salta cuadros.
    e.grupo.visible = false;
    try { await this.r.compileAsync(e.grupo, this.cam, this.escena); } catch { /* se compilará al dibujar */ }
    // Si alguien entró mientras compilaba, la escena ya está abierta: no se apaga ni se reinicia.
    if (this.espacio !== e && (this.sub ?? this.vista) === clave) this.abrir(clave, false);
  }
  tiene(clave: string) { return this.espacios.has(clave); }
  /** Escena abierta ahora. */
  get actual() { return this.espacio; }
  escenaDe(clave: string) { return this.espacios.get(clave) ?? null; }

  private abrir(clave: string | null, directo: boolean) {
    const n = clave ? this.espacios.get(clave) ?? null : null;
    if (n && n === this.espacio) { this.tEsp = 0; n.entrar(); return; }
    if (this.espacio) {
      this.espacio.salir();
      if (directo || this.calma) this.espacio.grupo.visible = false; else this.salientes.push({ e: this.espacio, t: 0 });
    }
    this.espacio = n;
    if (!n) return;
    this.salientes = this.salientes.filter((s) => s.e !== n);
    n.grupo.position.set(0, 0, 0);
    n.grupo.visible = true;
    this.tEsp = 0;
    n.entrar();
  }

  /* ------------------------------------------------ Mandos para las escenas */
  /** Avance de un tramo de la página. */
  tramoDe(nombre: string): Tramo {
    const t = this.tramosP.get(nombre);
    if (!t) return SIN_TRAMO;
    const y = this.scrollS, vh = this.altoP;
    return { entra: sujetar((y + vh - t.y) / vh), dentro: sujetar((y - t.y) / Math.max(1, t.alto - vh)), sale: sujetar((y + vh - t.y - t.alto) / vh), fuera: Math.max(0, this.scroll + vh - t.y - t.alto), y: this.scroll - t.y };
  }
  /** Coloca a Zip. Se llama en cada cuadro con el lugar al que debe ir; llega solo, sin saltos. */
  actor(a: Actor) {
    const dt = this.dt, z = this.zip, g = z.grupo, r = a.rapidez ?? 6;
    this.formar(a.forma);
    const k = this.calma || r >= 99 ? 1 : 1 - Math.exp(-r * mezclar(0.4, 1, this.entraVista) * dt);
    this.escG += (a.escala - this.escG) * k;
    const [rx, rz] = this.aplicarGesto(dt, this.escG);
    if (this.gesto === 0 && a.animo) z.animo = a.animo;
    this.yA += ((a.y ?? 0) - this.yA) * k;
    g.position.x += (a.x - g.position.x) * k;
    g.position.z += (a.z - g.position.z) * k;
    g.position.y += this.yA;
    const G = this.giroA;
    G.x += ((a.giroX ?? 0) - G.x) * k; G.y += ((a.giro ?? 0) - G.y) * k; G.z += ((a.giroZ ?? 0) - G.z) * k;
    g.rotation.set(G.x + rx, G.y, G.z + rz);
    z.objetivo = a.objetivo ?? null;
    const [rs, fs] = a.sombra ?? [1.2 * this.escG + 0.1, 0.8];
    this.suelo.uniforms.uSombra.value.set(g.position.x, g.position.z + 0.05, Math.max(0.01, rs), fs * sujetar(1 - this.yA / 3));
  }
  /** Coloca la cámara. La primera toma manda y cada una de las siguientes se mezcla encima según su k. */
  camara(...tomas: TomaE[]) {
    const px = this.entrada.dentro ? this.ptr.x : 0, py = this.entrada.dentro ? this.ptr.y : 0, Q = this.encuadre;
    const fm = this.movil ? 5 : 0, n0 = mezclar(8.5, 9.5, this.luz) + fm, n1 = mezclar(19, 21, this.luz) + fm;
    tomas.forEach((t, i) => {
      const k = i ? sujetar(t.k ?? 1) : 1;
      if (k <= 0) return;
      const fov = t.fov ?? 32, [ax, ay] = t.paralaje ?? [0.35, 0.18], [a, b] = t.niebla ?? [n0, n1];
      CC.set(...t.pos); CD.set(...t.mira); ARR.set(...(t.arriba ?? [0, 1, 0]));
      Q.lente(fov, ARR);
      const L = t.volumen ? Q.encajar(this.lenteT, t.volumen, t.hueco ? this.huecos[t.hueco] : undefined, CC, CD, t.como) : Object.assign(this.lenteT, { z: 1, x: 0, y: 0 });
      CC.x += px * ax; CC.addScaledVector(ARR, py * ay);
      if (!i) { this.camP.copy(CC); this.camM.copy(CD); Object.assign(this.lenteM, L); this.fovM = fov; this.arribaM.copy(ARR); this.nieblaM[0] = a; this.nieblaM[1] = b; }
      else { this.camP.lerp(CC, k); this.camM.lerp(CD, k); mezclaLente(this.lenteM, L, k); this.fovM = mezclar(this.fovM, fov, k); this.arribaM.lerp(ARR, k).normalize(); this.nieblaM[0] = mezclar(this.nieblaM[0], a, k); this.nieblaM[1] = mezclar(this.nieblaM[1], b, k); }
    });
    Q.lente(32, EJE_Y);
  }
  /** Luz del ambiente: 0 grafito, 0.4 morado, 0.72 lavanda, 1 blanco. Al cruzar 0.5 las teclas se voltean solas. */
  ambiente(luz: number, rapidez = 3.2) { this.metaLuz = luz; this.rapidezLuz = rapidez; }
  /** Centro del teclado visible (mide 35 x 25 teclas; de pie, 19 x 31). */
  anclar(x: number, z: number) { this.anclaE = [x, z]; }
  /** Volumen que ocupa Zip con una forma, para encuadrarlo. */
  volumenDe(forma: string, x: number, z: number, escala: number): Volumen { return this.volumenZip(forma, x, z, escala); }
  rayoEn(x: number, y: number): THREE.Raycaster {
    this.rayo.setFromCamera(PUNTERO.set((x / this.vw) * 2 - 1, 1 - (y / this.vh) * 2), this.cam);
    return this.rayo;
  }
  /** Punto donde la línea de vista de un píxel cruza el plano eje = valor (por defecto el teclado), o null. */
  puntoEn(x: number, y: number, eje: 'x' | 'y' | 'z' = 'y', valor = 0, out = new THREE.Vector3()): THREE.Vector3 | null {
    const { origin: o, direction: d } = this.rayoEn(x, y).ray, k = (valor - o[eje]) / d[eje];
    return Number.isFinite(k) && k > 0 ? out.copy(o).addScaledVector(d, k) : null;
  }
  /** Punto del mundo a píxeles de la ventana. z > 1: detrás de la cámara. */
  aPantalla(p: THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 {
    out.copy(p).project(this.cam);
    return out.set((out.x + 1) * 0.5 * this.vw, (1 - out.y) * 0.5 * this.vh, out.z);
  }

  private cuadroE: Cuadro = { dt: 0.016, t: 0, movil: false, calma: false, px: 0, py: 0, suelo: null, tramo: (n) => this.tramoDe(n), hueco: (n) => this.huecos[n] };
  private espacial(dt: number) {
    const c = this.cuadroE, dentro = this.entrada.dentro;
    this.tEsp += dt;
    this.corrida = 0; this.anclaE = null; this.nieblaM[0] = 9; this.nieblaM[1] = 20;
    const toque = dentro ? this.sueloBajoCursor() : null;
    c.dt = dt; c.t = this.tEsp; c.movil = this.movil; c.calma = this.calma; c.px = dentro ? this.ptr.x : 0; c.py = dentro ? this.ptr.y : 0; c.suelo = toque;
    if (toque) this.suelo.cursor.lerp(toque, 1 - Math.exp(-14 * dt)); else this.suelo.cursor.set(0, 0, 99);
    this.suelo.uniforms.uFoco.value.w = 0;
    if (this.espacio) this.espacio.actualizar(c);
    else {
      // La escena todavía viene en camino: Zip espera ya convertido.
      this.actor({ forma: HERRAMIENTAS[this.vista] ? this.vista : 'gato', x: 0, z: 0, escala: this.movil ? 1 : 1.3 });
      this.camara({ pos: [0, 2.4, this.movil ? 12 : 9], mira: [0, 0.9, 0] });
    }
    if (this.estrena) { this.estrena = false; this.lenteS.y -= this.corrida; }
    this.luzV = this.calma ? this.metaLuz : seguir(this.luzV, this.metaLuz, this.rapidezLuz, dt);
    this.luz = this.luzV;
    const tema = this.luzV > 0.5 ? 0 : 1;
    if (tema !== this.temaActual && (this.entraVista > 0.6 || Math.abs(this.luzV - this.metaLuz) < 0.05)) {
      this.temaActual = tema;
      if (this.calma) this.suelo.fijarTema(tema); else this.suelo.voltear(tema, this.zip.grupo.position.x, this.zip.grupo.position.z, 13);
    }
    const an = this.anclaE as [number, number] | null;
    if (an) this.suelo.ancla.set(an[0], an[1]);
    else this.suelo.ancla.set(this.camMS.x, this.camMS.z - (this.movil ? 1.2 : 2));
    // La base mide lo mismo que el teclado: si se ve su orilla, es la orilla de un teclado y no un plano oscuro.
    this.base.visible = true; this.base.material.opacity = 1;
    this.base.position.x = Math.round(this.suelo.ancla.x / PASO) * PASO; this.base.position.z = Math.round(this.suelo.ancla.y / PASO) * PASO;
    this.base.scale.set((this.suelo.cols * PASO - 0.1) / 60, 1, (this.suelo.filas * PASO - 0.1) / 60);
  }

  /** Un paso de la demo se ejecuta: la pinza se abre y se cierra, y el golpe recorre las teclas. */
  marcarPaso() {
    if (this.calma) return;
    this.chasquido = 1;
    this.suelo.golpe(this.zip.grupo.position.x, this.zip.grupo.position.z, 0.42);
  }

  /** Reacción breve de Zip. */
  reaccionar(tipo: 'asiente' | 'saluda' | 'salta' | 'duda') {
    this.gestoTipo = tipo;
    this.gesto = 1;
    if (this.calma) return;
    if (tipo === 'salta') { this.vAplaste = 4; }
    if (tipo === 'asiente') this.suelo.golpe(this.zip.grupo.position.x, 0.3, 0.35);
  }
  private aplicarGesto(dt: number, base: number) {
    const z = this.zip, g = z.grupo, k = this.gesto, t = 1 - k;
    this.gesto = Math.max(0, k - dt / (this.gestoTipo === 'saluda' ? 1.7 : 0.85));
    const on = k > 0 && !this.calma;
    z.saludo = seguir(z.saludo, on && this.gestoTipo === 'saluda' ? 1 : 0, 9, dt);
    z.animo = k > 0 && this.gestoTipo !== 'duda' ? 'feliz' : 'normal';
    let y = 0, rz = 0, rx = 0;
    if (on && this.gestoTipo === 'salta') { y = Math.abs(Math.sin(t * Math.PI * 2)) * 0.55 * (1 - t * 0.4); if (k - dt / 0.85 <= 0) this.suelo.golpe(g.position.x, 0.2, 0.9); }
    if (on && this.gestoTipo === 'asiente') rx = Math.sin(t * Math.PI * 3) * 0.1 * k;
    if (on && this.gestoTipo === 'duda') rz = Math.sin(t * Math.PI * 4) * 0.08 * k;
    this.vAplaste += -this.aplaste * 190 * dt; this.vAplaste *= Math.exp(-9 * dt); this.aplaste += this.vAplaste * dt;
    const a = this.aplaste;
    g.scale.set(base * (1 + a * 0.5), base * (1 - a), base * (1 + a * 0.5));
    g.position.y = 0.94 * base * (1 - a) + y;
    return [rx, rz];
  }

  private patronCotiza: Patron = (cx, cz, t) => {
    const x0 = this.movil ? -3 : -6;
    for (let k = 0; k < 4; k++) {
      const a = x0 + k * 2;
      if (cx === a && cz === (this.movil ? 2 : 3)) return [k < this.respuestas ? 0.42 : 0.02, k < this.respuestas ? 1 : 0];
    }
    return [Math.sin(cx * 0.6 + t * 0.7) * Math.cos(cz * 0.5 - t * 0.4) * 0.05, 0];
  };

  private cotizar(dt: number) {
    const m = this.movil, z = this.zip, g = z.grupo;
    const px = this.entrada.dentro ? this.ptr.x : 0, py = this.entrada.dentro ? this.ptr.y : 0;
    const e = m ? 0.62 : 1.22, gx = m ? 0 : -2.75;
    this.formar('gato');
    const [rx, rz] = this.aplicarGesto(dt, e);
    const kv = this.calma ? 999 : 6;
    g.position.x = seguir(g.position.x, gx, kv, dt);
    g.position.z = seguir(g.position.z, 0, kv, dt);
    g.rotation.set(rx, seguir(g.rotation.y, m ? 0 : 0.32, kv, dt), rz);
    this.toma('cotizar', this.camP, this.camM, px, py);
    this.toma('cotizar', CC, CD);
    this.encuadre.encajar(this.lenteM, this.volumenZip('gato', gx, 0, e), this.huecos.cotizar, CC, CD, m ? { max: 1.5, ax: 0.5, ay: 0.85 } : { max: 1.1, ax: 0.5, ay: 0.62 });
    this.suelo.ancla.set(0, -2.6);
    this.suelo.uniforms.uSombra.value.set(g.position.x, 0.1, m ? 0.9 : 1.6, 0.7);
    this.suelo.uniforms.uFoco.value.w = 0;
    const toque = this.entrada.dentro ? this.sueloBajoCursor() : null;
    if (toque) this.suelo.cursor.lerp(toque, 1 - Math.exp(-14 * dt)); else this.suelo.cursor.set(0, 0, 99);
    this.luzV = this.calma ? 0.72 : seguir(this.luzV, 0.72, 3.2, dt);
    this.luz = this.luzV;
    this.base.visible = true; this.base.material.opacity = 1; this.base.position.x = 0;
  }

  private apartado(dt: number) {
    const L = this.linea, z = this.zip, g = z.grupo, m = this.movil, T = this.tramo;
    L.calma = this.calma;
    L.s = T.s;
    L.empieza = T.linea;
    L.colgado = suave(0.25, 0.85, T.negocio);
    L.noche = 1 - this.dia;
    L.actualizar(dt);
    const px = this.entrada.dentro ? this.ptr.x : 0, py = this.entrada.dentro ? this.ptr.y : 0;
    const k = entraSale(this.entraVista);
    // Zip-brazo sobre el riel
    const bx = L.baseX + 0.42 * ESC_BRAZO;
    const demo = entraSale(T.demo), neg = entraSale(T.negocio), lin = entraSale(T.linea);
    const xDemo = 4 * D + 8.4, nx = 4 * D + 1.45;
    // En el ejemplo Zip vuelve a ser gato y se sienta a cuidar el local; en la demo opina desde el fondo.
    const cierra = T.fin > 0.5;
    const gato = (T.negocio > 0.45 && T.demo < 0.3) || cierra, forma = gato ? 'gato' : 'automatizaciones';
    this.formar(forma);
    const eG = cierra ? (m ? 1.05 : 1.62) : m ? 0.62 : 0.74, xFin = xDemo + 11;
    const gx = cierra ? xFin + (m ? 0 : 1.75) : mezclar(gato ? nx - (m ? 0.75 : 1.5) : bx, xDemo + (m ? 1.35 : 1.55), demo), gz = cierra ? 0 : mezclar(gato ? (m ? 1.3 : 0.75) : 0, m ? -7 : -4.6, demo);
    if (cierra !== this.enCierre) { this.enCierre = cierra; g.position.set(gx, 0.94 * eG, gz); this.escG = eG; this.saltaCam = true; this.temaActual = cierra ? 1 : 0; this.suelo.fijarTema(cierra ? 1 : 0); if (cierra) { this.alInstante = true; this.formar('gato'); this.alInstante = false; this.saludado = false; } }
    // Saluda cuando ya se le ve, no mientras sigue tapado por la sección anterior.
    if (cierra && !this.saludado && this.corrida > -this.vh * 0.25) { this.saludado = true; this.reaccionar('saluda'); }
    const kg = this.calma ? 1 : 1 - Math.exp(-(gato || this.vuelveBrazo > 0 ? 5 : 7 + 60 * k) * dt);
    this.vuelveBrazo = gato ? 0.9 : Math.max(0, this.vuelveBrazo - dt);
    const meta0 = gato ? eG : ESC_BRAZO;
    const e = seguir(this.escG || ESC_BRAZO, meta0, this.calma ? 99 : 6, dt);
    this.escG = e;
    let grx = 0, grz = 0;
    if (gato) [grx, grz] = this.aplicarGesto(dt, e); else { g.scale.setScalar(e); g.position.y = seguir(g.position.y, 0.94 * ESC_BRAZO, this.calma ? 99 : 8, dt); }
    g.position.x += (gx - g.position.x) * kg;
    g.position.z += (gz - g.position.z) * kg;
    g.rotation.set(grx, seguir(g.rotation.y, gato ? 0.3 : 0, this.calma ? 99 : 6, dt), grz);
    z.carga = this.calma ? (T.demo > 0.3 || gato ? 0 : 1) : seguir(z.carga, T.linea > 0.02 && T.demo < 0.3 && !gato ? 1 : 0, 9, dt);
    if (T.linea > 0.02 && T.demo < 0.3) z.objetivo = [mezclar(0.9 + px * 0.35, L.objetivo.x, lin), mezclar(0.55 + py * 0.25, L.objetivo.y, lin), 0];
    else if (T.demo >= 0.3 && this.apuntaA) {
      // La pinza señala el paso que se está ejecutando.
      CENTRO.copy(g.position).project(this.cam);
      const ox = sujetar(((this.apuntaA.x / this.vw) * 2 - 1 - CENTRO.x) * 1.6, -0.55, 1), oy = sujetar((1 - (this.apuntaA.y / this.vh) * 2 - CENTRO.y) * 0.9, -0.9, 0.6);
      const o = z.objetivo ?? [0.6, 0.1, 0];
      z.objetivo = [seguir(o[0], 0.45 + ox * 0.55, 6, dt), seguir(o[1], 0.12 + oy * 0.4, 6, dt), 0];
    } else z.objetivo = null;
    this.chasquido = Math.max(0, this.chasquido - dt / 0.5);
    z.cierre = this.chasquido > 0 ? 0.75 - Math.sin(this.chasquido * Math.PI) * 0.7 : undefined;
    // Cámara
    const f = L.foco, H = this.huecos, Q = this.encuadre, LT = this.lenteT;
    const O = this.lenteM;
    if (cierra) {
      this.toma('fin', CA, CB, px, py); this.toma('fin', CC, CD);
      Q.encajar(O, this.volumenZip('gato', xFin + (m ? 0 : 1.75), 0, eG), H.fin, CC, CD, m ? { max: 1.25, ax: 0.5, ay: 1 } : {});
    } else {
      this.toma('entrada', CA, CB, px, py); this.toma('entrada', CC, CD);
      Q.encajar(O, this.volumenZip('automatizaciones', -1.32 + 0.42 * ESC_BRAZO, 0, ESC_BRAZO), H.entrada, CC, CD, m ? { max: 1.15, ax: 0.5, ay: 0.3 } : { ay: 0 });
      const paso = (n: Toma, k: number, v: Volumen | Volumen[], como: Parameters<Encuadre['encajar']>[5]) => {
        if (k <= 0) return;
        this.toma(n, CC, CD, px, py); CA.lerp(CC, k); CB.lerp(CD, k);
        this.toma(n, CC, CD); mezclaLente(O, Q.encajar(LT, v, H[n], CC, CD, como), k);
      };
      const zb = L.baseX;
      paso('linea', lin, [zb - 0.32, zb + 4.42, 0, 2.7, -1.35, 0.4], {});
      const ed = L.volumenNegocio, vg = this.volumenZip('gato', nx - (m ? 0.75 : 1.5), m ? 1.3 : 0.75, m ? 0.62 : 0.74);
      const zc = (ed[4] + ed[5]) / 2, aire = (ed[1] - ed[0]) * 0.07;
      paso('negocio', neg, [[ed[0] + aire, ed[1] - aire, 0, ed[3], zc - 0.4, zc + 0.9], vg], m ? { max: 1.1, ax: 0.5, ay: 0.9 } : {});
      paso('demo', demo, this.volumenZip('automatizaciones', xDemo + (m ? 1.35 : 1.55), m ? -7 : -4.6, ESC_BRAZO), m ? { max: 1.3, ax: 0.5, ay: 1 } : { max: 1.05, ax: 0.5, ay: 1 });
    }
    this.camP.copy(CA); this.camM.copy(CB);
    if (this.saltaCam) { this.saltaCam = false; this.camPS.copy(CA); this.camMS.copy(CB); Object.assign(this.lenteS, O); }
    this.suelo.ancla.set(this.camMS.x, -2.4);
    this.suelo.uniforms.uSombra.value.set(g.position.x - (gato ? 0 : 0.42 * e), g.position.z, gato ? 1.05 : 1.7, 0.85);
    this.suelo.uniforms.uFoco.value.set(f.x, 0, 2.4, lin * (1 - neg) * (1 - demo));
    const toque = this.entrada.dentro ? this.sueloBajoCursor() : null;
    if (toque) this.suelo.cursor.lerp(toque, 1 - Math.exp(-14 * dt)); else this.suelo.cursor.set(0, 0, 99);
    // La luz del ejemplo sigue la hora elegida; la demo es blanca.
    const meta = cierra ? 0 : Math.max(neg * (1 - demo) * this.dia, demo);
    if (cierra) this.luzV = 0;
    this.luzV = this.calma ? meta : seguir(this.luzV, meta, 3.2, dt);
    this.luz = this.luzV;
    const tema = this.luzV > 0.5 ? 0 : 1;
    if (tema !== this.temaActual && this.entraVista > 0.6) { this.temaActual = tema; if (this.calma) this.suelo.fijarTema(tema as 0 | 1); else this.suelo.voltear(tema as 0 | 1, this.camMS.x, 0, 13); }
    this.linea.grupo.visible = demo < 0.98 && !cierra;
    this.base.visible = true; this.base.material.opacity = 1;
    this.base.position.x = this.camMS.x;
  }
  /** Dónde mira la cámara en cada momento. px y py son el paralaje del cursor; en 0, la vista en reposo. */
  private toma(n: Toma, P: THREE.Vector3, M: THREE.Vector3, px = 0, py = 0) {
    const m = this.movil, nx = 4 * D + 1.45, xDemo = 4 * D + 8.4, xFin = xDemo + 11, bx = this.linea.baseX;
    switch (n) {
      case 'menu':
        if (m) { P.set(px * 0.2, 3.9, 11.4); M.set(0, 0.2, -0.2); }
        else { P.set(px * 0.35, 3.15 + py * 0.15, 9.1); M.set(px * 0.12, 0.18, -0.4); }
        break;
      case 'entrada': P.set((m ? -0.55 : -0.4) + px * 0.35, (m ? 2.4 : 1.7) + py * 0.2, m ? 13.4 : 7.2); M.set(m ? -0.55 : -2.0, m ? 0.85 : 1.25, 0); break;
      case 'linea': P.set(bx + 1.32 - (m ? -0.74 : 0.35) + px * 0.4, (m ? 3.2 : 2.2) + py * 0.25, m ? 16.6 : 8.3); M.set(bx + 1.32 - (m ? -0.74 : 0.75), m ? 0.0 : 1.3, -0.7); break;
      case 'negocio': P.set(nx + (m ? 0.5 : 1.1) + px * 0.5, (m ? 3.3 : 2.35) + py * 0.3, m ? 12.4 : 6.6); M.set(nx - (m ? 0.05 : 1.55), m ? -0.6 : 1.12, -1.4); break;
      case 'demo': P.set(xDemo + px * 0.2, 3.3, m ? 11 : 8.2); M.set(xDemo, m ? 0.1 : 0.7, -0.6); break;
      case 'fin': P.set(xFin + px * 0.3, (m ? 2.6 : 2.0) + py * 0.15, m ? 10.4 : 8.6); M.set(xFin, m ? 2.85 : 1.25, -0.4); break;
      case 'cotizar': P.set(px * 0.25, (m ? 3.4 : 2.7) + py * 0.12, m ? 9.6 : 9.2); M.set(0, m ? -1.15 : 1.0, -0.4);
    }
  }
  private volumenZip(forma: string, x: number, z: number, e: number): Volumen {
    const [x0, x1, , y1] = this.zip.medidas(forma);
    return [x + x0 * e, x + x1 * e, 0, (y1 + 0.94) * e, z - 0.3 * e, z + 0.35 * e];
  }
  private enTeclado = false;
  private ajuste = 1;
  private centroF = 0;
  private temaActual = 1;
  /** Color del teclado justo antes de cambiar de espacio. */
  private temaVisto: 0 | 1 = 0;
  private escG = 0;
  private vuelveBrazo = 0;
  private enCierre = false;
  private saludado = false;
  private saltaCam = false;

  actualizar(dt: number) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.entraVista = Math.min(1, this.entraVista + dt / 1.5);
    this.pS = this.calma ? this.p : seguir(this.pS, this.p, 9, dt);
    this.ptr.x = seguir(this.ptr.x, (this.entrada.x / this.vw) * 2 - 1, 8, dt);
    this.ptr.y = seguir(this.ptr.y, 1 - (this.entrada.y / this.vh) * 2, 8, dt);
    this.zip.calma = this.suelo.calma = this.tarjetas.calma = this.calma;
    this.dt = dt;
    this.scrollS = this.calma ? this.scroll : seguir(this.scrollS, this.scroll, 9, dt);
    this.salientes = this.salientes.filter((s) => {
      s.t += dt / 0.6;
      s.e.grupo.position.y = -6 * s.t * s.t;
      if (s.t < 1) return true;
      s.e.grupo.visible = false; s.e.grupo.position.y = 0;
      return false;
    });
    const espacial = this.enEspacio;
    if (espacial) this.espacial(dt);
    else {
      this.fovM = 32; this.arribaM.set(0, 1, 0); this.atencion = null; this.base.scale.setScalar(1);
      if (this.vista === 'inicio') this.inicio(dt);
      else if (this.vista === 'automatizaciones') this.apartado(dt);
      else this.cotizar(dt);
    }
    this.alInstante = false;
    this.extra?.(dt, this);
    // Mirada
    if (this.atencion) {
      CENTRO.copy(this.zip.grupo.position).project(this.cam); PUNTO.copy(this.atencion).project(this.cam);
      this.zip.mirada.set(sujetar((PUNTO.x - CENTRO.x) * 1.6, -1, 1), sujetar((PUNTO.y - CENTRO.y) * 1.4, -1, 1));
      this.atencion = null;
    } else if (this.atiende && this.apuntaA) {
      CENTRO.copy(this.zip.grupo.position).project(this.cam);
      this.zip.mirada.set(sujetar(((this.apuntaA.x / this.vw) * 2 - 1 - CENTRO.x) * 1.5, -1, 1), sujetar((1 - (this.apuntaA.y / this.vh) * 2 - CENTRO.y) * 1.1, -1, 1));
    } else if (this.entrada.dentro) {
      CENTRO.copy(this.zip.grupo.position).project(this.cam);
      this.zip.mirada.set(sujetar((this.ptr.x - CENTRO.x) * 1.25, -1, 1), sujetar((this.ptr.y - CENTRO.y - 0.1) * 1.2, -1, 1));
    } else if (this.vista === 'automatizaciones' && this.tramo.fin) this.zip.mirada.set(this.movil ? 0.1 : -0.75, -0.15);
    else this.zip.mirada.set(this.calma ? 0 : Math.sin(this.t * 0.5) * 0.25, 0.05);
    const kc = this.calma ? 1 : 1 - Math.exp(-mezclar(2.2, 10, suave(0.2, 1, this.entraVista)) * dt);
    this.camPS.lerp(this.camP, kc);
    this.camMS.lerp(this.camM, kc);
    this.cam.position.copy(this.camPS);
    this.fovS += (this.fovM - this.fovS) * kc;
    this.cam.fov = this.fovS;
    this.cam.up.copy(this.arribaS.lerp(this.arribaM, kc).normalize());
    this.cam.lookAt(this.camMS);
    this.cam.updateMatrixWorld();
    mezclaLente(this.lenteS, this.lenteM, kc);
    this.enfocar();
    mezclaFondo(this.fondo, this.luz);
    (this.escena.fog as THREE.Fog).color.copy(this.fondo);
    const f = this.escena.fog as THREE.Fog, fm = this.movil ? 5 : 0;
    const lejosD = this.vista === 'automatizaciones' && !this.tramo.fin ? this.tramo.demo : 0;
    if (!espacial) { this.nieblaM[0] = mezclar(mezclar(8.5, 9.5, this.luz) + fm, 14 + fm, lejosD); this.nieblaM[1] = mezclar(mezclar(19, 21, this.luz) + fm, 25 + fm, lejosD); }
    // Fuera de los espacios la niebla es inmediata, como en el piloto; al volver de uno se acerca sin corte.
    const kn = espacial || this.entraVista < 1 ? kc : 1;
    this.nieblaS[0] += (this.nieblaM[0] - this.nieblaS[0]) * kn; this.nieblaS[1] += (this.nieblaM[1] - this.nieblaS[1]) * kn;
    f.near = this.nieblaS[0]; f.far = this.nieblaS[1];
    this.cielo.intensity = this.luz * 2.1;
    this.clave.intensity = mezclar(1.5, 1.15, this.luz);
    this.contraI.intensity = mezclar(3.4, 0.7, this.luz);
    this.contraD.intensity = mezclar(2.8, 0.6, this.luz);
    this.zip.malla.uniforms.uFuerzaContraluz.value = mezclar(1.15, 0.35, this.luz);
    this.suelo.actualizar(dt, this.cam);
    this.tarjetas.actualizar(dt, this.cam, this.vw, this.vh, this.vista === 'inicio' ? this.pS : 1, this.rects, this.entrada.dentro && this.pS < 0.4 ? this.ptr : null, this.vista === 'inicio' && !this.sub ? Math.min(1, this.aparece * 1.4) * this.verTarjetas : 0);
    this.tarjetas.rotulo.value = seguir(this.tarjetas.rotulo.value, this.vista === 'inicio' && this.pS > 0.93 ? 0 : 1, 12, dt);
    this.zip.actualizar(dt);
    this.alColor?.(this.fondo, this.luz);
  }

  private enfocar() {
    // En la demo y en el cierre la escena se mueve con la página, como si estuviera pegada a ella.
    const { z, x, y } = this.lenteS;
    this.cam.zoom = z;
    this.cam.setViewOffset(this.vw, this.vh, x, y + this.corrida, this.vw, this.vh);
  }
  pintar() { this.r.render(this.escena, this.cam); }
  /** Llega directo a un punto del apartado (demo, ejemplo): la cámara ya está ahí y la ola de teclas nace frente a Zip. */
  llegar() {
    const antes = this.temaVisto;
    this.entraVista = 1;
    this.asentarApartado();
    if (this.zip.forma !== this.pedida || this.zip.enCambio) { this.zip.transformar(this.pedida, { directo: true }); if (!this.calma) this.zip.estallar(0.9); }
    const tema = this.luzV > 0.5 ? 0 : 1;
    this.temaActual = tema;
    if (this.calma || antes === tema || (this.tramo.fin && !this.enEspacio)) this.suelo.fijarTema(tema);
    else { this.suelo.fijarTema(antes); this.suelo.voltear(tema, this.zip.grupo.position.x, this.zip.grupo.position.z, 13); }
  }
  asentarApartado() {
    this.scrollS = this.scroll;
    for (let i = 0; i < 60; i++) { this.dt = 0.05; if (this.enEspacio) this.espacial(0.05); else this.apartado(0.05); }
    this.fijar();
  }
  private fijar() { this.camPS.copy(this.camP); this.camMS.copy(this.camM); Object.assign(this.lenteS, this.lenteM); this.fovS = this.fovM; this.arribaS.copy(this.arribaM); this.nieblaS[0] = this.nieblaM[0]; this.nieblaS[1] = this.nieblaM[1]; }
  asentar(p: number) { this.p = this.pS = p; this.yaCayo = p > 0.85; this.inicio(0.016); this.fijar(); }
}
/** Tamaño común de las ocho herramientas, en unidades de Zip. */
const ANCHO_FORMA = 2.3, ALTO_FORMA = 2.1;
const CA = new THREE.Vector3(), CB = new THREE.Vector3(), CC = new THREE.Vector3(), CD = new THREE.Vector3();
const INV = new THREE.Matrix4(), RAY = new THREE.Ray(), PUNTO = new THREE.Vector3(), CENTRO = new THREE.Vector3();
const ARR = new THREE.Vector3(), EJE_Y = new THREE.Vector3(0, 1, 0), PUNTERO = new THREE.Vector2();
