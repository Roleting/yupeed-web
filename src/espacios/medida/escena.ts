import * as THREE from 'three';
import { Espacio, type Cuadro } from '../../motor/espacio';
import { arco } from '../../motor/formas';
import { COLOR } from '../../motor/piezas';
import { PASO, type Patron, type Suelo } from '../../motor/suelo';
import { materialPiezas } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { Doble, geoGarra, geosCubo, H, LADO, LETRERO, PLACA, TOLDO, U } from './cubo';
import { estado, type Rect } from './estado';
import { Giros } from './giros';
import { CAPAS } from './logica';
import { DOS, Losas, MEDIO, MEZCLA, suerte, TRES, UNO, type Losa, type Mosaico } from './losas';
import { Maqueta, PATIO } from './maqueta';
import { Masa } from './masa';
import { TOPE } from './quesera';

const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif', Q90 = Math.PI / 2;
/** Alto que ve la cámara a una unidad de distancia (32 grados). */
const VISTA = 2 * Math.tan((16 * Math.PI) / 180);
/** Zip chico y el lado de su cubo. */
const EA = 1.3, LA = 0.95, SA = LA / LADO;
/** Cubo gigante: su tapa son las 15 x 15 teclas del centro. Zip gigante asoma por detrás. */
const LB = (MEDIO * 2 + 1) * PASO, SB = (LB - 0.04) / LADO, EB = 8.2, CYB = -0.36 - H * SB, ZB = -LB / 2 - 0.74 * EB, YB = -0.8 * EB;
const LUCES = [0, 0.4, 0.72, 1], MOSAICOS: Mosaico[] = [MEZCLA, UNO, DOS, TRES];
/** Desde el nivel 3 el centro son losas de 3: el bloque se ve igual aunque gire un cuarto. */
const ISLA: Mosaico = (cx, cz, o) => (Math.abs(cx) <= MEDIO && Math.abs(cz) <= MEDIO ? TRES : MEZCLA)(cx, cz, o);
const TECLAS = ['Llega', 'Se revisa', 'Se pregunta', 'Se anota', 'Se copia', 'Se avisa', 'Se entrega'];
/** Recorrido de la escala: [avance del tramo, nivel]. En cada parada sigue alejándose un poco: nunca se detiene del todo. */
const PARADAS: [number, number][] = [[0, 0], [0.1, 0.06], [0.235, 0.97], [0.315, 1.04], [0.46, 1.97], [0.54, 2.03], [0.67, 2.97], [0.74, 3.03], [0.89, 4], [1, 4]];
const nivelDe = (u: number) => { for (let i = 1; i < PARADAS.length; i++) if (u <= PARADAS[i][0]) { const [a, x] = PARADAS[i - 1], [b, y] = PARADAS[i], t = (u - a) / (b - a); return mezclar(x, y, y - x > 0.5 ? t * t * (3 - 2 * t) : t); } return 4; };

/** «Suelo que cambia de escala»: un solo mundo metido dentro de sí mismo. Una tecla está en un local, el local en un cubo, el cubo en las manos de Zip y Zip, de pie sobre el cubo de otro Zip. */
export default class Medida extends Espacio {
  readonly losas = new Losas();
  private juego = new Giros((k, n) => this.encaja(k, n));
  private giros = new Giros((k) => { if (this.fase !== 'entrada') this.trueno(k); }, (k, n) => estado.alGirar?.(k, -n));
  private mat = materialPiezas(); private matA = materialPiezas();
  private chico = new THREE.Group(); private grande = new THREE.Group();
  private capaA: THREE.Group[] = []; private capaB: THREE.Group[] = [];
  private sueltas: { malla: THREE.Mesh; c: [number, number, number] }[] = [];
  private placaB: THREE.Mesh[] = []; private fachadaB: THREE.Object3D[] = [];
  private teclas!: THREE.InstancedMesh; private arcos!: THREE.InstancedMesh; private leyenda!: THREE.Mesh; private anota!: THREE.Mesh;
  private garras!: THREE.InstancedMesh; private fichas!: THREE.InstancedMesh;
  private rotulos: { x: CanvasRenderingContext2D; t: THREE.CanvasTexture; modo: string }[] = [];
  private doble!: Doble;
  private maqueta = new Maqueta();
  private F = new THREE.Vector3(0, 0.62, 2);
  private E1 = 2.7; private S = 1; private n = 0; private dentro = false;
  private fase = ''; private losa = 0; private luz = 0; private tocado = false; private tE = 0; private pista = 0;
  private sube = 0; private lucesA = 0; private pulsa = new Float32Array(7); private sobre = -1;
  private abre = [0, 0]; private tirando = ''; private dedo = 1;
  private fp = [0, 1, 2].map(() => ({ x: 0, y: 6, z: 0, e: 0, g: 0, t: 0 }));
  private gz = 0; private tallaS = 0.4; private regresa = 0; private ojo = new THREE.Vector3();
  private base: THREE.Object3D | null = null;

  async iniciar() {
    const g = this.grupo, G = geosCubo();
    // Letrero compartido por los dos cubos
    const let_ = this.textura(1000, 150, (x, w, h) => { x.fillStyle = '#151318'; x.font = `700 112px ${F}`; x.letterSpacing = '-6px'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Tu negocio', w / 2 - 3, h / 2 + 8); });
    const matLet = new THREE.MeshBasicMaterial({ map: let_, transparent: true, toneMapped: false });
    for (let k = 0; k < 3; k++) { const c = document.createElement('canvas'); c.width = 944; c.height = 1012; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.rotulos.push({ x: c.getContext('2d')!, t, modo: '' }); }
    const matR = this.rotulos.map((r) => new THREE.MeshBasicMaterial({ map: r.t, transparent: true, toneMapped: false }));
    for (const [grupo, capas, mat, gigante] of [[this.chico, this.capaA, this.matA, false], [this.grande, this.capaB, this.mat, true]] as const) {
      for (let c = 2; c >= 0; c--) { // de arriba hacia abajo, como la regla: Cuando, Si, Entonces
        const o = new THREE.Group(), fach = new THREE.Group(), k = 2 - c;
        fach.add(new THREE.Mesh(G.fachada[c], mat));
        if (c === 2) { const l = new THREE.Mesh(G.letrero, matLet); l.position.set(0, LETRERO.y, LETRERO.z); fach.add(l); }
        o.add(new THREE.Mesh(G.cuerpo[c], mat), fach);
        if (gigante) { const p = new THREE.Mesh(G.placa[c], mat); this.placaB.push(p); this.fachadaB.push(fach); o.add(p, new THREE.Mesh(G.texto[c], matR[k])); }
        capas.push(o); grupo.add(o);
      }
      g.add(grupo);
    }
    this.grande.position.set(0, CYB, 0); this.grande.scale.setScalar(SB);
    // Fachada por partes
    G.partes.forEach((p) => {
      const m = new THREE.Mesh(p.geo, this.matA); this.sueltas.push({ malla: m, c: p.centro }); this.chico.add(m);
      if (p.capa === 2) { const l = new THREE.Mesh(G.tercios[p.col], matLet); l.position.set(((p.col - 1) * LETRERO.w) / 3 - p.centro[0], LETRERO.y - p.centro[1], LETRERO.z - p.centro[2]); m.add(l); }
    });
    // La fila: siete teclas y los saltos que dibujan el proceso
    this.teclas = new THREE.InstancedMesh(new Masa().caja([0, 0, 0], [0.5, 0.5, 0.3], 0.13, 'blanco').geo(), this.matA, 7); this.teclas.frustumCulled = false;
    this.teclas.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(21), 3);
    for (let k = 0; k < 7; k++) this.teclas.setColorAt(k, k % 2 ? COLOR.blanco : COLOR.lavanda);
    this.arcos = new THREE.InstancedMesh(new Masa().pieza(arco(TOLDO.paso / 2, 0.055, 0.06, Math.PI), [0, 0, 0], 'lavanda', { luz: 0.8 }).torno([TOLDO.paso / 2, -0.12, 0], [[0.02, 0], [0.13, 0.2], [0.02, 0.21]], 'lavanda', { luz: 0.8 }, 10).geo(), this.matA, 6); this.arcos.frustumCulled = false;
    // Se dibuja en píxeles reales: con letras de menos de un píxel el lienzo recorta los bordes.
    const dos = (x: CanvasRenderingContext2D, t: string, cx: number, cy: number, s: number) => { const p = t.split(' '); x.fillStyle = '#151318'; x.font = `700 ${s}px ${F}`; x.letterSpacing = `${-0.05 * s}px`; x.textAlign = 'center'; x.textBaseline = 'middle'; p.forEach((q, i) => x.fillText(q, cx - 0.025 * s, cy + (i - (p.length - 1) / 2) * s * 0.93)); };
    const cartel = (w: number, h: number, ppu: number, f: (x: CanvasRenderingContext2D, W: number, H_: number) => void) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.textura(Math.round(w * ppu), Math.round(h * ppu), f), transparent: true, toneMapped: false, depthWrite: false })); q.position.set(0, TOLDO.y, TOLDO.z + 0.02); return q; };
    this.leyenda = cartel(7.84, 1, 130, (x) => TECLAS.forEach((t, k) => { if (k !== 3) dos(x, t, (k + 0.5) * TOLDO.paso * 130, 66, 27); }));
    this.anota = cartel(0.88, 0.48, 1150, (x, w, h) => dos(x, TECLAS[3], w / 2, h / 2 + 10, 208));
    this.chico.add(this.teclas, this.arcos, this.leyenda, this.anota);
    this.garras = new THREE.InstancedMesh(await geoGarra(), this.mat, 4); this.garras.frustumCulled = false; g.add(this.garras);
    this.fichas = new THREE.InstancedMesh(new Masa().caja([0, 0, 0], [0.62, 0.62, 0.2], 0.17, 'blanco').caja([0, 0.02, 0.17], [0.36, 0.09, 0.06], 0.05, 'grafito').geo(), this.mat, 3); this.fichas.frustumCulled = false; this.fichas.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(9).fill(1), 3); g.add(this.fichas);
    this.doble = new Doble(this.m.zip); g.add(this.doble.grupo);
    await this.maqueta.iniciar(); g.add(this.maqueta.grupo);
    this.maqueta.golpe = (x, z, f) => this.m.suelo.golpe(x, z, f); this.maqueta.duda = () => setTimeout(() => { if (this.fase === 'quesos') this.m.reaccionar('duda'); }, 1700);
    this.grupo.traverse((o) => { if (o instanceof THREE.Mesh) o.frustumCulled = o.frustumCulled && !(o.parent === this.grande); });
    for (const k of [0, 1, 2]) this.rotular(k, 'quesos');
  }
  private textura(w: number, h: number, f: (x: CanvasRenderingContext2D, w: number, h: number) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  /** Escribe las cuatro caras de una capa. La cara 1 lleva la regla de la quesera hasta que empieza la demo. */
  private rotular(k: number, modo: 'quesos' | 'demo') {
    const r = this.rotulos[k]; if (r.modo === modo) return; r.modo = modo;
    const { x } = r, W = 944, A = 253, { nombre, caras } = CAPAS[k], ajena = ['llega la leche', `pasa de ${TOPE} grados`, 'aparta el porongo'][k];
    x.clearRect(0, 0, W, A * 4); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#151318';
    for (let c = 0; c < 4; c++) {
      if (modo === 'quesos' && c === 0) continue; // ahí está la fachada
      const t = modo === 'quesos' && c === 1 ? ajena : caras[(c + 2) % 4].texto, y = c * A;
      x.letterSpacing = '-1px'; x.font = `400 44px ${F}`; x.fillText(nombre, 34, y + 60);
      let s = 86, L: string[] = [];
      const parte = () => { x.font = `700 ${s}px ${F}`; x.letterSpacing = `${-0.05 * s}px`; const o: string[] = []; let l = ''; for (const p of t.split(' ')) { const q = l ? `${l} ${p}` : p; if (x.measureText(q).width > W - 64 && l) { o.push(l); l = p; } else l = q; } o.push(l); return o; };
      while ((L = parte()).length > 2 || (L.length === 2 && s > 78)) s -= 2;
      L.forEach((l, i) => x.fillText(l, 32, y + (L.length === 1 ? 168 : 144) + i * s * 0.98));
    }
    r.t.needsUpdate = true;
  }

  /* -------------------------------------------------- Entrar y salir */
  entrar() {
    this.base = this.m.escena.children.find((o) => o instanceof THREE.Mesh && o.geometry.type === 'PlaneGeometry') ?? null;
    this.instalar(); this.fase = '';
    this.losa = this.luz = 0; this.tocado = false; this.tE = 0; this.pista = 0; estado.pide = [];
    for (let k = 0; k < 3; k++) { this.juego.poner(k, 0); this.juego.ang[k] = this.m.calma ? 0 : [Math.PI, 0, -Math.PI][k]; }
    this.maqueta.reiniciar();
  }
  private instalar() {
    this.losas.instalar(this.m.suelo);
    // La base oscura del teclado mide lo mismo que lo que queda de él.
    this.losas.despues = (s) => { const b = this.base; if (!b) return; const c = suave(0.05, 0.45, this.losas.corte), l = (LB - 0.1) / 60; b.visible = c < 0.999; b.scale.set(mezclar((s.cols * PASO - 0.1) / 60, l, c), 1, mezclar((s.filas * PASO - 0.1) / 60, l, c)); if (c > 0) { b.position.x *= 1 - c; b.position.z *= 1 - c; } };
  }
  salir() { this.losas.soltar(); this.m.zip.extra = {}; }
  alMedir() { if (this.losas.activa) this.instalar(); }

  private irAFase(f: string) {
    if (f === this.fase) return;
    this.fase = f;
    const s = this.m.suelo;
    s.ponerPatron(f === 'entrada' ? this.pEntrada : f === 'quesos' ? this.maqueta.patron : f === 'cierre' ? this.pCierre : this.pIsla);
  }

  /* ------------------------------------------------ Relieve del suelo */
  private pEntrada: Patron = (cx, cz, t) => {
    const l = this.losas.en(cx, cz, L0), d = Math.hypot(l.x, l.z), s = suerte(l.x, l.z), n = this.losa, texto = this.m.movil ? (l.z > 3 ? 0.12 : 1) : l.x < -1.4 && l.z > -9 ? 0.1 : 1, a = suave(4, 13, d) * texto;
    if (n === 1) return [Math.sin(d * 0.75 - t * 1.5) * 0.13 * suave(2, 6, d) * texto + (s > 0.92 ? a * 0.9 : 0), s > 0.9 && texto === 1 ? 0.95 : 0];
    if (n === 2) return [a * (0.12 + Math.floor(s * 4) * 0.28), texto === 1 && (Math.round(l.x / 2) + Math.round(l.z / 2)) % 4 === 0 ? 0.85 : 0];
    if (n === 3) return [a * (0.1 + s * 1.05), s > 0.72 && texto === 1 ? 0.95 : 0];
    return [a * (0.08 + s * (l.n === 1 ? 1.7 : l.n === 2 ? 1.05 : 0.55)), texto === 1 && suerte(l.x, l.z, 3) > 0.84 ? 0.9 : 0];
  };
  /** Igual por los cuatro lados: puede girar un cuarto sin que se note el empalme. */
  private pIsla: Patron = (cx, cz, t) => {
    const l = this.losas.en(cx, cz, L0), a = Math.max(Math.abs(l.x), Math.abs(l.z)), b = Math.min(Math.abs(l.x), Math.abs(l.z));
    if (a <= MEDIO) { const late = 0.5 + 0.5 * Math.sin(t * 1.4 - a); return [a > 5 ? 0.12 + (b > 5 ? 0.16 : 0) : 0, this.n < 3.2 && l.z > 1 ? 0 : a > 5 && b > 5 ? 0.95 : a > 5 && b < 1 ? 0.35 + late * 0.4 : 0]; }
    return [0.05 + suerte(l.x, l.z) * 0.6 * suave(7, 12, a), l.z < 0 && suerte(l.x, l.z, 3) > 0.86 ? 0.8 : 0];
  };
  private pCierre: Patron = (cx, cz) => {
    const l = this.losas.en(cx, cz, L0), d = Math.hypot(l.x, l.z), s = suerte(l.x, l.z, 5);
    return [suave(4, 12, d) * s * 0.5, d < 1.2 ? 0.9 : s > 0.9 ? 0.8 : 0];
  };

  /* ----------------------------------------------------- Interacción */
  private encaja(k: number, n: number) {
    const armado = this.juego.meta.every((v) => v % 4 === 0);
    this.luz = armado ? 0 : (((this.luz + n) % 4) + 4) % 4; this.losa = armado ? 0 : k + 1;
    this.losas.poner(MOSAICOS[this.losa], 0, 0, 12);
    if (!this.m.calma) { this.m.suelo.golpe(0, 0.6, 0.9); this.m.zip.estallar(armado ? 0.3 : 0.1); }
    if (armado) this.m.reaccionar('salta');
    estado.alEncajar?.({ capa: k, losa: this.losa, luz: this.luz });
  }
  /** Una capa gigante cae en su sitio. */
  private trueno(k: number) { if (this.m.calma) return; if (k === 0) this.m.suelo.golpe(0, 0, 0.8); this.gz = 1; }
  private capaEn(x: number, y: number): number {
    const p = this.m.puntoEn(x, y, 'z', this.E1 * 0.6);
    return p ? 2 - sujetar(Math.floor((p.y / this.E1 - 0.07) / 0.5), 0, 2) : 1;
  }
  private capaReglas(x: number, y: number): number { const p = this.m.puntoEn(x, y, 'z', LB / 2); return !p || Math.abs(p.x) > LB * 0.72 || p.y > 0.8 || p.y < -LB - 1.2 ? -1 : sujetar(Math.floor((-0.36 - p.y) / (LB / 3)), 0, 2); }
  private get jugando() { return this.m.tramoDe('zoom').entra < 0.35; }
  private get enReglas() { return this.fase === 'reglas' && this.m.tramoDe('reglas').entra > 0.6 && this.m.tramoDe('cierre').entra <= 0; }
  alArrastrar(dx: number, _dy: number, fase: 0 | 1 | 2, x: number, y: number) {
    if (fase === 0) {
      this.tirando = this.jugando ? 'juego' : this.enReglas ? 'giros' : '';
      const k = this.tirando === 'juego' ? this.capaEn(x, y) : this.tirando ? this.capaReglas(x, y) : -1;
      if (k < 0) { this.tirando = ''; return; }
      const h = this.m.huecos[this.tirando === 'juego' ? 'entrada' : 'reglas']; this.dedo = 2.5 / Math.max(180, (h?.w ?? this.m.vw) * 0.62);
      (this.tirando === 'juego' ? this.juego : this.giros).tomar(k); this.tocado = true;
    }
    const g = this.tirando === 'juego' ? this.juego : this.tirando === 'giros' ? this.giros : null;
    if (!g) return;
    if (fase === 1) g.mover(dx * this.dedo); else if (fase === 2) { g.soltar(); this.tirando = ''; }
  }
  alTocar(x: number, y: number): boolean {
    if (this.jugando) { const p = this.m.puntoEn(x, y, 'z', this.E1 * 0.6); if (!p || Math.abs(p.x) > this.E1 * 0.95 || p.y < -0.2 || p.y > this.E1 * 2.1) return false; this.tocado = true; this.juego.girar(this.capaEn(x, y), p.x < 0 ? -1 : 1); return true; }
    if (this.enReglas) { const k = this.capaReglas(x, y); if (k < 0) return false; estado.alGirar?.(k, 1); return true; }
    const k = this.teclaEn(x, y); if (k >= 0) { this.pulsa[k] = 1.6; this.lucesA = 0; return true; }
    if (this.dentro && this.n > 1.6 && this.n < 3.1) { this.lucesA = -0.6; this.m.reaccionar('asiente'); return true; }
    return false;
  }
  alPasar(x: number, y: number): boolean {
    if (this.jugando) { const p = this.m.puntoEn(x, y, 'z', this.E1 * 0.6); const si = !!p && Math.abs(p.x) < this.E1 * 0.95 && p.y > 0 && p.y < this.E1 * 2; if (si && !this.m.calma) this.juego.tentar(this.capaEn(x, y), 0.55); return si; }
    if (this.enReglas) { const k = this.capaReglas(x, y); if (k >= 0 && !this.m.calma) this.giros.tentar(k, 0.22); return k >= 0; }
    this.sobre = this.teclaEn(x, y); return this.sobre >= 0;
  }
  private teclaEn(x: number, y: number) {
    if (!this.dentro || this.n < 0.6 || this.n > 1.5) return -1;
    const p = this.m.puntoEn(x, y, 'z', this.F.z); if (!p) return -1;
    const k = Math.round((p.x - this.F.x) / this.S / TOLDO.paso) + 3;
    return Math.abs(p.y - this.F.y) < this.S * 0.6 && k >= 0 && k < 7 ? k : -1;
  }

  /* -------------------------------------------------------- Cuadro */
  actualizar(c: Cuadro) {
    const { m } = this, { dt, movil, calma } = c, s = m.suelo, vw = m.vw, vh = m.vh;
    const P = c.tramo('zoom'), Q = c.tramo('quesos'), D = c.tramo('reglas'), C = c.tramo('cierre');
    this.tE += dt;
    const E1 = (this.E1 = movil ? 2.05 : 2.7), Fo = this.F.set(0, 0.62, E1 * 0.75 + 0.03);
    const cierra = C.entra > 0.02, baja = cierra ? 1 : entraSale(suave(0.05, 0.86, P.entra)), dentro = (this.dentro = P.entra > 0.9);
    let n = nivelDe(P.dentro); if (calma) n = P.dentro < 0.17 ? 0 : P.dentro < 0.39 ? 1 : P.dentro < 0.61 ? 2 : P.dentro < 0.82 ? 3 : 4;
    this.n = n; estado.nivel = n;
    const kQ = entraSale(suave(0.06, 0.95, Q.entra)), kD = entraSale(suave(0.06, 0.92, D.entra)), enQ = Q.entra > 0.04, enD = D.entra > 0.3;
    this.irAFase(cierra ? 'cierre' : !dentro ? 'entrada' : enD ? 'reglas' : Q.entra > 0.34 ? 'quesos' : 'isla');

    // ---- Tamaño aparente de la tecla en cada escala, en píxeles
    const A0 = movil ? Math.min(vh * 1.03, vw * 1.92) : vw * 1.02, A1 = movil ? vw / 4.7 : (vw * 0.82) / 7.84, A2 = movil ? Math.min((vw * 0.95) / LADO, (vh * 0.56) / LADO) : Math.min(vh * 0.86, vw * 0.5) / LADO;
    const f = sujetar(n), g = sujetar(n - 1), ap = n < 1 ? A0 * Math.pow(A1 / A0, f) : A1 * Math.pow(A2 / A1, g), ini = 1 + (1 - sujetar(P.dentro * 14)) * 0.12;
    const d2 = (SA * vh) / (VISTA * A2), d = mezclar(1.15, d2, sujetar(n / 2)), S = (this.S = n >= 2 ? SA : (ap * ini * d * VISTA) / vh);
    // Dónde queda la tecla en la pantalla: así la página tiene sitio para su texto
    const px0 = vw / 2, py0 = vh / 2, px1 = vw / 2, py1 = vh * (movil ? 0.6 : 0.66), px2 = movil ? vw / 2 : vw * 0.665, py2 = (movil ? vh * 0.37 : vh * 0.505) - TOLDO.y * A2;
    const X = n < 1 ? mezclar(px0, px1, suave(0, 1, f)) : mezclar(px1, px2, suave(0, 1, g)), Y = n < 1 ? mezclar(py0, py1, suave(0, 1, f)) : mezclar(py1, py2, suave(0, 1, g)), un = (d * VISTA) / vh;
    const cx = Fo.x - (X - vw / 2) * un, cy = Fo.y + (Y - vh / 2) * un;

    // ---- Capas del cubo gigante: fachada, regla de la quesera y reglas de la demo
    const giro4 = n >= 4 && P.dentro > 0.925;
    for (let k = 0; k < 3; k++) {
      const demo = D.entra > 0.36 + k * 0.13, meta = demo ? -2 - estado.vueltas[k] : (k === 0 ? giro4 : Q.entra > 0.3 + k * 0.16) || enQ && Q.entra > 0.9 ? -1 : 0;
      if (this.giros.tira !== k && this.giros.meta[k] !== meta) this.giros.girar(k, meta - this.giros.meta[k]);
      const fuera = demo && Math.abs(this.giros.ang[k]) > 2.9; if (fuera) this.rotular(k, 'demo'); else if (!demo) this.rotular(k, 'quesos');
      this.fachadaB[k].visible = !fuera && !(demo && this.placaB[k].visible); this.placaB[k].visible = !this.fachadaB[k].visible;
    }
    this.giros.actualizar(dt, calma);
    this.capaB.forEach((o, k) => { o.rotation.y = this.giros.ang[k]; });
    const quieta = giro4 && Math.abs(this.giros.ang[0] + Q90) < 0.06; this.regresa = calma ? (quieta ? Q90 : 0) : seguir(this.regresa, quieta ? Q90 : 0, quieta ? 3.2 : 14, dt);
    const capaT = enQ ? -Q90 : this.giros.ang[0], angA = capaT + this.regresa;
    this.capaA.forEach((o, k) => { o.rotation.y = k === 0 ? capaT : 0; });

    // ---- Cubo chico: de la tecla al local, armado por partes
    const queda = 1 - suave(0.06, 0.3, Q.entra), verA = dentro && !cierra && queda > 0.01;
    this.chico.visible = verA;
    if (verA) {
      const armada = n >= 2, co = Math.cos(angA), si = Math.sin(angA), zc = Fo.z - S * TOLDO.z, yc = Fo.y - S * TOLDO.y, sq = S * queda;
      const gira = n > 3.5; this.chico.position.set(gira ? zc * si : Fo.x, gira ? yc * queda : yc, gira ? zc * co : zc); this.chico.rotation.y = gira ? angA : 0; this.chico.scale.setScalar(sq);
      this.capaA.forEach((o) => (o.visible = armada));
      this.sueltas.forEach((q, k) => { q.malla.visible = !armada; if (armada) return; const orden = [4, 1, 3, 0, 5, 2, 7, 6, 8].indexOf(k), w = calma ? 1 : orden === 0 ? 1 : saleRebote(sujetar((n - 1.1 - orden * 0.075) / 0.26), 1.2), [x, y, z] = q.c, l = (1 - w) * 1.5; q.malla.visible = orden === 0 || w > 0.02; q.malla.position.set(x * (1 + l * 1.3), y * (1 + l * 1.3), z + (1 - w) * Math.min(9, (0.55 * d) / S)); q.malla.rotation.set((1 - w) * 0.9 * Math.sign(y || 1), (1 - w) * 1.1 * Math.sign(x || 1), 0); });
      const fila = n < 2.9; this.teclas.visible = !armada; this.leyenda.visible = this.anota.visible = fila; this.arcos.visible = n > 0.6 && n < 2.6;
      if (!armada) {
        for (let k = 0; k < 7; k++) {
          const paso = calma ? 0 : Math.max(0, 1 - Math.abs(n - (0.79 + k * 0.045)) / 0.05); this.pulsa[k] = seguir(this.pulsa[k], Math.max(paso, this.sobre === k ? 0.8 : 0), 12, dt);
          M4.makeTranslation((k - 3) * TOLDO.paso, TOLDO.y - this.pulsa[k] * 0.03, TOLDO.z - 0.3 - this.pulsa[k] * 0.22); this.teclas.setMatrixAt(k, M4);
        }
        this.teclas.instanceMatrix.needsUpdate = true;
      }
      if (this.arcos.visible) { for (let k = 0; k < 6; k++) { const w = calma ? 1 : saleRebote(sujetar((n - 0.79 - k * 0.045) / 0.09), 1.6) * (1 - suave(1.7, 2.1, n)); M4.makeScale(Math.max(w, 0.001), Math.max(w, 0.001), Math.max(w, 0.001)); M4.setPosition((k - 2.5) * TOLDO.paso, TOLDO.y + 0.56, TOLDO.z + 0.16); this.arcos.setMatrixAt(k, M4); } this.arcos.instanceMatrix.needsUpdate = true; }
      this.lucesA = calma ? 1 : seguir(this.lucesA, n > 1.86 ? 1.15 : n > 0.8 ? 0.18 : 0.05, 6, dt); this.matA.luz.value = Math.max(0, this.lucesA);
    }

    // ---- Los dos Zip
    this.sube = calma ? +(n > 2.4) : seguir(this.sube, n > 2.16 ? 1 : 0, 5.5, dt);
    const gigante = dentro && !cierra && (n > 3.05 || enQ), zA = Fo.z - SA * (TOLDO.z + H) - 0.73 * EA, est = estado.tipo;
    this.doble.grupo.visible = gigante && queda > 0.01; this.grande.visible = gigante;
    if (cierra) this.cerrar(c, C.entra);
    else if (gigante) {
      this.gz = Math.max(0, this.gz - dt * 3.2);
      const animo = this.fase === 'reglas' ? (est === 'sirve' ? 'feliz' : est === 'nunca' ? 'dormido' : est === 'molesta' ? 'atento' : 'normal') : this.fase === 'quesos' && estado.llegadas.length >= 14 ? 'feliz' : 'normal';
      m.actor({ forma: 'gato', x: 0, z: ZB, y: YB + (enD ? 0.9 : 0) + Math.sin(this.gz * Math.PI) * 0.22, escala: EB, rapidez: enD ? 5 : 99, sombra: [0.01, 0], animo });
      const co = Math.cos(angA), si = Math.sin(angA);
      this.doble.grupo.position.set(zA * si, 0.94 * EA * queda, zA * co); this.doble.grupo.rotation.y = angA; this.doble.grupo.scale.setScalar(EA * queda); this.doble.seguir();
    } else if (dentro && n > 0.45) m.actor({ forma: 'gato', x: 0, z: zA, y: -2.9 * (1 - saleRebote(this.sube, 0.8)), escala: EA, rapidez: 99, animo: n > 2.9 ? 'feliz' : 'normal' });
    else m.actor({ forma: 'medida', x: 0, z: 0, escala: E1, giro: dentro ? 0 : mezclar(movil ? -0.3 : -0.42, 0, baja), rapidez: 99, sombra: [E1 * 0.95, 0.8] });
    if (!cierra) this.jugar(dt, calma, baja, dentro);

    // Garras: abrazan cada cubo y se abren cuando una capa gira
    const vA = Math.max(...this.giros.vel.map(Math.abs)), corre = this.giros.tira >= 0 || vA > 0.7;
    this.abre[1] = calma ? 0 : seguir(this.abre[1], corre && enD ? 1 : 0, corre ? 16 : 9, dt);
    this.garras.visible = dentro && !cierra && this.sube > 0.02;
    if (this.garras.visible) {
      const cA = Math.cos(angA), sA = Math.sin(angA);
      for (const l of [-1, 1]) {
        this.garra(l < 0 ? 0 : 1, l, 0, Fo.y - S * TOLDO.y, Fo.z - S * TOLDO.z, LA * queda, EA * 0.6 * queda, this.sube, cA, sA, angA);
        this.garra(l < 0 ? 2 : 3, l, 0, CYB, 0, LB, EB * 0.6, gigante ? 1 - this.abre[1] * 0.34 : 0, 1, 0, 0);
      }
      this.garras.instanceMatrix.needsUpdate = true;
    }

    // ---- Suelo: entero, cortado o de vuelta
    const L = this.losas;
    L.corte = cierra ? 0 : calma ? +(gigante && n >= 4) : gigante ? (enQ ? 1 : suave(3.08, 3.72, n)) : 0;
    L.giro = cierra || !dentro || n < 2.9 ? 0 : enQ ? this.giros.ang[0] + Q90 : this.giros.ang[0];
    const zl = L.limpia; if (enD) { zl[0] = movil ? -2 : -0.02; zl[1] = -2; zl[2] = 2; zl[3] = movil ? 0.02 : 2; } else { zl[0] = -2; zl[1] = movil || enQ ? -2 : -0.86; zl[2] = movil ? 2 : enQ ? -0.1 : -0.2; zl[3] = movil ? (enQ ? 0 : -0.3) : enQ ? 2 : 0.86; }
    L.px = c.px; L.py = c.py; L.nervio = enD && est === 'molesta' ? 1 : enD && est === 'contradice' ? 0.45 : 0; L.orden = enD && est === 'sirve' ? 1 : 0;
    if (!cierra) L.poner(this.fase === 'quesos' ? PATIO : dentro && n > 2.5 ? ISLA : MOSAICOS[dentro ? 0 : this.losa], 0, 0, this.tE < 0.2 ? 9 : 12);

    // ---- Quesera
    const mq = cierra ? 0 : suave(0.3, 0.96, Q.entra) * (1 - suave(0.1, 0.42, D.entra));
    this.maqueta.actualizar(dt, c.t, mq, calma, s.relieve, this.haciaPagina);
    // El gigante sigue lo que pasa en la tapa con los ojos, sin agachar la cabeza: si la baja, se le esconde la cara.
    if (gigante && !cierra && n > 3.4) { const a = this.maqueta.activa && this.fase === 'quesos' ? this.maqueta.atento.x * 1.9 : c.px * 7; m.atencion = this.ojo.set(a, enD ? 1.2 + c.py * 2 : 1.35 + c.py * 0.8, ZB + 2.5); }
    this.caer(dt, calma, enD && !cierra);

    // ---- Luz
    const alba = estado.aMedida && estado.llegadas.length > 4 ? 0.72 + (estado.llegadas.length / 14) * 0.14 : 0.4;
    m.ambiente(cierra ? 0.72 : !dentro ? (P.entra > 0.77 ? 1 : LUCES[this.luz]) : enD ? (est === 'nunca' ? 0 : est === 'sirve' ? 0.4 : 0.22) : Q.entra > 0.5 ? alba : n < 0.42 ? 1 : n < 3.12 ? 0 : 0.4, cierra ? 20 : 6);

    // ---- Cámara
    if (cierra) return;
    const r3 = 7 / d2, k3 = (Math.pow(r3, sujetar(n - 2)) - 1) / (r3 - 1), k4 = (Math.pow(4.6, sujetar(n - 3)) - 1) / 3.6, bl = LB / 2;
    m.corrida = movil ? Math.max(0, D.y) : D.fuera;
    m.camara(
      { pos: movil ? [-0.4, 3.9, 14.5] : [-0.9, 4.1, 11.4], mira: [-0.2, 2.0, 0], hueco: 'entrada', volumen: [-E1 * 0.86, E1 * 0.86, 0, E1 * 1.98, -E1 * 0.4, E1 * 0.75], como: { max: 1.6, ax: 0.5, ay: 0.6 }, niebla: movil ? [16, 32] : [12, 26], paralaje: [1.2, 0.6] },
      { k: baja, pos: [cx, cy, Fo.z + d], mira: [cx, cy, Fo.z - 1], paralaje: [0.07, 0.045], niebla: [9, 22] },
      { k: k3, pos: [movil ? 0.3 : 1.1, 1.9, 9.4], mira: [0, 1.15, 0.4], hueco: 'sistema', volumen: [-1.45, 1.15, 0, 2.6, 0, 2], como: { max: 2, ax: 0.5, ay: 0.72 }, niebla: [10, 24], paralaje: [0.8, 0.35] },
      { k: k4, pos: [movil ? 1.6 : 3.4, 8.5, 36], mira: [0, -1.2, -2], hueco: 'escala', volumen: [-7.4, 7.4, -10.4, 9.4, -bl, bl], como: { max: 1.8, ax: 0.5, ay: 0.5 }, niebla: [44, 110], paralaje: [4, 2] },
      { k: kQ, pos: movil ? [2.4, 11.8, 19] : [3.6, 10.6, 18.5], mira: [0.1, 0.2, -0.6], hueco: 'quesos', volumen: [[-bl, bl, -1.2, 1.6, -bl, bl], [-3.6, 3.6, 1, 3.1, ZB + 5, ZB + 6]], como: { max: 1.7, ax: 0.5, ay: movil ? 0.75 : 0.62 }, niebla: [34, 90], paralaje: [2, 1] },
      { k: kD, pos: [movil ? 1.2 : 3, 0.6, 40], mira: [0, -3.2, 0], fov: 22, hueco: 'reglas', volumen: [[-5.6, 5.6, -11.9, 0.3, 0, bl], [-4.6, 4.6, 0, 6.4, ZB + 4, ZB + 6]], como: { max: 2, ax: 0.5, ay: 0.5 }, niebla: [50, 110], paralaje: [3.4, 1.6] },
    );
    m.anclar(0, dentro && n > 2.8 ? 0 : -1.4);
  }

  /** Cubo de la entrada: gira con la persona y, si nadie lo toca, se mueve apenas para invitar. */
  private jugar(dt: number, calma: boolean, baja: number, dentro: boolean) {
    const j = this.juego;
    for (const [k, n] of estado.pide.splice(0)) { this.tocado = true; j.girar(k, n); }
    if (baja > 0.03) for (let k = 0; k < 3; k++) { const m = Math.round(j.meta[k] / 4) * 4; if (j.meta[k] !== m && j.tira !== k) j.poner(k, m); }
    if (!this.tocado && !calma && !dentro && this.tE > 2.6) { this.pista -= dt; if (this.pista < 0) { this.pista = 3.4; j.tentar(Math.floor(this.tE / 3.4) % 3, Math.floor(this.tE / 3.4) % 2 ? 4.4 : -4.4); } }
    j.actualizar(dt, calma);
    const e = this.m.zip.extra; e.c2 = j.ang[0]; e.c1 = j.ang[1]; e.c0 = j.ang[2];
  }

  /** Los tres casos bajan por delante del cubo: cada capa los deja pasar o los devuelve. */
  private caer(dt: number, calma: boolean, ver: boolean) {
    const L = estado.fichas; this.fichas.visible = ver && L.length > 0;
    if (!this.fichas.visible) { this.fp.forEach((p) => { p.e = 0; p.y = 4; }); return; }
    L.forEach((f, i) => {
      const p = this.fp[i], alto = LB / 3; p.t += dt;
      const x = (i - 1) * 3.1, y = f.capa < 0 ? 1.7 : -0.36 - alto * (f.capa + 0.5) - (f.capa === 2 && f.fin ? alto * 0.5 + 0.95 : 0), no = f.fin === 'frena', k = calma ? 99 : 9;
      p.x = seguir(p.x || x, x + (no ? (i - 1 || 0.6) * 1.6 : 0), k, dt); p.y = seguir(p.y, y - (no ? 4.5 : 0), no ? 4 : k, dt); p.z = seguir(p.z || 7, LB / 2 + 1.1 + (no ? 2.4 : 0), k, dt);
      p.e = seguir(p.e, no ? 0 : f.fin === 'bien' ? 1.35 : 1.1, no ? 3 : 10, dt); p.g = seguir(p.g, no ? 2.6 : 0, 5, dt);
      const tiembla = calma ? 0 : f.fin === 'molesta' ? Math.sin(p.t * 30) * 0.12 : f.fin === 'atasca' ? Math.sin(p.t * 11) * 0.3 : 0;
      M4.compose(P3.set(p.x + (f.fin === 'molesta' ? tiembla : 0), p.y, p.z), Q4.setFromEuler(E3.set(p.g, 0, f.fin === 'atasca' ? 0.5 + tiembla * 0.4 : tiembla * 0.6)), S3.setScalar(Math.max(0.001, p.e)));
      this.fichas.setMatrixAt(i, M4);
      const v = f.fin === 'bien' ? 1 : f.fin === 'molesta' || f.fin === 'atasca' ? 2 : 0; COL.copy(v === 1 ? COLOR.lavanda : v === 2 ? COLOR.violeta : COLOR.blanco); this.fichas.setColorAt(i, COL);
    });
    this.fichas.instanceMatrix.needsUpdate = true; this.fichas.instanceColor!.needsUpdate = true;
  }

  /** Cierre: Zip toma la medida de lo que necesitas, desde una tecla hasta no caber en la pantalla. */
  private cerrar(c: Cuadro, entra: number) {
    const { m } = this, { movil, calma, dt } = c, t = estado.talla, C = c.tramo('cierre'), cubo = t === 3;
    const meta = [0.42, 1.25, movil ? 2.5 : 3.5, movil ? 1.25 : 1.7][t];
    this.tallaS = calma || entra < 0.1 ? meta : seguir(this.tallaS, meta, 5, dt);
    const e = this.tallaS, x = t === 2 ? (movil ? 0.35 : 1.25) : 0, z = t === 2 ? -1 : 0;
    this.losas.poner([UNO, DOS, TRES, MEZCLA][t], 0, 0, entra < 0.2 ? 0 : 12);
    m.actor({ forma: cubo ? 'medida' : 'gato', x, z, escala: e, giro: cubo ? -0.4 : movil ? 0 : -0.22, rapidez: entra < 0.15 ? 99 : 5, sombra: [e * 1.05, 0.7], animo: estado.boton ? 'feliz' : 'normal' });
    if (cubo) delete m.zip.extra.c0; m.zip.extra = cubo ? {} : m.zip.extra;
    m.corrida = Math.min(0, C.y);
    m.camara({ pos: [movil ? 0 : -0.6, movil ? 3.4 : 3.1, movil ? 13.5 : 11], mira: [0, 1.7, 0], hueco: 'cierre', volumen: [-2.1, 2.1, 0, 3.7, -0.6, 0.8], como: { max: 1.5, ax: 0.5, ay: 0.8 }, niebla: movil ? [16, 30] : [13, 26], paralaje: [0.9, 0.4] });
    m.anclar(0, -1.2);
  }

  /** Punto del mundo que queda sobre la fila de la página donde se va a anotar. */
  private haciaPagina = (o: THREE.Vector3): boolean => {
    const d = estado.destino; if (!d) return false;
    const r = this.m.rayoEn(d.x, d.y).ray; o.copy(r.origin).addScaledVector(r.direction, 13); return true;
  };
  private garra(i: number, lado: number, x: number, y: number, z: number, l: number, e: number, k: number, co: number, si: number, a: number) {
    if (k < 0.02 || l < 0.01) { M4.makeScale(0, 0, 0); this.garras.setMatrixAt(i, M4); return; }
    const X = x + lado * (l / 2 + 0.09 * e + (1 - k) * 1.4 * l), Z = z + l * 0.26;
    M4.compose(P3.set(X * co + Z * si, y - l * 0.1, -X * si + Z * co), Q4.setFromEuler(E3.set(0.1, -lado * 0.62 + a, lado * 1.42, 'YXZ')), S3.setScalar(e));
    this.garras.setMatrixAt(i, M4);
  }

  /** Para la página: dónde está y cuánto mide en pantalla cada cosa que ya quedó atrás. */
  mide(o: { x: number; y: number; k: number; marcos: Rect[] }) {
    const a = this.m.aPantalla(this.F, P1), k0 = this.S; o.x = a.x; o.y = a.y;
    const b = this.m.aPantalla(P2.copy(this.F).setX(this.F.x + k0), P2); o.k = Math.abs(b.x - a.x);
    const k = o.k, r = (i: number, x0: number, x1: number, y0: number, y1: number) => { const q = o.marcos[i]; q.x = o.x + x0 * k; q.w = (x1 - x0) * k; q.y = o.y - y1 * k; q.h = (y1 - y0) * k; };
    r(0, -0.56, 0.56, -0.56, 0.56); r(1, -4.05, 4.05, -0.72, 0.72); r(2, -H - 0.4, H + 0.4, -H - TOLDO.y - 0.4, H - TOLDO.y + 1.2);
    // Zip chico, de pie sobre el cubo gigante
    const c = this.m.aPantalla(P1.set(-1.5, 2.62, 0.4), P1), x = c.x, y = c.y, e = this.m.aPantalla(P2.set(1.2, -0.05, 0.4), P2), q = o.marcos[3]; q.x = x; q.y = y; q.w = e.x - x; q.h = e.y - y;
  }
}
void PLACA; void U; type _S = Suelo;
const L0: Losa = { x: 0, z: 0, n: 1, l: true }, COL = new THREE.Color();
const M4 = new THREE.Matrix4(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3(), Q4 = new THREE.Quaternion(), E3 = new THREE.Euler(), S3 = new THREE.Vector3();
