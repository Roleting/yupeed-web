import * as THREE from 'three';
import { edificio, materialEdificio, type MaterialEdificio } from '../../motor/edificios';
import { Espacio, type Cuadro } from '../../motor/espacio';
import { caja, cilindro } from '../../motor/formas';
import { COLOR } from '../../motor/piezas';
import { PASO, type Patron } from '../../motor/suelo';
import { caja2d, Lamina, materialPiezas, parrafo, unirTrozos, type Trozo } from '../../motor/taller';
import { azar, entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { estado } from './estado';
import { LUGARES, porLugar } from './lugares';
import { BORDE, distancias, enMapa, MANZANA, mover, puerta, ruta, type Celda } from './logica';

const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const ESC = 1.36, VEL = 8.8;
interface Sitio { malla: THREE.Object3D; mat?: MaterialEdificio; globo: THREE.Group; x: number; z: number; alto: number; sube: number; luz: number; giro: number; ve: number; baja: number }

/** El distrito de noche: ocho negocios con un mensaje sin responder y Zip corriendo por las calles del teclado. */
export default class Distrito extends Espacio {
  private mat = materialPiezas();
  private matRayo = materialPiezas();
  private sitios: Sitio[] = [];
  private rayo!: THREE.Mesh;
  private cubos!: THREE.InstancedMesh;
  private lugarCubo: { a: THREE.Vector3; b: THREE.Vector3; r: number }[] = [];
  private autos!: THREE.InstancedMesh;
  private auto = [{ d: 4, v: 2.1, s: 1 }, { d: 30, v: 1.7, s: 1 }, { d: 62, v: 2.4, s: 1 }];
  private dorso = new Lamina(2.3, 0.62, 200);
  private deQuien = -1;
  private D = distancias([]);
  private cuenta = -1;
  /** Zip, en teclas. */
  private p: Celda = [4.4, 12];
  private v: Celda = [0, 0];
  private camino: Celda[] = [];
  private rumbo = 0;
  private corre = 0;
  private cerca = -1;
  private tira: { x: number; y: number; dx: number; dy: number } | null = null;
  private mapaS = 0; private juegoS = 0; private entraS = 0;
  private amanece = 0;
  private onda = 99;
  private pinta = 0;

  async iniciar() {
    const g = this.grupo, geoGlobo = unirTrozos([{ f: caja(1.22, 0.37, 0.07, 0.07), c: 'blanco' }, { f: caja(1.2, 0.05, 0.06, 0.05), p: [0, -0.35, 0], c: 'lila' }, { f: caja(0.13, 0.13, 0.05, 0.04), p: [-0.72, -0.38, 0], r: [0, 0, Math.PI / 4], c: 'blanco' }]);
    const geos = await Promise.all(LUGARES.map((l) => (l.edificio === 'libre' ? null : edificio(l.edificio))));
    LUGARES.forEach((l, i) => {
      const x = l.gx * MANZANA * PASO, z = l.gz * MANZANA * PASO;
      let malla: THREE.Object3D, mat: MaterialEdificio | undefined, alto = 1.1;
      if (geos[i]) { mat = materialEdificio(); malla = new THREE.Mesh(geos[i]!, mat); alto = geos[i]!.boundingBox!.max.y * ESC; }
      else malla = this.terreno();
      malla.position.set(x, 0, z); malla.scale.setScalar(ESC);
      const globo = new THREE.Group(), cara = new Lamina(2.3, 0.62, 200);
      cara.dibujar((c, w, h) => this.escribe(c, w, h, l.mensaje, '#151318'));
      cara.mesh.position.z = 0.074;
      globo.add(new THREE.Mesh(geoGlobo, this.mat), cara.mesh);
      g.add(malla, globo);
      this.sitios.push({ malla, mat, globo, x, z, alto, sube: 0, luz: 0, giro: 0, ve: 1, baja: 0 });
    });
    this.dorso.mesh.rotation.y = Math.PI; this.dorso.mesh.position.z = -0.076;
    // El rayo de la plaza: la cola de Zip hecha monumento
    const t: Trozo[] = [{ f: cilindro(1.02, 0.07, 0.04), p: [0, 0.07, 0], r: [-Math.PI / 2, 0, 0], c: 'sombra' }, { f: cilindro(0.78, 0.07, 0.04), p: [0, 0.2, 0], r: [-Math.PI / 2, 0, 0], c: 'grafito' }, { f: cilindro(0.8, 0.018, 0.012), p: [0, 0.135, 0], r: [-Math.PI / 2, 0, 0], c: 'lavanda', luz: 1 }];
    const pts: [number, number][] = [[-0.16, 0.3], [0.2, 1.12], [-0.3, 1.2], [0.24, 2.35]];
    for (let k = 0; k < 3; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); t.push({ f: caja(l / 2 + 0.1, k === 1 ? 0.13 : 0.15, 0.13, 0.1), p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, a], c: 'lavanda', luz: 1 }); }
    this.rayo = new THREE.Mesh(unirTrozos(t), this.matRayo);
    g.add(this.rayo);
    // Autos: van por la calle de afuera y frenan si Zip cruza
    const auto = unirTrozos([{ f: caja(0.21, 0.13, 0.42, 0.08), p: [0, 0.2, 0], c: 'lavanda' }, { f: caja(0.18, 0.12, 0.22, 0.07), p: [0, 0.38, -0.04], c: 'pizarra' }, { f: caja(0.13, 0.035, 0.02, 0.02), p: [0, 0.2, 0.42], c: 'blanco', luz: 1.2 }, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]): Trozo => ({ f: cilindro(0.09, 0.04, 0.02), p: [a * 0.2, 0.09, b * 0.25], r: [0, Math.PI / 2, 0], c: 'grafito' }))]);
    this.autos = new THREE.InstancedMesh(auto, this.mat, this.auto.length); this.autos.frustumCulled = false;
    g.add(this.autos);
  }
  /** El terreno libre: piezas sueltas que se arman cuando llegas. Es el lugar de lo que todavía no existe. */
  private terreno() {
    const o = new THREE.Group(), t: Trozo[] = [{ f: caja(1.19, 0.06, 1.19, 0.05), p: [0, 0.06, 0], c: 'lila' }, { f: caja(0.92, 0.03, 0.92, 0.03), p: [0, 0.12, 0], c: 'violeta' }];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.push({ f: caja(0.045, 0.2, 0.045, 0.03), p: [a * 1.05, 0.3, b * 1.05], c: 'grafito' }, { f: caja(0.05, 0.035, 0.05, 0.03), p: [a * 1.05, 0.5, b * 1.05], c: 'lavanda', luz: 0.8 });
    o.add(new THREE.Mesh(unirTrozos(t), this.mat));
    const geo = unirTrozos([{ f: caja(0.165, 0.165, 0.165, 0.035), c: 'blanco' }]); geo.deleteAttribute('color');
    this.cubos = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.42 }), 27);
    this.cubos.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(81), 3); this.cubos.frustumCulled = false;
    const r = azar(21), col = [COLOR.lavanda, COLOR.blanco, COLOR.violeta, COLOR.lila, COLOR.grafito];
    for (let i = 0; i < 27; i++) {
      const x = i % 3, y = Math.floor(i / 9), z = Math.floor(i / 3) % 3;
      this.lugarCubo.push({ a: new THREE.Vector3(((i % 6) - 2.5) * 0.34 + (r() - 0.5) * 0.05, 0.27, (Math.floor(i / 6) - 2) * 0.4 + (r() - 0.5) * 0.08), b: new THREE.Vector3((x - 1) * 0.35, 0.33 + y * 0.35, (z - 1) * 0.35), r: (r() - 0.5) * 0.9 });
      this.cubos.setColorAt(i, col[(i * 7) % 5]);
    }
    o.add(this.cubos);
    return o;
  }
  private escribe(c: CanvasRenderingContext2D, w: number, h: number, t: string, tinta: string) {
    c.fillStyle = tinta; c.textBaseline = 'middle'; c.font = `700 .225px ${F}`;
    const dos = c.measureText(t).width > w - 0.24;
    if (dos) c.font = `700 .2px ${F}`;
    parrafo(c, t, 0.13, dos ? h / 2 - 0.11 : h / 2 + 0.01, w - 0.22, 0.23);
  }

  entrar() {
    this.m.suelo.ponerPatron(this.patron);
    this.cuenta = -1; this.camino = []; this.v = [0, 0]; this.cerca = -1; this.tira = null;
    this.entraS = 0; estado.entra = null;
    if (this.m.calma) this.sitios.forEach((s) => (s.sube = 1));
  }
  salir() { this.m.zip.salto = 0; this.sitios.forEach((s) => (s.globo.visible = false)); }

  private get juega() { return this.m.vista === 'distrito'; }

  /** Calles con luces que corren hacia el mensaje sin responder más cercano. */
  private patron: Patron = (cx, cz, t) => {
    const ax = Math.abs(cx), az = Math.abs(cz);
    if (ax > BORDE + 2 || az > BORDE + 2) return [(((cx * 31 + cz * 17) % 7) + 7) % 7 * 0.05 * suave(BORDE + 2, BORDE + 7, Math.max(ax, az)), 0];
    const gx = Math.round(cx / MANZANA), gz = Math.round(cz / MANZANA), lx = Math.abs(cx - gx * MANZANA), lz = Math.abs(cz - gz * MANZANA);
    const d = Math.hypot(cx, cz), ola = Math.max(0, 1 - Math.abs(d - this.onda) / 2.4);
    if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1 && lx <= 2 && lz <= 2) {
      if (gx === 0 && gz === 0) return [lx <= 1 && lz <= 1 ? -0.2 : 0.1, Math.max(ola, lx <= 1 && lz <= 1 ? 0 : 0.14 + this.amanece * 0.5)];
      return [-0.26, 0];
    }
    const e = enMapa(this.D, cx, cz);
    if (e < 0 || !((lx === 4 && ax <= BORDE) || (lz === 4 && az <= BORDE))) return [0.02, ola * 0.8];
    if (this.m.calma) return [-0.05, 0.4];
    const f = (((e + t * 7) % 9) + 9) % 9;
    return [-0.05, Math.max(ola, (e % 2 ? 0.1 : 0.3) + Math.max(0, 1 - f / 3) * 0.7)];
  };

  /** Lugar bajo un punto de la pantalla: por su edificio o por su globo. */
  private lugarEn(px: number, py: number) {
    const r = this.m.rayoEn(px, py).ray;
    let m = -1, d0 = 1e9;
    this.sitios.forEach((s, i) => {
      CAJA.min.set(s.x - 1.62, 0, s.z - 1.62); CAJA.max.set(s.x + 1.62, s.alto + 1.1, s.z + 1.62);
      const q = r.intersectBox(CAJA, PUNTO);
      if (q) { const d = q.distanceTo(r.origin); if (d < d0) { d0 = d; m = i; } }
    });
    return m;
  }
  alTocar(px: number, py: number) {
    const i = this.lugarEn(px, py);
    if (!this.juega) { if (i >= 0) estado.alElegir?.(LUGARES[i].id); return i >= 0; }
    if (i >= 0) { this.irA(puerta(LUGARES[i].gx, LUGARES[i].gz)); return true; }
    const p = this.m.puntoEn(px, py);
    if (!p) return false;
    this.irA([p.x / PASO, p.z / PASO]);
    this.m.suelo.golpe(p.x, p.z, 0.35);
    return true;
  }
  alPasar(px: number, py: number) { return this.lugarEn(px, py) >= 0; }
  alArrastrar(dx: number, dy: number, fase: 0 | 1 | 2, x: number, y: number) {
    if (!this.juega) return;
    if (fase === 0) this.tira = { x, y, dx: 0, dy: 0 };
    else if (fase === 2) this.tira = null;
    else if (this.tira) { this.tira.dx = x - this.tira.x; this.tira.dy = y - this.tira.y; const l = Math.hypot(this.tira.dx, this.tira.dy); if (l > 90) { this.tira.x += this.tira.dx * (1 - 90 / l); this.tira.y += this.tira.dy * (1 - 90 / l); } }
  }
  private irA(c: Celda) {
    estado.mapa = false;
    estado.alMover?.();
    this.camino = ruta(this.p, c);
    // Si ya está sobre la calle, no retrocede para tomar la primera esquina.
    if (this.camino.length > 1) { const [a, b] = this.camino; const enLinea = (a[0] === b[0] && Math.abs(this.p[0] - a[0]) < 0.8) || (a[1] === b[1] && Math.abs(this.p[1] - a[1]) < 0.8); if (enLinea) this.camino.shift(); }
    if (this.m.calma) { this.p = this.camino.at(-1) ?? this.p; this.camino = []; }
  }

  private andar(c: Cuadro) {
    const { dt } = c;
    if (estado.ir) { const i = porLugar(estado.ir); estado.ir = null; if (i >= 0) this.irA(puerta(LUGARES[i].gx, LUGARES[i].gz)); }
    let [dx, dz] = estado.dir;
    if (this.tira && Math.hypot(this.tira.dx, this.tira.dy) > 14) { const l = Math.max(46, Math.hypot(this.tira.dx, this.tira.dy)); dx = this.tira.dx / l; dz = this.tira.dy / l; }
    if (dx || dz) { if (this.camino.length) this.camino = []; estado.alMover?.(); }
    else if (this.camino.length) {
      const [a, b] = this.camino[0], ex = a - this.p[0], ez = b - this.p[1], l = Math.hypot(ex, ez), ultimo = this.camino.length === 1;
      if (l < (ultimo ? 0.12 : 0.5)) { this.camino.shift(); if (ultimo) this.p = [a, b]; } else { const k = ultimo ? Math.min(1, l / 1.4 + 0.12) : 1; dx = (ex / l) * k; dz = (ez / l) * k; }
    }
    const l = Math.hypot(dx, dz), n = l > 1 ? 1 / l : 1;
    this.v[0] = seguir(this.v[0], dx * n * VEL, 11, dt); this.v[1] = seguir(this.v[1], dz * n * VEL, 11, dt);
    const antes = this.p;
    this.p = mover(this.p[0], this.p[1], this.v[0] * dt, this.v[1] * dt);
    const vel = Math.hypot(this.p[0] - antes[0], this.p[1] - antes[1]) / Math.max(dt, 1e-4);
    this.corre = seguir(this.corre, sujetar(vel / VEL), 10, dt);
    if (Math.hypot(...this.v) > 0.8 && !this.m.calma) {
      const meta = Math.atan2(this.v[0], this.v[1]);
      let g = meta - this.rumbo; g = ((((g + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      this.rumbo += g * (1 - Math.exp(-13 * dt));
    } else if (this.corre < 0.15) { let g = 0.3 - this.rumbo; g = ((((g + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI; this.rumbo += g * (1 - Math.exp(-(this.m.calma ? 99 : 4) * dt)); }
    // ¿Frente a una puerta?
    let i = -1, d0 = this.cerca >= 0 ? 2.5 : 1.9;
    LUGARES.forEach((x, k) => { const [a, b] = puerta(x.gx, x.gz), d = Math.hypot(this.p[0] - a, (this.p[1] - b) * 1.2); if (d < d0) { d0 = d; i = k; } });
    if (i !== this.cerca) {
      this.cerca = i;
      if (i >= 0) {
        const id = LUGARES[i].id;
        if (!estado.hechos.has(id)) {
          estado.hechos.add(id);
          if (!this.m.calma) { this.m.suelo.golpe(this.sitios[i].x, this.sitios[i].z + 1.8, 1.1); this.m.reaccionar(estado.hechos.size === LUGARES.length ? 'salta' : 'asiente'); }
        }
      }
      estado.alLlegar?.(i >= 0 ? LUGARES[i].id : null);
    }
  }

  actualizar(c: Cuadro) {
    const { m } = this, { dt, movil, calma } = c, T = c.tramo('distrito'), juega = this.juega;
    this.pinta += dt;
    // ---- La ciudad crece desde las teclas: en la portada con el desplazamiento; en el juego, en una ola
    this.sitios.forEach((s, i) => {
      const l = LUGARES[i], lejos = Math.hypot(l.gx, l.gz), meta = juega ? sujetar((c.t - 0.15 - lejos * 0.22) / 0.7) : sujetar((T.entra - 0.42 - lejos * 0.12 - i * 0.02) / 0.3);
      s.sube = calma ? +(meta > 0) : juega ? Math.max(s.sube, meta) : seguir(s.sube, meta, 9, dt);
      const k = saleRebote(sujetar(s.sube), 0.9);
      // El edificio de adelante se agacha mientras Zip pasa por detrás: siempre se le ve.
      const zz = m.zip.grupo.position, aqui = juega && i === this.cerca, tapa = juega && !aqui && !estado.mapa && Math.abs(zz.x - s.x) < 2.5 && s.z - zz.z > 0.6 && s.z - zz.z < 4.2;
      s.baja = calma ? +tapa : seguir(s.baja, tapa ? 1 : 0, 6, dt);
      s.malla.position.y = -(s.alto + 0.7) * (1 - k) - 0.02 - s.baja * Math.max(0, s.alto - 0.85);
      s.malla.visible = s.sube > 0.01;
      const hecho = estado.hechos.has(l.id);
      // Ventanas: se encienden con la respuesta; al amanecer bajan
      s.luz = seguir(s.luz, hecho ? mezclar(0.95, 0.25, this.amanece) : 0.04, 4, dt);
      if (s.mat) s.mat.luz.value = s.luz;
      // Globo: primero la pregunta; al llegar, gira y muestra la respuesta
      if (aqui && this.deQuien !== i) { this.deQuien = i; this.dorso.dibujar((x, w, h) => { x.fillStyle = '#BFA4FA'; caja2d(x, 0, 0, w, h, 0.1); x.fill(); this.escribe(x, w, h, l.respuesta, '#151318'); }); s.globo.add(this.dorso.mesh); }
      s.giro = calma ? +hecho : seguir(s.giro, hecho ? 1 : 0, 6, dt);
      const ver = aqui || (!hecho && !tapa) ? 1 : 0;
      s.ve = calma ? ver : seguir(s.ve, ver, tapa ? 9 : 5, dt);
      const g = s.globo;
      g.visible = s.ve > 0.03 && s.sube > 0.6 && (!hecho || this.deQuien === i);
      if (!g.visible) return;
      const flota = calma ? 0 : Math.sin(this.pinta * 1.5 + i * 1.7) * 0.07;
      g.position.set(s.x, s.alto + (movil ? 1.0 : 0.72) + flota + (s.sube - 1) * 2, s.z + 0.3);
      g.scale.setScalar((movil && juega ? 1.42 : 1.12) * Math.max(0.001, s.ve) * suave(0.6, 1, s.sube) * (aqui ? 1.16 : 1));
      // Mira a la cámara para que se lea desde cualquier ángulo
      DIR.subVectors(m.cam.position, g.position);
      g.rotation.set(-Math.atan2(DIR.y, Math.hypot(DIR.x, DIR.z)) * 0.82, Math.atan2(DIR.x, DIR.z) + s.giro * Math.PI, calma ? 0 : Math.sin(this.pinta * 0.9 + i) * 0.03, 'YXZ');
      if (s.giro > 0.5) g.rotation.x *= -1;
    });
    // ---- Luces guía
    const n = estado.hechos.size;
    if (n !== this.cuenta) { if (n === LUGARES.length && this.cuenta >= 0 && this.cuenta < n) this.onda = 0; this.cuenta = n; this.D = distancias((n === LUGARES.length ? LUGARES : LUGARES.filter((l) => !estado.hechos.has(l.id))).map((l) => puerta(l.gx, l.gz))); }
    this.onda = Math.min(99, this.onda + dt * 13);
    const todo = n === LUGARES.length;
    this.amanece = calma ? +todo : seguir(this.amanece, todo && this.onda > 9 ? 1 : 0, 1.6, dt);
    this.matRayo.luz.value = seguir(this.matRayo.luz.value, 0.05 + (n / LUGARES.length) * 0.5 + (todo ? 0.75 + (calma ? 0 : Math.sin(this.pinta * 3) * 0.12) : 0), 5, dt);
    this.rayo.rotation.y = calma ? 0.3 : 0.3 + Math.sin(this.pinta * 0.5) * 0.25;
    const kr = juega ? 1 : suave(0.4, 0.66, T.entra); this.rayo.scale.setScalar(Math.max(0.001, kr)); this.rayo.position.y = -0.05;
    // ---- Terreno libre: sus piezas se arman al responder
    const arma = this.sitios[porLugar('medida')].giro;
    for (let i = 0; i < 27; i++) {
      const q = this.lugarCubo[i], u = entraSale(sujetar(arma * 1.5 - (i / 27) * 0.5));
      PUNTO.lerpVectors(q.a, q.b, u); PUNTO.y += Math.sin(u * Math.PI) * 0.5;
      M.makeRotationY(q.r * (1 - u)).scale(PUNTO2.setScalar(mezclar(0.8, 1, u))).setPosition(PUNTO);
      this.cubos.setMatrixAt(i, M);
    }
    this.cubos.instanceMatrix.needsUpdate = true;
    // ---- Autos
    const L = BORDE * 2 * PASO, B = BORDE * PASO, zp = m.zip.grupo.position;
    this.auto.forEach((a, i) => {
      const d = a.d % (L * 4), k = Math.floor(d / L), f = d - k * L - B, [x, z, g] = k === 0 ? [f, B, Math.PI / 2] : k === 1 ? [B, -f, Math.PI] : k === 2 ? [-f, -B, -Math.PI / 2] : [-B, f, 0];
      const frena = juega && Math.hypot(zp.x - x - Math.sin(g) * 0.9, zp.z - z - Math.cos(g) * 0.9) < 1.5;
      a.s = seguir(a.s, frena || calma ? 0 : 1, 7, dt); a.d += a.v * a.s * dt;
      M.makeRotationY(g).setPosition(x, 0.02 - (1 - (juega ? 1 : suave(0.7, 0.95, T.entra))) * 1.2, z);
      this.autos.setMatrixAt(i, M);
    });
    this.autos.instanceMatrix.needsUpdate = true;

    // ---- Zip y cámara
    m.ambiente(this.amanece > 0.5 ? 0.98 : 0, this.amanece > 0.5 ? 1.5 : 3.2);
    this.mapaS = calma ? +estado.mapa : seguir(this.mapaS, estado.mapa ? 1 : 0, 4.5, dt);
    if (juega) {
      this.andar(c);
      const x = this.p[0] * PASO, z = this.p[1] * PASO, k = this.corre, vivo = calma ? 0 : 1, iEntra = estado.entra ? porLugar(estado.entra) : -1;
      this.entraS = seguir(this.entraS, iEntra >= 0 ? 1 : 0, 5, dt);
      const intro = calma || c.t > 2.2 ? 1 : entraSale(suave(0.5, 2.2, c.t));
      m.zip.salto = k * 0.72;
      m.actor({ forma: 'gato', x, z: z - this.entraS * 1.9, y: Math.abs(Math.sin(this.pinta * 11.5)) * 0.2 * k * vivo, escala: mezclar(movil ? 0.94 : 0.84, 0.02, suave(0.45, 1, this.entraS)), giro: iEntra >= 0 ? Math.PI : this.rumbo, giroX: -0.1 * k, rapidez: iEntra >= 0 ? 8 : 40, sombra: [0.85, 0.85], animo: this.cerca >= 0 ? 'feliz' : 'normal' });
      const mx = sujetar(x, -6.4, 6.4), mz = sujetar(z, -7, 7), v = this.v, ade = 0.1;
      const aire = Math.max(this.mapaS, 1 - intro), pie = movil ? 1 : 0;
      m.camara(
        { pos: [mx + mezclar(4, 2.2, pie) + v[0] * ade, mezclar(10.6, 15.6, pie), mz + mezclar(12.8, 16.4, pie) + v[1] * ade], mira: [mx + 0.8 * (1 - pie) + v[0] * ade, 1, mz - mezclar(0.9, 0.2, pie) + v[1] * ade], niebla: movil ? [24, 39] : [17, 32], paralaje: [0.5, 0.25], ...(movil && this.cerca >= 0 ? { hueco: 'campo', volumen: [x - 1, x + 1, 0, 2, z - 1, z + 1.1] as [number, number, number, number, number, number], como: { max: 1 } } : null) },
        { k: aire, pos: movil ? [5, 33, 34] : [6, 21, 22], mira: [0, 0.4, movil ? 1.4 : 0.6], hueco: 'mapa', volumen: [-9.4, 9.4, 0, 2.6, -9.4, 9.4], como: { max: 1.5, ax: 0.5, ay: 0.5 }, niebla: movil ? [70, 110] : [44, 80], paralaje: [1.2, 0.6] },
        { k: this.entraS, pos: iEntra >= 0 ? [this.sitios[iEntra].x + 0.4, 1.5, this.sitios[iEntra].z + 5.4] : [mx, 2, mz + 6], mira: iEntra >= 0 ? [this.sitios[iEntra].x, 1.0, this.sitios[iEntra].z] : [mx, 1, mz], niebla: [8, 20] },
      );
      if (aire > 0.4) m.anclar(0, 0); else m.anclar(m.zip.grupo.position.x + 0.5, m.zip.grupo.position.z - (movil ? 1 : 1.8));
      return;
    }
    // Portada: la ciudad de frente, girando apenas con el desplazamiento
    const d = T.dentro, giro = mezclar(-0.42, 0.5, d) + c.px * 0.06, R = movil ? 38 : 21;
    m.zip.salto = 0;
    this.corre = 0; this.p = [4.4, 12]; this.rumbo = 0.3;
    m.actor({ forma: 'gato', x: 4.4 * PASO, z: 11.6 * PASO, escala: movil ? 1.25 : 1.05, giro: 0.15 + giro * 0.5, rapidez: 7, sombra: [1.1, 0.85] });
    m.camara(
      { pos: [0, 3.2, movil ? 17 : 13], mira: [0, 1, 0], niebla: [15, 34] },
      { k: entraSale(suave(0.1, 0.95, T.entra)), pos: [Math.sin(giro) * R, movil ? 23 : mezclar(12.5, 10.4, d), Math.cos(giro) * R], mira: [0, 0.8, 0.6], hueco: 'distrito', volumen: [-7.8, 7.8, 0, 3.2, -7, 8.4], como: { max: 1.7, ax: 0.5, ay: 0.7 }, niebla: movil ? [44, 72] : [25, 46], paralaje: [0.9, 0.5] },
    );
    m.anclar(0, 0);
    m.corrida = T.fuera;
  }
}
const CAJA = new THREE.Box3(), PUNTO = new THREE.Vector3(), PUNTO2 = new THREE.Vector3(), DIR = new THREE.Vector3(), M = new THREE.Matrix4();
