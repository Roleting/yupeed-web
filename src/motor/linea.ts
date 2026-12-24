import * as THREE from 'three';
import { arco, caja, cilindro } from './formas';
import { COLOR } from './piezas';
import { edificio, materialEdificio } from './edificios';
import { caja2d, Lamina, materialPiezas, parrafo, unirTrozos, type Trozo } from './taller';
import type { Rubro } from '../contenido/rubros';
import type { Patron } from './suelo';
import { PASO } from './suelo';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from './util';

export const D = 4.62; // 7 teclas exactas entre estaciones
const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const TINTA = '#151318', PAPEL = '#F7F5FC', LAV = '#BFA4FA', SOMBRA = '#2c2539', GRIS = '#8d86a0';
export const ESC_BRAZO = 1.42;
/** Desplazamiento de cada estación respecto del punto donde el brazo deja el mensaje. */
const EST = [0.95, 0, 1.72, 1.24, 1.05];
const ALCANCE = 1.32;


/** Zip (brazo) lleva un mensaje por cinco estaciones. Todo depende de s: sube y baja con el scroll. */
export class Linea {
  readonly grupo = new THREE.Group();
  /** Avance 0..4 (estación actual) y 5 = vista del negocio. */
  s = 0;
  private sS = 0;
  /** 0 en la entrada, 1 cuando empieza el recorrido. */
  empieza = 1;
  private emp = 1;
  /** 0..1: el aviso pasa de la pinza a la fachada del negocio. */
  colgado = 0;
  rubro!: Rubro;
  /** Posición que debe tomar la muñeca, en el espacio local de Zip. */
  readonly objetivo = new THREE.Vector3();
  baseX = 0;
  noche = 1;
  /** Cada estación emerge del teclado al acercarse y se guarda al pasar. */
  private est = [0, 1, 2, 3, 4].map(() => new THREE.Group());
  private mat = materialPiezas();
  private matEdif = materialEdificio();
  private edificios: Record<string, THREE.Mesh> = {};
  private pantallaA = new Lamina(1.16, 2.18, 260);
  private pantallaB = new Lamina(1.16, 2.18, 260);
  private capsula = new THREE.Group();
  private caraA = new Lamina(1.5, 0.52, 300);
  private caraB = new Lamina(1.5, 0.52, 300);
  private rotulos = new Lamina(2.5, 2.1, 200);
  private casillas!: THREE.InstancedMesh;
  private luzPortico!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private visto = -1;
  private ladoAviso = false;
  private aCas = new Float32Array(16);
  private t = 0;
  calma = false;

  async iniciar() {
    const g = this.grupo;
    this.est.forEach((e) => g.add(e));
    const telefono = (x: number, lam: Lamina, giro: number, n: number) => {
      const t: Trozo[] = [
        { f: caja(0.66, 1.2, 0.085, 0.085), c: 'grafito' },
        { f: caja(0.6, 1.13, 0.02, 0.015), p: [0, 0, 0.08], c: 'pizarra' },
        { f: caja(0.12, 0.022, 0.012, 0.02), p: [0, 1.05, 0.1], c: 'grafito' },
        { f: caja(0.012, 0.14, 0.03, 0.01), p: [0.665, 0.5, 0], c: 'lavanda' },
        { f: caja(0.8, 0.07, 0.42, 0.06), p: [0, -1.24, 0], c: 'grafito' },
        { f: caja(0.74, 0.012, 0.36, 0.01), p: [0, -1.165, 0], c: 'lavanda', luz: 0.5 },
      ];
      const m = new THREE.Mesh(unirTrozos(t), this.mat);
      m.position.set(x, 1.32, -1.25);
      m.rotation.y = giro;
      lam.mesh.position.set(0, 0, 0.108);
      m.add(lam.mesh);
      this.est[n].add(m);
    };
    telefono(EST[0], this.pantallaA, -0.16, 0);
    telefono(3 * D + EST[3], this.pantallaB, -0.16, 3);

    // Pórtico lector
    const P: Trozo[] = [];
    for (const s of [-1, 1]) {
      P.push({ f: caja(0.15, 1.25, 0.24, 0.1), p: [s * 1.12, 1.25, 0], c: 'grafito' }, { f: caja(0.018, 1.02, 0.05, 0.015), p: [s * 0.965, 1.25, 0], c: 'lavanda', luz: 1.1 }, { f: cilindro(0.09, 0.03, 0.012), p: [s * 1.12, 2.1, 0.25], c: 'lavanda', luz: 0.5 }, { f: caja(0.26, 0.09, 0.36, 0.06), p: [s * 1.12, 0.06, 0], c: 'grafito' });
    }
    P.push({ f: caja(1.27, 0.15, 0.24, 0.1), p: [0, 2.46, 0], c: 'grafito' }, { f: caja(0.94, 0.018, 0.05, 0.015), p: [0, 2.3, 0], c: 'lavanda', luz: 1.1 });
    for (let i = 0; i < 5; i++) P.push({ f: caja(0.05, 0.03, 0.02, 0.018), p: [-0.4 + i * 0.2, 2.47, 0.245], c: i === 2 ? 'blanco' : 'lavanda', luz: 0.4 });
    const portico = new THREE.Mesh(unirTrozos(P), this.mat);
    portico.position.set(D, 0, -0.42);
    this.est[1].add(portico);
    this.luzPortico = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 2.2), new THREE.MeshBasicMaterial({ color: LAV, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.luzPortico.position.set(D, 1.25, -0.2);
    this.est[1].add(this.luzPortico);

    // Agenda: tablero con casillas que son teclas
    const A: Trozo[] = [
      { f: caja(1.42, 1.18, 0.08, 0.08), c: 'grafito' }, { f: caja(1.34, 1.1, 0.02, 0.015), p: [0, 0, 0.075], c: 'pizarra' },
      { f: caja(0.09, 0.3, 0.09, 0.06), p: [-0.9, -1.32, 0], c: 'lavanda' }, { f: caja(0.09, 0.3, 0.09, 0.06), p: [0.9, -1.32, 0], c: 'lavanda' }, { f: caja(1.2, 0.05, 0.36, 0.04), p: [0, -1.6, 0], c: 'grafito' },
    ];
    for (const s of [-1, 1]) A.push({ f: cilindro(0.055, 0.16, 0.03), p: [s * 0.8, 1.2, 0], r: [Math.PI / 2, 0, 0], c: 'lavanda' });
    const tablero = new THREE.Mesh(unirTrozos(A), this.mat);
    tablero.position.set(2 * D + EST[2], 1.66, -1.35);
    tablero.rotation.y = -0.14;
    tablero.scale.setScalar(0.93);
    tablero.position.y = 1.56;
    this.rotulos.mesh.position.set(0, 0, 0.1);
    tablero.add(this.rotulos.mesh);
    const cg = unirTrozos([{ f: caja(0.225, 0.165, 0.05, 0.05), c: 'blanco' }]);
    cg.deleteAttribute('color');
    this.casillas = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: 0.45 }), 16);
    this.casillas.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(48), 3);
    this.casillas.frustumCulled = false;
    tablero.add(this.casillas);
    this.est[2].add(tablero);

    // Cápsula: la misma tarjeta de dos caras que se voltea en cada etapa
    const cap = new THREE.Mesh(unirTrozos([{ f: caja(0.8, 0.29, 0.055, 0.05), c: 'lavanda', luz: 0.12 }, { f: caja(0.12, 0.035, 0.05, 0.03), p: [0, 0.31, 0], c: 'grafito' }]), this.mat);
    this.caraA.mesh.position.z = 0.058;
    this.caraB.mesh.position.z = -0.058;
    this.caraB.mesh.rotation.y = Math.PI;
    this.capsula.add(cap, this.caraA.mesh, this.caraB.mesh);
    g.add(this.capsula);

    // Edificios del distrito original
    for (const id of ['restaurante', 'dental', 'estetica', 'taller']) {
      const malla = new THREE.Mesh(await edificio(id), this.matEdif);
      malla.position.set(4 * D + EST[4] + 0.4, 0.02, -1.75);
      malla.rotation.y = -0.38;
      malla.scale.setScalar(0.001);
      malla.visible = false;
      this.edificios[id] = malla;
      this.est[4].add(malla);
    }
    this.grupo.visible = false;
    void arco;
  }

  ponerRubro(r: Rubro) {
    this.rubro = r;
    this.visto = -1;
    for (const [id, m] of Object.entries(this.edificios)) if (id !== r.edificio) { m.visible = false; m.scale.setScalar(0.001); }
    this.rotulos.dibujar((x, w, h) => {
      x.fillStyle = PAPEL; x.font = `700 .15px ${F}`; x.textBaseline = 'middle'; x.textAlign = 'left';
      x.fillText(r.recurso, 0.1, 0.17);
      x.font = `400 .115px ${F}`; x.fillStyle = '#c9c1dc';
      r.recursos.forEach((t, k) => x.fillText(t, 0.1, 0.585 + k * 0.42));
      x.textAlign = 'center';
      r.horas.forEach((t, k) => x.fillText(t, 0.94 + k * 0.47, 0.3));
      void w; void h;
    });
    this.dibujarA(false);
    this.caraB.dibujar((x, w, h) => {
      x.textBaseline = 'middle'; x.textAlign = 'center';
      const an = [0.5, 0.4, 0.5];
      let a = 0.03;
      r.datos.forEach((t, k) => {
        x.fillStyle = TINTA; caja2d(x, a, 0.11, an[k] - 0.03, h - 0.22, 0.09); x.fill();
        x.fillStyle = PAPEL; let px = 0.095; do x.font = `700 ${px}px ${F}`; while (x.measureText(t).width > an[k] - 0.08 && (px -= 0.005) > 0.05);
        x.fillText(t, a + (an[k] - 0.03) / 2, h / 2 + 0.005);
        a += an[k] + 0.015;
      });
      void w;
    });
  }

  private dibujarA(aviso: boolean) {
    this.ladoAviso = aviso;
    const r = this.rubro;
    this.caraA.dibujar((x, w, h) => {
      x.fillStyle = TINTA; x.textBaseline = 'middle'; x.textAlign = 'left';
      if (aviso) {
        x.font = `700 .135px ${F}`; x.fillText(r.aviso[0], 0.1, h / 2 - 0.075);
        x.font = `400 .11px ${F}`; x.fillText(r.aviso[1], 0.1, h / 2 + 0.095);
      } else {
        x.font = `700 .115px ${F}`;
        const l = x.measureText(r.mensaje).width > w - 0.2;
        parrafo(x, r.mensaje, 0.1, l ? h / 2 - 0.068 : h / 2, w - 0.18, 0.14);
      }
    });
  }

  private chat(l: Lamina, etapa: number) {
    const r = this.rubro;
    l.dibujar((x, w, h) => {
      caja2d(x, 0, 0, w, h, 0.07); x.fillStyle = '#1c1826'; x.fill(); x.clip();
      x.fillStyle = SOMBRA; x.fillRect(0, 0, w, 0.34);
      x.fillStyle = LAV; x.beginPath(); x.arc(0.17, 0.2, 0.075, 0, 7); x.fill();
      x.fillStyle = PAPEL; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `700 .098px ${F}`; x.fillText('Tu negocio', 0.29, 0.165);
      x.fillStyle = '#a79fbb'; x.font = `400 .068px ${F}`; x.fillText('en línea', 0.29, 0.262);
      const burbuja = (t: string, y: number, mia: boolean) => {
        x.font = `400 .1px ${F}`;
        const max = w - 0.3; let an = 0, l1 = '', n = 1;
        for (const p of t.split(' ')) { const q = l1 ? l1 + ' ' + p : p; if (x.measureText(q).width > max) { an = Math.max(an, x.measureText(l1).width); l1 = p; n++; } else l1 = q; }
        an = Math.max(an, x.measureText(l1).width);
        const bw = an + 0.16, bh = n * 0.125 + 0.1, a = mia ? w - bw - 0.06 : 0.06;
        x.fillStyle = mia ? LAV : PAPEL; caja2d(x, a, y, bw, bh, 0.06); x.fill();
        x.fillStyle = TINTA; parrafo(x, t, a + 0.08, y + 0.115, max, 0.125);
        return bh + 0.05;
      };
      let y = 0.46;
      if (etapa >= 1) y += burbuja(r.mensaje, y, false);
      if (etapa === 2) { x.fillStyle = SOMBRA; caja2d(x, w - 0.36, y, 0.3, 0.15, 0.07); x.fill(); x.fillStyle = LAV; for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(w - 0.28 + k * 0.07, y + 0.075, 0.02, 0, 7); x.fill(); } }
      if (etapa >= 3) y += burbuja(r.respuesta, y, true);
      x.fillStyle = SOMBRA; caja2d(x, 0.06, h - 0.22, w - 0.12, 0.16, 0.08); x.fill();
      x.fillStyle = GRIS; x.font = `400 .06px ${F}`; x.fillText('Mensaje', 0.15, h - 0.138);
    });
  }

  /** La cinta de luz avanza por las teclas con el mensaje. */
  patron: Patron = (cx, cz, t) => {
    const x = cx * PASO, fin = this.capsula.position.x;
    if (cz === 0 || cz === -1) {
      if (x < -1.2) return [0, 0];
      const d = fin - x;
      const cerca = Math.exp(-d * d * 2.2);
      return [cz === 0 ? -0.05 : 0, this.emp * (cz === 0 ? (d > -0.3 ? 0.55 + cerca * 0.45 : 0) : cerca * 0.5)];
    }
    const e = Math.round(x / D), dx = Math.abs(x - e * D);
    if (e >= 0 && e <= 4 && dx < 1.6 && cz <= -2 && cz >= -3) return [0.02, 0];
    return [Math.sin(cx * 0.7 + cz * 0.9 + t * 0.8) * 0.035 + (cz < -6 ? (((cx * 31 + cz * 17) % 7) + 7) % 7 * 0.035 : 0), 0];
  };

  actualizar(dt: number) {
    if (!this.rubro) return;
    this.t += dt;
    this.sS = this.calma ? this.s : seguir(this.sS, this.s, 8, dt);
    const s = sujetar(this.sS, 0, 4), k = Math.min(3, Math.floor(s)), f = s - k;
    const viaje = this.calma ? Math.round(f) : entraSale(sujetar((f - 0.26) / 0.52));
    const x = (k + viaje) * D;
    const alto = 1.74 + Math.sin(viaje * Math.PI) * 0.1;
    this.baseX = x - ALCANCE;
    // Acciones por estación: 0..1
    const a = (n: number) => suave(n - 0.2, n + 0.2, s);
    const enPuesto = 1 - suave(0.2, 0.34, f) + suave(0.72, 0.84, f);
    // Muñeca: baja un poco al dejar el mensaje
    const y = alto - enPuesto * 0.12;
    this.objetivo.set((x - this.baseX) / ESC_BRAZO - 0.42, y / ESC_BRAZO - 0.94, 0.0);
    // Cápsula
    const c = this.capsula;
    const cuelga = V.set(x, y - 0.36 * ESC_BRAZO - 0.34, 0.02);
    const nace = suave(0.01, 0.17, this.sS);
    const p = c.position.copy(cuelga);
    let esc = 1;
    if (k === 0 && nace < 1) { p.lerpVectors(W.set(EST[0], 1.62, -1.0), cuelga, saleRebote(nace, 0.8)); esc = mezclar(0.72, 1, nace); }
    const d2 = Math.exp(-Math.pow((s - 2.02) / 0.16, 2)), d3 = Math.exp(-Math.pow((s - 3) / 0.14, 2)), d4 = suave(3.86, 4, s);
    const [fi, co] = this.rubro.libre;
    p.lerp(W.set(2 * D + EST[2] + (co - 1.5) * 0.47 + 0.32, 1.66 + 0.42 - fi * 0.42, -0.95), d2 * 0.62);
    p.lerp(W.set(3 * D + EST[3] - 0.1, 0.5, -0.8), d3 * 0.85);
    p.lerp(W.set(4 * D + 0.35, 1.05, 0.1), d4 * 0.7);
    esc *= 1 - d2 * 0.42 - d3 * 0.36;
    p.lerp(W.set(4 * D + EST[4] + 1.02, 0.98, -0.42), this.colgado);
    esc *= 1 - this.colgado * 0.42;
    c.scale.setScalar(esc);
    const flota = this.calma ? 0 : 1;
    // Giro: mensaje -> datos en el pórtico; datos -> aviso en el teléfono
    const g1 = this.calma ? (s >= 1 ? 1 : 0) : suave(0.78, 0.97, s), g2 = this.calma ? (s > 3 ? 1 : 0) : suave(3.1, 3.3, s);
    c.rotation.set(Math.sin(this.t * 1.3) * 0.03 * flota, (g1 + g2) * Math.PI + Math.sin(this.t * 0.9) * 0.05 * flota * (1 - this.colgado) - 0.38 * this.colgado, (0.5 - Math.abs(viaje - 0.5)) * -0.24 * flota);
    const quiereAviso = s > 2.4;
    if (quiereAviso !== this.ladoAviso) this.dibujarA(quiereAviso);
    this.emp = this.calma ? +(this.empieza > 0.4) : seguir(this.emp, suave(0.3, 0.75, this.empieza), 7, dt);
    c.visible = this.emp > 0.6;
    this.est.forEach((e, n) => {
      const sube = n === 0 ? saleRebote(this.emp, 0.9) : this.calma ? +(s > n - 0.6) : saleRebote(sujetar((s - (n - 0.86)) / 0.46), 0.9);
      const baja = n === 4 ? 0 : this.calma ? +(s > n + 0.6) : suave(n + 0.42, n + 0.78, s);
      e.position.y = -3.7 * (1 - Math.min(1.02, sube)) - 3.7 * baja;
      e.visible = e.position.y > -3.6;
    });
    // Pórtico
    const b = s - 0.87;
    this.luzPortico.position.x = D + sujetar(b / 0.2, -1, 1) * 0.85;
    this.luzPortico.material.opacity = Math.exp(-Math.pow(b / 0.16, 2)) * 0.95;
    this.luzPortico.scale.x = 1 + Math.exp(-Math.pow(b / 0.1, 2)) * 2.5;
    // Teléfonos
    const eA = this.sS > -0.35 ? 1 : 0, eB = s < 2.72 ? 1 : s < 2.96 ? 2 : 3, firma = eA * 10 + eB;
    if (firma !== this.visto) { this.visto = firma; this.chat(this.pantallaA, eA); this.chat(this.pantallaB, eB); }
    // Agenda
    const listo = a(2);
    for (let i = 0; i < 16; i++) {
      const fila = Math.floor(i / 4), col = i % 4, libre = fila === fi && col === co;
      const ocupada = !libre && ((i * 7 + fi * 3 + co) % 5 !== 1);
      const barrido = suave(1.72, 1.96, s) - i * 0.03;
      const meta = libre ? listo : sujetar(barrido) * (1 - listo) * 0.3;
      this.aCas[i] = seguir(this.aCas[i], meta, 10, dt);
      M.makeTranslation(0.94 - 1.25 + col * 0.47, 1.05 - 0.585 - fila * 0.42, 0.13 + this.aCas[i] * (libre ? 0.12 : 0.05));
      this.casillas.setMatrixAt(i, M);
      C.copy(ocupada ? OCUPADA : COLOR.blanco);
      if (libre) C.lerp(COLOR.lavanda, this.aCas[i]);
      this.casillas.setColorAt(i, C);
    }
    this.casillas.instanceMatrix.needsUpdate = true;
    this.casillas.instanceColor!.needsUpdate = true;
    // Negocio
    const ed = this.edificios[this.rubro.edificio];
    if (ed) {
      ed.visible = true;
      ed.scale.setScalar(1.42);
      this.matEdif.luz.value = seguir(this.matEdif.luz.value, d4 * this.noche * 0.85, 5, dt);
    }
  }

  /** Volumen que ocupa el edificio del ejemplo, para encuadrarlo. */
  get volumenNegocio(): [number, number, number, number, number, number] {
    const e = this.edificios[this.rubro?.edificio];
    if (!e) return [0, 1, 0, 1, 0, 1];
    if (!e.geometry.boundingBox) e.geometry.computeBoundingBox();
    const b = e.geometry.boundingBox!, c = Math.cos(e.rotation.y), s = Math.sin(e.rotation.y), k = 1.42, r = [1e9, -1e9, 0, b.max.y * k, 1e9, -1e9] as [number, number, number, number, number, number];
    for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) {
      const X = e.position.x + (x * c + z * s) * k, Z = e.position.z + (z * c - x * s) * k;
      r[0] = Math.min(r[0], X); r[1] = Math.max(r[1], X); r[4] = Math.min(r[4], Z); r[5] = Math.max(r[5], Z);
    }
    return r;
  }
  /** Punto de interés para la cámara. */
  get foco() { return this.capsula.position; }
  get suaveS() { return this.sS; }
  asentar(s: number) { this.s = this.sS = s; this.emp = suave(0.3, 0.75, this.empieza); }
}
const OCUPADA = new THREE.Color('#4b4166');
const V = new THREE.Vector3(), W = new THREE.Vector3(), M = new THREE.Matrix4(), C = new THREE.Color();
