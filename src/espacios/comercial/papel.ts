import * as THREE from 'three';
import { entraSale, sujetar } from '../../motor/util';

/** El papel de este espacio: blanco puro de frente, lavanda por detrás y sombra violeta, nunca gris. */
export const PAPEL = new THREE.Color('#ffffff');
const SOMBRA = new THREE.Color('#a98be8'), DORSO = new THREE.Color('#cdb9fc'), DORSO_S = new THREE.Color('#6a49bd');
/** El reverso de las hojas que se doblan es casi blanco: así el avión se lee como papel. */
const REVES = new THREE.Color('#f6f1ff'), REVES_S = new THREE.Color('#9b7fe0');
const C = new THREE.Color();
/** Sin luces ni corrección de tono: así el blanco del 3D y el de la página son el mismo. */
export const materialPapel = (map: THREE.Texture | null = null) => new THREE.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false });

export interface Curva {
  /** Distancia a la ranura donde empieza y donde termina el papel. */
  desde?: number;
  largo: number;
  /** Radio del rizo del extremo libre y cuánto gira (radianes). */
  rizo?: number;
  vuelta?: number;
  /** Inclinación hacia la cámara desde la base. */
  inclina?: number;
  /** Papel impreso que todavía no sale de la ranura. */
  avance?: number;
}
/** Tira continua que nace en el origen, sube y se riza hacia quien mira. */
export class Tira {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private P: Float32Array; private K: Float32Array; private U: Float32Array;
  constructor(readonly ancho: number, mapa: THREE.Texture | null, readonly largoMapa: number, private n = 34) {
    const f = n + 1, g = new THREE.BufferGeometry(), I: number[] = [];
    this.P = new Float32Array(f * 12); this.K = new Float32Array(f * 12); this.U = new Float32Array(f * 8);
    for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; I.push(a, a + 1, b, a + 1, b + 1, b, a + 3, a + 2, b + 2, a + 3, b + 2, b + 3); }
    const attr = (d: Float32Array, k: number) => new THREE.BufferAttribute(d, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', attr(this.P, 3)).setAttribute('color', attr(this.K, 3)).setAttribute('uv', attr(this.U, 2)).setIndex(I);
    this.mesh = new THREE.Mesh(g, materialPapel(mapa));
    this.mesh.frustumCulled = false;
  }
  dar({ desde = 0, largo, rizo = 0.2, vuelta = 3.6, inclina = 0, avance = 0 }: Curva) {
    const { n, P, K, U } = this, a = this.ancho / 2, L = Math.max(desde + 0.001, largo), LR = Math.max(0.001, (vuelta * rizo) / 1.386), recto = Math.max(desde, L - LR), kr = 6;
    let s = desde, th = inclina, y = desde * Math.cos(inclina), z = desde * Math.sin(inclina);
    for (let i = 0; i <= n; i++) {
      if (i) {
        const q = i <= kr ? desde + ((recto - desde) * i) / kr : recto + ((L - recto) * (i - kr)) / (n - kr), ds = q - s, u = sujetar((q - ds / 2 - (L - LR)) / LR);
        if (u > 0) th += ds / (rizo * (1 - 0.5 * u));
        y += Math.cos(th) * ds; z += Math.sin(th) * ds; s = q;
      }
      const o = i * 12, w = i * 8, si = Math.sin(th), co = Math.cos(th), v = (s + avance) / this.largoMapa;
      for (let k = 0; k < 4; k++) { P[o + k * 3] = k % 2 ? a : -a; P[o + k * 3 + 1] = y; P[o + k * 3 + 2] = z; }
      U[w] = 0; U[w + 1] = v; U[w + 2] = 1; U[w + 3] = v; U[w + 4] = U[w + 6] = 0.004; U[w + 5] = U[w + 7] = 0.5;
      // El rollo le hace sombra al papel que tiene debajo.
      const tapa = 1 - 0.55 * sujetar(1 - (L - LR - s) / (rizo * 1.7)) * +(vuelta > 2.4);
      C.lerpColors(SOMBRA, PAPEL, sujetar((-0.55 * si + 0.83 * co) / 0.8) * tapa).toArray(K, o); C.toArray(K, o + 3);
      C.lerpColors(DORSO_S, DORSO, Math.pow(sujetar(0.86 * si - 0.5 * co), 1.4)).toArray(K, o + 6); C.toArray(K, o + 9);
    }
    const g = this.mesh.geometry.attributes;
    g.position.needsUpdate = g.color.needsUpdate = g.uv.needsUpdate = true;
  }
}

/** Líneas que salen de la punta. Los dobleces son la quilla (0), el ala (AL) y los de 22.5 y 45 grados; las demás son sus reflejos sobre las solapas. */
const AL = 0.15, P8 = Math.PI / 8, P4 = Math.PI / 4;
const RAYOS = [0, AL, P8, P4 - AL, P4, P4 + AL, 3 * P8, 2 * P4 - AL, 2 * P4];
/** Cómo se dobla cada sector: [sobre el ala, segundo pliegue, primer pliegue]. */
const PLIEGUES = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1]];
interface Cara { lado: 1 | -1; capa: number; pts: [number, number][]; v0: number }
const X = new THREE.Vector3(), NN = new THREE.Vector3(), LUZ = new THREE.Vector3(0.22, 0.62, 0.75).normalize();
const Q = new THREE.Quaternion(), QA = new THREE.Quaternion(), G = new THREE.Quaternion(), EJE = new THREE.Vector3();
/** Una hoja que se dobla hasta ser un avión de papel. Todos los dobleces pasan por la punta, que es el origen. */
export class Pliego {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private caras: Cara[] = [];
  private P!: Float32Array; private K!: Float32Array;
  w = 0; h = 0;
  constructor(mapa: THREE.Texture | null) { this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), materialPapel(mapa)); this.mesh.frustumCulled = false; }
  /** Tamaño de la hoja abierta. */
  medir(w: number, h: number) {
    if (Math.abs(w - this.w) < 1e-4 && Math.abs(h - this.h) < 1e-4) return;
    this.w = w; this.h = h;
    const a = w / 2, tc = Math.atan(a / h), en = (t: number): [number, number] => (t < tc ? [h * Math.tan(t), h] : [a, t > 1.5706 ? 0 : a / Math.tan(t)]);
    const U: number[] = [], I: number[] = [];
    let v = 0;
    this.caras = [];
    for (const lado of [1, -1] as const) for (let capa = 0; capa < 8; capa++) {
      const t0 = RAYOS[capa], t1 = RAYOS[capa + 1], pts: [number, number][] = [[0, 0], en(t0)];
      if (t0 < tc && tc < t1) pts.push([a, h]);
      pts.push(en(t1));
      this.caras.push({ lado, capa, pts, v0: v });
      for (const cara of [0, 1]) {
        for (const [x, y] of pts) if (cara) U.push(0.004, 0.5); else U.push(0.5 + (lado * x) / w, 1 - y / h);
        for (let i = 1; i < pts.length - 1; i++) if ((lado > 0) === (cara === 0)) I.push(v, v + i, v + i + 1); else I.push(v, v + i + 1, v + i);
        v += pts.length;
      }
    }
    this.P = new Float32Array(v * 3); this.K = new Float32Array(v * 3);
    const g = this.mesh.geometry;
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)).setAttribute('color', new THREE.BufferAttribute(this.K, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)).setIndex(I);
  }
  /** 0 hoja abierta, 1 avión. Se puede ir y volver. luz: 0 deja los colores base, para hornear la forma. */
  doblar(t: number, luz = 1) {
    const paso = (a: number, b: number) => entraSale(sujetar((t - a) / (b - a)));
    const f1 = paso(0, 0.3) * 3.08, f2 = paso(0.27, 0.58) * 3.05, f3 = paso(0.55, 0.95) * 1.32, f4 = f3 * 0.93;
    for (const c of this.caras) {
      const gira = (r: number, ang: number) => G.setFromAxisAngle(EJE.set(c.lado * Math.sin(r), -Math.cos(r), 0), c.lado * ang), [ala, dos, uno] = PLIEGUES[c.capa];
      if (!c.capa) QA.copy(gira(0, f3));
      Q.copy(QA); if (ala) Q.multiply(gira(AL, -f4)); if (dos) Q.multiply(gira(P8, f2)); if (uno) Q.multiply(gira(P4, f1));
      const q = Q, n = c.pts.length, alza = (dos + uno) * 0.0016 * this.w;
      NN.set(0, 0, 1).applyQuaternion(q).applyQuaternion(this.mesh.quaternion);
      const d = NN.dot(LUZ);
      for (let k = 0; k < 2; k++) {
        if (luz) { if (k) C.lerpColors(REVES_S, REVES, sujetar(0.32 - d * 0.82)); else C.lerpColors(SOMBRA, PAPEL, sujetar(d / 0.7)); } else C.copy(k ? REVES : PAPEL);
        for (let i = 0; i < n; i++) { const o = (c.v0 + k * n + i) * 3; X.set(c.lado * c.pts[i][0], -c.pts[i][1], alza * (dos + uno === 1 ? -1 : 1)).applyQuaternion(q).toArray(this.P, o); C.toArray(this.K, o); }
      }
    }
    const g = this.mesh.geometry.attributes;
    g.position.needsUpdate = g.color.needsUpdate = true;
  }
}
/** Avión ya doblado, con su punta hacia +Y y las alas mirando a +Z. Centrado para girar bien. */
export function geometriaAvion(largo = 1): THREE.BufferGeometry {
  const p = new Pliego(null);
  p.medir(largo * 0.78, largo); p.doblar(1, 0);
  const g = p.mesh.geometry.toNonIndexed();
  g.deleteAttribute('uv'); g.translate(0, largo * 0.55, 0); g.computeVertexNormals();
  p.mesh.geometry.dispose();
  return g;
}
const BX = new THREE.Vector3(), BY = new THREE.Vector3(), BZ = new THREE.Vector3(), MB = new THREE.Matrix4();
/** Orienta un avión: la punta hacia `v` y el lomo hacia `arriba`. */
export function apuntar(q: THREE.Quaternion, v: THREE.Vector3, arriba: THREE.Vector3) {
  BY.copy(v).normalize(); BX.crossVectors(BY, arriba).normalize(); BZ.crossVectors(BX, BY);
  return q.setFromRotationMatrix(MB.makeBasis(BX, BY, BZ));
}
