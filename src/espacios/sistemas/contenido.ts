/** Textos del corte por capas: qué pasa en cada piso y qué queda anotado al final. */
export const PISOS_T = [
  { t: 'Ventas', d: 'La registras una vez, en el mostrador o en el celular.', fin: '1 venta' },
  { t: 'Stock', d: 'Sale una caja del estante y se descuenta sola.', fin: '1 caja menos' },
  { t: 'Compras', d: 'Quedan pocas: el pedido al proveedor ya está hecho.', fin: '1 pedido listo' },
  { t: 'Caja', d: 'El dinero entra con su venta al lado. Al cerrar, cuadra.', fin: 'S/ 18 más' },
];
/** Lo que uno se pregunta cuando todo vive en papeles. */
export const DUDAS = ['¿Esto ya se cobró?', '¿Quién lo anotó?', '¿Quedan o no quedan?'];
/** Pedidos que se piden solos al bajar por el ejemplo, hasta que la persona elige el suyo. */
export const PEDIDOS = [40, 60, 25];

/** Dibujo de respaldo del corte por capas, en proyección isométrica. Solo se ve sin 3D. */
const p2 = (x: number, y: number, z: number) => `${(200 + (x - z) * 46).toFixed(1)},${(y * -54 + (x + z) * 26.5).toFixed(1)}`;
const cara = (a: number[][], c: string) => `<polygon points="${a.map(([x, y, z]) => p2(x, y, z)).join(' ')}" fill="${c}"/>`;
const bloque = (x: number, y: number, z: number, w: number, h: number, f: number, c: [string, string, string]) =>
  cara([[x, y + h, z], [x + w, y + h, z], [x + w, y + h, z + f], [x, y + h, z + f]], c[0]) + cara([[x, y, z + f], [x + w, y, z + f], [x + w, y + h, z + f], [x, y + h, z + f]], c[1]) + cara([[x + w, y, z], [x + w, y, z + f], [x + w, y + h, z + f], [x + w, y + h, z]], c[2]);
const CLARO: [string, string, string] = ['#f7f5fc', '#cbbfe8', '#a68be0'], LAV: [string, string, string] = ['#bfa4fa', '#9d7ce8', '#7a5bd0'], OSC: [string, string, string] = ['#3a324c', '#2c2539', '#211c2c'];
export const CORTE = `<svg viewBox="0 0 400 640" aria-hidden="true"><g transform="translate(0 560)">${[3, 2, 1, 0].map((f) => {
  const y = (3 - f) * 2.55, m = f === 0 ? bloque(-1.2, y + 0.2, -1, 1.5, 1, 0.2, OSC) + bloque(0.7, y + 0.2, -0.9, 0.7, 0.35, 0.5, LAV) : f === 1 ? [0, 1, 2, 3].map((i) => bloque(-1.7 + i * 0.75, y + 0.2, -1, 0.55, i % 2 ? 0.55 : 1.1, 0.55, i === 3 ? LAV : CLARO)).join('') : f === 2 ? bloque(-1.5, y + 0.2, -1, 0.7, 1, 0.12, CLARO) + bloque(-0.2, y + 0.3, -0.4, 1.2, 0.6, 0.6, CLARO) + bloque(-0.62, y + 0.3, -0.4, 0.4, 0.42, 0.6, OSC) : bloque(-1.5, y + 0.2, -1, 1.5, 0.6, 0.9, OSC) + bloque(0.6, y + 0.2, -0.8, 0.45, 0.45, 0.45, LAV) + bloque(1.2, y + 0.2, -0.8, 0.45, 0.28, 0.45, CLARO);
  return bloque(-2, y, -1.5, 4, 0.2, 3, LAV) + m;
}).join('')}<polyline points="${p2(1.12, 9.2, 0.7)} ${p2(1.12, 0.2, 0.7)}" fill="none" stroke="#f7f5fc" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/></g></svg>`;
