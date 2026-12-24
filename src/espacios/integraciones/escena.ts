import * as THREE from 'three';
import { edificio, materialEdificio } from '../../motor/edificios';
import type { Volumen } from '../../motor/encuadre';
import { Espacio, type Cuadro, type TomaE, type V3 } from '../../motor/espacio';
import { PASO, type Patron } from '../../motor/suelo';
import { materialPiezas } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { aparatos, carrito, Copia, diente, Fichas, Globo, lapiz, Paquete, persona, type Aparato } from './aparatos';
import { celda, costura, DEMO, ESTACIONES, FILA_DEMO, llenarTabla, punto, rumbo, tabla, TIENDA } from './camino';
import { COPIAS, ESCRIBE, FALLA, FIN_HISTORIA, MAL, PEDIDO } from './contenido';
import { estado } from './estado';

const CUARTO = Math.PI / 2, VIAJE = 0.38;
/** Lado de cada herramienta respecto del camino: 1 a la izquierda (grafito), -1 a la derecha (blanco). */
const LADO = [1, -1, 1, -1, 1];
/** Distancia al camino: apaisado y de pie. */
const LEJOS = [[3.55, 4.15, 3.6, 3.5, 3.35], [2.5, 3.7, 2.5, 3.3, 2.5]];
/** Cada estación se mira distinto: altura, distancia y giro de la cámara. */
const MIRADAS = [[0.8, 13, 0.15], [0.98, 13.5, -0.12], [0.78, 13.5, 0.2], [0.84, 12.5, -0.18], [0.82, 13, 0.1]];
/** Centro del ejemplo y de la demo en el mundo. */
const TX = TIENDA.x * PASO, TZ = TIENDA.z * PASO, DX = DEMO.x * PASO, DZ = DEMO.z * PASO;
/** Copias del pedido: norte y oeste desde el centro del ejemplo, en unidades. */
const LUGARES = [[3.3, 5.28], [3.3, 2.31], [-1.65, 5.28], [-1.65, 2.31]], LUGARES_PIE = [[1.75, 5.1], [1.75, 2.2], [-1.25, 5.1], [-1.25, 2.2]];
const FILAS_DIENTE = 14, NEGRO = -0.86;

/** «Dos mitades que encajan»: el mundo partido por una costura dentada. Lo que hoy copias a mano vive en la grieta. */
export default class Integraciones extends Espacio {
  private mat = materialPiezas();
  private matD = materialPiezas();
  private matE = materialEdificio();
  private ap: Aparato[] = [];
  private fichas!: Fichas;
  private dientes: THREE.InstancedMesh[] = [];
  private piso!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Todo lo de la tienda, para esconderlo junto. */
  private negocio = new THREE.Group();
  private local!: THREE.Mesh;
  private copias: Copia[] = [];
  private lapiz!: THREE.Mesh;
  private ana!: THREE.Mesh;
  private paquete!: Paquete;
  private globo!: Globo;
  private carro!: THREE.Mesh;
  private ramas = new Int16Array(tabla.lado.length).fill(-1);
  private cables = new Int16Array(tabla.lado.length).fill(-1);
  private lleno = [0, 0, 0, 0, 0];
  private asoma = [0, 0, 0, 0, 0];
  private pie: boolean | null = null;
  /** Mitad de la grieta, en teclas: entrada y demo. */
  private wE = 0;
  private wD = 0;
  private enV = false;
  private frente = 0;
  private cabeza = 0;
  private alto = 1;
  private R = 1;
  private viva = true;
  private volteo = 0;
  private luzCable = 0;
  private encajes = 0;
  private toques = 0;
  private zc = -8;
  private zcMeta = -8;
  private tirando: 'entrada' | 'cierre' | null = null;
  private salto = 0;
  /** Las dos primeras herramientas esperan en la entrada antes de ir a su estación. */
  private portada = true;
  private pasa = 0;
  private recibe = 0;

  async iniciar() {
    const g = this.grupo, { mat } = this;
    // Terreno: zonas llanas para que nada tape a las herramientas ni a los textos.
    const o = { x: 0, z: 0 }, libres: [number, number, number, number][] = [[TIENDA.x - 13, TIENDA.x + 12, TIENDA.z - 9, TIENDA.z + 10], [DEMO.x - 5, DEMO.x + 5, DEMO.z - 14, DEMO.z + 14], [-9, 9, -4, 5]];
    ESTACIONES.forEach((s, i) => { punto(s, o); if (i % 2) libres.push([o.x - 6, o.x + 6, o.z + 2, o.z + 11], [o.x - 4, o.x + 5, o.z - 6, o.z]); else libres.push([o.x - 11, o.x - 1, o.z - 6, o.z + 6], [o.x, o.x + 6, o.z - 5, o.z + 4]); });
    llenarTabla(libres);
    // Ramales: salen del cable dos teclas antes de Zip y llegan a los pies de cada herramienta.
    ESTACIONES.forEach((s, i) => { punto(s, o); for (let k = 1; k <= 5; k++) this.ramas[i % 2 ? celda(o.x - 2, o.z + k) : celda(o.x - k, o.z + 2)] = i * 8 + k; });
    // Cable del ejemplo: de la tienda a Zip y de Zip a las cuatro copias.
    const fila = TIENDA.z - 1;
    for (let k = 0; k <= 13; k++) this.cables[celda(TIENDA.x + 4 - k, fila)] = k;
    for (const [c, k] of [[4, 8], [8, 12]]) for (const d of [-1, 1]) for (let n = 1; n <= 3; n++) this.cables[celda(TIENDA.x - c, fila + d * n)] = k + n;

    this.ap = aparatos(mat);
    this.ap.forEach((a) => { a.grupo.visible = false; g.add(a.grupo); });
    this.fichas = new Fichas(mat); g.add(this.fichas.grupo);
    for (const l of [-1, 1] as const) { const d = new THREE.InstancedMesh(diente(l), this.matD, FILAS_DIENTE); d.frustumCulled = false; d.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.dientes.push(d); g.add(d); }
    const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); p.setIndex([0, 1, 2, 1, 3, 2]);
    this.piso = new THREE.Mesh(p, new THREE.MeshBasicMaterial({ color: '#BFA4FA', toneMapped: false, fog: false, side: THREE.DoubleSide })); this.piso.frustumCulled = false; g.add(this.piso);
    // Ejemplo
    const n = this.negocio; n.position.set(TX, 0, TZ); g.add(n);
    this.local = new THREE.Mesh(await edificio('tienda'), this.matE);
    this.copias = COPIAS.map((t, k) => new Copia(mat, k, t));
    this.lapiz = lapiz(mat); this.ana = persona(mat); this.paquete = new Paquete(mat); this.globo = new Globo(mat);
    n.add(this.local, ...this.copias.map((x) => x.grupo), this.lapiz, this.ana, this.paquete.grupo, this.globo.grupo);
    this.carro = carrito(mat); g.add(this.carro);
  }

  entrar() {
    this.m.suelo.ponerPatron(this.patron);
    this.pie = null; this.pasa = 0; this.lleno.fill(0); this.volteo = estado.version ? 18 : 0; this.encajes = estado.encajes; this.toques = estado.toques; this.zc = this.zcMeta = -8;
  }
  salir() { this.tirando = null; }
  alMedir() { this.pie = null; }

  /** Rumbo de la cámara en un punto del camino, en radianes. De pie se mira el cable de costado: una mitad arriba y la otra abajo. */
  private rumboDe(s: number, costado: number) { return (rumbo(s) - costado) * CUARTO; }
  /** Pone cada herramienta junto a su estación, de cara a la cámara. */
  private colocar(movil: boolean) {
    this.pie = movil; this.R = 1 / this.m.suelo.relieve;
    const o = { x: 0, z: 0 }, d = LEJOS[+movil];
    this.ap.forEach((a, i) => {
      if (this.portada && i < 2) { a.grupo.scale.setScalar(movil ? (i ? 0.385 : 0.46) : 0.72); a.grupo.rotation.y = (i ? -1 : 1) * (movil ? 0.08 : 0.24); a.grupo.position.z = movil ? -3 : 0.1; return; }
      a.grupo.scale.setScalar(1);
      punto(ESTACIONES[i], o); const q = LADO[i] * d[i], par = i % 2 === 0; a.grupo.position.set(o.x * PASO - (par ? q : 0), 0, o.z * PASO - (par ? 0 : q)); a.grupo.rotation.y = -((par ? 0 : 1) - +movil) * CUARTO + (movil ? 0 : -LADO[i] * 0.12); });
    const b = movil ? CUARTO : 0, L = movil ? LUGARES_PIE : LUGARES;
    this.copias.forEach((x, k) => { x.grupo.position.set(-L[k][1], 0, -L[k][0]); x.grupo.rotation.y = b; x.grupo.scale.setScalar(movil ? 1 : 1.12); });
    this.local.position.set(movil ? 2.5 : 3.75, 0.02, movil ? -1.7 : -2.9); this.local.rotation.y = b + (movil ? 0.35 : -0.38); this.local.scale.setScalar(movil ? 1.05 : 1.55);
    this.ana.position.set(movil ? 2.2 : 3.4, 0, movil ? 1.9 : 2.4); this.ana.rotation.y = b - 0.2; this.ana.scale.setScalar(movil ? 1.12 : 1.4);
    this.globo.grupo.rotation.set(-0.42, b, 0, 'YXZ'); this.paquete.grupo.rotation.y = b;
  }

  /** El teclado, tecla por tecla. */
  private patron: Patron = (cx, cz, t) => {
    const i = celda(cx, cz), c = costura(cz), x = cx - c;
    if (i < 0) return [0, 0, x < 0 ? 1 : 0];
    // Entrada, demo y cierre: costura recta, con dientes y con grieta.
    const demo = cz < FILA_DEMO;
    if (demo || (this.viva && cz >= -22)) {
      const e = cz & 2 ? 1.5 : -1.5, w = demo ? this.bordeD(cz) : this.wE, d = x - e;
      if (w > 0.06 && Math.abs(d) < w) return [NEGRO * this.R, 0, d < 0 ? 1 : 0];
      const fe = this.pie ? -3 : 2, le = this.pie ? 3 : 7;
      // El cable que va de una herramienta a la otra: se corta en la grieta.
      if (!demo && cz === fe && x >= -le && x <= le) return x < 0 || this.pasa * (le + 1) > x ? [0.1 + (this.m.calma ? 0 : Math.sin(x * 0.9 - t * 7) * 0.07), 1, 0] : [-0.08, 0, 1];
      let g = d < 0, h = tabla.relieve[i] * (demo ? 0.5 : 0.9), k = 0;
      const f = cz >> 1, n = (((f * 7) % 11) + 11) % 11, a = Math.abs(x);
      // Ya unidas, cada diente crece y entra en la otra mitad.
      const une = demo ? 0 : this.frente;
      if (a < une && a < 5 + n) { g = !!(f & 1); h *= 0.3; }
      // Los datos corren por algunas filas: topan con la grieta o, ya unidas, cruzan de lado a lado.
      if (n % 2 === 0 && !(cz & 1)) {
        const p = (((x - t * 7.5 + n * 9) % 26) + 26) % 26;
        if (a < une || (x < 0 && une <= 0)) { k = p > 21 ? (p - 21) / 5 : 0; if (k > 0) h += 0.1 * k; }
        if (w > 0.06 && x < 0 && d > -w - 2.2) k = Math.max(k, 0.85);
      }
      return [h, k, g ? 1 : 0];
    }
    // Ejemplo: la mitad de las copias se voltea y el cable se enciende.
    if (cz < -56) {
      const v = -x, o = this.cables[i];
      if (o >= 0 && this.volteo > 1) return this.luzCable > o ? [0.1 + (this.m.calma ? 0 : Math.sin(o * 0.9 - t * 6) * 0.05), 1, 0] : [-0.08, 0, 1];
      const blanca = v > 0 && v * PASO < this.volteo;
      return [tabla.relieve[i] * 0.8, 0, tabla.lado[i] && !(blanca || (v <= 0 && this.volteo > 0.5)) ? 1 : 0];
    }
    // Paso a paso: el cable encendido hasta donde va el dato.
    const s = tabla.lugar[i];
    if (s >= 0) {
      const a = this.cabeza - s;
      if (a < 0 || s < ESTACIONES[0] - 2 || !this.nace) return [-0.1, 0, 1];
      return [a < 2.5 ? 0.3 : 0.08 + (this.m.calma ? 0 : Math.sin(s * 0.75 - t * 6) * 0.07), 1, 0];
    }
    const r = this.ramas[i];
    if (r >= 0) {
      const q = r >> 3, k = this.lleno[q], on = q ? k * 16 > (r & 7) : k > 0.5 && (k - 0.5) * 30 > 6 - (r & 7);
      if (on) return [0.08, 1, 0];
      if (this.asoma[q] > 0.4) return [-0.08, 0, 1];
    }
    const l = tabla.luz[i];
    return [tabla.relieve[i] * this.alto, l >= 0 && !this.m.calma ? suave(0.82, 1, Math.sin(t * 1.1 + l * 40)) : l > 0.7 ? 1 : 0, tabla.lado[i] as 0 | 1];
  };
  private nace = false;
  /** Mitad de la grieta en una fila de la demo o del cierre, en teclas. */
  private bordeD(cz: number) { return this.enV ? sujetar(((cz - DEMO.z) * PASO - this.zc - 0.5) * 0.6, 0, 7) : this.wD; }

  alTocar(px: number, py: number) {
    const { m } = this, D = m.tramoDe('demo'), E = m.tramoDe('ejemplo');
    if (m.tramoDe('cierre').entra > 0.5) { if (m.tocaZip(px, py)) return false; estado.alTirar?.(0, 0, 0, px, py, 'cierre'); return true; }
    if (E.entra > 0.7 && D.entra < 0.4 && this.sobreCopia(px, py)) { estado.alVoltear?.(); return true; }
    const p = m.puntoEn(px, py); if (!p) return false;
    const i = this.asoma.findIndex((a) => a > 0.7);
    if (i >= 0 && E.entra < 0.3 && this.ap[i].grupo.position.distanceTo(p) < 2.6) { this.lleno[i] = 0; m.reaccionar('asiente'); return true; }
    if (m.tocaZip(px, py)) return false;
    m.suelo.golpe(p.x, p.z, 0.8);
    return true;
  }
  private sobreCopia(px: number, py: number) {
    const p = this.m.puntoEn(px, py, 'y', 0.9); if (!p) return false;
    return this.copias.some((c) => Math.hypot(p.x - TX - c.grupo.position.x, p.z - TZ - c.grupo.position.z) < 1.5);
  }
  alPasar(px: number, py: number) { return this.m.tramoDe('ejemplo').entra > 0.7 && this.m.tramoDe('demo').entra < 0.4 && this.sobreCopia(px, py); }
  alArrastrar(dx: number, dy: number, fase: 0 | 1 | 2, x: number, y: number) {
    if (fase === 0) this.tirando = this.m.tramoDe('cierre').entra > 0.6 ? 'cierre' : this.m.tramoDe('pasos').entra < 0.3 ? 'entrada' : null;
    if (this.tirando) estado.alTirar?.(dx, dy, fase, x, y, this.tirando);
    if (fase === 2) this.tirando = null;
  }

  /** Cámara que mira un punto: giro (0 al norte, hacia el este), altura en radianes y distancia. */
  private vista(x: number, y: number, z: number, giro: number, alza: number, lejos: number): { pos: V3; mira: V3 } {
    const h = Math.cos(alza) * lejos;
    return { pos: [x - Math.sin(giro) * h, y + Math.sin(alza) * lejos, z + Math.cos(giro) * h], mira: [x, y, z] };
  }
  /** Caja en el mundo de algo que mide `v` y está girado en cuartos de vuelta. */
  private caja(v: Volumen, x: number, z: number, giro: number, e = 1): Volumen {
    const s = Math.round(Math.sin(giro)), c = Math.round(Math.cos(giro)), X = [v[0], v[1]].flatMap((a) => [v[4], v[5]].map((b) => a * c + b * s)), Z = [v[0], v[1]].flatMap((a) => [v[4], v[5]].map((b) => -a * s + b * c));
    return [x + Math.min(...X) * e, x + Math.max(...X) * e, v[2] * e, v[3] * e, z + Math.min(...Z) * e, z + Math.max(...Z) * e];
  }
  /** Los dientes de la costura y la luz de la grieta. borde: media separación en unidades según z. */
  private coser(x0: number, z0: number, borde: (z: number) => number, k: number, hueco: number, a: number, b: number, fin = b) {
    const ve = k > 0.01; this.dientes.forEach((d) => (d.visible = ve)); this.piso.visible = ve;
    if (!ve) return;
    const c0 = Math.round(z0 / PASO / 4) * 4;
    this.dientes.forEach((d, l) => {
      for (let i = 0; i < FILAS_DIENTE; i++) {
        const z = (c0 + (i - 7) * 4 + (l ? 0.5 : 2.5)) * PASO, f = z - z0, w = borde(f), libre = Math.abs(f) < hueco || f < a || f > b;
        const s = this.m.calma ? 1 : 1 + Math.sin(this.m.t * 3 + i * 1.7 + l) * 0.012 * sujetar(w);
        M.makeScale(libre ? 0 : this.pie ? 0.72 : 1, libre ? 0 : k * s, libre ? 0 : 1); M.setPosition(x0 + (l ? 1 : -1) * w, mezclar(-0.5, 0.2, k), z); d.setMatrixAt(i, M);
      }
      d.instanceMatrix.needsUpdate = true;
    });
    // El piso de la grieta: cuatro esquinas que siguen a los bordes.
    const P = this.piso.geometry.attributes.position as THREE.BufferAttribute, A = P.array as Float32Array, w0 = borde(a) + 0.9, w1 = borde(fin) + 0.9, z1 = this.enV ? Math.max(a, this.zc) : a, aa = this.enV ? 0.1 : w0;
    A.set([x0 - aa, -0.34, z0 + z1, x0 + aa, -0.34, z0 + z1, x0 - w1, -0.34, z0 + fin, x0 + w1, -0.34, z0 + fin]); P.needsUpdate = true;
  }

  actualizar(c: Cuadro) {
    const { m } = this, { dt, movil, calma } = c;
    if (this.pie !== movil) this.colocar(movil);
    const P = c.tramo('pasos'), E = c.tramo('ejemplo'), D = c.tramo('demo'), C = c.tramo('cierre');
    const kP = entraSale(suave(0.04, 0.9, P.entra)), kE = entraSale(suave(0.06, 0.92, E.entra)), kD = entraSale(suave(0.05, 0.86, D.entra)), cierra = C.entra > 0.004;
    const z = m.zip, lejosN: [number, number] = [80, 140];
    m.ambiente(1, 4);
    // ---- Entrada: las mitades siguen al imán de la página
    this.viva = P.entra < 0.62;
    this.wE = this.viva ? estado.abre * (movil ? 2.5 : 3.3) : 0;
    this.matD.luz.value = calma ? 1 : (estado.abre > 0.3 ? 0.25 : 1.1) + Math.sin(m.t * 3) * 0.12;
    if (estado.encajes !== this.encajes) {
      this.encajes = estado.encajes;
      if (P.entra < 0.5) { m.suelo.golpe(0, 0, 1.5); m.reaccionar('salta'); if (!calma) z.estallar(0.32); }
    }
    this.frente = estado.abre > 0.3 || !this.viva ? 0 : calma ? 40 : this.frente + dt * 21 * (1 - suave(0.1, 0.5, P.entra) * 2);
    this.frente = Math.max(0, Math.min(40, this.frente));
    this.alto = calma ? 1 : seguir(this.alto, 1, 4, dt);

    // ---- Paso a paso
    const u = P.entra < 1 ? VIAJE * suave(0.35, 1, P.entra) : VIAJE + P.dentro * (5 - VIAJE);
    const i = Math.min(4, Math.floor(u)), f = Math.min(1, u - i), q = Math.min(1, f / VIAJE), va = entraSale(q);
    const s1 = ESTACIONES[i], s0 = i ? ESTACIONES[i - 1] : 6, s = mezclar(s0, s1, va);
    this.cabeza = i ? s - 2 : s1 - 2;
    // En la entrada, el formulario ya tiene el pedido y la hoja lo espera: solo pasa si las mitades encajan.
    const por = P.entra < 0.36; if (por !== this.portada) { this.portada = por; this.colocar(movil); }
    this.pasa = estado.abre > 0.3 ? 0 : calma ? 1 : Math.min(1, this.pasa + dt / 0.7);
    this.recibe = this.pasa < 1 ? (this.pasa > 0 ? this.recibe : 0) : calma ? 1 : Math.min(1, this.recibe + dt / 1.3);
    if (por) for (let k = 0; k < 2; k++) {
      const A = this.ap[k], y = suave(0.05, 0.32, P.entra);
      A.grupo.visible = y < 0.99; A.grupo.position.x = (k ? 1 : -1) * ((movil ? 0.97 : 3.72) + estado.abre * (movil ? 0.1 : 0.34)); A.grupo.position.y = -3.4 * y + (movil ? (k ? 1.86 : 1.62) + (calma ? 0 : Math.sin(c.t * 1.5 + k * 2) * 0.04) : 0) + (k ? Math.sin(sujetar(this.recibe / 0.4) * Math.PI) * 0.12 : 0); A.poner(k ? this.recibe : 1, estado.polos);
    }
    for (let k = 0; k < 5; k++) {
      const a = suave(k + 0.16, k + 0.35, u) * (k < 4 ? 1 - suave(k + 1.03, k + 1.17, u) : 1 - suave(0.3, 0.62, E.entra)), A = this.ap[k];
      this.asoma[k] = a;
      this.lleno[k] = a < 0.15 ? 0 : a > 0.8 ? (calma ? 1 : Math.min(1, this.lleno[k] + dt / (k ? 2.1 : 3.2))) : this.lleno[k];
      if (this.portada && k < 2) continue;
      A.grupo.visible = a > 0.01 && kE < 0.95;
      if (A.grupo.visible) { A.grupo.position.y = mezclar(-4.4, 0, saleRebote(a, 0.9)); A.poner(this.lleno[k], estado.polos); }
    }
    this.nace = i > 0 || this.lleno[0] > 0.52;
    // ---- Fichas del dato: en fila sobre el cable y, en cada estación, a su lugar
    this.fichas.poner(estado.polos);
    const costado = movil ? kP : 0, giroP = this.rumboDe(s, costado), LL = this.lleno[i], sepF = movil ? 1.62 : 1.75;
    this.fichas.una.forEach((g, k) => {
      const d = this.ap[i].destino[k];
      punto(this.cabeza - 1.4 - (3 - k) * sepF, O2);
      A.set(O2.x * PASO, 0.62 + (calma ? 0 : Math.sin(c.t * 2.6 + k * 1.1) * 0.05), O2.z * PASO);
      let e = movil ? 0.72 : 0.86, v = 0;
      if (i === 0) { v = 1 - suave(0.56 + k * 0.05, 0.8 + k * 0.05, LL); e *= suave(0.54 + k * 0.05, 0.64 + k * 0.05, LL); }
      else if (d) { const ida = suave(0.04 + k * 0.04, 0.3 + k * 0.04, LL), otra = suave(0.72 + k * 0.03, 0.9 + k * 0.03, LL); v = LL < 0.6 ? ida : 0; e *= LL < 0.6 ? 1 - suave(0.86, 1, ida) * 0.98 : otra; }
      if (d && v > 0) { B.set(...d).applyAxisAngle(EJE_Y, this.ap[i].grupo.rotation.y).add(this.ap[i].grupo.position); const w = entraSale(v); A.lerp(B, w); A.y += Math.sin(w * Math.PI) * 1.1; }
      g.position.copy(A); g.rotation.set(-0.62, -giroP, 0); g.scale.setScalar(Math.max(0.001, e));
      g.visible = e > 0.02 && kP > 0.4 && kE < 0.6 && (i > 0 || LL > 0.5);
    });

    // ---- Ejemplo: hoy se escribe cuatro veces; conectado, una
    const ve = kE > 0.12 && kD < 0.96 && !cierra, H = calma ? FIN_HISTORIA : estado.historia, con = estado.version === 1 && E.entra > 0.5;
    this.negocio.visible = ve;
    this.volteo = calma ? (con ? 18 : 0) : sujetar(this.volteo + (con ? 1 : -1) * dt * 15, 0, 18);
    this.luzCable = !con ? 0 : calma ? 99 : Math.max(0, (H - 1.7) * 17);
    if (ve) this.contar(H, con, saleRebote(suave(0.45, 0.95, kE), 0.8), movil, calma, c.t, dt);

    // ---- Demo y cierre comparten el mismo lugar: primero cruzan cables, después sube la cremallera
    this.enV = cierra;
    this.wD = calma ? (1 - estado.uniones) * 2.1 : seguir(this.wD, kD > 0.2 ? (1 - estado.uniones) * 2.1 : 0, 5, dt);
    if (estado.toques !== this.toques) { this.toques = estado.toques; if (kD > 0.5 && !cierra) m.suelo.golpe(DX, DZ, 0.7); }
    const alto0 = movil ? 6.4 : 4.6, bajo0 = -7.5, porMano = estado.cremallera >= 0 ? estado.cremallera : C.dentro;
    this.zcMeta = mezclar(bajo0, alto0 - 2.4 - (movil ? 1.2 : 0), Math.max(porMano, 0)) + estado.boton * 0.5;
    this.zc = calma || C.entra < 0.05 ? this.zcMeta : seguir(this.zc, this.zcMeta, 5, dt);
    this.carro.visible = cierra;
    if (cierra) this.carro.position.set(DX, this.pie ? -0.12 : 0, DZ + this.zc);
    if (cierra) this.coser(DX, DZ, (f) => sujetar((f - this.zc - 0.5) * 0.6 * PASO, 0, 7 * PASO), 1, 0, -11, 12);
    else if (kD > 0.05) this.coser(DX, DZ, () => this.wD * PASO, suave(0.1, 0.7, kD), 1.5, -10, 10);
    else this.coser(0, 0, () => this.wE * PASO, 1 - suave(0.2, 0.6, P.entra), 1.5, movil ? -12 : -9.5, movil ? 4 : 5.2, 9);

    // ---- Zip: siempre sobre la costura, uniendo lo que queda a cada lado
    const eZ = movil ? 0.86 : 1.12, X = z.extra as Record<string, number>;
    m.corrida = cierra ? Math.min(0, C.y) : kD > 0.5 ? Math.max(0, D.y) : 0;
    if (cierra) {
      m.actor({ forma: 'gato', x: DX, z: DZ + this.zc, y: 0.86, escala: movil ? 1.05 : 1.35, rapidez: C.entra < 0.3 ? 99 : 14, animo: estado.boton || porMano > 0.9 ? 'feliz' : 'normal', sombra: [0.01, 0] });
      this.camaraFin(movil, C.dentro, lejosN);
      m.anclar(DX, DZ - 0.6);
      return;
    }
    if (kD > 0.5) { X.sep = seguir(X.sep ?? 1, 1 - estado.uniones, 6, dt); m.actor({ forma: 'integraciones', x: DX, z: DZ, escala: movil ? 1.05 : 1.3, rapidez: 7, sombra: [0.01, 0] }); }
    else if (kE > 0.42) { X.sep = seguir(X.sep ?? 0, con ? 0 : 0.95, 7, dt); m.actor({ forma: 'integraciones', x: TX, z: TZ - PASO, escala: movil ? 0.8 : 1.1, giro: movil ? CUARTO : 0.1, rapidez: 7 }); }
    else {
      // Salta de estación en estación por encima del cable: la luz dobla en las esquinas, él las corta.
      const h = suave(0, 0.92, q), a = i ? punto(s0, O2) : O2; if (!i) { O2.x = 0; O2.z = 0; }
      const ax = a.x * PASO, az = a.z * PASO; punto(s1, O2);
      const y = Math.sin(h * Math.PI) * 2.3 * (calma ? 0 : 1), pasa = this.lleno[i], abre = Math.max(0, Math.sin(sujetar((pasa - (i ? 0.02 : 0.5)) / 0.34) * Math.PI)) * 0.75;
      X.sep = P.entra < 0.3 ? estado.abre : seguir(X.sep ?? 0, h > 0.05 && h < 0.95 ? 0.35 : abre, 9, dt);
      if (P.entra < 0.12) m.actor({ forma: 'integraciones', x: 0, z: 0, escala: movil ? 0.92 : 1.36, rapidez: 9, sombra: [1.5, 0.35] });
      else m.actor({ forma: 'integraciones', x: mezclar(ax, O2.x * PASO, h), z: mezclar(az, O2.z * PASO, h), y, escala: i || q > 0.4 ? eZ : mezclar(movil ? 0.92 : 1.36, eZ, q / 0.4), giro: -giroP, rapidez: 13 });
      if (this.asoma[i] > 0.5) m.atencion = A.copy(this.ap[i].grupo.position).setY(1.6);
    }

    // ---- Cámara
    const fuera = { niebla: lejosN }, tomas: TomaE[] = [];
    const v0 = movil ? this.vista(0, 1.5, 0, 0, 0.2, 15) : this.vista(0, 1.5, 0, 0, 0.235, 12.8);
    tomas.push({ ...v0, hueco: 'entrada', volumen: [m.volumenDe('integraciones', 0, 0, movil ? 0.92 : 1.36), [-1, 1, 0, 0.4, 0, 1]], como: { max: 1.2, ax: 0.5, ay: 1 }, paralaje: [0.5, 0.3], ...fuera });
    if (kP > 0 && kE < 1) {
      const [al, le, gi] = MIRADAS[i], w = this.asoma[i], par = i % 2 === 0;
      punto(s, O2);
      const cx = O2.x * PASO - (par ? LADO[i] * 1.5 * w : 0), cz = O2.z * PASO - (par ? 0 : LADO[i] * 1.5 * w);
      const giro = giroP + (movil ? 0 : gi * w + (calma ? 0 : (f - 0.7) * 0.12 * w)), pose = this.vista(cx, 0.5, cz, giro, movil ? mezclar(0.86, 0.95, costado) : mezclar(0.84, al, w), movil ? 19 : mezclar(12, le, w));
      const gA = this.ap[i].grupo, vA = this.caja(this.ap[i].mide, gA.position.x, gA.position.z, -(rumbo(s1) - +movil) * CUARTO);
      const vZ = m.volumenDe('integraciones', 0, 0, eZ); punto(s1, O2);
      const vz = this.caja([vZ[0], vZ[1], vZ[2], vZ[3], vZ[4], vZ[5]], O2.x * PASO, O2.z * PASO, -(rumbo(s1) - +movil) * CUARTO);
      tomas.push({ k: kP, ...pose, paralaje: [0.5, 0.3], ...fuera }, { k: kP * w, ...pose, hueco: `paso${i}`, volumen: [vA, vz], como: { max: 1.5, ax: 0.5, ay: 0.5 }, paralaje: [0.6, 0.35], ...fuera });
    }
    if (kE > 0) tomas.push({ k: kE, ...(movil ? this.vista(TX - 0.6, 0.4, TZ - 0.4, -CUARTO, 0.92, 21) : this.vista(TX - 0.6, 0.5, TZ - 0.4, -0.1, 0.98, 27)), fov: movil ? 32 : 20, hueco: 'ejemplo', volumen: movil ? [TX - 5.9, TX + 3.5, 0, 1.4, TZ - 3.0, TZ + 2.6] : [TX - 6.6, TX + 5.7, 0, 1.8, TZ - 4.2, TZ + 3.3], como: { max: 1.6, ax: 0.5, ay: 0.5 }, paralaje: [0.8, 0.4], ...fuera });
    if (kD > 0) tomas.push({ k: kD, ...this.vista(DX, 1.1, DZ, 0, movil ? 0.2 : 0.3, movil ? 14 : 11), hueco: 'demo', volumen: m.volumenDe('integraciones', DX, DZ, movil ? 1.05 : 1.3), como: { max: 1.15, ax: 0.5, ay: 1 }, paralaje: [0.4, 0.2], ...fuera });
    m.camara(...tomas);
    // El fondo de la página se parte justo donde termina la costura del teclado.
    if (kE > 0.5 && kD < 0.9 && !movil) { m.aPantalla(A.set(TX - PASO / 2, 0, (Math.round((TZ - 1.3) / PASO) - 12.5) * PASO), B); estado.costura = B.x; }
    // ---- Centro del teclado: adelante de donde se mira
    const an = (x: number, z: number, g: number, d: number) => { ANC.set(x + Math.sin(g) * d, z - Math.cos(g) * d); return ANC; };
    punto(s, O2);
    const p = an(O2.x * PASO, O2.z * PASO, giroP, movil ? 1.4 : 2.8), x0 = mezclar(0, p.x, kP), zz0 = mezclar(movil ? -2 : -2.6, p.y, kP);
    m.anclar(mezclar(mezclar(x0, movil ? TX - 2.4 : TX - 3.4, kE), DX, kD), mezclar(mezclar(zz0, movil ? TZ - 0.4 : TZ - 1.3, kE), DZ - 2, kD));
  }

  private camaraFin(movil: boolean, dentro: number, niebla: [number, number]) {
    const zf = movil ? 2.8 : 2.2;
    this.m.camara({ ...this.vista(DX, 1.2, DZ + zf * 0.4, 0, movil ? 0.3 : 0.42, movil ? 16.5 : 12.4), hueco: 'cierre', volumen: this.m.volumenDe('gato', DX, DZ + zf, movil ? 1.05 : 1.35).map((v, k) => (k === 3 ? v + 0.8 : v)) as unknown as Volumen, como: { max: 1.35, ax: 0.5, ay: 1 }, paralaje: [0.5, 0.3], niebla });
    void dentro;
  }

  /** La historia de la tienda, segundo a segundo. */
  private contar(H: number, con: boolean, sale: number, movil: boolean, calma: boolean, t: number, dt: number) {
    const Y = mezclar(-3.4, 0, sale), n = this.negocio, b = movil ? CUARTO : 0;
    n.position.y = 0;
    this.local.position.y = Y + 0.02; this.ana.position.y = Y + (calma ? 0 : Math.abs(Math.sin(t * 1.6)) * 0.03);
    const hoy = !con, T0 = ESCRIBE.desde, paso = ESCRIBE.cada, mal = hoy && H > T0 + paso * 4 + 0.3;
    this.copias.forEach((x, k) => {
      const d = (movil ? LUGARES_PIE : LUGARES)[k][1], g = entraSale(sujetar((this.volteo - d) / 3)), escrito = String(k === FALLA ? MAL : PEDIDO).slice(0, Math.max(0, Math.floor((H - T0 - k * paso) / ESCRIBE.cifra)));
      const llega = con ? suave(2.0 + k * 0.05, 2.25 + k * 0.05, H) : 0, salto = con && !calma ? Math.sin(sujetar((H - 2.1 - k * 0.05) / 0.45) * Math.PI) * 0.35 : 0;
      x.poner(hoy ? escrito : String(k === FALLA ? MAL : PEDIDO), mal && k === FALLA ? 1 : 0, llega, g, mal && k === FALLA && !calma ? Math.sin(t * 22) * 0.05 * Math.exp(-(H - T0 - paso * 4 - 0.3) * 1.4) + 0.05 : 0);
      x.grupo.position.y = Y + salto + (mal && k === FALLA ? 0.18 : 0);
    });
    // Lápiz: hoy va de copia en copia; conectado escribe una vez en la tienda y descansa.
    const L = this.lapiz, ir = (k: number) => { const p = this.copias[k].grupo.position; return B.set(p.x, 1.05, p.z); }, fuente = A.set(movil ? 2.6 : 2.4, 0.35, movil ? -0.5 : 0.6);
    let escribe = false;
    if (hoy && H < T0 + paso * 4) {
      const k = Math.max(0, Math.min(3, Math.floor((H - T0) / paso))), f = sujetar((H - T0 - k * paso) / paso), w = suave(0.62, 1, f), cifra = sujetar(f * paso / (ESCRIBE.cifra * 5));
      const x = -0.85 + cifra * 1.7, lado = (p: THREE.Vector3) => p.set(p.x + Math.cos(b) * x + Math.sin(b) * 0.35, p.y, p.z - Math.sin(b) * x + Math.cos(b) * 0.35);
      const de = lado(ir(k)).clone(); if (k < 3 && w > 0) { const a = ir(k + 1); a.set(a.x + Math.cos(b) * -0.85 + Math.sin(b) * 0.35, a.y, a.z - Math.sin(b) * -0.85 + Math.cos(b) * 0.35); de.lerp(a, w); de.y += Math.sin(w * Math.PI) * 0.9; }
      L.position.copy(de); escribe = f < 0.55 && H > T0;
    } else if (con && H < 1.6) { L.position.copy(fuente); L.position.x += (sujetar((H - 0.9) / 0.6) - 0.5) * 0.8 * (movil ? 0 : 1); L.position.z += (sujetar((H - 0.9) / 0.6) - 0.5) * (movil ? -0.8 : 0); L.position.y = 0.55; escribe = H > 0.9; }
    else L.position.set(movil ? 4.2 : -0.6, 0.14, movil ? 0.3 : 3.0);
    const reposo = !(hoy && H < T0 + paso * 4) && !(con && H < 1.6);
    L.rotation.set(reposo ? 0 : 0.25, b + (reposo ? 0.5 : 0), reposo ? -CUARTO : -0.55 + (escribe && !calma ? Math.sin(t * 30) * 0.09 : 0), 'YXZ'); L.position.y += Y; L.scale.setScalar(1.15);
    // La ficha original, junto a la tienda
    const F0 = this.fichas.una[0]; if (this.negocio.visible) { const e = con ? suave(1.35, 1.6, H) : suave(0.1, 0.4, H); F0.visible = e > 0.02; F0.position.set(TX + (movil ? 2.35 : 2.5), Y + 0.62, TZ + (movil ? -0.5 : -0.62)); F0.rotation.set(-0.62, b, 0); F0.scale.setScalar(Math.max(0.001, e) * (movil ? 0.86 : 1)); }
    // Del almacén a Ana
    const T = con ? 3.0 : 6.4, v = sujetar((H - T) / 1.0), p = this.copias[FALLA].grupo.position, G = this.paquete.grupo, w = entraSale(v);
    this.paquete.poner(String(con ? PEDIDO : MAL)); G.visible = v > 0.01; G.scale.setScalar(Math.max(0.001, suave(0, 0.2, v)) * (movil ? 1.05 : 1.45));
    A.set(p.x + 0.5, Y + 0.6, p.z + 0.4); B.set(this.ana.position.x + (movil ? -0.2 : -1.7), Y, this.ana.position.z + (movil ? -1.5 : 0.5)); G.position.lerpVectors(A, B, w); G.position.y += Math.sin(w * Math.PI) * 1.6;
    const g = saleRebote(sujetar((H - T - 1.1) / 0.4), 1.4), W = this.globo; W.grupo.visible = g > 0.01; W.grupo.scale.setScalar(Math.max(0.001, g)); W.poner(con ? '¡Mis polos!' : 'Eso no es mío'); W.grupo.position.set(this.ana.position.x + (movil ? 0 : 0.75), Y + (movil ? 2.55 : 3.15), this.ana.position.z - (movil ? 0.35 : 0.3));
    if (g > 0 && !calma) this.ana.rotation.y = b - 0.2 + (con ? 0 : Math.sin(t * 9) * 0.22 * Math.exp(-(H - T - 1.1) * 1.2)); if (con && g > 0 && !calma) this.ana.position.y += Math.abs(Math.sin(t * 6)) * 0.28 * Math.exp(-(H - T - 1.1) * 0.9);
    if (con && this.salto !== 1 && H > T + 1.1) { this.salto = 1; this.m.reaccionar('salta'); } if (!con || H < T) this.salto = 0;
    void dt;
  }
}
const M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), EJE_Y = new THREE.Vector3(0, 1, 0), ANC = new THREE.Vector2(), O2 = { x: 0, z: 0 };
