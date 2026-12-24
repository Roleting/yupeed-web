/**
 * Formas de las piezas. Todas comparten la topología de zip_piezas.py
 * (6 caras de 8x8 vértices), así cualquier pieza de Zip puede tomar
 * cualquier forma de una herramienta sin fundidos ni cambios de malla.
 */
export const N = 8;
export const VERTS = 6 * N * N;

export interface Forma {
  p: Float32Array;
  n: Float32Array;
}

type V3 = [number, number, number];

/** Coordenadas enteras (0..7) de cada vértice sobre el cubo. Orden +X -X +Y -Y +Z -Z. */
const IDX: V3[] = [];
for (let f = 0; f < 6; f++)
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const M = N - 1;
      IDX.push(
        f === 0 ? [M, j, M - i]
        : f === 1 ? [0, j, i]
        : f === 2 ? [i, M, M - j]
        : f === 3 ? [i, 0, j]
        : f === 4 ? [i, j, M]
        : [M - i, j, 0],
      );
    }

export function indicesCubo(): Uint16Array {
  const out: number[] = [];
  for (let f = 0; f < 6; f++)
    for (let j = 0; j < N - 1; j++)
      for (let i = 0; i < N - 1; i++) {
        const a = f * N * N + j * N + i;
        const b = a + 1;
        const c = a + N;
        const d = c + 1;
        out.push(a, b, d, a, d, c);
      }
  return new Uint16Array(out);
}

const nueva = (): Forma => ({ p: new Float32Array(VERTS * 3), n: new Float32Array(VERTS * 3) });

const unir = (o: Forma, k: number, p: V3, n: V3) => {
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  o.p.set(p, k * 3);
  o.n[k * 3] = n[0] / l;
  o.n[k * 3 + 1] = n[1] / l;
  o.n[k * 3 + 2] = n[2] / l;
};

function lineas(h: number, r: number): number[] {
  if ((h - r) / h < 0.35) return [-1, -0.72, -0.45, -0.15, 0.15, 0.45, 0.72, 1].map((t) => t * h);
  const c = h - r;
  return [-h, -(h - r * 0.42), -c, -c / 3, c / 3, c, h - r * 0.42, h];
}

/** Caja redondeada. Con r igual a la mitad menor da cápsulas y esferas. */
export function caja(hx: number, hy: number, hz: number, r = 0.04): Forma {
  r = Math.min(r, hx, hy, hz);
  const X = lineas(hx, r);
  const Y = lineas(hy, r);
  const Z = lineas(hz, r);
  const o = nueva();
  const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  for (let k = 0; k < VERTS; k++) {
    const [i, j, l] = IDX[k];
    const p: V3 = [X[i], Y[j], Z[l]];
    const q: V3 = [cl(p[0], hx - r), cl(p[1], hy - r), cl(p[2], hz - r)];
    const d: V3 = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    const m = Math.hypot(...d) || 1;
    unir(o, k, [q[0] + (d[0] / m) * r, q[1] + (d[1] / m) * r, q[2] + (d[2] / m) * r], d);
  }
  return o;
}

/** Elipsoide. */
export function esfera(rx: number, ry = rx, rz = rx): Forma {
  const o = nueva();
  const w = (i: number) => Math.tan((((i / (N - 1)) * 2 - 1) * Math.PI) / 4);
  for (let k = 0; k < VERTS; k++) {
    const [i, j, l] = IDX[k];
    const d: V3 = [w(i), w(j), w(l)];
    const m = Math.hypot(...d);
    const u: V3 = [d[0] / m, d[1] / m, d[2] / m];
    unir(o, k, [u[0] * rx, u[1] * ry, u[2] * rz], [u[0] / rx, u[1] / ry, u[2] / rz]);
  }
  return o;
}

/** Cuadrado a disco conservando ángulos. Devuelve radio 0..1 y ángulo. */
function disco(i: number, j: number): [number, number] {
  const a = (i / (N - 1)) * 2 - 1;
  const b = (j / (N - 1)) * 2 - 1;
  if (Math.abs(a) < 1e-9 && Math.abs(b) < 1e-9) return [0, 0];
  if (Math.abs(a) >= Math.abs(b)) return [Math.abs(a), ((b / a) * Math.PI) / 4 + (a > 0 ? 0 : Math.PI)];
  return [Math.abs(b), Math.PI / 2 - ((a / b) * Math.PI) / 4 + (b > 0 ? 0 : Math.PI)];
}

/** Cilindro o cono truncado sobre Z con cantos suaves. r2 es el radio en +Z. */
export function cilindro(r1: number, hz: number, bisel = 0.02, r2 = r1): Forma {
  const o = nueva();
  const q = Math.SQRT1_2;
  const pend = (r1 - r2) / (2 * hz);
  for (let k = 0; k < VERTS; k++) {
    const [i, j, l] = IDX[k];
    const cara = Math.floor(k / (N * N));
    const [s, a] = disco(i, j);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    if (cara >= 4) {
      const sg = cara === 4 ? 1 : -1;
      const R = sg > 0 ? r2 : r1;
      const b = Math.min(bisel, R * 0.9, hz * 0.9);
      const borde = s > 0.99;
      const casi = s > 0.7;
      const rad = borde ? R - b + b * q : casi ? R - b : (s / 0.7144) * (R - b);
      const z = sg * (borde ? hz - b + b * q : hz);
      unir(o, k, [ca * rad, sa * rad, z], borde ? [ca * q, sa * q, sg * q] : [0, 0, sg]);
    } else {
      const t = l / (N - 1);
      const fin = l === 0 ? -1 : l === N - 1 ? 1 : 0;
      const b1 = Math.min(bisel, r1 * 0.9, hz * 0.9);
      const b2 = Math.min(bisel, r2 * 0.9, hz * 0.9);
      if (fin) {
        const R = fin > 0 ? r2 : r1;
        const b = fin > 0 ? b2 : b1;
        unir(o, k, [ca * (R - b + b * q), sa * (R - b + b * q), fin * (hz - b + b * q)], [ca * q, sa * q, fin * q]);
      } else {
        const tz = (l - 1) / (N - 3);
        const z = -(hz - b1) + tz * (2 * hz - b1 - b2);
        const R = r1 + (r2 - r1) * ((z + hz) / (2 * hz));
        unir(o, k, [ca * R, sa * R, z], [ca, sa, pend]);
      }
      void t;
    }
  }
  return o;
}

/** Tramo de aro en el plano XY. a0 y a1 en radianes, sección rx (radial) por rz. */
export function arco(R: number, rr: number, a0: number, a1: number, rz = rr): Forma {
  const o = nueva();
  for (let k = 0; k < VERTS; k++) {
    const [i, j, l] = IDX[k];
    const cara = Math.floor(k / (N * N));
    const t = i / (N - 1);
    const a = a0 + (a1 - a0) * t;
    const [s, b] = disco(j, l);
    const e: V3 = [Math.cos(a), Math.sin(a), 0];
    const cr = Math.cos(b) * s * rr;
    const cz = Math.sin(b) * s * rz;
    const p: V3 = [e[0] * (R + cr), e[1] * (R + cr), cz];
    if (cara < 2) {
      const sg = (cara === 0 ? 1 : -1) * Math.sign(a1 - a0);
      unir(o, k, p, [-e[1] * sg, e[0] * sg, 0]);
    } else unir(o, k, p, [(e[0] * Math.cos(b)) / rr, (e[1] * Math.cos(b)) / rr, Math.sin(b) / rz]);
  }
  // La sección recorre la rejilla en sentido opuesto cuando el arco crece: se corrige con la orientación.
  if (a1 > a0) voltear(o);
  return o;
}

/** Corrige orientación si las caras quedaron invertidas respecto de sus normales. */
function voltear(o: Forma) {
  const p = o.p;
  for (let f = 0; f < 6; f++) {
    const a = (f * N * N + 3 * N + 3) * 3;
    const b = a + 3;
    const c = a + N * 3;
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const d = n[0] * o.n[a] + n[1] * o.n[a + 1] + n[2] * o.n[a + 2];
    if (d < 0) {
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N / 2; i++) {
          const x = (f * N * N + j * N + i) * 3;
          const y = (f * N * N + j * N + (N - 1 - i)) * 3;
          for (let q = 0; q < 3; q++) {
            [o.p[x + q], o.p[y + q]] = [o.p[y + q], o.p[x + q]];
            [o.n[x + q], o.n[y + q]] = [o.n[y + q], o.n[x + q]];
          }
        }
    }
  }
}

/** Aplica una deformación suave y recalcula normales con diferencias finitas. */
export function deformar(f: Forma, d: (x: number, y: number, z: number) => V3): Forma {
  const o = nueva();
  const e = 1e-3;
  for (let k = 0; k < VERTS; k++) {
    const p: V3 = [f.p[k * 3], f.p[k * 3 + 1], f.p[k * 3 + 2]];
    const n: V3 = [f.n[k * 3], f.n[k * 3 + 1], f.n[k * 3 + 2]];
    const a: V3 = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    const t1: V3 = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
    const m = Math.hypot(...t1);
    t1[0] /= m; t1[1] /= m; t1[2] /= m;
    const t2: V3 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];
    const q = d(...p);
    const q1 = d(p[0] + t1[0] * e, p[1] + t1[1] * e, p[2] + t1[2] * e);
    const q2 = d(p[0] + t2[0] * e, p[1] + t2[1] * e, p[2] + t2[2] * e);
    const u: V3 = [q1[0] - q[0], q1[1] - q[1], q1[2] - q[2]];
    const v: V3 = [q2[0] - q[0], q2[1] - q[1], q2[2] - q[2]];
    unir(o, k, q, [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  }
  return o;
}

/** Tecla: caja con la cara +Z más pequeña. */
export function tecla(hx: number, hy: number, hz: number, r = 0.05, cierre = 0.78): Forma {
  return deformar(caja(hx, hy, hz, r), (x, y, z) => {
    const s = 1 + (cierre - 1) * ((z + hz) / (2 * hz));
    return [x * s, y * s, z];
  });
}

/** Medidas del prisma que envuelve la forma (medias extensiones). */
export function medio(f: Forma): V3 {
  const m: V3 = [0, 0, 0];
  for (let k = 0; k < VERTS; k++) for (let q = 0; q < 3; q++) m[q] = Math.max(m[q], Math.abs(f.p[k * 3 + q]));
  return m;
}
