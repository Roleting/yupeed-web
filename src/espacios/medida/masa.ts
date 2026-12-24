import * as THREE from 'three';
import { indicesCubo, type Forma } from '../../motor/formas';
import { COLOR, type ClaveColor } from '../../motor/piezas';

type V3 = [number, number, number];
interface Op { r?: V3; luz?: number; e?: number }
const MAT = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), U = new THREE.Vector3(1, 1, 1), W = new THREE.Vector3();
const IND = indicesCubo();

/**
 * Une muchas piezas en una sola malla con color y luz por vértice, con pocos triángulos:
 * una caja de cantos redondos gasta 108 en lugar de 588. Se pinta con materialPiezas().
 */
export class Masa {
  private P: number[] = []; private N: number[] = []; private C: number[] = []; private L: number[] = []; private I: number[] = [];
  private lugar(p: V3, o: Op) { MAT.compose(V.set(...p), Q.setFromEuler(EU.set(...(o.r ?? [0, 0, 0]))), U.setScalar(o.e ?? 1)); }
  private punto(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color, luz: number) {
    V.set(x, y, z).applyMatrix4(MAT); this.P.push(V.x, V.y, V.z);
    W.set(nx, ny, nz).normalize().applyQuaternion(Q); this.N.push(W.x, W.y, W.z);
    this.C.push(c.r, c.g, c.b); this.L.push(luz);
  }
  /** Caja de cantos redondos. h son medias medidas. */
  caja(p: V3, h: V3, r: number, color: ClaveColor, o: Op = {}): this {
    r = Math.min(r, ...h); this.lugar(p, o);
    const c = COLOR[color], eje = (m: number) => [-m, -(m - r), m - r, m], X = eje(h[0]), Y = eje(h[1]), Z = eje(h[2]), li = (v: number, m: number) => Math.max(-m, Math.min(m, v));
    for (let f = 0; f < 6; f++) {
      const b = this.P.length / 3;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const [a, d, g] = f === 0 ? [3, j, 3 - i] : f === 1 ? [0, j, i] : f === 2 ? [i, 3, 3 - j] : f === 3 ? [i, 0, j] : f === 4 ? [i, j, 3] : [3 - i, j, 0];
        const x = X[a], y = Y[d], z = Z[g], qx = li(x, h[0] - r), qy = li(y, h[1] - r), qz = li(z, h[2] - r), l = Math.hypot(x - qx, y - qy, z - qz) || 1;
        this.punto(qx + ((x - qx) / l) * r, qy + ((y - qy) / l) * r, qz + ((z - qz) / l) * r, x - qx, y - qy, z - qz, c, o.luz ?? 0);
      }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = b + j * 4 + i; this.I.push(a, a + 1, a + 5, a, a + 5, a + 4); }
    }
    return this;
  }
  /** Sólido de revolución sobre el eje Y. perfil: [radio, altura, color?] de abajo hacia arriba. */
  torno(p: V3, perfil: [number, number, ClaveColor?][], color: ClaveColor, o: Op = {}, lados = 18): this {
    this.lugar(p, o);
    let col = COLOR[color];
    for (let k = 0; k < perfil.length - 1; k++) {
      const [r0, y0, c0] = perfil[k], [r1, y1] = perfil[k + 1], b = this.P.length / 3, ny = r0 - r1, nr = y1 - y0;
      if (c0) col = COLOR[c0];
      for (let i = 0; i <= lados; i++) { const a = (i / lados) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); this.punto(x * r0, y0, z * r0, x * nr, ny, z * nr, col, o.luz ?? 0); this.punto(x * r1, y1, z * r1, x * nr, ny, z * nr, col, o.luz ?? 0); }
      for (let i = 0; i < lados; i++) { const a = b + i * 2; this.I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    return this;
  }
  /** Una pieza con la topología de Zip (6 caras de 8 x 8). */
  pieza(f: Forma, p: V3, color: ClaveColor, o: Op = {}): this {
    this.lugar(p, o);
    const b = this.P.length / 3, c = COLOR[color];
    for (let k = 0; k < f.p.length; k += 3) this.punto(f.p[k], f.p[k + 1], f.p[k + 2], f.n[k], f.n[k + 1], f.n[k + 2], c, o.luz ?? 0);
    for (const i of IND) this.I.push(i + b);
    return this;
  }
  /** Copia otra masa dentro de esta. */
  suma(m: Masa): this {
    const b = this.P.length / 3;
    for (const [a, c] of [[this.P, m.P], [this.N, m.N], [this.C, m.C], [this.L, m.L]] as const) for (const v of c) a.push(v);
    for (const i of m.I) this.I.push(i + b);
    return this;
  }
  /** desplaza: resta un punto a todos los vértices para que la malla gire o vuele alrededor de él. */
  geo(centro: V3 = [0, 0, 0]): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), P = new Float32Array(this.P);
    for (let i = 0; i < P.length; i += 3) { P[i] -= centro[0]; P[i + 1] -= centro[1]; P[i + 2] -= centro[2]; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.C), 3));
    g.setAttribute('aEmite', new THREE.BufferAttribute(new Float32Array(this.L), 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.I), 1));
    return g;
  }
}
