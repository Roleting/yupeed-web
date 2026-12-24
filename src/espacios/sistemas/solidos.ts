import * as THREE from 'three';
import { COLOR, type ClaveColor } from '../../motor/piezas';

export type P3 = [number, number, number];

/** Caja de cantos biselados con caras planas: 44 triángulos. Limpia y exacta, como en una lámina técnica. */
export function cajaBisel(hx: number, hy: number, hz: number, b = 0.035): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [];
  const cara = (...v: P3[]) => {
    const [a, q, r] = v, u = [q[0] - a[0], q[1] - a[1], q[2] - a[2]], w = [r[0] - a[0], r[1] - a[1], r[2] - a[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(n[0], n[1], n[2]), c = v.reduce((s, p) => s + p[0] * n[0] + p[1] * n[1] + p[2] * n[2], 0);
    n = n.map((k) => (k / l) * (c < 0 ? -1 : 1));
    if (c < 0) v.reverse();
    for (let i = 1; i < v.length - 1; i++) for (const p of [v[0], v[i], v[i + 1]]) { P.push(...p); N.push(...n); }
  };
  const A = (x: number, y: number, z: number): P3 => [x * hx, y * (hy - b), z * (hz - b)];
  const B = (x: number, y: number, z: number): P3 => [x * (hx - b), y * hy, z * (hz - b)];
  const C = (x: number, y: number, z: number): P3 => [x * (hx - b), y * (hy - b), z * hz];
  for (const s of [-1, 1]) {
    cara(A(s, -1, -1), A(s, 1, -1), A(s, 1, 1), A(s, -1, 1));
    cara(B(-1, s, -1), B(1, s, -1), B(1, s, 1), B(-1, s, 1));
    cara(C(-1, -1, s), C(1, -1, s), C(1, 1, s), C(-1, 1, s));
    for (const t of [-1, 1]) {
      cara(A(s, t, -1), A(s, t, 1), B(s, t, 1), B(s, t, -1));
      cara(A(s, -1, t), A(s, 1, t), C(s, 1, t), C(s, -1, t));
      cara(B(-1, s, t), B(1, s, t), C(1, s, t), C(-1, s, t));
      for (const r of [-1, 1]) cara(A(s, t, r), B(s, t, r), C(s, t, r));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return g;
}

/**
 * Muchas copias de un sólido en un solo dibujo. Cada una con su color, su luz propia y, si hace falta, hueca:
 * solo se ven sus aristas, como lo que falta en un plano.
 */
export class Instancias {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private M: Float32Array; private T: Float32Array; private H: Float32Array;
  private aT: THREE.InstancedBufferAttribute; private aH: THREE.InstancedBufferAttribute;
  /** medio: semiejes de la geometría, para dibujar aristas y cinta. */
  constructor(g: THREE.BufferGeometry, readonly max: number, medio: P3, op: { cinta?: ClaveColor; rugoso?: number } = {}) {
    const mat = new THREE.MeshStandardMaterial({ roughness: op.rugoso ?? 0.5, side: THREE.DoubleSide });
    // Todo lo que cambia entre un sólido y otro va en uniformes: comparten un solo programa.
    const cinta = op.cinta ? COLOR[op.cinta] : null, propios = { uMedio: { value: new THREE.Vector3(...medio) }, uCinta: { value: new THREE.Vector4(cinta?.r ?? 0, cinta?.g ?? 0, cinta?.b ?? 0, cinta ? 1 : 0) } };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, propios);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uMedio; attribute vec4 aTono; attribute float aHueca; varying vec4 vTono; varying vec3 vLoc; varying float vHueca;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTono = aTono; vHueca = aHueca; vLoc = position / uMedio;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uCinta; varying vec4 vTono; varying vec3 vLoc; varying float vHueca;')
        .replace('#include <color_fragment>', `vec3 al = abs(vLoc);
          if (vHueca > .5) { float orilla = al.x + al.y + al.z - max(al.x, max(al.y, al.z)) - min(al.x, min(al.y, al.z)); if (orilla < .8) discard; }
          vec3 tono = vTono.rgb;
          if (uCinta.w > .5 && al.x < .19 && vLoc.y > .25 && vHueca < .5) tono = uCinta.rgb;
          diffuseColor.rgb = tono;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += tono * vTono.a;');
    };
    this.mesh = new THREE.InstancedMesh(g, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.M = this.mesh.instanceMatrix.array as Float32Array;
    this.aT = new THREE.InstancedBufferAttribute((this.T = new Float32Array(max * 4)), 4);
    this.aH = new THREE.InstancedBufferAttribute((this.H = new Float32Array(max)), 1);
    this.aT.setUsage(THREE.DynamicDrawUsage); this.aH.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aTono', this.aT); g.setAttribute('aHueca', this.aH);
  }
  /** Sin giro, o girada sobre la vertical. */
  pon(i: number, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, giro = 0) {
    const M = this.M, o = i * 16, c = giro ? Math.cos(giro) : 1, s = giro ? Math.sin(giro) : 0;
    M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -s * sx; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0;
    M[o + 8] = s * sz; M[o + 9] = 0; M[o + 10] = c * sz; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
  }
  matriz(i: number, m: THREE.Matrix4) { m.toArray(this.M, i * 16); }
  tono(i: number, c: THREE.Color, luz = 0, k = 1, hueca = 0) {
    const o = i * 4; this.T[o] = c.r * k; this.T[o + 1] = c.g * k; this.T[o + 2] = c.b * k; this.T[o + 3] = luz; this.H[i] = hueca;
  }
  /** Sube a la tarjeta gráfica las n primeras. */
  subir(n: number) {
    this.mesh.count = n; this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = this.aT.needsUpdate = this.aH.needsUpdate = true;
  }
}

/** Trazos de plano: barras finas alineadas a los ejes, continuas o a rayas, en una sola malla. */
export function trazos(lista: { a: P3; b: P3; g?: number; raya?: [number, number] }[], color: THREE.ColorRepresentation, opacidad = 1): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const P: number[] = [], I: number[] = [];
  const barra = (a: number[], b: number[], g: number) => {
    const n = P.length / 3, lo = a.map((v, k) => Math.min(v, b[k]) - g), hi = a.map((v, k) => Math.max(v, b[k]) + g);
    for (let k = 0; k < 8; k++) P.push(k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]);
    for (const q of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) I.push(n + q[0], n + q[1], n + q[2], n + q[0], n + q[2], n + q[3]);
  };
  for (const { a, b, g = 0.012, raya } of lista) {
    if (!raya) { barra(a, b, g); continue; }
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), p = raya[0] + raya[1];
    for (let s = 0; s < l; s += p) { const t = s / l, u = Math.min(1, (s + raya[0]) / l); barra(a.map((v, k) => v + (b[k] - v) * t), a.map((v, k) => v + (b[k] - v) * u), g); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad, toneMapped: false }));
}
export const marco = (x0: number, x1: number, z0: number, z1: number, y: number, g = 0.02, raya?: [number, number]) => [
  { a: [x0, y, z0] as P3, b: [x1, y, z0] as P3, g, raya }, { a: [x0, y, z1] as P3, b: [x1, y, z1] as P3, g, raya },
  { a: [x0, y, z0] as P3, b: [x0, y, z1] as P3, g, raya }, { a: [x1, y, z0] as P3, b: [x1, y, z1] as P3, g, raya },
];

/** Distancia a la que el rayo toca una caja, o Infinity. */
export function tocaCaja(o: THREE.Vector3, d: THREE.Vector3, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): number {
  let a = -Infinity, b = Infinity;
  for (const [p, v, lo, hi] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return Infinity; continue; }
    const s = (lo - p) / v, t = (hi - p) / v; a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t));
  }
  return a <= b && b > 0 ? a : Infinity;
}
