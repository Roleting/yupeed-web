import * as THREE from 'three';
import { azar, mezclar, saleRebote, seguir, suave, sujetar } from './util';

export const PASO = 0.66;
/**
 * Altura y tinte lavanda (0..1) de una tecla según su celda del mundo.
 * Tercer valor opcional: la cara que muestra (0 blanca, 1 grafito). Con él, el teclado dibuja: cada tecla es un píxel que se voltea.
 */
export type Patron = (cx: number, cz: number, t: number) => [number, number, (0 | 1)?];

const NADA: Patron = () => [0, 0];

/**
 * El suelo es un teclado sin fin. En la portada sus teclas flotan sueltas;
 * al bajar caen y se ordenan. Cada tecla tiene dos caras (blanca y grafito):
 * los cambios de ambiente son teclas que giran, no fundidos.
 */
export class Suelo {
  readonly mesh: THREE.InstancedMesh;
  readonly cols: number;
  readonly filas: number;
  readonly total: number;
  readonly uniforms = {
    uSombra: { value: new THREE.Vector4(0, 0, 1.1, 0) },
    uFoco: { value: new THREE.Vector4(0, 0, 1.4, 0) },
    uJuntas: { value: 0 },
    /** Cuánto se ve la cara de abajo entre tecla y tecla. En vistas muy altas conviene bajarlo: se lee como ruido. */
    uCanto: { value: 1 },
  };
  /** 0 = piezas sueltas en el aire, 1 = teclado armado. */
  orden = 0;
  centroCaida = new THREE.Vector2(0, 0);
  ancla = new THREE.Vector2(0, 0);
  patron: Patron = NADA;
  private patronPrevio: Patron = NADA;
  private mezclaPatron = 1;
  cursor = new THREE.Vector3(0, -99, 0);
  /** Cursor en el volumen de piezas sueltas. */
  soplo = new THREE.Vector3(0, 0, -99);
  calma = false;
  escalaLibre = 1;
  /** Profundidad de la pieza suelta más cercana. */
  cercania = 1.5;
  /** Amplitud general del relieve. */
  relieve = 1;
  /** A partir de esta z el relieve se aplana para no tapar las teclas del menú. */
  limiteZ = 99;
  /** Media anchura (mundo) donde el relieve se expresa entero; más allá se calma para que el texto se lea. */
  escenario = 99;
  /** Segunda zona sin piezas (texto y botones de la portada). */
  zonaTexto: [number, number, number, number] = [-1.1, -0.78, -0.26, 0.62];
  /** Rectángulo sin piezas sueltas: x0, y0, x1, y1 en -1..1. */
  zonaLimpia: [number, number, number, number] = [-1.1, -0.45, 0.12, 0.62];
  t = 0;
  private y: Float32Array;
  private vy: Float32Array;
  private giro: Float32Array;
  private vgiro: Float32Array;
  private tinte: Float32Array;
  private tema: Uint8Array;
  /** 1 en las teclas cuya cara la decide el patrón y no el tema general. */
  private pintada: Uint8Array;
  private az: Float32Array; // 8 por tecla
  private emp: Float32Array; // empuje del cursor en el aire
  private celda: Int32Array;
  private aTinte: THREE.InstancedBufferAttribute;
  private ondas: { x: number; z: number; t: number; f: number }[] = [];
  private volteo: { x: number; z: number; t: number; a: number; v: number } | null = null;

  constructor(cols: number, filas: number, readonly sueltas = 150) {
    this.cols = cols;
    this.filas = filas;
    this.total = cols * filas;
    const n = this.total;
    this.y = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.giro = new Float32Array(n);
    this.vgiro = new Float32Array(n);
    this.tinte = new Float32Array(n);
    this.tema = new Uint8Array(n);
    this.pintada = new Uint8Array(n);
    this.az = new Float32Array(n * 8);
    this.emp = new Float32Array(n * 3);
    this.celda = new Int32Array(n * 2);
    const r = azar(77);
    for (let i = 0; i < n * 8; i++) this.az[i] = r();

    const g = teclaDoble(PASO * 0.47, 0.13, 0.05);
    this.aTinte = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    this.aTinte.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aTinte', this.aTinte);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec2 aTinte; varying vec2 vT; varying float vCara; varying vec3 vMundo; varying vec2 vLoc; varying float vRel; varying float vPlana;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vT = aTinte; vCara = position.y; vLoc = position.xz / ${(PASO * 0.47).toFixed(4)};`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          vMundo = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
          vRel = vMundo.y - (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).y;
          vPlana = abs((instanceMatrix * vec4(0., 1., 0., 0.)).y);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec4 uSombra; uniform vec4 uFoco; uniform float uJuntas; uniform float uCanto;
          varying vec2 vT; varying float vCara; varying vec3 vMundo; varying vec2 vLoc; varying float vRel; varying float vPlana;`)
        .replace('#include <color_fragment>', `
          vec3 blanco = vec3(.905,.888,.952), grafito = vec3(.0125,.0105,.0175), lav = vec3(.5225,.3712,.956);
          float arriba = step(0., vCara);
          vec3 base = mix(grafito, blanco, arriba);
          // La cara grafito lleva el inserto que se enciende; la blanca se tiñe entera.
          float inserto = 1. - smoothstep(.70, .74, max(abs(vLoc.x), abs(vLoc.y)));
          float cara = step(.115, abs(vCara));
          float tin = vT.x * mix(inserto * cara, 1., arriba);
          diffuseColor.rgb = mix(base, lav, tin);
          float d = distance(vMundo.xz, uSombra.xy);
          float som = uSombra.w * (1. - smoothstep(0., uSombra.z, d));
          diffuseColor.rgb *= 1. - som * .62;
          // Las juntas profundas se oscurecen.
          diffuseColor.rgb *= mix(1., smoothstep(-.15, .06, vRel), uJuntas);
          diffuseColor.rgb *= 1. - (1. - uCanto) * uJuntas * step(vRel, .012) * smoothstep(.93, 1., vPlana) * .94;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          reflectedLight.directDiffuse *= mix(.22, 1., arriba); reflectedLight.directSpecular *= mix(.3, 1., arriba); reflectedLight.indirectSpecular *= mix(.62, 1., arriba);`)
        .replace('#include <emissivemap_fragment>', `
          float foco = uFoco.w * (1. - smoothstep(0., uFoco.z, distance(vMundo.xz, uFoco.xy)));
          totalEmissiveRadiance += lav * (vT.y * inserto * cara * (1. - arriba) + foco * .22 * mix(1., .25, arriba) * (1. - arriba * .6));`);
    };
    this.mesh = new THREE.InstancedMesh(g, m, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  /** Cambia el relieve con una mezcla suave. */
  ponerPatron(p: Patron | null) {
    const q = p ?? NADA;
    if (q === this.patron) return;
    this.patronPrevio = this.patron;
    this.patron = q;
    this.mezclaPatron = 0;
  }

  /** Onda física: golpe de Zip al caer, toque del usuario. */
  golpe(x: number, z: number, fuerza = 1) {
    this.ondas.push({ x, z, t: 0, f: fuerza });
    if (this.ondas.length > 5) this.ondas.shift();
  }

  /** Voltea las teclas en círculo desde un punto. tema 0 = blanco, 1 = grafito. */
  voltear(tema: 0 | 1, x = 0, z = 0, velocidad = 9) {
    this.volteo = { x, z, t: 0, a: tema, v: velocidad };
  }
  /** Cara general que tiene o va a tener el teclado. */
  get meta(): 0 | 1 { return this.volteo ? (this.volteo.a as 0 | 1) : this.temaBase; }
  fijarTema(tema: 0 | 1) {
    this.volteo = null;
    this.tema.fill(tema);
    this.giro.fill(tema * Math.PI);
    this.vgiro.fill(0);
    this.temaBase = tema;
  }
  private temaBase: 0 | 1 = 0;

  actualizar(dt: number, cam: THREE.PerspectiveCamera) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.mezclaPatron = Math.min(1, this.mezclaPatron + dt * 2.2);
    const { cols, filas, az } = this;
    for (const o of this.ondas) o.t += dt;
    this.ondas = this.ondas.filter((o) => o.t < 2.6);
    let radio = -1;
    if (this.volteo) {
      this.volteo.t += dt;
      radio = this.volteo.t * this.volteo.v;
      if (radio > Math.hypot(cols, filas) * PASO * 1.6) { this.temaBase = this.volteo.a as 0 | 1; this.volteo = null; }
    }
    const ax = Math.round(this.ancla.x / PASO), azz = Math.round(this.ancla.y / PASO);
    const kp = suave(0, 1, this.mezclaPatron);
    const t = this.calma ? 0 : this.t;
    const asp = cam.aspect;
    const M = this.mesh.instanceMatrix.array as Float32Array;
    const T = this.aTinte.array as Float32Array;
    const orden = this.orden;
    this.uniforms.uJuntas.value = suave(0.9, 1, orden);
    for (let j = 0, i = 0; j < filas; j++)
      for (let k = 0; k < cols; k++, i++) {
        // Cinta sin fin: cada tecla ocupa la celda más cercana al ancla.
        const cx = k + cols * Math.round((ax - k) / cols);
        const cz = j + filas * Math.round((azz - j) / filas);
        if (this.celda[i * 2] !== cx || this.celda[i * 2 + 1] !== cz) {
          this.celda[i * 2] = cx;
          this.celda[i * 2 + 1] = cz;
          if (!this.volteo) { this.tema[i] = this.temaBase; this.giro[i] = this.temaBase * Math.PI; this.vgiro[i] = 0; }
        }
        const x = cx * PASO, z = cz * PASO;
        const a = i * 8;
        // Relieve
        const p1 = this.patron(cx, cz, t);
        let h = p1[0], c = p1[1];
        if (p1[2] !== undefined) { this.tema[i] = p1[2]; this.pintada[i] = 1; }
        else if (this.pintada[i]) { this.tema[i] = this.volteo ? this.volteo.a : this.temaBase; this.pintada[i] = 0; }
        if (kp < 1) { const p0 = this.patronPrevio(cx, cz, t); h = mezclar(p0[0], h, kp); c = mezclar(p0[1], c, kp); }
        const llano = 1 - suave(this.limiteZ, this.limiteZ + 0.8, z) * 0.92;
        h *= llano * this.relieve; c *= llano;
        if (this.escenario < 50) { const l = suave(this.escenario, this.escenario + 1, Math.abs(x)); h *= 1 - l * 0.94; c *= 1 - l * 0.85; }
        const dc = Math.hypot(x - this.cursor.x, z - this.cursor.z);
        const cur = Math.max(0, 1 - dc / 1.5);
        h -= cur * cur * 0.1;
        c = Math.max(c, cur * cur * 0.75);
        for (const o of this.ondas) {
          const d = Math.hypot(x - o.x, z - o.z);
          const f = d - o.t * 7.2;
          const e = Math.exp(-f * f * 1.5) * Math.exp(-o.t * 1.15) * o.f;
          h += e * 0.5 * llano;
          c = Math.max(c, Math.min(1, e * 1.3));
        }
        this.vy[i] += (h - this.y[i]) * 130 * dt;
        this.vy[i] *= Math.exp(-12 * dt);
        this.y[i] += this.vy[i] * dt;
        this.tinte[i] = seguir(this.tinte[i], c, 9, dt);
        // Volteo
        if (this.volteo && !this.pintada[i] && Math.hypot(x - this.volteo.x, z - this.volteo.z) + az[a] * 0.7 < radio) this.tema[i] = this.volteo.a;
        const meta = this.tema[i] * Math.PI;
        this.vgiro[i] += (meta - this.giro[i]) * 60 * dt;
        this.vgiro[i] *= Math.exp(-9.5 * dt);
        this.giro[i] += this.vgiro[i] * dt;
        const salto = Math.sin(sujetar(this.giro[i] / Math.PI) * Math.PI) * 0.42;

        let px = x, py = this.y[i] + salto - 0.13, pz = z, ang = this.giro[i], ex = 1, ey = 0, ez = 0, s = 1;
        if (orden < 1) {
          // Vuelo libre: un subconjunto es visible; todas caen a su sitio.
          const suelta = i % Math.max(1, Math.round(this.total / this.sueltas)) === 0;
          const lejos = Math.hypot(x - this.centroCaida.x, z - this.centroCaida.y);
          const ret = sujetar(lejos / 11) * 0.5 + az[a + 1] * 0.14;
          const u = sujetar((orden - ret) / 0.36);
          const prof = az[a + 4];
          const zz = this.cercania - prof * 11;
          const amp = (9.5 - zz) * 0.38;
          let ux = (az[a + 2] * 2 - 1) * amp * asp * 1.05;
          let uy = (az[a + 3] * 2 - 1) * amp * 1.05 + 0.5;
          // Deja limpia la zona del titular (en fracción de pantalla).
          for (const [z0, z1, z2, z3] of [this.zonaLimpia, this.zonaTexto]) {
            const nx = ux / (amp * asp), ny = (uy - 0.5) / amp;
            if (nx > z0 && nx < z2 && ny > z1 && ny < z3) uy = 0.5 + amp * (ny > (z1 + z3) / 2 ? z3 + (z3 - ny) * 0.4 + 0.06 : z1 - (ny - z1) * 0.4 - 0.1);
          }
          ux += Math.sin(t * 0.24 + az[a] * 20) * 0.22;
          uy += Math.cos(t * 0.21 + az[a + 1] * 20) * 0.22;
          const e = i * 3;
          const dx = ux + this.emp[e] - this.soplo.x, dy = uy + this.emp[e + 1] - this.soplo.y;
          const dd = Math.hypot(dx, dy) + 0.001;
          const fz = Math.max(0, 1 - dd / 1.7) * (this.soplo.z > -50 ? 1 : 0);
          this.emp[e] = seguir(this.emp[e], (dx / dd) * fz * 1.5, fz > 0 ? 7 : 1.6, dt);
          this.emp[e + 1] = seguir(this.emp[e + 1], (dy / dd) * fz * 1.5, fz > 0 ? 7 : 1.6, dt);
          this.emp[e + 2] = seguir(this.emp[e + 2], fz, fz > 0 ? 7 : 1.2, dt);
          ux += this.emp[e]; uy += this.emp[e + 1];
          const v = u * u * (3 - 2 * u);
          const cae = u < 1 ? saleRebote(u, 0.6) : 1;
          px = mezclar(ux, px, v);
          pz = mezclar(zz, pz, v);
          py = mezclar(uy, py, cae) + (1 - v) * v * 1.4;
          const giroLibre = az[a + 5] * 6.28 + t * (0.18 + az[a + 6] * 0.35) + this.emp[e + 2] * 2.4;
          ang = mezclar(giroLibre, ang + (this.tema[i] ? 0 : 6.2832 * Math.round((giroLibre - ang) / 6.2832)), v);
          ex = mezclar(az[a + 5] - 0.5, 1, v); ey = mezclar(az[a + 6] - 0.5, 0, v); ez = mezclar(az[a + 7] - 0.5, 0, v);
          const l = Math.hypot(ex, ey, ez) || 1;
          ex /= l; ey /= l; ez /= l;
          s = suelta ? mezclar((0.55 + az[a + 7] * 0.7) * this.escalaLibre, 1, v) : suave(0.02, 0.5, u);
          c = Math.max(this.tinte[i], this.emp[e + 2] * (1 - v), suelta && az[a + 6] > 0.72 ? 1 - v : 0);
        } else c = this.tinte[i];
        // Matriz desde eje y ángulo (sin objetos intermedios).
        const co = Math.cos(ang), si = Math.sin(ang), q = 1 - co, o = i * 16;
        M[o] = (co + ex * ex * q) * s; M[o + 1] = (ey * ex * q + ez * si) * s; M[o + 2] = (ez * ex * q - ey * si) * s; M[o + 3] = 0;
        M[o + 4] = (ex * ey * q - ez * si) * s; M[o + 5] = (co + ey * ey * q) * s; M[o + 6] = (ez * ey * q + ex * si) * s; M[o + 7] = 0;
        M[o + 8] = (ex * ez * q + ey * si) * s; M[o + 9] = (ey * ez * q - ex * si) * s; M[o + 10] = (co + ez * ez * q) * s; M[o + 11] = 0;
        M[o + 12] = px; M[o + 13] = py; M[o + 14] = pz; M[o + 15] = 1;
        T[i * 2] = c;
        T[i * 2 + 1] = c;
      }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.aTinte.needsUpdate = true;
  }
}

/** Tecla de dos caras: losa de esquinas redondeadas con canto biselado. */
export function teclaDoble(h: number, alto: number, r: number): THREE.BufferGeometry {
  const seg = 2, pts: [number, number][] = [];
  const esq: [number, number, number][] = [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]];
  const R = h * 0.3;
  for (const [sx, sz, a0] of esq)
    for (let k = 0; k <= seg; k++) {
      const a = a0 + (k / seg) * (Math.PI / 2);
      pts.push([sx * (h - R) + Math.cos(a) * R, sz * (h - R) + Math.sin(a) * R]);
    }
  const n = pts.length;
  // Perfil: cara (escala, y, normal y)
  const perfil: [number, number, number][] = [[1 - r / h, alto, 1], [1, alto - r, 0], [1, -alto + r, 0], [1 - r / h, -alto, -1]];
  const P: number[] = [], N: number[] = [], I: number[] = [];
  perfil.forEach(([s, y, ny]) => {
    for (const [x, z] of pts) {
      P.push(x * s, y, z * s);
      const l = Math.hypot(x, z) || 1;
      const k = ny === 0 ? 1 : 0.55;
      const nn = Math.hypot((x / l) * k, ny * 0.83, (z / l) * k) || 1;
      N.push(((x / l) * k) / nn, (ny * 0.83) / nn, ((z / l) * k) / nn);
    }
  });
  for (let a = 0; a < perfil.length - 1; a++)
    for (let k = 0; k < n; k++) {
      const q = (k + 1) % n, i0 = a * n + k, i1 = a * n + q, i2 = (a + 1) * n + k, i3 = (a + 1) * n + q;
      I.push(i0, i1, i2, i1, i3, i2);
    }
  for (const [s, y, ny] of [perfil[0], perfil[3]]) {
    const b = P.length / 3;
    P.push(0, y, 0); N.push(0, ny, 0);
    for (const [x, z] of pts) { P.push(x * s, y, z * s); N.push(0, ny, 0); }
    for (let k = 0; k < n; k++) { const u = b + 1 + k, v = b + 1 + ((k + 1) % n); ny > 0 ? I.push(b, v, u) : I.push(b, u, v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}
