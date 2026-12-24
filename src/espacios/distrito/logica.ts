/** El distrito en teclas: manzanas de 5 x 5 cada 8 teclas y calles en medio. Sin interfaz: se prueba solo. */
export const MANZANA = 8, MEDIA = 2.5, BORDE = 12, CUERPO = 0.72;
export type Celda = [number, number];
const LADO = BORDE * 2 + 1;

/** Medio ancho de lo que no se pisa en cada manzana: la plaza deja pasar alrededor del rayo. */
const macizo = (gx: number, gz: number) => (gx === 0 && gz === 0 ? 1.4 : MEDIA);
/** ¿Zip cabe en ese punto? Coordenadas en teclas. */
export function libre(x: number, z: number): boolean {
  if (Math.abs(x) > BORDE + 0.45 || Math.abs(z) > BORDE + 0.45) return false;
  const gx = Math.round(x / MANZANA), gz = Math.round(z / MANZANA);
  if (Math.abs(gx) > 1 || Math.abs(gz) > 1) return true;
  const r = macizo(gx, gz) + CUERPO;
  return Math.abs(x - gx * MANZANA) >= r || Math.abs(z - gz * MANZANA) >= r;
}
/** Avanza sin atravesar nada: si choca de frente, se desliza por el borde. */
export function mover(x: number, z: number, dx: number, dz: number): Celda {
  if (libre(x + dx, z + dz)) return [x + dx, z + dz];
  if (dx && libre(x + dx, z)) return [x + dx, z];
  if (dz && libre(x, z + dz)) return [x, z + dz];
  return [x, z];
}
/** Punto de la calle frente a la puerta de una manzana. */
export const puerta = (gx: number, gz: number): Celda => [gx * MANZANA, gz * MANZANA + 4];
const calle = (x: number, z: number) => Math.abs(x) <= BORDE && Math.abs(z) <= BORDE && libre(x, z);
const id = (x: number, z: number) => (z + BORDE) * LADO + x + BORDE;

/** Celda de calle más cercana a un punto. */
export function cercana(x: number, z: number): Celda {
  let m: Celda = [4, 4], d0 = Infinity;
  for (let b = -BORDE; b <= BORDE; b++) for (let a = -BORDE; a <= BORDE; a++) {
    if (!calle(a, b)) continue;
    const d = Math.hypot(a - x, b - z);
    if (d < d0) { d0 = d; m = [a, b]; }
  }
  return m;
}
/** Pasos por la calle hasta la meta más cercana, para cada celda. -1: no se llega. */
export function distancias(metas: Celda[]): Int16Array {
  const D = new Int16Array(LADO * LADO).fill(-1), cola: Celda[] = [];
  for (const [x, z] of metas) if (calle(x, z)) { D[id(x, z)] = 0; cola.push([x, z]); }
  for (let i = 0; i < cola.length; i++) {
    const [x, z] = cola[i], d = D[id(x, z)];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (calle(x + a, z + b) && D[id(x + a, z + b)] < 0) { D[id(x + a, z + b)] = d + 1; cola.push([x + a, z + b]); }
  }
  return D;
}
export const enMapa = (D: Int16Array, x: number, z: number) => (Math.abs(x) <= BORDE && Math.abs(z) <= BORDE ? D[id(x, z)] : -1);
/** Camino por las calles, solo con las esquinas donde dobla. */
export function ruta(desde: Celda, hasta: Celda): Celda[] {
  const a = cercana(...desde), b = cercana(...hasta), D = distancias([b]), r: Celda[] = [a];
  let [x, z] = a, dir = '';
  for (let k = 0; k < 400 && (x !== b[0] || z !== b[1]); k++) {
    const d = enMapa(D, x, z), v = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Celda[]).filter(([p, q]) => { const e = enMapa(D, x + p, z + q); return e >= 0 && e < d; });
    // Prefiere seguir derecho: menos esquinas.
    const [p, q] = v.find((w) => w.join() === dir) ?? v[0];
    if (`${p},${q}` === dir) r.pop();
    dir = `${p},${q}`; x += p; z += q; r.push([x, z]);
  }
  return r;
}
