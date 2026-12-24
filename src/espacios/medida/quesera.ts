/** Una planta de quesos de ejemplo, en Cajamarca. Todo es ficticio: nombres, litros y temperaturas. */
export interface Entrega { nombre: string; litros: number; grados: number }
export interface Fila extends Entrega { aparte: boolean }
/** Regla de esta planta: por encima de estos grados el porongo se aparta. */
export const TOPE = 12;
export const LITROS: [number, number] = [5, 60], GRADOS: [number, number] = [4, 30];
export const PROVEEDORES: Entrega[] = [
  { nombre: 'Rosa', litros: 32, grados: 9 }, { nombre: 'Elmer', litros: 41, grados: 8 }, { nombre: 'Nelly', litros: 18, grados: 10 }, { nombre: 'Wilder', litros: 27, grados: 11 },
  { nombre: 'Yolanda', litros: 36, grados: 9 }, { nombre: 'Santos', litros: 22, grados: 19 }, { nombre: 'Flor', litros: 30, grados: 8 }, { nombre: 'Percy', litros: 45, grados: 10 },
  { nombre: 'Dina', litros: 15, grados: 9 }, { nombre: 'Eladio', litros: 38, grados: 11 }, { nombre: 'Maribel', litros: 25, grados: 10 }, { nombre: 'Segundo', litros: 52, grados: 9 },
  { nombre: 'Hilda', litros: 20, grados: 8 }, { nombre: 'Grimaldo', litros: 34, grados: 12 },
];
export const CUANTOS = PROVEEDORES.length;
const entre = (v: number, [a, b]: [number, number]) => Math.min(b, Math.max(a, Math.round(v)));
/** Del audio a la fila: los números se sujetan a lo posible y la temperatura decide. */
export function recibir(e: Entrega): Fila { const litros = entre(e.litros, LITROS), grados = entre(e.grados, GRADOS); return { nombre: e.nombre, litros, grados, aparte: grados > TOPE }; }
export const dictado = (e: Entrega) => `Soy ${e.nombre}. Hoy dejo ${e.litros} litros, a ${e.grados} grados.`;
export function resumen(filas: Fila[]) {
  const dentro = filas.filter((f) => !f.aparte);
  return { recibidos: dentro.length, litros: dentro.reduce((s, f) => s + f.litros, 0), apartados: filas.length - dentro.length };
}
/** Lo que pide un programa de ventas cualquiera y por qué aquí no calza. */
export const AJENO: { campo: string; dice(e: Entrega): string }[] = [
  { campo: 'Cliente', dice: (e) => `Pide un cliente. ${e.nombre} no te compra leche: te la vende.` },
  { campo: 'Precio de venta', dice: () => 'Pide el precio de venta. La leche recién está llegando.' },
  { campo: 'Producto', dice: () => 'Pide un producto del catálogo. La leche todavía no es queso.' },
  { campo: 'Notas', dice: (e) => `No tiene dónde poner los ${e.grados} grados. Van a «Notas» y nadie las lee.` },
];
/** Alturas (0 a 1) de las barras del audio: dependen de quién habla y de lo que dicta, así cada uno suena distinto. */
export function onda(e: Entrega, n = 22): number[] {
  let s = e.nombre.length * 97 + e.litros * 31 + e.grados * 17;
  return Array.from({ length: n }, (_, i) => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const habla = 0.35 + 0.65 * Math.abs(Math.sin((i / n) * Math.PI * (2 + (e.nombre.length % 3))));
    return Math.round((0.18 + 0.82 * ((s >> 8) % 1000) / 1000) * habla * 100) / 100;
  });
}
