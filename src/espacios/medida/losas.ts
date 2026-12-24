import { PASO, Suelo } from '../../motor/suelo';
import { azar, entraSale, mezclar, seguir, suave, sujetar } from '../../motor/util';

/** Losa a la que pertenece una tecla: centro (en teclas), teclas por lado y si esta tecla es la que la dibuja. */
export interface Losa { x: number; z: number; n: number; l: boolean }
export type Mosaico = (cx: number, cz: number, o: Losa) => void;

/** Medio bloque central, en teclas: mide 15 x 15 y es la tapa del cubo gigante. */
export const MEDIO = 7;
const L15 = MEDIO * 2 + 1;

/** Losas iguales de n teclas de lado. Con n impar una queda centrada en el origen y el bloque cierra exacto. */
const iguales = (n: number): Mosaico => {
  const d = n % 2 ? (n - 1) / 2 : 0;
  return (cx, cz, o) => {
    const a = Math.floor((cx + d) / n) * n - d, b = Math.floor((cz + d) / n) * n - d, m = (n - 1) >> 1;
    o.n = n; o.x = a + (n - 1) / 2; o.z = b + (n - 1) / 2; o.l = cx === a + m && cz === b + m;
  };
};
export const UNO = iguales(1), DOS = iguales(2), TRES = iguales(3);

/** Losas de 1, 2 y 3 teclas que llenan un cuadro de 15 x 15 sin dejar huecos. */
export function rellenar(semilla: number, lado = L15): { x: number; z: number; n: number }[] {
  const r = azar(semilla), de = new Array<{ x: number; z: number; n: number } | undefined>(lado * lado);
  for (let z = 0; z < lado; z++) for (let x = 0; x < lado; x++) {
    if (de[z * lado + x]) continue;
    const q = r();
    let n = q < 0.42 ? 3 : q < 0.8 ? 2 : 1;
    const cabe = (k: number) => { if (x + k > lado || z + k > lado) return false; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) if (de[(z + b) * lado + x + a]) return false; return true; };
    while (n > 1 && !cabe(n)) n--;
    const l = { x, z, n };
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) de[(z + b) * lado + x + a] = l;
  }
  return de as { x: number; z: number; n: number }[];
}
const TABLA = rellenar(23);
/** «A medida»: cada losa con su tamaño y todas encajan. */
export const MEZCLA: Mosaico = (cx, cz, o) => {
  const px = Math.floor((cx + MEDIO) / L15) * L15 - MEDIO, pz = Math.floor((cz + MEDIO) / L15) * L15 - MEDIO;
  const c = TABLA[(cz - pz) * L15 + cx - px], a = px + c.x, b = pz + c.z, m = (c.n - 1) >> 1;
  o.n = c.n; o.x = a + (c.n - 1) / 2; o.z = b + (c.n - 1) / 2; o.l = cx === a + m && cz === b + m;
};

interface Ola { m: Mosaico; x: number; z: number; r: number; v: number }
/** Una losa suelta en el vacío: dónde flota, cuánto mide y cómo gira. */
interface Flota { r: number; a: number; y: number; n: number; gx: number; gy: number; v: number }

/**
 * Reagrupa las teclas del suelo en losas de 1, 2 y 3 teclas de lado. Trabaja encima del teclado del motor:
 * una tecla de cada losa crece hasta ocuparla entera y sus vecinas se meten dentro. Se instala al entrar y se retira al salir.
 */
export class Losas {
  /** 0 teclado entero; 1 solo queda el bloque central y lo demás flota en el vacío. */
  corte = 0;
  /** Giro del bloque central sobre su eje, en radianes. */
  giro = 0;
  /** Nervio de las losas sueltas (0 quietas, 1 tiemblan) y cuánto se alinean en un aro. */
  nervio = 0; orden = 0;
  px = 0; py = 0;
  /** Rectángulo de la pantalla (-1 a 1) donde va el texto: ahí no flota nada. */
  limpia: [number, number, number, number] = [9, 9, 9, 9];
  private vp = new Float32Array(16);
  private s: Suelo | null = null;
  private base: Mosaico = UNO;
  private olas: Ola[] = [];
  private e = new Float32Array(0); private v = new Float32Array(0); private dx = new Float32Array(0); private dz = new Float32Array(0);
  private cel = new Int32Array(0);
  private flota: (Flota | null)[] = [];
  private t = 0; private tN = 0; private tO = 0;
  private suelta = 0;
  /** Se llama con el teclado ya colocado, antes de dibujar. */
  despues: ((s: Suelo) => void) | null = null;

  get activa() { return this.s !== null; }
  instalar(s: Suelo) {
    if (this.s === s) { this.suelta = 0; return; }
    this.quitar();
    this.s = s; this.suelta = 0;
    const n = s.total;
    this.e = new Float32Array(n).fill(1); this.v = new Float32Array(n); this.dx = new Float32Array(n); this.dz = new Float32Array(n);
    this.cel = new Int32Array(n * 2).fill(1e6);
    const r = azar(31), cuantas = s.cols > s.filas ? 74 : 46, cada = Math.floor(n / cuantas);
    this.flota = Array.from({ length: n }, (_, i) => {
      if (i % cada) return null;
      const k = i / cada, lejos = r();
      return { r: mezclar(8.6, 27, lejos), a: k * 2.39996 + r() * 0.4, y: mezclar(-13, 9, r()), n: k % 6 === 0 ? 3 : k % 3 === 0 ? 2 : 1, gx: r() * 6.28, gy: r() * 6.28, v: mezclar(0.05, 0.018, lejos) };
    });
    s.actualizar = (dt, cam) => {
      dt = Math.min(dt, 0.05);
      this.avanzar(dt, s.calma);
      Suelo.prototype.actualizar.call(s, dt, cam);
      if (this.corte > 0) this.mira(cam);
      this.aplicar(s, dt);
      this.despues?.(s);
    };
  }
  /** Las teclas vuelven a su medida y, cuando terminan, el teclado queda como lo entrega el motor. */
  soltar() { if (!this.s) return; this.corte = 0; this.giro = 0; this.nervio = 0; this.orden = 0; this.poner(UNO, 0, 0, 26); this.suelta = 1.4; }
  quitar() { if (this.s) delete (this.s as { actualizar?: unknown }).actualizar; this.s = null; this.olas = []; this.base = UNO; }

  /** Cambia la medida del suelo en una ola que nace en (x, z). Sin velocidad, al instante. */
  poner(m: Mosaico, x = 0, z = 0, v = 11) {
    if (m === (this.olas.at(-1)?.m ?? this.base)) return;
    if (!v || this.s?.calma) { this.base = m; this.olas = []; return; }
    this.olas.push({ m, x, z, r: 0, v });
    if (this.olas.length > 4) this.base = this.olas.shift()!.m;
  }
  private avanzar(dt: number, calma: boolean) {
    this.t += calma ? 0 : dt;
    this.tN = seguir(this.tN, this.nervio, 4, dt); this.tO = seguir(this.tO, this.orden, 2.4, dt);
    for (const w of this.olas) w.r += w.v * dt;
    while (this.olas.length && this.olas[0].r > 34) this.base = this.olas.shift()!.m;
    if (this.suelta > 0 && (this.suelta -= dt) <= 0) this.quitar();
  }
  /** Losa de una celda ahora mismo: las olas en camino solo mandan donde ya pasaron. */
  en(cx: number, cz: number, o: Losa): Losa {
    this.base(cx, cz, o);
    for (const w of this.olas) {
      w.m(cx, cz, T);
      if (Math.hypot(T.x * PASO - w.x, T.z * PASO - w.z) < w.r) { o.x = T.x; o.z = T.z; o.n = T.n; o.l = T.l; }
    }
    return o;
  }

  /** Vista y proyección del cuadro anterior: alcanza para saber qué losa cae sobre el texto. */
  private mira(cam: { projectionMatrix: { elements: number[] }; matrixWorldInverse: { elements: number[] } }) {
    const a = cam.projectionMatrix.elements, b = cam.matrixWorldInverse.elements;
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) this.vp[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  private libre(x: number, y: number, z: number): number {
    const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15], nx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, ny = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, [x0, y0, x1, y1] = this.limpia;
    return sujetar(Math.max(x0 - nx, nx - x1, y0 - ny, ny - y1) / 0.09);
  }

  private aplicar(s: Suelo, dt: number) {
    const { cols, filas } = s, M = s.mesh.instanceMatrix.array as Float32Array, { e, v, dx, dz, cel } = this;
    const ax = Math.round(s.ancla.x / PASO), az = Math.round(s.ancla.y / PASO), co = Math.cos(this.giro), si = Math.sin(this.giro), gira = Math.abs(si) > 1e-4;
    const am = Math.exp(-14 * dt), t = this.t, corte = this.corte;
    for (let j = 0, i = 0; j < filas; j++) {
      const cz = j + filas * Math.round((az - j) / filas);
      for (let k = 0; k < cols; k++, i++) {
        const cx = k + cols * Math.round((ax - k) / cols), o = i * 16;
        this.en(cx, cz, A);
        const meta = A.l ? A.n : 0, ox = (A.x - cx) * PASO, oz = (A.z - cz) * PASO;
        if (s.calma || cel[i * 2] !== cx || cel[i * 2 + 1] !== cz) { cel[i * 2] = cx; cel[i * 2 + 1] = cz; e[i] = meta; v[i] = 0; dx[i] = ox; dz[i] = oz; }
        else {
          v[i] = (v[i] + (meta - e[i]) * 165 * dt) * am; e[i] = Math.max(0, e[i] + v[i] * dt);
          dx[i] = seguir(dx[i], ox, 11, dt); dz[i] = seguir(dz[i], oz, 11, dt);
        }
        const fuera = Math.abs(cx) > MEDIO || Math.abs(cz) > MEDIO;
        if (corte > 0 && fuera) {
          // El resto del teclado se suelta: algunas losas quedan flotando alrededor y las demás desaparecen.
          const d = (Math.max(Math.abs(cx), Math.abs(cz)) - MEDIO) / 12, u = sujetar((corte * 1.7 - d) / 0.7), f = this.flota[i];
          if (u > 0) {
            const w = entraSale(u);
            if (!f) { const q = e[i] * (1 - suave(0.2, 0.75, u)); this.escalar(M, o, q); M[o + 12] += dx[i]; M[o + 13] -= w * w * 5; M[o + 14] += dz[i]; continue; }
            const an = f.a + t * f.v, orb = mezclar(f.r, 10.2 + (i % 3) * 0.5, this.tO), tem = this.tN * 0.22;
            const fx = Math.cos(an) * orb * 1.25 + Math.sin(t * 23 + i) * tem - this.px * orb * 0.06, fy = mezclar(f.y + Math.sin(t * 0.5 + f.gx) * 0.3, -4.6 + Math.sin(an * 2) * 0.8, this.tO) + Math.cos(t * 27 + i) * tem - this.py * orb * 0.03, fz = -Math.abs(Math.sin(an)) * orb * 0.9 - 1.5;
            const n = mezclar(Math.max(e[i], 0.2), f.n * (w > 0.5 ? this.libre(fx, fy, fz) : 1), w); if (n < 0.03) { this.escalar(M, o, 0); continue; }
            const rx = w * (1 - this.tO * 0.85) * (f.gx + t * f.v * 3), ry = w * (f.gy + t * f.v * 4);
            // Giro propio por delante del volteo que ya trae la tecla.
            const cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry), q = n <= 1 ? n : n * 1.0638 - 0.0638, g = 1 + Math.max(0, n - 1) * 0.42;
            for (let c = 0; c < 3; c++) {
              const p = o + c * 4, a = M[p], b = M[p + 1], d1 = M[p + 2], kx = c === 1 ? g : q;
              const y1 = b * cX - d1 * sX, z1 = b * sX + d1 * cX;
              M[p] = (a * cY + z1 * sY) * kx; M[p + 1] = y1 * kx; M[p + 2] = (-a * sY + z1 * cY) * kx;
            }
            M[o + 12] = mezclar(M[o + 12] + dx[i], fx, w); M[o + 13] = mezclar(M[o + 13], fy, w) - Math.sin(u * Math.PI) * 2.2; M[o + 14] = mezclar(M[o + 14] + dz[i], fz, w);
            continue;
          }
        }
        this.escalar(M, o, e[i]);
        M[o + 12] += dx[i]; M[o + 14] += dz[i];
        if (gira && !fuera) {
          const x = M[o + 12], z = M[o + 14];
          M[o + 12] = x * co + z * si; M[o + 14] = -x * si + z * co;
          for (let c = 0; c < 3; c++) { const p = o + c * 4, a = M[p], b = M[p + 2]; M[p] = a * co + b * si; M[p + 2] = -a * si + b * co; }
        }
      }
    }
  }
  /** Lleva una tecla a ocupar n teclas de lado. Al voltearse, una losa grande sube más para no rozar con las otras. */
  private escalar(M: Float32Array, o: number, n: number) {
    if (n < 0.02) { M[o] = M[o + 1] = M[o + 2] = M[o + 4] = M[o + 5] = M[o + 6] = M[o + 8] = M[o + 9] = M[o + 10] = 0; return; }
    const f = n <= 1 ? n : n * 1.0638 - 0.0638, g = n <= 1 ? n : 1 + (n - 1) * 0.4;
    if (n > 1) M[o + 13] += Math.abs(M[o + 6]) * 0.34 * (n - 1);
    M[o] *= f; M[o + 1] *= f; M[o + 2] *= f; M[o + 4] *= g; M[o + 5] *= g; M[o + 6] *= g; M[o + 8] *= f; M[o + 9] *= f; M[o + 10] *= f;
  }
}
const A: Losa = { x: 0, z: 0, n: 1, l: true }, T: Losa = { x: 0, z: 0, n: 1, l: true };
/** Azar repetible por losa: 0 a 1. */
export const suerte = (x: number, z: number, k = 0) => { const v = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
