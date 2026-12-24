/** El circuito del paso a paso. Es la misma costura que parte el mundo en dos: a su izquierda todo es grafito; a su derecha, blanco. */
const Z1 = -22, X1 = 18, Z2 = -40, X2 = 36;
/** Tecla del camino donde está cada estación, contada desde el inicio. */
export const ESTACIONES = [19, 37, 55, 73, 91];
/** Centro del ejemplo y de la demo, en teclas: los dos sobre la misma costura. */
export const TIENDA = { x: X2, z: -69 }, DEMO = { x: X2, z: -96 }, FILA_DEMO = -83;

/** Columna de la costura en una fila. */
export const costura = (cz: number) => (cz >= Z1 ? 0 : cz >= Z2 ? X1 : X2);
/** Lugar que ocupa una tecla en el camino, o -1. */
export function lugar(cx: number, cz: number): number {
  if (cx === 0 && cz <= 6 && cz >= Z1) return 6 - cz;
  if (cz === Z1 && cx > 0 && cx <= X1) return 28 + cx;
  if (cx === X1 && cz < Z1 && cz >= Z2) return 46 + Z1 - cz;
  if (cz === Z2 && cx > X1 && cx <= X2) return 64 + cx - X1;
  if (cx === X2 && cz < Z2 && cz > FILA_DEMO) return 82 + Z2 - cz;
  return -1;
}
/** Punto del camino, en teclas. */
export function punto(s: number, o: { x: number; z: number }) {
  if (s <= 28) { o.x = 0; o.z = 6 - s; } else if (s <= 46) { o.x = s - 28; o.z = Z1; } else if (s <= 64) { o.x = X1; o.z = Z1 - (s - 46); } else if (s <= 82) { o.x = X1 + s - 64; o.z = Z2; } else { o.x = X2; o.z = Z2 - (s - 82); }
  return o;
}
/** Rumbo en cuartos de vuelta: 0 norte, 1 este. Gira dentro de `r` teclas alrededor de cada esquina. */
export function rumbo(s: number, r = 5): number {
  const e = (c: number) => { const t = Math.min(1, Math.max(0, (s - c + r) / (2 * r))); return t * t * (3 - 2 * t); };
  return e(28) - e(46) + e(64) - e(82);
}

/** Tabla con lo que no cambia de cada tecla: se calcula una vez y el teclado solo la consulta. */
export const X0 = -34, Z0 = -118, ANCHO = 104, ALTO = 138;
export const tabla = {
  /** 1 grafito, 0 blanco. */
  lado: new Uint8Array(ANCHO * ALTO),
  /** Lugar en el camino, o -1. */
  lugar: new Int16Array(ANCHO * ALTO).fill(-1),
  /** Relieve de placa de circuito, lejos del camino y de las herramientas. */
  relieve: new Float32Array(ANCHO * ALTO),
  /** Fase de las teclas que parpadean, o -1. */
  luz: new Float32Array(ANCHO * ALTO).fill(-1),
};
export const celda = (cx: number, cz: number) => (cx < X0 || cz < Z0 || cx >= X0 + ANCHO || cz >= Z0 + ALTO ? -1 : cx - X0 + (cz - Z0) * ANCHO);
const ALTURAS = [0.16, 0.3, 0, 0.46, 0.22, 0, 0.62, 0.1, 0.36, 0, 0.26];
/** libres: rectángulos llanos (x0, x1, z0, z1) para las herramientas, la tienda y la demo. */
export function llenarTabla(libres: [number, number, number, number][]) {
  for (let cz = Z0; cz < Z0 + ALTO; cz++) for (let cx = X0; cx < X0 + ANCHO; cx++) {
    const i = celda(cx, cz), c = costura(cz), x = cx - c;
    let g = x < 0;
    // Dientes de una tecla a cada lado del cable: la costura se ve cosida.
    if (cz !== Z1 && cz !== Z2) { if (x === 1 && cz & 2) g = true; else if (x === -1 && !(cz & 2)) g = false; }
    for (const [fila, a, b] of [[Z1, 0, X1], [Z2, X1, X2]]) if (cx > a + 1 && cx < b - 1) { if (cz === fila + 1 && cx & 2) g = true; else if (cz === fila - 1 && !(cx & 2)) g = false; }
    tabla.lado[i] = g ? 1 : 0;
    tabla.lugar[i] = lugar(cx, cz);
    // Distancia al camino, por el tramo que tenga más cerca.
    let d = Math.abs(x);
    if (cx > -1 && cx < X1 + 1) d = Math.min(d, Math.abs(cz - Z1) + (cx < 0 ? -cx : 0)); if (cx > X1 - 1 && cx < X2 + 1) d = Math.min(d, Math.abs(cz - Z2));
    const cerca = libres.some(([x0, x1, z0, z1]) => cx >= x0 && cx <= x1 && cz >= z0 && cz <= z1);
    const a = cx + 400, b = cz + 400, k = (((a / 4) | 0) * 73 + ((b / 3) | 0) * 37) % 11;
    if (d > 3 && !cerca && a % 4 !== 3 && b % 3 !== 2) { tabla.relieve[i] = ALTURAS[k]; if (k === 6 || k === 3) tabla.luz[i] = ((((a / 4) | 0) * 5 + ((b / 3) | 0) * 3) % 13) / 13; }
  }
}
