import * as THREE from 'three';
import { edificio } from '../../motor/edificios';
import type { Volumen } from '../../motor/encuadre';
import { Espacio, type Cuadro, type Tramo } from '../../motor/espacio';
import { PASO } from '../../motor/suelo';
import { materialPiezas } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { Agua } from './agua';
import { CASOS, CORTES, SUELTAS, VIAJE } from './contenido';
import { estado } from './estado';
import { DOCS, hora } from './logica';
import { Piel } from './piel';
import { Capsula, conVentanas, Ficha, Hojas, HX, HY, luna, materialVentanas, persona, VX, VY, VZ, yLinea, type MatVentanas } from './objetos';

const rad = (g: number) => (g * Math.PI) / 180, tramo = (v: number, a: number, b: number) => sujetar((v - a) / (b - a));
/** Paso a paso: dónde cae la pregunta y el círculo de documentos (DOCS: precios, horario, cambios, garantía, frecuentes). */
const GOTA = { x: 2.95, z: 1.7 }, RUEDA = { x: 1.2, z: -10.4, r: 5.3 }, ANG = [-97, 36, -51, -8, 82].map(rad), SABE = 1, LINEA = 1;
const HOJA = ANG.map((a) => ({ x: RUEDA.x + RUEDA.r * Math.sin(a), z: RUEDA.z - RUEDA.r * Math.cos(a), ry: -a * 0.5 }));
/** De pie el círculo se vuelve alto: las hojas se reparten hacia el fondo y se leen en el teléfono. */
const HOJA_PIE = [{ x: -1.05, z: -7.4, ry: 0.22 }, { x: 2.5, z: -11.6, ry: -0.3 }, { x: -0.9, z: -11.9, ry: 0.2 }, { x: 0.85, z: -15.6, ry: 0 }, { x: 2.75, z: -7.7, ry: -0.24 }], GOTA_PIE = { x: 0.5, z: 2.2 };
/** Ejemplo: el edificio y lo que tiene delante. */
const TORRE = { x: 0.2, z: -9, ry: 0.22, s: 2.05 };
/** Cierre: la balsa de documentos. El tramo opaco tapa el viaje hasta aquí. */
const BALSA = { x: 0, z: 30 }, MUELLE = [[-1.24, 3.22, -0.015], [1.24, 3.24, 0.02], [0, 0, 0], [-2.42, 0.1, 0.02], [2.42, -0.06, -0.02]], BAJO = 2;
const VEL = 3.3, VIDA = 4.4;

interface Piedra { c: Capsula; x: number; z: number; t: number; viva: boolean; propia: boolean; doc: number; linea: number; hecha: boolean }
interface Estela { x: number; z: number; t: number }

/** «Ondas que se cruzan»: el teclado es agua de noche. Cada pregunta es una piedra y la onda busca la respuesta. */
export default class Ia extends Espacio {
  private agua = new Agua();
  private piel = new Piel();
  private mat = materialPiezas();
  private matV!: MatVentanas;
  private hojas!: Hojas;
  private q1!: Capsula; private r1!: Capsula; private q2!: Capsula;
  private gente!: THREE.Mesh;
  private torre!: THREE.Mesh;
  private ficha!: Ficha;
  private luna!: THREE.Mesh;
  private piedras: Piedra[] = [];
  private estelas: Estela[] = Array.from({ length: 4 }, () => ({ x: 0, z: 0, t: 9 }));
  private ePaso = 0; private xE = 0; private zE = 0;
  private turno = 0; private cruce = false;
  private hy = [0, 0, 0, 0, 0]; private hl = [0, 0, 0, 0, 0];
  private version = -1;
  private lleno: number[] = CASOS.map(() => 0);
  private yFicha = -3.4; private yGente = -3; private enFicha = -1;
  private llego = false; private solto = 0;
  private piensa = 0; private asusta = 0;
  private eZ = 1.3; private yZ = 0; private esGato = false;
  private pedido = 9; private px = 0; private pz = 0;
  private fin = 0; private tSabe = 9; private dSabe = 0; private lSabe = 0;
  private une = 0; private noche = 0.3;
  private lx = 0.9; private ly = 0.26; private le = 1;
  private v = new THREE.Vector3();
  private pVentana = new THREE.Vector3();

  async iniciar() {
    const g = this.grupo, lunaM = materialPiezas();
    lunaM.fog = false;
    this.matV = materialVentanas();
    this.torre = new THREE.Mesh(conVentanas(await edificio('inmobiliaria')), this.matV);
    this.torre.rotation.y = TORRE.ry; this.torre.scale.setScalar(TORRE.s); this.torre.visible = false;
    this.hojas = new Hojas(this.mat);
    this.q1 = new Capsula(this.mat, 1.62, 0.5); this.r1 = new Capsula(this.mat, 1.62, 0.5, true); this.q2 = new Capsula(this.mat, 1.3, 0.5);
    this.q1.escribir(VIAJE.pregunta, '', 0.33); this.q2.escribir(VIAJE.sin, '', 0.33);
    this.gente = new THREE.Mesh(persona(), this.mat); this.gente.visible = false;
    this.ficha = new Ficha(this.mat);
    this.luna = new THREE.Mesh(luna(), lunaM); this.luna.visible = false;
    for (let i = 0; i < 4; i++) { const c = new Capsula(this.mat, 1.12, 0.31); this.piedras.push({ c, x: 0, z: 0, t: 9, viva: false, propia: false, doc: 0, linea: 0, hecha: true }); g.add(c.grupo); }
    g.add(this.piel.mesh, this.torre, this.hojas.grupo, this.q1.grupo, this.r1.grupo, this.q2.grupo, this.gente, this.ficha.grupo, this.luna);
  }
  entrar() {
    this.m.suelo.ponerPatron(this.agua.patron);
    this.solto = 0; this.turno = 0; this.fin = 0; this.tSabe = 9; this.cruce = false; this.llego = false;
    for (const p of this.piedras) { p.viva = false; p.c.grupo.visible = false; }
  }

  /* ------------------------------------------------------------ Piedras */
  /** Suelta una pregunta en el agua. Sin lugar, elige uno que se cruce con la anterior. */
  soltar(x?: number, z?: number, propia = true) {
    const cierra = this.m.tramoDe('cierre').entra > 0.02, ox = cierra ? BALSA.x : 0, oz = cierra ? BALSA.z : 0;
    if (x === undefined || z === undefined) { const n = this.turno % 4; x = ox + (cierra ? [-3, 3.3, -2.2, 3.9] : this.m.movil ? [-0.62, 0.32, -0.5, 0.4] : [-2.75, 3, -2.1, 2.3])[n] * (this.m.movil && cierra ? 0.84 : 1); z = oz + (cierra ? [-2.9, -3.2, -4.4, -2.5] : [1.7, 0.7, 2.9, 2.6])[n] + (this.m.movil && !cierra ? [0.1, 3.9, 0, 1.9][n] : 0); }
    const p = this.piedras.reduce((a, b) => (!b.viva ? b : !a.viva ? a : b.t > a.t ? b : a));
    // Sobre la balsa no cae: resbala al agua.
    if (cierra && Math.abs(x - ox) < 4 && z > oz - 2.2 && z < oz + 5.6) x = ox + (x < ox ? -4.6 : 4.6) * (this.m.movil ? 0.86 : 1);
    const [texto, doc, linea] = SUELTAS[this.turno++ % SUELTAS.length];
    p.c.escribir([texto], '', 0.3);
    Object.assign(p, { x, z, t: 0, viva: true, propia, doc, linea, hecha: !cierra });
    this.cruce = false;
    if (propia) estado.alSoltar?.();
  }
  /** La demo preguntó: la onda nace en ese punto de la pantalla. */
  preguntar(px: number, py: number) {
    const p = this.m.puntoEn(px, py);
    if (p) { this.px = p.x; this.pz = p.z; } else { this.px = this.m.zip.grupo.position.x; this.pz = this.m.zip.grupo.position.z; }
    this.pedido = 0; this.piensa = 1;
  }
  alTocar(px: number, py: number) {
    const { m } = this, P = m.tramoDe('pasos'), E = m.tramoDe('ejemplo'), D = m.tramoDe('demo'), C = m.tramoDe('cierre');
    if (E.entra > 0.7 && D.entra < 0.4) { const i = this.ventanaEn(px, py); if (i < 0) return false; estado.alElegir?.(i); return true; }
    if (P.entra < 0.55 || C.entra > 0.4) {
      if (m.tocaZip(px, py)) return false;
      const p = m.puntoEn(px, py);
      if (!p) return false;
      this.soltar(p.x, Math.max(p.z, m.cam.position.z - 15));
      return true;
    }
    const p = m.puntoEn(px, py);
    if (p && !m.tocaZip(px, py)) { this.estela(p.x, p.z); return true; }
    return false;
  }
  alPasar(px: number, py: number) {
    const { m } = this, E = m.tramoDe('ejemplo');
    if (E.entra > 0.7 && m.tramoDe('demo').entra < 0.4) return this.ventanaEn(px, py) >= 0;
    return (m.tramoDe('pasos').entra < 0.4 || m.tramoDe('cierre').entra > 0.6) && !!m.puntoEn(px, py);
  }
  /** Ventana encendida bajo el dedo, o -1. */
  private ventanaEn(px: number, py: number) {
    let mejor = -1, d0 = 0;
    CASOS.forEach((c, i) => {
      const a = this.m.aPantalla(this.lugar(c.ventana), this.v), ax = a.x, ay = a.y, b = this.m.aPantalla(this.lugar(c.ventana, 0.23, 0.27), this.v);
      const r = Math.max(24, Math.hypot(b.x - ax, b.y - ay) * 1.25), d = Math.hypot(px - ax, py - ay) / r;
      if (d < 1 && (mejor < 0 || d < d0)) { mejor = i; d0 = d; }
    });
    return mejor;
  }
  private lugar([c, f]: [number, number], dx = 0, dy = 0) { return this.torre.localToWorld(this.pVentana.set(VX[c] + dx, VY[f] + dy, VZ)); }
  private estela(x: number, z: number) { const e = this.estelas.reduce((a, b) => (b.t > a.t ? b : a)); e.x = x; e.z = z; e.t = 0; }

  /* ----------------------------------------------------------- Reflejos */
  private caraZip = (u: number, v: number) => {
    const a = Math.abs(u / this.eZ), s = u / this.eZ, b = (v - this.yZ) / this.eZ - 0.94;
    if (b < -0.95 || b > 0.98 || a > 1.02) return -1;
    if (this.esGato) return a > 0.12 && a < 0.58 && b > -0.1 && b < 0.34 ? 1 : s < -0.5 && b < -0.1 ? 0.55 : a < 0.72 ? 0.02 : -1;
    if (a > 0.1 && a < 0.58 && b > -0.16 && b < 0.32) return 1;
    if (a > 0.72 && Math.abs(b) < 0.66) return 0.24;
    if (Math.abs(b) > 0.74 && b < 0.92 && a < 0.62) return 0.16;
    return a < 0.78 ? 0.02 : -1;
  };
  private carasHoja = DOCS.map((_, i) => (u: number, v: number) => (Math.abs(u) < HX && v < this.hy[i] + HY && v > this.hy[i] - HY ? 0.05 + this.hl[i] * 0.9 : -1));
  private caraTorre = (u: number, v: number) => {
    const a = u / TORRE.s, b = (v - this.torre.position.y) / TORRE.s;
    if (Math.abs(a) > 0.76 || b > 2.86 || b < 0) return -1;
    if (b > 2.5) return 0.02;
    const c = a < -0.23 ? 0 : a < 0.23 ? 1 : 2, f = b > 1.94 ? 0 : b > 1.4 ? 1 : b > 0.87 ? 2 : 3;
    return Math.min(1, 0.02 + this.matV.luces[f * 3 + c] * 0.95);
  };
  private caraLuna = (u: number, v: number) => (Math.abs(u) < 1.9 && Math.abs(v - this.luna.position.y) < 5 ? 0.36 : -1);
  private caraFicha = (u: number, v: number) => (Math.abs(u) < HX && v < this.yFicha + HY ? 0.85 : -1);
  private caraR1 = (u: number, v: number) => (Math.abs(u) < 1.6 && Math.abs(v - this.r1.grupo.position.y) < 0.6 ? 0.9 : -1);

  /** Un mensaje que cae, flota mirando a la cámara y se hunde. */
  private flotar(c: Capsula, x: number, y: number, z: number, e: number, giro = 0) {
    const g = c.grupo, cam = this.m.cam.position;
    g.visible = y > -1.2 && e > 0.01;
    g.position.set(x, y, z); g.scale.setScalar(Math.max(0.001, e));
    g.rotation.set(-0.06, Math.atan2(cam.x - x, cam.z - z) * 0.8, giro);
  }

  actualizar(c: Cuadro) {
    const { m, agua } = this, { dt, calma } = c;
    const P = c.tramo('pasos'), E = c.tramo('ejemplo'), D = c.tramo('demo'), C = c.tramo('cierre');
    const t = calma ? 0 : m.suelo.t, cierra = C.entra > 0.02;
    agua.empezar(m.cam.position, t, dt);
    if (this.version !== estado.version) {
      this.version = estado.version;
      this.hojas.dibujar(estado.negocio);
      this.r1.escribir([`Hasta las ${hora(estado.negocio.datos.cierreSabado)}`], 'Horario y dirección, línea 2', 0.36);
    }
    this.gotas(c, P.entra < 0.6 || cierra);
    // El cursor deja estela en el agua.
    this.ePaso -= dt;
    if (c.suelo && !calma && this.ePaso < 0 && Math.hypot(c.suelo.x - this.xE, c.suelo.z - this.zE) > 1.1) { this.ePaso = 0.22; this.xE = c.suelo.x; this.zE = c.suelo.z; this.estela(this.xE, this.zE); }
    for (const e of this.estelas) { e.t += dt; if (e.t < 1.5) { const k = 1 - e.t / 1.5; agua.onda(e.x, e.z, 0.3 + e.t * 2.6, 0.1 * k, 0.55 * k); } }
    this.piensa = seguir(this.piensa, 0, 0.7, dt);
    this.asusta = Math.max(0, this.asusta - dt);
    agua.mar = 1; agua.chispa = 1; agua.quiebre = 1;
    if (cierra) this.final(c, C); else this.viaje(c, P, E, D);
    this.hojas.subir();
    this.piel.actualizar(m.suelo);
    m.ambiente(this.noche, cierra ? 6 : 2.6);
    m.zip.extra.piensa = this.piensa;
    // El teclado empieza justo en el borde de abajo de la pantalla: todo lo que hay se usa en llegar al horizonte.
    const b = m.puntoEn(m.vw / 2, m.vh + 60, 'y', 0, this.v), fondo = m.suelo.filas * PASO;
    const cz = b ? Math.max(b.z, m.cam.position.z - 9) : m.cam.position.z - 5;
    m.anclar(mezclar(m.cam.position.x, b ? b.x : m.cam.position.x, 0.5), cz - fondo / 2 + PASO);
  }

  /** La luna es una tecla lejana: se dice en qué parte del cielo va, y el agua la refleja. */
  private cielo(c: Cuadro, x: number, y: number, e: number, ya: boolean) {
    const { m } = this, k = c.calma || ya ? 1 : 1 - Math.exp(-2.6 * c.dt), L = this.luna, D = 34;
    this.lx += (x - this.lx) * k; this.ly += (y - this.ly) * k; this.le += (e - this.le) * k;
    L.visible = this.le > 0.02;
    if (!L.visible) return;
    const { origin: o, direction: d } = m.rayoEn(this.lx * m.vw, this.ly * m.vh).ray;
    L.position.copy(o).addScaledVector(d, D);
    // Mide lo mismo en pantalla aunque la lente se acerque.
    L.scale.setScalar((this.le * D * 0.031) / m.cam.zoom * (m.movil ? 0.6 : 1));
    L.rotation.set(0.12, -0.34, 0.2);
    this.agua.refleja(L.position.x, L.position.z, 0, 3.4, L.position.y + 5, 0.6 * Math.min(1, this.le), this.caraLuna);
  }

  /** Preguntas que la persona suelta: caen, hacen su onda, flotan un momento y se hunden. */
  private gotas(c: Cuadro, activas: boolean) {
    const { agua, m } = this, rel = m.suelo.relieve, vivas: Piedra[] = [];
    // Al entrar caen dos solas: se entiende qué pasa sin leer.
    if (activas && !c.calma && this.solto < 2 && c.t > (this.solto ? 2.35 : 1.7) && m.tramoDe('pasos').entra < 0.2 && m.tramoDe('cierre').entra <= 0.02) { this.solto++; this.soltar(undefined, undefined, false); }
    for (const p of this.piedras) {
      if (!p.viva) continue;
      p.t += c.dt;
      const cae = c.calma ? 1 : sujetar(p.t / 0.46), n = p.t - (c.calma ? 0 : 0.46);
      if (n > VIDA || !activas) { p.viva = false; p.c.grupo.visible = false; continue; }
      if (n > 0) {
        const k = c.calma ? 0.6 : Math.exp(-n * 0.5) * suave(0, 0.14, n) * (1 - suave(VIDA - 0.8, VIDA, n)), r = c.calma ? 2.7 : 0.35 + n * VEL;
        agua.onda(p.x, p.z, r, 0.5 * k, Math.min(1, k * 1.25));
        if (!c.calma) agua.onda(p.x, p.z, r - 1.7, 0.24 * k * suave(0.5, 0.9, n), k * 0.5);
        vivas.push(p);
        if (n - c.dt <= 0) this.piensa = 1;
      }
      const hunde = suave(2.5, 3.3, n), e = (m.movil ? 0.64 : 0.92) * suave(0, 0.12, p.t);
      p.c.grupo.position.y = 0;
      this.flotar(p.c, p.x, mezclar(4.6, 0.46, cae * cae) + (n > 0 ? agua.altura(p.x, p.z) * rel + Math.exp(-n * 5) * Math.sin(n * 16) * 0.2 : 0) - hunde * 2, p.z, e, n > 0 ? Math.exp(-n * 2.2) * Math.sin(n * 9) * 0.14 : 0.1 * (1 - cae));
    }
    // Dos preguntas a la vez: sus ondas se cruzan y ninguna se pierde.
    if (!this.cruce && vivas.length > 1) for (let i = 0; i < vivas.length; i++) for (let j = 0; j < i; j++) {
      const a = vivas[i], b = vivas[j], d = Math.hypot(a.x - b.x, a.z - b.z), ra = (a.t - 0.46) * VEL, rb = (b.t - 0.46) * VEL;
      if ((a.propia || b.propia) && ra + rb > d && Math.abs(ra - rb) < d) { this.cruce = true; estado.alCruzar?.(); }
    }
    const u = vivas[vivas.length - 1];
    if (u && u.t < 2.4) m.atencion = u.c.grupo.position;
  }

  /** De la entrada a la demo: la cámara va y vuelve con la onda. */
  private viaje(c: Cuadro, P: Tramo, E: Tramo, D: Tramo) {
    const { m, agua } = this, { calma, movil, dt } = c, rel = m.suelo.relieve, t = calma ? 0 : m.suelo.t;
    // Sin animaciones, cada paso muestra su final.
    let p = P.dentro;
    if (calma) { const i = CORTES.filter((x) => p >= x).length; p = [0.1, 0.3, 0.6, 0.785, 1][i]; }
    const baja = entraSale(suave(0.06, 0.94, P.entra)), kE = entraSale(suave(0.04, 0.92, E.entra)), kD = entraSale(suave(0.05, 0.85, D.entra));
    const enPasos = P.entra > 0.12, fuera = 1 - suave(0.05, 0.4, E.entra);

    /* ---- La onda. En el paso a paso la empuja tu desplazamiento: si vuelves, vuelve. */
    const cae1 = tramo(p, 0.018, 0.075), r1 = tramo(p, 0.075, 0.42) * 21.5, vuelve = tramo(p, 0.625, 0.755), cae2 = tramo(p, 0.808, 0.838), r3 = tramo(p, 0.838, 0.9) * 23, pasa = entraSale(tramo(p, 0.93, 0.972));
    const HJ = movil ? HOJA_PIE : HOJA, G0 = movil ? GOTA_PIE : GOTA, H = HJ[SABE], Z0 = { x: mezclar(suave(0.1, 0.19, p) * (1 - suave(0.64, 0.7, p)) * (movil ? -1.5 : -2.4), movil ? -1.05 : -1.5, suave(0.8, 0.88, p)), z: 0 }, aZip = Math.hypot(H.x - Z0.x - 1.9, H.z - 1.2);
    if (enPasos && fuera > 0) {
      const k = fuera, f1 = suave(0, 0.02, tramo(p, 0.075, 0.42)) * (1 - suave(0.88, 1, tramo(p, 0.075, 0.42)));
      agua.onda(G0.x, G0.z, 0.3 + r1, 0.62 * f1 * k, 1.1 * f1 * k);
      agua.onda(G0.x, G0.z, r1 - 1.9, 0.26 * f1 * k, 0.45 * f1 * k);
      const f2 = suave(0, 0.05, vuelve) * (1 - suave(0.93, 1, vuelve));
      agua.onda(H.x, H.z, 0.4 + vuelve * aZip, 0.55 * f2 * k, 1.1 * f2 * k);
      agua.onda(H.x, H.z, vuelve * aZip - 1.9, 0.22 * f2 * k, 0.4 * f2 * k);
      const q3 = tramo(p, 0.838, 0.9), f3 = suave(0, 0.04, q3) * (1 - suave(0.8, 1, q3)), q4 = tramo(p, 0.893, 0.93), f4 = suave(0, 0.2, q4) * (1 - suave(0.86, 1, q4));
      agua.onda(0.9, 2.3, 0.3 + r3, 0.5 * f3 * k, 0.8 * f3 * k);
      // Vuelve vacía: ninguna hoja se encendió.
      agua.onda(Z0.x, 0.6, 15 - q4 * 14, 0.3 * f4 * k, 0.4 * f4 * k);
    }
    /* ---- Documentos: se mecen, la onda los levanta uno por uno y el que sabe se enciende. */
    const sube = suave(0.405, 0.485, p) * (1 - suave(0.79, 0.84, p));
    HJ.forEach((h, i) => {
      const lejos = Math.hypot(h.x - G0.x, h.z - G0.z), nace = suave(0.25, 0.8, P.entra) * fuera, sabe = i === SABE;
      const toca = enPasos ? Math.exp(-Math.pow((r1 - lejos) / 1.5, 2)) + Math.exp(-Math.pow((r3 - lejos) / 1.6, 2)) * 0.8 : 0;
      const alt = agua.altura(h.x, h.z) * rel, y = mezclar(-HY - 1.1, 0.62, nace) + alt * 0.9 + toca * 0.34 + (sabe ? sube * 1.18 : -suave(0.4, 0.47, p) * (1 - suave(0.7, 0.77, p)) * 2.9);
      // Las que no saben apenas se mueven; la que sabe se enciende al tocarla la onda y se queda así.
      this.hy[i] = y; this.hl[i] = sabe ? suave(-0.9, 0.5, r1 - lejos) * (enPasos ? 1 : 0) * (1 - suave(0.79, 0.84, p)) : toca * 0.2;
      const v = t * 0.8 + i * 2.1, quieta = sabe ? 1 - sube : 1;
      this.hojas.poner(i, { x: h.x, y, z: h.z, ry: h.ry * (sabe ? mezclar(1, 0.82, sube) : 1) + Math.sin(v * 0.6) * 0.05 * quieta, rx: -(movil ? 0.16 : 0.05) * quieta - toca * 0.1, rz: Math.sin(v) * 0.035 * quieta, luz: this.hl[i] });
      agua.refleja(h.x, h.z, h.ry, HX, y + HY, nace, this.carasHoja[i]);
    });
    this.hojas.resaltar(SABE, LINEA, enPasos ? entraSale(tramo(p, 0.52, 0.59)) * (1 - suave(0.8, 0.83, p)) * fuera : 0);
    this.hojas.grupo.visible = P.entra > 0.15 && fuera > 0.01;

    /* ---- Mensajes del viaje */
    const cuelga = calma ? 0 : Math.sin(t * 1.3) * 0.07, h1 = suave(0.105, 0.15, p);
    if (enPasos && p < 0.17 && fuera > 0) this.flotar(this.q1, G0.x, (cae1 < 1 ? mezclar((movil ? 3.7 : 3.05) + cuelga, 0.6, cae1 * cae1) : 0.6 + agua.altura(G0.x, G0.z) * rel * 0.8) - h1 * 2.2, G0.z, 1.06 * suave(0.35, 0.75, P.entra), cae1 > 0 && cae1 < 1 ? cae1 * 0.12 : 0); else this.q1.grupo.visible = false;
    // La respuesta vuelve montada en la cresta.
    const rx = movil ? 0.4 : 3.05, rz = movil ? 2.7 : 1.1, dv = Math.hypot(H.x - rx, H.z - rz), av = entraSale(sujetar(vuelve * 1.02)), k3 = suave(0.605, 0.64, p) * (1 - suave(0.8, 0.835, p));
    const x3 = mezclar(H.x + (rx - H.x) * (1.3 / dv), rx, av), z3 = mezclar(H.z + (rz - H.z) * (1.3 / dv), rz, av);
    if (enPasos && k3 > 0.01 && fuera > 0) {
      const x = x3, z = z3;
      this.flotar(this.r1, x, mezclar(1.25, movil ? 0.42 : 1.35, av) + (av < 1 ? 0.35 * Math.sin(av * Math.PI) : 0) + cuelga * 0.7 - (1 - k3) * 1.6, z, 0.94 * k3, av > 0 && av < 1 ? Math.sin(av * 14) * 0.05 : 0);
      agua.refleja(x, z, 0, 1.7, 3, k3 * 0.9, this.caraR1);
    } else this.r1.grupo.visible = false;
    const g0 = movil ? 0.2 : 0.9, g1 = movil ? 1.25 : 2.95, qx = mezclar(g0, g1, pasa);
    if (enPasos && p > 0.785 && fuera > 0) this.flotar(this.q2, qx, (cae2 < 1 ? mezclar(3.1 + cuelga, 0.55, cae2 * cae2) : 0.55 + agua.altura(qx, 2) * rel * 0.8 * (1 - pasa * 0.6)) + Math.sin(pasa * Math.PI) * 0.7 - pasa * 0.06, mezclar(2.3, movil ? 2.5 : 1.9, pasa), suave(0.787, 0.808, p) * mezclar(1, movil ? 0.74 : 0.82, pasa) * fuera); else this.q2.grupo.visible = false;
    // Llegó la respuesta: Zip asiente una sola vez.
    if (p > 0.757 && p < 0.8 && !this.llego && !calma) { this.llego = true; m.reaccionar('asiente'); } else if (p < 0.7 || p > 0.86) this.llego = false;

    /* ---- Ejemplo: el edificio sale del agua y cada ventana es alguien que escribe */
    const nace = suave(0.18, 0.86, E.entra) * (1 - suave(0.12, 0.62, D.entra)), T = this.torre, hayTorre = E.entra > 0.1 && D.entra < 0.7;
    T.visible = hayTorre;
    const xz = { x: TORRE.x + (movil ? -2 : -2.85), z: TORRE.z + 3.9 }, xf = { x: TORRE.x + (movil ? 2.05 : 3.05), z: TORRE.z + 3.7 };
    if (hayTorre) {
      const y = mezclar(-8.4, 0, calma ? +(nace > 0.4) : saleRebote(sujetar(nace), 0.5));
      T.position.set(TORRE.x, y, TORRE.z); T.updateMatrixWorld();
      const s = estado.ventana;
      CASOS.forEach((q, i) => {
        const on = D.entra < 0.3 && E.entra > 0.62 + i * 0.055 ? (s < 0 ? 1 : s === i ? 1.75 : 0.62) : 0;
        this.lleno[i] = calma ? on : seguir(this.lleno[i], on, on ? 9 : 5, dt);
        this.matV.luces[q.ventana[1] * 3 + q.ventana[0]] = this.lleno[i];
        // Todos a la vez: de cada ventana nace su propia onda.
        if (this.lleno[i] > 0.05) {
          const u = calma ? 0.25 + i * 0.1 : (t * 0.19 + i * 0.37) % 1, k = this.lleno[i] * suave(0, 0.08, u) * (1 - u) * (s === i ? 1.25 : 0.8), a = this.lugar(q.ventana);
          agua.onda(a.x + 0.4, TORRE.z + 3, 0.3 + u * 9, 0.17 * k, 0.55 * k);
        }
      });
      this.matV.luces[12] = 0.02;
      if (E.entra > 0.2) agua.onda(TORRE.x, TORRE.z, 2 + nace * 9, 0.7 * (1 - nace) * suave(0, 0.2, nace), (1 - nace) * suave(0, 0.2, nace));
      agua.refleja(TORRE.x + Math.sin(TORRE.ry) * 1.44, TORRE.z + Math.cos(TORRE.ry) * 1.44, TORRE.ry, 0.8 * TORRE.s, y + 2.95 * TORRE.s, nace, this.caraTorre);
    } else this.lleno.fill(0);
    // La fuente de cada respuesta: sube el documento que la dice, o la persona que la va a ver.
    const s = hayTorre && nace > 0.8 ? estado.ventana : -1, caso = CASOS[s], quiere = caso?.doc ? s : -1;
    if (quiere !== this.enFicha && this.yFicha < -2.6) { this.enFicha = quiere; if (quiere >= 0) { const q = CASOS[quiere]; this.ficha.escribir(q.doc!, q.lineas, q.usa); } }
    const mF = quiere >= 0 && quiere === this.enFicha ? 1.5 * 0.92 - 0.12 : -3.4;
    this.yFicha = calma ? mF : seguir(this.yFicha, mF, mF > 0 ? 6 : 13, dt);
    const ff = this.ficha.grupo; ff.visible = this.yFicha > -2.4;
    if (ff.visible) { ff.position.set(xf.x, this.yFicha + agua.altura(xf.x, xf.z) * rel, xf.z); ff.rotation.set(-0.06, movil ? -0.16 : -0.1, calma ? 0 : Math.sin(t * 0.9) * 0.02); ff.scale.setScalar(movil ? 0.86 : 0.92); agua.refleja(xf.x, xf.z, 0, HX, 3, sujetar(this.yFicha + 1), this.caraFicha); }
    /* ---- La persona: aparece cuando ningún documento sabe */
    const pide = suave(0.905, 0.95, p) * (enPasos ? 1 : 0) * fuera, gE = !!caso && !caso.doc, gx = pide > 0.01 ? (movil ? 1.45 : 3.3) : xf.x, gz = pide > 0.01 ? -0.2 : xf.z - 0.2, mG = Math.max(pide, gE ? 1 : 0);
    this.yGente = pide > 0.01 ? mezclar(-2.9, 0, saleRebote(pide, 0.7)) : calma ? (gE ? 0 : -3) : seguir(this.yGente, gE ? 0 : -3, gE ? 6 : 12, dt);
    const G = this.gente; G.visible = this.yGente > -2.7;
    if (G.visible) { const e = (movil ? 0.92 : 1.12) * (pide > 0.01 ? 1 : 0.98); G.position.set(gx, this.yGente + 0.02, gz); G.scale.setScalar(e); G.rotation.y = pide > 0.01 ? -0.42 : -0.3; }

    /* ---- Zip */
    const mira = calma ? +(p > 0.12 && p < 0.6) : suave(0.1, 0.17, p) * (1 - suave(0.63, 0.72, p));
    const eA = movil ? 1.22 : 1.36, enE = kE > 0.5, enD = kD > 0.5;
    const zx = enD ? TORRE.x : enE ? xz.x : Z0.x, zz = enD ? TORRE.z + 6 : enE ? xz.z : Z0.z, e = enD ? 1.35 : enE ? (movil ? 0.92 : 1.12) : eA;
    const vaiven = calma ? 0.1 : 0.13 + Math.sin(t * 0.85) * 0.07, alt = agua.altura(zx, zz) * rel, dx = calma ? 0 : (agua.altura(zx + 0.5, zz) - agua.altura(zx - 0.5, zz)) * rel, dz = calma ? 0 : (agua.altura(zx, zz + 0.5) - agua.altura(zx, zz - 0.5)) * rel;
    this.eZ = e; this.yZ = vaiven + alt; this.esGato = false;
    if (enPasos && ((p > 0.075 && p < 0.44) || (p > 0.838 && p < 0.93))) this.piensa = Math.max(this.piensa, 0.9);
    const hacia = pide > 0.01 ? 0.5 * pide : enE && !enD && s >= 0 ? 0.22 : enE && !enD ? 0.3 : (movil ? 0 : -0.06) + (calma ? 0 : Math.sin(t * 0.5) * 0.06);
    m.actor({ forma: 'ia', x: zx, z: zz, y: vaiven + alt, escala: e, giro: enE || enD ? hacia : mezclar(hacia, movil ? 0.75 : 0.95, mira), giroX: dz * 0.42, giroZ: -dx * 0.4 + (calma ? 0 : Math.sin(t * 0.6) * 0.02), rapidez: enE || enD ? 5 : 9, sombra: [1.5 * e, 0.55] });
    agua.refleja(m.zip.grupo.position.x, m.zip.grupo.position.z, 0, 1.05 * e, 2.1 * e + 0.4, 1 - mira * 0.7, this.caraZip);
    m.suelo.uniforms.uFoco.value.set(m.zip.grupo.position.x, m.zip.grupo.position.z + 0.3, 2 * e, 0.2 + this.piensa * 0.4);
    if (enPasos && !enE) { if (p > 0.6 && p < 0.79) m.atencion = this.r1.grupo.position; else if (pide > 0.2) m.atencion = G.position; else if (p < 0.075) m.atencion = this.q1.grupo.position; }
    if (enE && !enD && s >= 0) m.atencion = this.lugar(CASOS[s].ventana);
    if (pide > 0.01) agua.llama(zx + 0.2, 1.75, gx + 0.3, 1.75, entraSale(tramo(p, 0.925, 0.965)), fuera);
    if (enD && this.pedido < 3) { this.pedido += dt; const n = this.pedido, k = Math.exp(-n * 0.7) * (1 - suave(2.2, 3, n)); if (!calma) { agua.onda(this.px, this.pz, 0.3 + n * 6.5, 0.4 * k, k); agua.onda(this.px, this.pz, n * 6.5 - 1.8, 0.16 * k, k * 0.4); } }
    this.noche = mezclar(mezclar(mezclar(0.33, 0.25, baja), 0.16, kE), 0.3, kD);
    agua.mar = mezclar(1, 0.55, kD); agua.chispa = mezclar(1, 0.5, kE);

    /* ---- Cielo: la luna se corre mientras avanza la noche */
    const i = p < 0.098 ? 0 : p < 0.4 ? 1 : p < 0.61 ? 2 : p < 0.79 ? 3 : 4, cx = movil ? [0.86, 0.84, 0.8, 0.87, 0.87] : [0.46, 0.83, 0.33, 0.5, 0.9], cyy = movil ? [-0.2, 0.12, -0.3, 0.42, 0.42] : [0.17, 0.14, -0.3, 0.16, 0.24];
    if (kD > 0.4) this.cielo(c, 0.5, -0.3, 0, false); else if (kE > 0.4) this.cielo(c, movil ? 0.87 : 0.075, movil ? 0.13 : 0.17, 1.1, false); else if (baja > 0.4) this.cielo(c, cx[i], cyy[i], 1, false); else this.cielo(c, movil ? 0.86 : 0.895, movil ? 0.36 : 0.25, movil ? 0 : 1, c.t < 0.1);

    /* ---- Cámara */
    m.corrida = kD > 0.5 ? Math.max(0, D.y) : 0;
    const cy = 1.62, vZip = m.volumenDe('ia', 0, 0, eA), hy = this.hy[SABE], n = { x: Math.sin(H.ry * 0.82), z: Math.cos(H.ry * 0.82) }, yl = hy + yLinea(LINEA);
    const k1 = entraSale(tramo(p, 0.098, 0.235)), k2 = entraSale(tramo(p, 0.4, 0.49)), k25 = entraSale(tramo(p, 0.495, 0.565)), k3c = entraSale(tramo(p, 0.608, 0.672)), llega = suave(0.55, 1, av), k4 = entraSale(tramo(p, 0.79, 0.85));
    const rueda: Volumen = [RUEDA.x - RUEDA.r - 0.9, RUEDA.x + RUEDA.r + 0.9, 0, 2.5, RUEDA.z - RUEDA.r, RUEDA.z + 1.2];
    const vT: Volumen = [TORRE.x - 2.3, TORRE.x + 2.3, 0, 7.3, TORRE.z - 1.6, TORRE.z + 1.6], anda = suave(0.15, 0.42, p);
    m.camara(
      { pos: [0, cy, movil ? 13.5 : 9.8], mira: [0, cy - 0.12, 0], hueco: 'entrada', volumen: vZip, como: { max: 1.7, ax: 0.5, ay: 1 }, niebla: movil ? [14, 31] : [11, 25], paralaje: [0.9, 0.35] },
      { k: baja, pos: movil ? [0.5, 1.7, 13.2] : [1.5, 1.6, 9.3], mira: [movil ? 0.5 : 1.3, 1.45, 0], hueco: 'paso0', volumen: movil ? [-1.35, 2.25, 0, 4.3, -0.4, 2.1] : [-1.35, 4.6, 0, 3.5, -0.4, 1.9], como: { max: 1.5, ax: 0.5, ay: 0.8 }, niebla: movil ? [14, 32] : [11, 27], paralaje: [0.6, 0.3] },
      { k: k1 * (enPasos ? 1 : 0), pos: movil ? [mezclar(3.8, 0.9, anda), mezclar(3.6, 6.4, anda), mezclar(9.5, 1.6, anda)] : [mezclar(4.6, 1.7, anda), mezclar(2.2, 3.1, anda), mezclar(6.4, 0.3, anda)], mira: movil ? [0.85, 0.4, -11] : [RUEDA.x, 0.7, RUEDA.z], hueco: 'paso1', volumen: movil ? [-2.1, 3.9, 0, 2, -15.6, -7.4] : rueda, como: { max: 1.7, ax: 0.5, ay: 0.7 }, niebla: movil ? [16, 34] : [12, 28], paralaje: [0.6, 0.3] },
      { k: k2, pos: [H.x + n.x * 6.4, 2.1, H.z + n.z * 6.4], mira: [H.x, hy, H.z], hueco: 'paso2', volumen: [H.x - 1, H.x + 1, hy - HY, hy + HY + 0.15, H.z - 0.4, H.z + 0.4], como: { max: 1.7, ax: 0.5, ay: 0.5 }, niebla: [11, 24], paralaje: [0.4, 0.25] },
      { k: k25, pos: [H.x + n.x * 4.4 + 0.2, yl + 0.35, H.z + n.z * 4.4], mira: [H.x, yl, H.z], hueco: 'paso2', volumen: [H.x - 0.98, H.x + 0.98, movil ? hy - 1.52 : hy - 0.72, hy + 1.6, H.z - 0.3, H.z + 0.3], como: { max: 2.4, ax: 0.5, ay: 0.5 }, niebla: [9, 22], paralaje: [0.25, 0.15] },
      { k: k3c, pos: [mezclar(x3 + 1.6, movil ? 0.2 : -0.2, llega), 1.8, z3 + (movil ? 11.5 : 8.2)], mira: [mezclar(x3 + 0.2, movil ? 0.1 : 0.9, llega), 1.35, z3 - 1.1], hueco: 'paso3', volumen: [mezclar(x3 - 1.75, movil ? -1.35 : -1.4, llega), mezclar(x3 + 1.75, movil ? 2.1 : 4.6, llega), 0, 2.6, z3 - 1.5, z3 + 0.3], como: { max: 1.6, ax: 0.5, ay: 0.72 }, niebla: movil ? [16, 36] : [13, 32], paralaje: [0.6, 0.3] },
      { k: k4, pos: movil ? [0.2, 2.1, 13.6] : [0.7, 2.05, 9.9], mira: [movil ? 0.2 : 0.85, 1.2, 0], hueco: 'paso4', volumen: movil ? [-2.45, 2.65, 0, 2.8, -0.5, 1] : [-2.9, 4.6, 0, 2.7, -0.5, 1], como: { max: 1.5, ax: 0.5, ay: 0.7 }, niebla: movil ? [15, 34] : [11, 27], paralaje: [0.6, 0.3] },
      { k: kE, pos: movil ? [TORRE.x + 0.6, 2.9, TORRE.z + 19] : [TORRE.x + 1.7, 2, TORRE.z + 17], mira: [TORRE.x + 0.1, 3, TORRE.z], fov: 26, hueco: 'ejemplo', volumen: [vT, [xz.x - 1, xf.x + 1, 0, 1.2, xf.z - 0.2, xf.z + 0.2]], como: { max: 1.8, ax: 0.5, ay: 0.86 }, niebla: movil ? [17, 38] : [14, 33], paralaje: [1, 0.3] },
      { k: kD, pos: [TORRE.x, movil ? 3.4 : 2.7, TORRE.z + (movil ? 23 : 18)], mira: [TORRE.x, 0.9, TORRE.z + 4], hueco: 'demo', volumen: m.volumenDe('ia', TORRE.x, TORRE.z + 6, 1.35), como: { max: 1.5, ax: 0.5, ay: 1 }, niebla: movil ? [16, 32] : [12, 27], paralaje: [0.4, 0.2] },
    );
  }

  /** Cierre: Zip vuelve a ser gato. No le gusta mojarse: tus documentos lo mantienen a flote. */
  private final(c: Cuadro, C: Tramo) {
    const { m, agua } = this, { calma, movil, dt } = c, rel = m.suelo.relieve, t = calma ? 0 : m.suelo.t, { x, z } = BALSA;
    for (const o of [this.q1.grupo, this.r1.grupo, this.q2.grupo, this.gente, this.torre, this.ficha.grupo]) o.visible = false;
    this.une = calma ? 1 : seguir(this.une, C.entra > 0.55 ? 1 : 0, C.entra > 0.55 ? 1.15 : 9, dt);
    this.noche = 0.36; agua.mar = mezclar(1.15, 0.7, this.une);
    const alt = agua.altura(x, z + 1) * rel, dx = (agua.altura(x + 1.6, z + 1) - agua.altura(x - 1.6, z + 1)) * rel, dz = (agua.altura(x, z + 2.4) - agua.altura(x, z - 1.4)) * rel;
    // La balsa flota siempre por encima de las teclas que tiene debajo.
    const y = 0.26 + alt * 0.7, rx = calma ? 0 : dz * 0.16, rz = calma ? 0 : dx * 0.18;
    agua.calmar(x, z + 1.45, movil ? 3.5 : 3.7, 3.35, (y - 0.24) / rel);
    this.hojas.grupo.visible = true;
    // Cuando la balsa está completa cae una pregunta. La onda llega y el documento que la sabe marca su línea.
    if (!calma && this.une > 0.985 && !this.fin) { this.fin = 1; this.soltar(undefined, undefined, false); }
    for (const q of this.piedras) if (q.viva && !q.hecha && (calma || (q.t - 0.46) * VEL > Math.hypot(q.x - x, q.z - z - 1.4) - 3)) { q.hecha = true; this.dSabe = q.doc; this.lSabe = q.linea; this.tSabe = 0; if (!calma) m.reaccionar('asiente'); }
    this.tSabe += dt;
    const marca = calma ? +(this.tSabe < 4) : entraSale(tramo(this.tSabe, 0.05, 0.6)) * (1 - suave(4, 4.6, this.tSabe)), brinca = calma ? 0 : Math.sin(tramo(this.tSabe, 0, 0.75) * Math.PI);
    MUELLE.forEach(([mx, mz, mg], i) => {
      // Los otros cuatro llegan flotando y se acoplan uno por uno.
      const n = i < BAJO ? i + 3 : i - BAJO, u = i !== BAJO ? entraSale(tramo(this.une, 0.08 + n * 0.12, 0.42 + n * 0.13)) : 1, lx = mx + Math.sign(mx || 1) * (1 - u) * 5.5, lz = mz + (1 - u) * (i < BAJO ? 3 : 0.6), suelta = (1 - u) * 0.8;
      const wx = x + lx, wz = z + lz, yy = mezclar(0.1 + agua.altura(wx, wz) * rel, y - lz * rx + lx * rz, u) + (i === this.dSabe && i !== BAJO ? brinca * 0.34 : 0);
      this.hy[i] = yy;
      this.hojas.poner(i, { x: wx, y: yy, z: wz, rx: -Math.PI / 2 + rx, ry: 0, rz: mg + suelta * Math.sign(mx || 1), luz: calma ? 1 : mezclar(0.35, 1, suave(0.75, 1, u)) });
      if (i !== BAJO && !calma && u > 0.9 && u < 0.999) agua.onda(wx, wz, 1.4 + tramo(u, 0.9, 1) * 4, 0.16 * (1 - tramo(u, 0.9, 1)), 0.6 * (1 - tramo(u, 0.9, 1)));
    });
    this.hojas.resaltar(this.dSabe, this.lSabe, marca);
    const e = movil ? 1.45 : 1.85;
    this.eZ = e; this.yZ = y; this.esGato = true;
    m.actor({ forma: 'gato', x: x + 0.05, z: z - 0.35, y: y + 0.06, escala: e, giro: -0.12, giroX: rx * 0.8, giroZ: rz * 0.8, rapidez: C.entra < 0.3 ? 99 : 12, animo: estado.boton || this.une > 0.93 ? 'feliz' : 'atento', sombra: [1.25, 0.5] });
    this.cielo(c, movil ? 0.86 : 0.935, movil ? 0.6 : 0.235, 1.1, C.entra < 0.3);
    agua.refleja(x, z + 1.2, 0, 1.05 * e, 2.1 * e + 0.4, 0.9, this.caraZip);
    m.corrida = Math.min(0, C.y);
    m.camara({ pos: movil ? [x + 0.4, 4.2, z + 14] : [x - 0.6, 3.1, z + 11], mira: [x, 1.1, z], hueco: 'cierre', volumen: [m.volumenDe('gato', x, z - 0.35, e), [x - 2.8, x + 2.8, 0, 0.3, z - 1, z + 3.9]], como: { max: 1.7, ax: 0.5, ay: 0.62 }, niebla: movil ? [15, 34] : [12, 28], paralaje: [0.8, 0.35] });
  }
}
