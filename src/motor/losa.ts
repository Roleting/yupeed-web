import * as THREE from 'three';

/** Losa redondeada de dos caras sobre el plano XZ. uv recorre cada cara; aLado: 1 arriba, -1 abajo, 0 canto. */
export function losa(hx: number, alto: number, hz: number, bisel: number, esquina: number, seg = 4): THREE.BufferGeometry {
  const pts: [number, number][] = [];
  const esq: [number, number, number][] = [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]];
  for (const [sx, sz, a0] of esq)
    for (let k = 0; k <= seg; k++) {
      const a = a0 + (k / seg) * (Math.PI / 2);
      pts.push([sx * (hx - esquina) + Math.cos(a) * esquina, sz * (hz - esquina) + Math.sin(a) * esquina]);
    }
  const n = pts.length;
  const P: number[] = [], N: number[] = [], U: number[] = [], L: number[] = [], I: number[] = [];
  const normales = pts.map((_, k) => {
    const a = pts[(k + n - 1) % n], b = pts[(k + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  const perfil: [number, number, number][] = [[bisel, alto, 0.75], [bisel * 0.3, alto - bisel * 0.3, 0.5], [0, alto - bisel, 0], [0, -alto + bisel, 0], [bisel * 0.3, -alto + bisel * 0.3, -0.5], [bisel, -alto, -0.75]];
  for (const [d, y, ny] of perfil)
    pts.forEach(([x, z], k) => {
      const [nx, nz] = normales[k];
      P.push(x - nx * d, y, z - nz * d);
      const h = Math.sqrt(1 - ny * ny);
      N.push(nx * h, ny, nz * h);
      U.push((x / hx) * 0.5 + 0.5, (z / hz) * 0.5 + 0.5);
      L.push(0);
    });
  for (let a = 0; a < perfil.length - 1; a++)
    for (let k = 0; k < n; k++) {
      const q = (k + 1) % n;
      I.push(a * n + k, a * n + q, (a + 1) * n + k, a * n + q, (a + 1) * n + q, (a + 1) * n + k);
    }
  for (const lado of [1, -1]) {
    const b = P.length / 3;
    P.push(0, lado * alto, 0); N.push(0, lado, 0); U.push(0.5, 0.5); L.push(lado);
    pts.forEach(([x, z], k) => {
      const [nx, nz] = normales[k];
      const px = x - nx * bisel, pz = z - nz * bisel;
      P.push(px, lado * alto, pz); N.push(0, lado, 0); U.push((px / hx) * 0.5 + 0.5, (pz / hz) * 0.5 + 0.5); L.push(lado);
    });
    for (let k = 0; k < n; k++) {
      const u = b + 1 + k, v = b + 1 + ((k + 1) % n);
      if (lado > 0) I.push(b, v, u); else I.push(b, u, v);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('aLado', new THREE.Float32BufferAttribute(L, 1));
  g.setIndex(I);
  return g;
}
