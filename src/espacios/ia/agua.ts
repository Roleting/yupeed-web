import type * as THREE from 'three';
import { PASO, type Patron } from '../../motor/suelo';

/** Onda circular. La escena decide su radio: crece con el tiempo (piedras) o con el desplazamiento (paso a paso). */
interface Onda { x: number; z: number; r: number; f: number; luz: number; g: number }
/** Algo que brilla de pie sobre el agua. `ver(u, v)` dice qué hay en ese punto de su cara: brillo, o -1 si no hay nada. */
export type Cara = (u: number, v: number) => number;
interface Faro { x: number; z: number; c: number; s: number; kx: number; kz: number; ancho: number; alto: number; k: number; ver: Cara }

/**
 * El teclado como agua. Cada tecla hace tres cosas:
 * sube y baja con la marejada, se enciende donde dos ondas se cruzan
 * y refleja lo que está de pie sobre ella (Zip, los documentos, las ventanas) según dónde esté la cámara.
 */
export class Agua {
  /** Fuerza de la marejada: 0 espejo, 1 normal. */
  mar = 1;
  /** Luz de los cruces de la marejada. */
  chispa = 1;
  /** Cuánto se rompe el reflejo con las olas. */
  quiebre = 1;
  private ondas: Onda[] = Array.from({ length: 12 }, () => ({ x: 0, z: 0, r: 0, f: 0, luz: 0, g: 0 }));
  private n = 0;
  private faros: Faro[] = Array.from({ length: 9 }, () => ({ x: 0, z: 0, c: 1, s: 0, kx: 0, kz: 0, ancho: 0, alto: 0, k: 0, ver: () => -1 }));
  private nf = 0;
  /** Línea de teclas encendidas de un punto a otro: la llamada a una persona. */
  private hilo = { x: 0, z: 0, dx: 0, dz: 0, l: 1, p: 0, f: 0, t: 0 };
  /** Hueco bajo la balsa: ahí ninguna tecla sube más que ella. */
  private remanso = { x: 0, z: 0, rx: 1, rz: 1, f: 0, y: 0 };
  private cy = 1; private cx = 0; private cz = 0;
  private t = 0;
  /** Luz que guarda cada tecla donde dos ondas se cruzaron: se apaga despacio y deja dibujado el encuentro. */
  private brasa = new Float32Array(4096);
  private apaga = 0.97;

  /** Cada cuadro se vuelve a decir qué ondas y qué luces hay. */
  empezar(cam: THREE.Vector3, t: number, dt = 0.016) {
    this.apaga = Math.exp(-dt * 1.05);
    this.n = 0; this.nf = 0; this.hilo.f = 0; this.remanso.f = 0;
    this.cx = cam.x; this.cy = Math.max(0.2, cam.y); this.cz = cam.z; this.t = t;
  }
  /** f: altura de la cresta. luz: brillo propio; el cruce de dos ondas brilla mucho más. */
  onda(x: number, z: number, r: number, f: number, luz = f) {
    if ((f < 0.004 && luz < 0.004) || r <= 0 || this.n >= this.ondas.length) return;
    const o = this.ondas[this.n++];
    // Las ondas de una misma piedra son un solo grupo: entre ellas no hay cruce.
    const a = this.n > 1 ? this.ondas[this.n - 2] : null;
    o.g = a && Math.abs(a.x - x) + Math.abs(a.z - z) < 0.01 ? a.g : this.n;
    o.x = x; o.z = z; o.r = r; o.f = f; o.luz = luz;
  }
  refleja(x: number, z: number, giro: number, ancho: number, alto: number, k: number, ver: Cara) {
    if (k < 0.01 || this.nf >= this.faros.length) return;
    const o = this.faros[this.nf++], c = Math.cos(giro), s = Math.sin(giro), dx = this.cx - x, dz = this.cz - z;
    o.x = x; o.z = z; o.c = c; o.s = s; o.kx = dx * c - dz * s; o.kz = dx * s + dz * c; o.ancho = ancho; o.alto = alto; o.k = k; o.ver = ver;
    if (o.kz < 0.5) this.nf--;
  }
  llama(x: number, z: number, x1: number, z1: number, avance: number, f: number) {
    const h = this.hilo, dx = x1 - x, dz = z1 - z, l = Math.hypot(dx, dz) || 1;
    h.x = x; h.z = z; h.dx = dx / l; h.dz = dz / l; h.l = l; h.p = avance; h.f = f;
  }
  calmar(x: number, z: number, rx: number, rz: number, y: number) { const m = this.remanso; m.x = x; m.z = z; m.rx = rx; m.rz = rz; m.y = y; m.f = 1; }

  private marea(x: number, z: number, t: number) {
    return (Math.sin(x * 0.62 + z * 0.34 - t * 0.95) * 0.5 + Math.sin(x * -0.44 + z * 0.58 - t * 1.15) * 0.42 + Math.sin(x * 0.16 - z * 0.82 - t * 0.7) * 0.3) * MAREA;
  }
  /** Altura del agua en un punto, para lo que flota. */
  altura(x: number, z: number) {
    let h = this.marea(x, z, this.t) * this.mar;
    for (let i = 0; i < this.n; i++) { const o = this.ondas[i], d = Math.hypot(x - o.x, z - o.z) - o.r; if (d > -2.6 && d < 2.6) h += o.f * cresta(d); }
    return h;
  }

  readonly patron: Patron = (cx, cz, t) => {
    const x = cx * PASO, z = cz * PASO;
    // Marejada: tres trenes de olas que se cruzan.
    const a = Math.sin(x * 0.62 + z * 0.34 - t * 0.95), b = Math.sin(x * -0.44 + z * 0.58 - t * 1.15), c = Math.sin(x * 0.16 - z * 0.82 - t * 0.7);
    const m = this.mar;
    let h = (a * 0.5 + b * 0.42 + c * 0.3) * MAREA * m;
    const p = a * 0.5 + 0.5, q = b * 0.5 + 0.5, cr = p * p * p * q * q * q;
    let luz = cr * 0.6 * this.chispa;
    // Ondas: cada una se ve apenas; donde dos se cruzan, las teclas se encienden.
    let s = 0, s2 = 0, sola = 0, g = -1, sg = 0;
    for (let i = 0; i < this.n; i++) {
      const o = this.ondas[i], d = Math.hypot(x - o.x, z - o.z) - o.r;
      if (d > 2.6 || d < -2.6) continue;
      h += o.f * cresta(d);
      const e = Math.exp(-d * d * 1.75) * o.luz;
      if (o.g !== g) { s2 += sg * sg; sg = 0; g = o.g; }
      s += e; sg += e; sola = Math.max(sola, e);
    }
    s2 += sg * sg;
    const n = ((cx & 63) << 6) | (cz & 63), cruce = s > 0 ? Math.min(1.15, Math.max(0, s * s - s2) * 1.25) : 0;
    const b0 = (this.brasa[n] = Math.max(this.brasa[n] * this.apaga, cruce));
    if (s > 0) luz = Math.max(luz * (1 - Math.min(0.7, s)), sola * 0.17);
    // Reflejos: se sigue la mirada hasta la tecla y se rebota hasta lo que hay de pie detrás.
    const px = (a * 0.62 - b * 0.44) * 0.12 * this.quiebre, pz = (a * 0.34 + b * 0.58 - c * 0.5) * 0.17 * this.quiebre;
    for (let i = 0; i < this.nf; i++) {
      const o = this.faros[i], dx = x - o.x, dz = z - o.z, qz = dx * o.s + dz * o.c;
      if (qz < 0.12 || qz > o.kz - 0.3) continue;
      const qx = dx * o.c - dz * o.s, r = qz / (o.kz - qz), u = qx + (qx - o.kx) * r + px * qz, v = this.cy * r + pz * qz + 0.05;
      if (u < -o.ancho || u > o.ancho || v > o.alto) continue;
      const q = o.ver(u, v);
      if (q >= 0) luz = luz * (1 - o.k * 0.85) + q * o.k * 0.86;
    }
    // El cruce manda sobre todo lo demás, y levanta un poco más su tecla.
    if (b0 > 0.06) { luz = Math.max(luz * (1 - Math.min(0.6, b0)), b0); h += b0 * 0.07; }
    const L = this.hilo;
    if (L.f > 0) {
      const dx = x - L.x, dz = z - L.z, u = dx * L.dx + dz * L.dz, w = Math.abs(dx * L.dz - dz * L.dx);
      if (w < 0.72 && u > 0 && u < L.l * L.p) { const pulso = 0.62 + 0.38 * Math.sin(u * 1.9 - t * 7), orilla = w < 0.36 ? 1 : 0.55; luz = Math.max(luz, L.f * pulso * orilla); h = h * 0.4 + 0.1 * pulso; }
    }
    const R = this.remanso;
    if (R.f && h > R.y) { const q = Math.max(Math.abs(x - R.x) / R.rx, Math.abs(z - R.z) / R.rz); if (q < 1.25) h = q < 1 ? R.y : R.y + (h - R.y) * (q - 1) * 4; }
    return [h, luz > 1 ? 1 : luz];
  };
}
/** Altura de la marejada, en unidades del mundo. */
const MAREA = 0.21;
/** Perfil de la onda: una cresta con un valle a cada lado. */
const cresta = (d: number) => Math.exp(-d * d * 1.9) - 0.4 * Math.exp(-(d + 1.15) * (d + 1.15) * 1.6) - 0.22 * Math.exp(-(d - 1.05) * (d - 1.05) * 1.8);
