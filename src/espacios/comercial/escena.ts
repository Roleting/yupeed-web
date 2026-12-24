import * as THREE from 'three';
import { edificio, materialEdificio } from '../../motor/edificios';
import { Espacio, type Cuadro, type Tramo } from '../../motor/espacio';
import { letrero, paginas, type Letrero } from '../../motor/letras';
import { PASO, type Patron } from '../../motor/suelo';
import { materialPiezas } from '../../motor/taller';
import { azar, entraSale, mezclar, seguir, suave, sujetar } from '../../motor/util';
import { estado } from './estado';
import { PAPELES, soles } from './logica';
import { campana, Contador, F, Fichas, globo, selloGoma } from './objetos';
import { apuntar, geometriaAvion, Pliego, Tira } from './papel';
import { Numerico } from './teclado';

/** Ranura del papel sobre el centro de Zip y mitad de su ancho, en unidades de Zip. */
const RANURA = 0.655, ALTO_R = 0.94 + RANURA, MEDIA = 0.36;
/** Cinta de la entrada: puntos por unidad, largo dibujado y paso entre renglones. */
const PPU = 600, LARGO = 1024 / PPU, RENGLON = 0.2;
/** Tecla de la barriga de Zip que acompaña a cada cifra (10 es borrar). */
const BARRIGA = [11, 8, 9, 10, 4, 5, 6, 0, 1, 2, 3];
/** Cada tramo vive en su propia zona del teclado, a 36 teclas de la anterior. */
const ZONA = 36, EJ = ZONA * PASO, DE = 2 * ZONA * PASO, FI = -ZONA * PASO;
/** Papel del ejemplo: ancho y alto. */
const PW = 2.5, PH = 3.35, AVIONES = 14;
const V = new THREE.Vector3(), W = new THREE.Vector3(), S = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0), M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), QH = new THREE.Quaternion(), UNO = new THREE.Vector3();
/** Dónde se para cada papel, en teclas: [columna, junta]. En vertical van en dos filas para verse grandes. */
const FILA: [number, number][] = [-12, -6, 0, 6, 12].map((x) => [x, -0.5]), DOS: [number, number][] = [[-5, 1.5], [-3, -3.5], [0, 1.5], [3, -3.5], [5, 1.5]];
/** Sin seguimiento, cada día que pasa hay menos luz. */
const LUZ_DIA = [0.86, 0.77, 0.67, 0.37, 0.24, 0.12];
const CLARO = new THREE.Color('#ffffff'), OLVIDO = new THREE.Color('#8f7cc4');

/** Una cinta con su propio lienzo: mientras una sale de Zip, la otra puede estar cayendo. */
class Cinta {
  private c = document.createElement('canvas'); private x: CanvasRenderingContext2D;
  readonly tex: THREE.CanvasTexture; readonly tira: Tira;
  constructor() {
    this.c.width = MEDIA * 2 * PPU; this.c.height = LARGO * PPU; this.x = this.c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.tira = new Tira(MEDIA * 2, this.tex, LARGO);
  }
  imprimir(lineas: string[]) {
    const { x } = this, w = this.c.width, h = this.c.height;
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.textAlign = 'right'; x.textBaseline = 'middle'; x.letterSpacing = '-3px';
    lineas.forEach((t, i) => { const n = lineas.length - 1 - i; x.fillStyle = n ? '#8b78bd' : '#151318'; x.font = `700 ${n ? 66 : 84}px ${F}`; x.fillText(t, w - 34, h - (n + 0.62) * RENGLON * PPU, w - 68); });
    // La orilla queda siempre en blanco: el dorso toma de ahí su color.
    x.fillStyle = '#fff'; x.fillRect(0, 0, 8, h);
    this.tex.needsUpdate = true;
  }
}
/** Un papel del ejemplo, de pie entre dos hileras de teclas. */
class Hoja {
  private c = document.createElement('canvas'); private x: CanvasRenderingContext2D; private tex: THREE.CanvasTexture;
  readonly tira: Tira; private leido = '';
  asoma = 0;
  constructor(readonly i: number) {
    this.c.width = 384; this.c.height = 512; this.x = this.c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.tira = new Tira(PW, this.tex, PH, 20);
    this.tira.dar({ largo: PH, rizo: 0.34, vuelta: 1.15 });
  }
  escribir(e: string, banda: 'gris' | 'lavanda' | 'grafito') {
    const k = e + banda;
    if (k === this.leido) return;
    this.leido = k;
    const { x } = this, p = PAPELES[this.i];
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, 384, 512);
    x.fillStyle = banda === 'gris' ? '#e4dafd' : banda === 'lavanda' ? '#bfa4fa' : '#151318'; x.fillRect(10, 42, 374, 62);
    x.textBaseline = 'middle'; x.letterSpacing = '-1px'; x.fillStyle = banda === 'grafito' ? '#f7f5fc' : '#151318'; x.font = `700 31px ${F}`; x.fillText(e, 30, 75, 330);
    x.fillStyle = '#151318'; x.letterSpacing = '-4px'; x.font = `700 88px ${F}`; x.fillText(p.cliente, 28, 168, 330);
    x.letterSpacing = '-.5px'; x.font = `400 38px ${F}`; x.fillText(p.que, 30, 240, 330);
    x.fillStyle = '#cbbfe8'; for (let i = 0; i < 3; i++) x.fillRect(30, 296 + i * 34, 300 - i * 62, 10);
    x.fillStyle = '#151318'; x.letterSpacing = '-3px'; x.textAlign = 'right'; x.font = `700 60px ${F}`; x.fillText(soles(p.total).replace('\u00a0', ' '), 354, 452, 320); x.textAlign = 'left';
    this.tex.needsUpdate = true;
  }
}

/** Cuánto avanzó la cámara de Zip al taller, según lo que ya entró el tramo del ejemplo. */
const recorrido = (entra: number) => suave(0.04, 0.86, entra);
/** Pasa por los puntos (t, v) sin quiebres ni rebotes. */
function curva(t: number, ...p: number[]): number {
  const n = p.length / 2;
  let i = 0;
  while (i < n - 2 && t > p[(i + 1) * 2]) i++;
  const T = (k: number) => p[k * 2], Y = (k: number) => p[k * 2 + 1], pend = (k: number) => { if (k <= 0 || k >= n - 1) return k <= 0 ? 0 : (Y(n - 1) - Y(n - 2)) / (T(n - 1) - T(n - 2)); return (Y(k + 1) - Y(k - 1)) / (T(k + 1) - T(k - 1)); };
  const h = T(i + 1) - T(i), u = sujetar((t - T(i)) / h), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * Y(i) + (u3 - 2 * u2 + u) * h * pend(i) + (3 * u2 - 2 * u3) * Y(i + 1) + (u3 - u2) * h * pend(i + 1);
}

/** «Teclado numérico»: números gigantes en el suelo, Zip es la caja y su papel cose toda la página. */
export default class Comercial extends Espacio {
  private mat = materialPiezas();
  private matE = materialEdificio();
  private num!: Numerico; private numeros: Numerico[] = [];
  private cintas: Cinta[] = []; private cinta = 0;
  private suelta = { t: 9, p: new THREE.Vector3() };
  private pliego!: Pliego; private calco = document.createElement('canvas'); private texCalco!: THREE.CanvasTexture; private calcado = '';
  private contador = new Contador();
  private globo!: THREE.Group; private precios!: Fichas; private estados!: Fichas; private sello!: THREE.Mesh; private campana!: THREE.Mesh;
  /** Detrás de las placas de Zip: que por sus juntas no se asome el papel de la página. */
  private tapon = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.42), new THREE.MeshBasicMaterial({ color: '#0d0914' }));
  /** Sombra de la ranura sobre el papel que va saliendo. */
  private umbral = new THREE.Mesh(new THREE.PlaneGeometry(MEDIA * 2, 0.09), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false, depthWrite: false }));
  private toque = 0; private tocado: THREE.Object3D | null = null;
  private pasoS = -1;
  private vistas = { marcas: 0, cortes: 0, renglon: 0, dia: -1, seg: false };
  private pend = 0; private largo = 1.3; private hunde = new Float32Array(11); private sobre = -1; private mira = 0; private hunden = 0;
  /** El sello ya tocó el papel de los pasos. */
  sellado = false;
  private hojas: Hoja[] = []; private taller!: THREE.Mesh; private brillo = 0; private avisa = 9;
  private aviones!: THREE.InstancedMesh; private vuelo: { p: THREE.Vector3; v: THREE.Vector3; r: number; h: number; w: number; f: number }[] = [];
  private lineas: Letrero[] = []; private leido = ''; private posa = 0; private punto = new THREE.Vector3(); private enFin = false; private boton = 0;

  async iniciar() {
    const g = this.grupo;
    this.numeros = [new Numerico(false), new Numerico(true)];
    this.cintas = [new Cinta(), new Cinta()];
    this.cintas.forEach((c) => { c.imprimir(estado.cinta); c.tira.dar({ largo: 1 }); });
    this.texCalco = new THREE.CanvasTexture(this.calco); this.texCalco.colorSpace = THREE.SRGBColorSpace; this.texCalco.anisotropy = 8;
    this.pliego = new Pliego(this.texCalco); this.pliego.medir(0.72, 0.9); this.pliego.doblar(0);
    this.globo = globo(this.mat); this.sello = selloGoma(this.mat); this.campana = campana(this.mat);
    this.precios = new Fichas(this.mat, [['Pastillas', '180.00'], ['Hora', '45.00'], ['Foco', '27.90']]);
    this.estados = new Fichas(this.mat, [['Enviada', 'lunes'], ['Vista', 'martes'], ['Te preguntó', 'hoy']]);
    this.hojas = PAPELES.map((_, i) => new Hoja(i));
    this.taller = new THREE.Mesh(await edificio('taller'), this.matE);
    this.aviones = new THREE.InstancedMesh(geometriaAvion(1), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#6a5a94', emissiveIntensity: 0.35 }), AVIONES);
    this.aviones.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.aviones.frustumCulled = false;
    const r = azar(9);
    for (let i = 0; i < AVIONES; i++) this.vuelo.push({ p: new THREE.Vector3(FI + (r() - 0.5) * 14, 2 + r() * 5, -2 + r() * 4), v: new THREE.Vector3(1, 0, 0), r: 2.6 + r() * 5.4, h: 1.7 + r() * 4.2, w: (0.35 + r() * 0.35) * (r() > 0.25 ? 1 : -1), f: r() * 6.28 });
    g.add(...this.numeros.map((n) => n.cuerpos), ...this.cintas.map((c) => c.tira.mesh), this.pliego.mesh, this.contador.mesh, this.globo, this.precios.grupo, this.estados.grupo, this.sello, this.campana, this.tapon, this.umbral, ...this.hojas.map((h) => h.tira.mesh), this.taller, this.aviones);
    this.umbral.geometry.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap((i) => [0.21, 0.12, 0.62, i < 2 ? 0 : 0.42]), 4));
    this.alMedir();
  }
  private lugar = FILA; private zonas = new Int8Array(37 * 37);
  alMedir() {
    this.num = this.numeros[+this.m.movil]; this.leido = ''; this.lugar = this.m.movil ? DOS : FILA;
    this.zonas.fill(-1);
    this.lugar.forEach(([x, z], i) => { for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 8; dz++) { const o = (Math.ceil(z) + dz + 18) * 37 + x + dx + 18; if (dz <= 1) this.zonas[o] = i * 2 + 1; else if (i % 2 === 0 || !this.m.movil) this.zonas[o] = i * 2; } });
  }
  entrar() {
    this.m.suelo.ponerPatron(this.patron);
    Object.assign(this.vistas, { marcas: estado.marcas, cortes: estado.cortes, renglon: estado.renglon, dia: -1 });
    this.cintas[this.cinta].imprimir(estado.cinta); this.enFin = false;
  }

  /* ------------------------------------------------------------ Teclado */
  private patron: Patron = (cx, cz, t) => {
    const z = Math.round(cx / ZONA), x = cx - z * ZONA, r = 1 / this.m.suelo.relieve;
    if (z === 0) {
      const n = this.num, k = n.zonaEn(x, cz);
      if (k >= 0) return n.tintaEn(x, cz) ? [n.alto[k] * r, 0, 1] : [n.alto[k] * r, Math.max(n.tinte[k], n.bloques[k].d > 9 ? 0.85 : 0), 0];
      return k === -1 ? [-0.22 * r, 0, 1] : [0, 0];
    }
    if (z === 1) {
      const q = Math.abs(x) <= 18 && Math.abs(cz) <= 18 ? this.zonas[(cz + 18) * 37 + x + 18] : -1;
      if (q < 0) return [0, 0];
      const i = q >> 1, h = this.hojas[i], e = estado.papeles[i], [lx, lz] = this.lugar[i], traga = (1 - h.asoma) * this.brillo;
      if (!e) return [0, 0];
      if (q & 1) return [(-0.34 * traga + (e.turno === null && !e.cerrada ? 0 : 0.06)) * r, 0];
      // Los números del suelo dicen en qué orden llamar.
      if (e.turno && h.asoma > 0.7) return CIFRAS[e.turno].en(x - lx + 1, cz - Math.ceil(lz) - 3) ? [0.34 * r, 0, 1] : [0.34 * r, e.turno === 1 ? 1 : 0.3, 0];
      return [-0.1 * traga * r, 0];
    }
    if (z === 2) { const n = (((x * 73 + cz * 37 + Math.floor(t * 5) * 11) % 41) + 41) % 41; return this.m.calma ? [0, 0] : [n === 0 ? -0.14 : 0, n === 0 ? 0.9 : 0]; }
    // Cierre: la pantalla de la caja, escrita con luz.
    const L = this.lineas, f0 = L.length > 1 ? -1 : 1;
    for (let k = 0; k < L.length; k++) {
      const f = cz - f0 - k * 6, q = x + Math.floor(L[k].ancho / 2);
      if (f >= 0 && f < 5 && L[k].en(q, f)) return this.leido.endsWith('?') && q > L[k].ancho - 4 && !this.m.calma && t % 1.3 > 0.85 ? [0.05, 0.25] : [0.34 * r, 0.22, 0];
    }
    return [0, 0];
  };

  /* ------------------------------------------------------------- Ranura */
  /** Punto del plano del papel, medido desde la ranura en unidades de Zip. */
  private enPapel(x: number, y: number, o: THREE.Vector3, z = 0) { const g = this.m.zip.grupo; return o.set(x, RANURA + y, z).multiply(g.scale).applyQuaternion(g.quaternion).add(g.position); }
  /** Dónde está la ranura en pantalla y cuánto mide de ancho, en píxeles. */
  boca(o: { x: number; y: number; k: number }) {
    const a = this.m.aPantalla(this.enPapel(-MEDIA, 0, V)), x0 = a.x, y0 = a.y, b = this.m.aPantalla(this.enPapel(MEDIA, 0, W));
    o.x = (x0 + b.x) / 2; o.y = (y0 + b.y) / 2; o.k = b.x - x0;
    return Number.isFinite(o.k) && o.k > 0;
  }

  /* ------------------------------------------------------------- Toques */
  private bajo(px: number, py: number): { k: number; hoja: number } {
    const T = (n: string) => this.m.tramoDe(n), r = { k: -1, hoja: -1 };
    if (T('entrada').sale < 0.4) { const p = this.m.puntoEn(px, py, 'y', 0.45); if (p) r.k = this.num.en(p.x, p.z); }
    else if (T('ejemplo').entra > 0.7 && T('demo').entra < 0.3) {
      let cerca = 1e9;
      this.lugar.forEach(([cx, cz], i) => {
        const x = EJ + cx * PASO, z = cz * PASO, p = this.m.puntoEn(px, py, 'z', z), s = this.m.puntoEn(px, py, 'y', 0, W);
        const toca = (p && Math.abs(p.x - x) < PW / 2 && p.y > 0 && p.y < PH * this.hojas[i].asoma) || (s && Math.abs(s.x - x) < 1.6 && s.z > z + 0.6 && s.z < z + 5.6);
        if (toca && -z < cerca) { cerca = -z; r.hoja = i; }
      });
    }
    return r;
  }
  alTocar(px: number, py: number) {
    const { k, hoja } = this.bajo(px, py);
    if (k >= 0) { estado.alPulsar?.(this.num.bloques[k].d); return true; }
    if (hoja >= 0) { estado.alElegirPapel?.(hoja); return true; }
    const o = this.objetoEn(px, py);
    if (o) { if (o === this.contador.mesh) this.contador.voltear(); else { this.tocado = o; this.toque = 1; } if (!this.m.calma) this.m.suelo.golpe(this.m.zip.grupo.position.x, this.m.zip.grupo.position.z, 0.3); return true; }
    if (this.m.tramoDe('cierre').entra > 0.5) { const p = this.m.puntoEn(px, py); if (p) { this.punto.copy(p); this.posa = 2.2; this.m.suelo.golpe(p.x, p.z, 0.9); return true; } }
    return false;
  }
  alPasar(px: number, py: number) { const { k, hoja } = this.bajo(px, py); this.sobre = k; return k >= 0 || hoja >= 0 || !!this.objetoEn(px, py); }
  /** Contador, globo, fichas o campana bajo un punto, mientras se recorren los pasos. */
  private objetoEn(px: number, py: number): THREE.Object3D | null {
    if (this.m.tramoDe('pasos').entra < 0.4 || this.m.tramoDe('vuelo').dentro > 0.5) return null;
    for (const o of [this.contador.mesh, this.globo, this.precios.grupo, this.estados.grupo, this.campana]) if (o.visible && this.m.rayoEn(px, py).ray.distanceToPoint(o === this.campana ? V.copy(o.position).setY(o.position.y - 0.24 * o.scale.y) : o.position) < o.scale.x * 0.3) return o;
    return null;
  }

  /* ------------------------------------------------------------- Cuadro */
  actualizar(c: Cuadro) {
    const { m } = this, { movil, calma, dt } = c;
    const E = c.tramo('entrada'), P = c.tramo('pasos'), U = c.tramo('vuelo'), J = c.tramo('ejemplo'), D = c.tramo('demo'), Z = c.tramo('cierre');
    const fin = Z.entra > 0.02, ej = recorrido(J.entra), de = entraSale(suave(0.05, 0.86, D.entra));
    const zoom = entraSale(suave(0.04, 0.92, E.dentro * 0.5 + P.entra)), e = movil ? 3.1 : 4.5 * sujetar((m.vh / m.vw) / 0.62, 0.66, 1), zz = (movil ? -8 : -6.6) * PASO, yR = ALTO_R * e;
    this.aviones.visible = false;
    const enNum = !fin && ej < 0.98, enEj = !fin && ej > 0.02 && de < 0.98, enDe = !fin && de > 0.02;
    this.boton = seguir(this.boton, estado.boton, calma ? 99 : 8, dt);
    m.zip.extra.tarjeta = -4; m.zip.extra.papel = -1; m.zip.extra.tecla = -1;

    this.numeros.forEach((n) => (n.cuerpos.visible = enNum && n === this.num));
    if (enNum) this.teclas(dt, calma);

    // ---- Zip
    const gz = movil ? 1.5 : 2.1;
    if (fin) m.actor({ forma: 'gato', x: FI + (movil ? 0 : 5.4), z: movil ? -4.4 : -3.2, escala: movil ? 2 : 2.2, giro: movil ? 0 : -0.3, rapidez: this.enFin ? 5 : 99, animo: estado.boton ? 'feliz' : 'normal' });
    else if (de > 0.5) m.actor({ forma: 'comercial', x: DE, z: 0, escala: 2.6, rapidez: 99, sombra: [2.4, 0.6] });
    else if (ej > 0.42) { m.zip.extra.papel = 0.6; m.actor({ forma: 'comercial', x: EJ + (movil ? 3.9 : 9.6), z: movil ? -6.2 : -4.4, escala: gz, giro: movil ? -0.2 : -0.45, rapidez: 99 }); }
    else m.actor({ forma: 'comercial', x: 0, z: zz, escala: e, rapidez: 99, sombra: [movil ? 2.6 : 4.2, 0.6] });
    this.enFin = fin;

    this.papel(c, zoom, P, enNum && ej < 0.42, enDe && de > 0.5);
    this.objetos(c, enNum && zoom > 0.5 && U.dentro < 0.5, P, zoom);
    this.hojaQueVuela(c, U, J, e, zz);
    this.ejemplo(c, enEj, ej);
    this.cierre(c, fin);

    // ---- Luz de cada tramo
    m.ambiente(fin ? 0.3 : de > 0.4 ? 0.83 : ej > 0.25 ? (estado.seguimiento && estado.dia > 1 ? 0.95 : LUZ_DIA[estado.dia]) : P.entra > 0.35 ? 0.72 : 0.86, fin ? 9 : 3.4);

    // ---- Cámara
    if (fin) {
      m.corrida = Math.min(0, Z.y);
      const w = Math.max(movil ? 5.6 : 8.4, (Math.max(9, ...this.lineas.map((l) => l.ancho)) / 2 + 1.5) * PASO), f = this.lineas.length > 1 ? 11 : 6.6;
      m.camara({ pos: [FI + (movil ? 0 : 1.2), movil ? 9 : 6.4, movil ? 19 : 14.5], mira: [FI, 1.6, -1.4], hueco: 'cierre', volumen: [[FI - w, FI + w, 0, 0.4, 0, f * PASO], m.volumenDe('gato', FI + (movil ? 0 : 5.4), movil ? -4.4 : -3.2, movil ? 2 : 2.2)], como: { max: 2, ax: 0.5, ay: movil ? 1 : 0.8 }, niebla: [17, 34], paralaje: [0.9, 0.4] });
      m.anclar(FI, movil ? 0 : -0.7);
      return;
    }
    const bx = (movil ? 9.2 : 15.2) * PASO, z1 = (movil ? 19.6 : 11.6) * PASO, wE = (movil ? 5 : 12) * PASO + PW / 2;
    m.corrida = de > 0 ? D.y + m.altoP * (1 - de) : J.fuera;
    m.camara(
      { pos: movil ? [0, 27, 42] : [0, 8.4, 16.5], mira: movil ? [0, 0.6, 3.4] : [0, 1.5, 0], hueco: 'entrada', volumen: [[-bx, bx, 0, 0.5, movil ? -7.6 : 0, z1], [-1.6, 1.6, 0, yR, zz, zz]], como: { max: 2.6, ax: 0.5, ay: 1 }, niebla: movil ? [58, 92] : [26, 46], paralaje: [0.7, 0.3] },
      { k: zoom, pos: [0, yR + 0.3, zz + e * 2.9], mira: [0, yR + 0.3, zz], hueco: 'boca', volumen: [-MEDIA * e, MEDIA * e, yR, yR, zz, zz], como: { max: 9, ax: 0.5, ay: 0 }, niebla: [14, 30], paralaje: [0, 0] },
      { k: ej, pos: movil ? [EJ + 0.8, 10, 24] : [EJ + 2.6, 6.2, 17.5], mira: [EJ, 1.5, -1], hueco: 'ejemplo', volumen: [[EJ - wE, EJ + wE, 0, movil ? 2.6 : PH, movil ? 1 : -0.3, movil ? 6.2 : 4.8], [EJ - 6, EJ + 6, 0, 0.2, 4, movil ? 6.2 : 6.1], [EJ - 2, EJ + 2, 0, movil ? 3.7 : 5, -5, -4]], como: { max: 2.4, ax: 0.5, ay: movil ? 0.5 : 0.75 }, niebla: movil ? [30, 52] : [22, 40], paralaje: [1, 0.4] },
      { k: de, pos: [DE, ALTO_R * 2.6, 9], mira: [DE, ALTO_R * 2.6, 0], hueco: 'demo', volumen: [DE - MEDIA * 2.6, DE + MEDIA * 2.6, ALTO_R * 2.6, ALTO_R * 2.6, 0, 0], como: { max: 9, ax: 0.5, ay: 0 }, niebla: [11, 21], paralaje: [0, 0] },
    );
    if (de > 0.5) m.anclar(DE, -1); else if (ej > 0.4) m.anclar(EJ, movil ? -1.4 : -2.2); else m.anclar(0, movil ? 4 * PASO : 0);
  }

  /** Bloques que se hunden con peso, y el aviso de que se pueden pisar. */
  private teclas(dt: number, calma: boolean) {
    const { num, m } = this;
    if (estado.marcas !== this.vistas.marcas || estado.cortes !== this.vistas.cortes) {
      const k = num.bloques.findIndex((b) => b.d === (estado.cortes !== this.vistas.cortes ? 10 : estado.cifra));
      if (k >= 0) { this.hunde[k] = 1; this.mira = 1.1; this.hunden = 0.3; if (!calma) m.suelo.golpe(num.bloques[k].cx * PASO, num.bloques[k].cz * PASO, 0.4); }
      this.vistas.marcas = estado.marcas;
      if (estado.cortes === this.vistas.cortes) { this.cintas[this.cinta].imprimir(estado.cinta); this.pend = calma ? 0 : Math.min(this.pend + RENGLON, RENGLON * 2); }
    }
    const invita = estado.marcas || calma ? -1 : Math.floor((this.m.t / 0.9) % 14);
    num.bloques.forEach((b, k) => {
      this.hunde[k] = Math.max(0, this.hunde[k] - dt / 0.42);
      const h = this.hunde[k], sobre = this.sobre === k || (estado.foco >= 0 && b.d === estado.foco);
      num.alto[k] = h > 0.55 ? -0.1 : sobre ? 0.74 : k === invita ? 0.66 : 0.52;
      num.tinte[k] = Math.max(h, sobre ? 0.55 : k === invita ? 0.3 : 0);
    });
    num.mover(dt);
  }

  /** La cinta 3D: monto de la entrada, papel que los pasos empujan hacia arriba y punta rizada de la boleta de la demo. */
  private papel(c: Cuadro, zoom: number, P: Tramo, enCaja: boolean, enDemo: boolean) {
    const { m } = this, { dt, calma } = c, T = estado.tira, ppz = T.ancho / (MEDIA * 2), g = m.zip.grupo;
    this.hunden = Math.max(0, this.hunden - dt); this.mira = Math.max(0, this.mira - dt);
    if (enCaja && this.hunden > 0) m.zip.extra.tecla = BARRIGA[estado.cortes !== this.vistas.cortes ? 10 : estado.cifra] ?? -1;
    if (enCaja && this.mira > 0) { const k = this.num.bloques.findIndex((b) => b.d === estado.cifra); if (k >= 0) m.atencion = this.num.centro(k, W); }
    if (estado.cortes !== this.vistas.cortes) {
      this.vistas.cortes = estado.cortes;
      if (!calma) { this.suelta.t = 0; this.enPapel(0, 0, this.suelta.p); this.cinta = 1 - this.cinta; }
      this.cintas[this.cinta].imprimir(estado.cinta); this.largo = 0.3; this.pend = 0;
    }
    this.pend = Math.max(0, this.pend - dt * 0.9);
    this.largo = seguir(this.largo, 1.22 + Math.min(5, estado.cinta.length - 1) * RENGLON * 0.45, calma ? 99 : 5, dt);
    const viva = this.cintas[this.cinta].tira, otra = this.cintas[1 - this.cinta].tira;
    // El papel de la entrada se despide hacia arriba, empujado por el de los pasos.
    const sube = enDemo ? estado.salio / (estado.boletaAncho / (MEDIA * 2)) : P.y > -1e5 ? Math.max(0, (T.ranura + P.y - T.arriba) / ppz) : 0;
    viva.mesh.visible = enDemo || (enCaja && sube < 1.6);
    if (viva.mesh.visible) {
      if (enDemo) viva.dar({ desde: sube, largo: sube + 0.42, rizo: 0.12, vuelta: 3.6, avance: LARGO * 0.62 - sube });
      else viva.dar({ desde: sube, largo: this.largo + sube + zoom * 0.9, rizo: 0.17, vuelta: 3.9, avance: this.pend - sube });
      this.enPapel(0, 0, viva.mesh.position); viva.mesh.quaternion.copy(g.quaternion); viva.mesh.scale.copy(g.scale);
    }
    this.tapon.visible = (enCaja && sube > 0) || enDemo;
    if (this.tapon.visible) { this.enPapel(0, -0.735, this.tapon.position, 0.022); this.tapon.quaternion.copy(g.quaternion); this.tapon.scale.copy(g.scale); }
    this.umbral.visible = (enCaja && zoom > 0.9 && !estado.doblando) || (enDemo && estado.salio > 4);
    if (this.umbral.visible) { this.enPapel(0, 0.045, this.umbral.position, 0.003); this.umbral.quaternion.copy(g.quaternion); this.umbral.scale.copy(g.scale); }
    this.suelta.t += dt;
    const s = this.suelta.t; otra.mesh.visible = enCaja && s < 1.5;
    if (otra.mesh.visible) {
      otra.mesh.position.set(this.suelta.p.x + s * 3.4, this.suelta.p.y + s * 3.4 - s * s * 7.2, this.suelta.p.z + s * 4.6);
      otra.mesh.rotation.set(s * 1.2, s * 0.7, -s * 1.5); otra.mesh.scale.copy(g.scale);
    }
  }

  /** A los lados del papel: el contador de teclas y lo que pasa en cada paso. En pantallas angostas solo queda el sello. */
  private objetos(c: Cuadro, ver: boolean, P: Tramo, zoom: number) {
    const { m } = this, { dt, calma } = c, T = estado.tira, ppz = T.ancho / (MEDIA * 2), g = m.zip.grupo, e = g.scale.x, lado = (m.vw - T.ancho) / 2, ancho = ver && lado > 190;
    this.pasoS = calma ? estado.paso : seguir(this.pasoS, estado.paso, 9, dt);
    const p = this.pasoS, cual = Math.floor(estado.paso + 0.08), cx = (T.ancho + lado) / 2 / ppz, esc = Math.min(1.12, (lado * 0.7) / (0.66 * ppz)), cy = (T.ranura - m.vh * 0.255) / ppz;
    const K = this.contador; K.mesh.visible = ancho;
    if (ancho) {
      K.poner(cual < 0 ? ' ' : estado.paso > 4.86 ? 'v' : String(Math.min(5, cual + 1))); K.mover(dt, calma, c.px);
      const k = Math.min((lado * 0.62) / (5 * K.paso * ppz), (m.vh * 0.37) / (7 * K.paso * ppz)), entra = suave(0.55, 1, zoom);
      this.enPapel(-cx - (1 - entra) * 0.9, cy, K.mesh.position); K.mesh.scale.setScalar(e * k); K.mesh.rotation.set(-c.py * 0.12, 0.26 + c.px * 0.16, 0);
    }
    this.toque = Math.max(0, this.toque - dt / 0.9);
    const vuelta = calma ? 0 : this.toque;
    const pon = (o: THREE.Object3D, i: number, dx = 0, dy = 0) => {
      const a = p - i, on = ancho && a > -0.12 && a < 1.2;
      o.visible = on;
      if (!on) return 0;
      const y = a < 0.16 ? -1.4 * Math.pow(1 - sujetar((a + 0.12) / 0.28), 2) : a > 0.86 ? 1.4 * Math.pow(sujetar((a - 0.86) / 0.34), 2) : 0;
      this.enPapel(cx + dx, cy + y + dy + (calma ? 0 : Math.sin(c.t * 1.3 + i) * 0.012), o.position); o.scale.setScalar(e * esc);
      o.rotation.set(-c.py * 0.14, -0.3 + c.px * 0.2 + (calma ? 0 : Math.sin(c.t * 0.9 + i) * 0.04) + (o === this.tocado && o !== this.campana ? (1 - Math.pow(1 - vuelta, 3)) * -6.283 : 0), 0);
      return a;
    };
    pon(this.globo, 0); pon(this.precios.grupo, 1); this.precios.mover(dt, sujetar(Math.floor((p - 1.12) * 5), 0, 3), calma);
    const b = pon(this.campana, 3, 0, 0.26);
    if (b && !calma) this.campana.rotation.z = Math.sin(c.t * 11) * (0.34 * Math.max(0, Math.sin(c.t * 1.7)) * suave(0.05, 0.3, b) + (this.tocado === this.campana ? vuelta * 0.75 : 0));
    pon(this.estados.grupo, 4); this.estados.mover(dt, sujetar(Math.floor((p - 4.08) * 5), 0, 3), calma);
    // ---- Sello: baja, toca justo cuando su sitio pasa por media altura y se retira
    const y = T.arriba - P.y + estado.sello.y, f = y / m.vh, antes = this.sellado;
    this.sellado = f < 0.505;
    if (this.sellado && !antes && ver && !calma && f > 0.2) m.suelo.golpe(g.position.x, g.position.z, 0.5);
    this.sello.visible = ver && !calma && p > 1.86 && f > 0.34;
    if (this.sello.visible) {
      // Espera flotando a un lado, cae cuando su lugar pasa por media altura y se va hacia quien mira.
      const cae = suave(0.68, 0.5, f), va = suave(0.5, 0.35, f), entra = Math.pow(1 - sujetar((p - 1.86) / 0.3), 2), hx = ancho ? cx : T.ancho / 2 / ppz + 0.42, tx = estado.sello.x / ppz, ty = (T.ranura - y) / ppz;
      this.enPapel(mezclar(hx, tx, cae) + va * 0.75, mezclar(cy - entra * 1.4 + Math.sin(c.t * 1.3) * 0.012, ty, cae) + va * 0.45, this.sello.position, Math.sin(cae * Math.PI) * 0.22 + (1 - cae) * 0.12 + va * 1.1);
      const s = Math.max(1 - cae, va);
      this.sello.rotation.set(-0.55 * s - c.py * 0.1 * s, -0.62 * (1 - cae) + 0.7 * va + c.px * 0.16 * s, 0.12 + s * 0.3); this.sello.scale.setScalar(e * mezclar(Math.min(1.1, T.ancho / 420), 1.35 * esc, 1 - cae));
    }
  }

  /** La última hoja: queda quieta, se dobla mientras bajas y se va volando al taller. */
  private hojaQueVuela(c: Cuadro, U: Tramo, J: Tramo, e: number, zz: number) {
    const H = estado.hoja, T = estado.tira, ppz = T.ancho / (MEDIA * 2), o = this.pliego.mesh;
    estado.doblando = !c.calma && U.y > -H.y + 2;
    const viaje = sujetar(sujetar((U.dentro - 0.62) / 0.38) * 0.28 + sujetar(J.entra / 0.86) * 0.72);
    o.visible = estado.doblando && viaje < 0.995 && H.alto > 20;
    if (!o.visible) return;
    const clave = `${T.ancho}x${H.alto}`;
    if (clave !== this.calcado && estado.calcar) {
      this.calcado = clave;
      const k = Math.min(2, 900 / Math.max(T.ancho, H.alto)); this.calco.width = Math.round(T.ancho * k); this.calco.height = Math.round(H.alto * k);
      const x = this.calco.getContext('2d')!; x.scale(k, k); estado.calcar(x, T.ancho, H.alto); this.texCalco.dispose(); this.texCalco.needsUpdate = true;
    }
    const alto = H.alto / ppz, dobla = sujetar((U.dentro - 0.02) / 0.58), arriba = (T.ranura - H.y) / ppz, y0 = ALTO_R * e + (arriba - alto / 2) * e;
    this.pliego.medir(MEDIA * 2, alto);
    // El avión va siempre un poco por delante de la cámara: la guía desde Zip hasta el lugar de Rosa.
    const m1 = this.m.movil, llega = this.lugar[1][0] * PASO, zf = this.lugar[1][1] * PASO + 0.2;
    const en = (v: number, o: THREE.Vector3) => o.set(
      EJ * recorrido(sujetar((v - 0.28) / 0.72) * 0.86) + curva(v, 0, 0, 0.14, m1 ? 0.25 : 1.2, 0.3, m1 ? 0.35 : 3.3, 0.55, m1 ? 0.5 : 4.6, 0.8, m1 ? 0.2 : 1.2, 1, llega),
      curva(v, 0, y0, 0.14, y0 + 0.5, 0.3, y0 + 0.3, 0.55, 6.6, 0.8, 5.2, 1, 1.5), curva(v, 0, zz, 0.14, zz + 0.8, 0.3, zz + 1.6, 0.55, 1, 0.8, 2.2, 1, zf));
    en(viaje, S); en(Math.min(1, viaje + 0.012), V); W.set(0.15, 0.75, 0.7); V.sub(S).addScaledVector(UNO.set(0, 0, 1), -0.02);
    const gira = suave(0.02, 0.24, viaje);
    o.quaternion.identity(); if (gira > 0) o.quaternion.slerp(apuntar(QQ, V, W.normalize()), gira);
    if (dobla > 0.05 && viaje < 0.05) o.quaternion.premultiply(QH.setFromAxisAngle(ARRIBA, Math.sin(dobla * Math.PI) * 0.28));
    const esc = mezclar(e, 1.7, suave(0.1, 0.8, viaje));
    o.scale.setScalar(esc); o.position.set(0, (alto / 2) * esc, 0).applyQuaternion(o.quaternion).add(S);
    this.pliego.doblar(dobla);
  }

  /** Cinco papeles frente al taller: sin seguimiento el teclado se los traga; con seguimiento, vuelven. */
  private ejemplo(c: Cuadro, ver: boolean, ej: number) {
    const { m } = this, { dt, calma, movil } = c, esc = movil ? 0.98 : 1;
    this.taller.visible = ver; this.hojas.forEach((h) => (h.tira.mesh.visible = ver));
    if (!ver) return;
    const v = this.vistas, cambio = v.dia !== estado.dia || v.seg !== estado.seguimiento;
    if (cambio) {
      if (v.dia >= 0 && !calma && ej > 0.6) { m.suelo.golpe(EJ, 0.5, 0.45); if (estado.seguimiento && estado.dia >= 2 && (!v.seg || v.dia < 2)) { this.avisa = 0; m.reaccionar('asiente'); } }
      v.dia = estado.dia; v.seg = estado.seguimiento;
    }
    this.avisa += dt;
    this.brillo = seguir(this.brillo, 1, 3, dt);
    this.taller.position.set(EJ + (movil ? -1.2 : 0.6), 0.02, movil ? -7 : -6.1); this.taller.scale.setScalar(movil ? 2.5 : 3); this.taller.rotation.y = -0.12;
    this.matE.luz.value = seguir(this.matE.luz.value, estado.seguimiento ? 0.1 : 0.9, 4, dt);
    this.hojas.forEach((h, i) => {
      const e = estado.papeles[i], nace = calma ? +(ej > 0.5) : PAPELES[i].cliente === 'Rosa' ? suave(0.93, 1, ej) : suave(0.42 + i * 0.07, 0.7 + i * 0.07, ej);
      if (!e) return;
      h.escribir(e.estado, e.cerrada ? 'grafito' : e.turno === 1 ? 'lavanda' : 'gris');
      // Con seguimiento el papel espera a que le llegue su recordatorio.
      const espera = this.avisa < 0.55 + i * 0.12 && !e.cerrada;
      h.asoma = calma ? e.alto : seguir(h.asoma, espera ? Math.min(h.asoma, e.alto) : e.alto, espera ? 0.5 : 4.2, dt);
      const o = h.tira.mesh; o.scale.set(esc, esc, esc);
      o.position.set(EJ + this.lugar[i][0] * PASO, -(1 - h.asoma * nace) * PH * esc - 0.02, this.lugar[i][1] * PASO);
      o.rotation.y = 0;
      o.material.color.copy(CLARO).lerp(OLVIDO, estado.seguimiento || e.cerrada ? 0 : suave(0.85, 0.3, h.asoma) * 0.85);
    });
    // Los recordatorios salen de Zip, uno para cada papel sin noticias.
    this.aviones.visible = this.avisa < 1.5;
    if (this.aviones.visible) {
      this.enPapel(0, 0.1, S);
      let n = 0;
      for (let i = 0; i < 5; i++) {
        if (PAPELES[i].cliente === 'Rosa') continue;
        const t = sujetar((this.avisa - n * 0.12) / 0.8), x = EJ + this.lugar[i][0] * PASO, zp = this.lugar[i][1] * PASO + 0.9, arco = Math.sin(t * Math.PI) * 2.6;
        V.set(mezclar(S.x, x, t), mezclar(S.y, 0.9, t) + arco, mezclar(S.z, zp, t)); W.set(x - S.x, 0.9 - S.y + Math.cos(t * Math.PI) * 8, zp - S.z);
        apuntar(QQ, W, ARRIBA); this.aviones.setMatrixAt(n++, M4.compose(V, QQ, UNO.setScalar(t > 0 && t < 1 ? 1.15 : 0.0001)));
      }
      for (; n < AVIONES; n++) this.aviones.setMatrixAt(n, M4.makeScale(0.0001, 0.0001, 0.0001));
      this.aviones.instanceMatrix.needsUpdate = true;
    }
  }

  /** De noche, el teclado muestra el monto y una bandada de cotizaciones sigue al cursor. */
  private cierre(c: Cuadro, ver: boolean) {
    const { m } = this, { dt, calma, movil } = c;
    if (!ver) return;
    if (this.leido !== estado.letrero) { this.leido = estado.letrero; this.lineas = paginas(estado.letrero, movil ? 19 : 33, 2)[0] ?? []; if (!calma) m.suelo.golpe(FI, 2, 0.7); }
    this.aviones.visible = true; this.posa = Math.max(0, this.posa - dt);
    const g = m.zip.grupo.position, r = movil ? 0.52 : 1, cur = c.suelo && !this.posa && !estado.boton;
    this.vuelo.forEach((a, i) => {
      const t = c.t * a.w * (1 + this.boton * 2.2) + a.f;
      if (calma) { V.set(FI + ((i % 7) - 3) * 1.9 * r, 0.42, -2.4 - Math.floor(i / 7) * 1.5); a.p.copy(V); a.v.set(Math.sin(a.f), 0.05, Math.cos(a.f)); }
      else {
        // Vuelan en ronda; el cursor los llama, un toque los hace bajar y el botón los pone alrededor de Zip.
        V.set(FI + (movil ? 0 : 5) + Math.cos(t) * a.r * (movil ? 0.52 : 0.8), a.h * (movil ? 0.86 : 1), -2 + Math.sin(t) * a.r * 0.6);
        if (cur) { W.copy(c.suelo!).setY(1.6 + (i % 5) * 0.5); W.x += Math.cos(t * 2) * 1.7; W.z += Math.sin(t * 2) * 1.7; V.lerp(W, i % 3 ? 0.72 : 0.2); }
        if (this.posa > 0) { const b = (i / AVIONES) * 6.283; V.set(this.punto.x + Math.cos(b) * 1.9, 0.5 + (i % 2) * 0.3, this.punto.z + Math.sin(b) * 1.5); }
        if (this.boton > 0.01) { const b = c.t * 1.5 + (i / AVIONES) * 6.283; W.set(g.x + Math.cos(b) * (movil ? 1.9 : 3), g.y + 0.9 + Math.sin(b * 2) * 0.35, g.z + Math.sin(b) * (movil ? 1.4 : 2.1)); V.lerp(W, this.boton); }
        W.copy(a.p); a.p.lerp(V, 1 - Math.exp(-2.6 * dt)); W.subVectors(a.p, W).divideScalar(Math.max(dt, 1e-3)); a.v.lerp(W, 1 - Math.exp(-5 * dt));
      }
      if (a.v.lengthSq() < 1e-4) a.v.set(1, 0, 0);
      apuntar(QQ, a.v, S.set(-a.v.z * 0.12, 1, a.v.x * 0.12)); this.aviones.setMatrixAt(i, M4.compose(a.p, QQ, UNO.setScalar(movil ? 0.8 : 1.15)));
    });
    this.aviones.instanceMatrix.needsUpdate = true;
  }
}
const CIFRAS = [0, 1, 2, 3, 4, 5].map((n) => letrero(String(n)));
