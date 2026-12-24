/** Reglas del espacio Sistemas. Sin interfaz: se prueban solas. */
export type Id = 'cafe' | 'arroz' | 'aceite' | 'leche';
export interface Producto {
  id: Id; nombre: string; uno: string; varios: string; precio: number;
  /** Debajo de este número se pide solo. */
  minimo: number;
  /** Cuánto trae cada compra y cuántos días tarda el proveedor. */
  lote: number; demora: number;
  /** Con cuánto empieza la semana de muestra. */
  inicio: number;
}
/** Negocio de ejemplo. Los cuatro productos son los mismos en todo el espacio. */
export const PRODUCTOS: Producto[] = [
  { id: 'cafe', nombre: 'Café', uno: 'bolsa de café', varios: 'bolsas de café', precio: 18, minimo: 5, lote: 12, demora: 2, inicio: 14 },
  { id: 'arroz', nombre: 'Arroz', uno: 'saco de arroz', varios: 'sacos de arroz', precio: 24, minimo: 4, lote: 10, demora: 3, inicio: 11 },
  { id: 'aceite', nombre: 'Aceite', uno: 'botella de aceite', varios: 'botellas de aceite', precio: 9, minimo: 6, lote: 12, demora: 1, inicio: 16 },
  { id: 'leche', nombre: 'Leche', uno: 'lata de leche', varios: 'latas de leche', precio: 4, minimo: 6, lote: 12, demora: 1, inicio: 15 },
];
export const producto = (id: Id) => PRODUCTOS.find((p) => p.id === id)!;
export const cuantos = (id: Id, n: number) => `${n} ${n === 1 ? producto(id).uno : producto(id).varios}`;
export const soles = (n: number) => `S/ ${n.toLocaleString('es-PE')}`;
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
/** Los días se cuentan desde 1, que fue lunes. */
export const nombreDia = (n: number) => DIAS[(n - 1) % 7];
export const cortoDia = (n: number) => mayus(nombreDia(n).slice(0, 3));
export const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/* ---------------------------------------------------------- 1. La semana de la entrada */
/** [producto][día]: lo que queda al cerrar cada día. */
export type Semana = number[][];
export const TOPE = 12;
export const SEMANA: Semana = [[12, 11, 9, 8, 6, 5, 3], [10, 8, 7, 5, 9, 8, 6], [8, 7, 5, 4, 2, 8, 7], [6, 4, 3, 7, 6, 4, 3]];
/** Vender una unidad un día también la quita de todos los días que siguen. `cero`: primer día que se queda sin nada. */
export function venderDia(s: Semana, p: number, d: number): { semana: Semana; ok: boolean; cero: number | null } {
  const antes = s[p].findIndex((v, i) => i >= d && v === 0);
  if (antes >= 0) return { semana: s, ok: false, cero: antes };
  const semana = s.map((f, i) => (i === p ? f.map((v, j) => (j >= d ? v - 1 : v)) : f)), c = semana[p].findIndex((v, i) => i >= d && v === 0);
  return { semana, ok: true, cero: c < 0 ? null : c };
}
/** La compra llega el día que faltaba y alcanza también para los que siguen. */
export function reponerDia(s: Semana, p: number, d: number): { semana: Semana; llegan: number } {
  const llegan = Math.max(1, 10 - Math.max(...s[p].slice(d)));
  return { semana: s.map((f, i) => (i === p ? f.map((v, j) => (j >= d ? v + llegan : v)) : f)), llegan };
}

/* ------------------------------------------------------------- 2. El pedido grande */
/** Distribuidora de ejemplo: cajas que hay, mínimo, y proveedor que vende de diez en diez y llega el jueves. */
export const ALMACEN = { hay: 46, minimo: 12, deA: 10, llega: 'el jueves' };
export const PEDIDO = { min: 5, max: 80, inicial: 40 };
export type Veredicto = 'alcanza' | 'justo' | 'no';
export interface Respuesta {
  tipo: Veredicto;
  /** Cajas que salen mañana, las que faltan, las que quedan en el almacén y las que hay que comprar. */
  manana: number; resto: number; quedan: number; pide: number;
}
export function responder(n: number, a = ALMACEN): Respuesta {
  const manana = Math.min(n, a.hay), resto = n - manana, quedan = a.hay - manana;
  const tipo: Veredicto = resto > 0 ? 'no' : quedan < a.minimo ? 'justo' : 'alcanza';
  return { tipo, manana, resto, quedan, pide: tipo === 'alcanza' ? 0 : Math.ceil((resto + a.minimo - quedan) / a.deA) * a.deA };
}
const cajas = (n: number) => `${n} ${n === 1 ? 'caja' : 'cajas'}`;
/** Lo que el sistema contesta: una respuesta corta y su porqué. */
export function contestar(n: number, a = ALMACEN): { corta: string; larga: string } {
  const r = responder(n, a);
  if (r.tipo === 'alcanza') return { corta: 'Sí, alcanza.', larga: `Salen ${r.manana} mañana y te quedan ${r.quedan}, ${r.quedan === a.minimo ? 'justo tu mínimo' : `más que tu mínimo de ${a.minimo}`}.` };
  if (r.tipo === 'justo') return { corta: 'Alcanza justo.', larga: `${r.quedan === 0 ? 'No te queda ninguna' : r.quedan === 1 ? 'Te queda 1' : `Te quedan ${r.quedan}`} y tu mínimo es ${a.minimo}. Hay que reponer: pide ${r.pide} y llegan ${a.llega}.` };
  return { corta: 'No alcanza, pero hay salida.', larga: `Ofrece ${cajas(r.manana)} mañana y ${r.resto === 1 ? 'la que falta' : `las otras ${r.resto}`} ${a.llega}, cuando ${r.pide === 1 ? 'llegue' : 'lleguen'} las ${r.pide} que hay que pedir.` };
}

/* ------------------------------------------------------------------- 3. La demo */
export interface Venta { n: number; dia: number; id: Id; cant: number; total: number }
export interface Compra { n: number; id: Id; cant: number; pedida: number; llega: number; recibida: boolean }
export interface Hecho { dia: number; id: Id; tipo: 'venta' | 'compra'; cant: number; queda: number }
export interface Demo {
  dia: number;
  /** Primer día que maneja la persona. Los anteriores son de muestra. */
  tuyo: number;
  stock: Record<Id, number>;
  ventas: Venta[]; compras: Compra[]; hechos: Hecho[];
  /** Cómo estaba todo antes de la última venta de hoy: anular es volver ahí, sin cuentas a mano. */
  antes: Demo | null;
}
export type Motivo = 'agotado' | 'falta' | 'cantidad' | 'nada-que-anular';
export interface Cambio {
  tipo: 'venta' | 'anula' | 'dia' | 'no';
  motivo?: Motivo;
  id?: Id; cant?: number;
  /** Compra que nació con esta venta, la que se canceló al anular, o las que llegaron hoy. */
  compra?: Compra; llegan?: Compra[];
  /** Cuánto se podría vender ahora. */
  puede?: number;
  texto: string;
}
export type Paso = { demo: Demo; cambio: Cambio };

export const enCamino = (d: Demo, id: Id) => d.compras.find((c) => c.id === id && !c.recibida);
export const ventasDe = (d: Demo, dia: number) => d.ventas.filter((v) => v.dia === dia);
/** La caja de un día es la suma de sus ventas, nada más: por eso siempre cuadra. */
export const cajaDe = (d: Demo, dia: number) => ventasDe(d, dia).reduce((s, v) => s + v.total, 0);

export function vender(d: Demo, id: Id, cant: number): Paso {
  const p = producto(id), hay = d.stock[id], viene = enCamino(d, id), llega = viene ? `Llegan ${viene.cant} el ${nombreDia(viene.llega)}.` : '';
  if (!Number.isInteger(cant) || cant < 1) return { demo: d, cambio: { tipo: 'no', motivo: 'cantidad', id, puede: hay, texto: 'Dime cuántas unidades salen.' } };
  if (hay === 0) return { demo: d, cambio: { tipo: 'no', motivo: 'agotado', id, cant, puede: 0, texto: `No queda ${p.nombre.toLowerCase()}. ${llega}`.trim() } };
  if (cant > hay) return { demo: d, cambio: { tipo: 'no', motivo: 'falta', id, cant, puede: hay, texto: `No puedo vender ${cant}: ${hay === 1 ? 'queda' : 'quedan'} ${cuantos(id, hay)}. ${llega}`.trim() } };
  const queda = hay - cant, compra: Compra | undefined = queda < p.minimo && !viene ? { n: d.compras.length + 1, id, cant: p.lote, pedida: d.dia, llega: d.dia + p.demora, recibida: false } : undefined;
  const demo: Demo = {
    ...d, antes: d, stock: { ...d.stock, [id]: queda },
    ventas: [...d.ventas, { n: d.ventas.length + 1, dia: d.dia, id, cant, total: cant * p.precio }],
    hechos: [...d.hechos, { dia: d.dia, id, tipo: 'venta', cant, queda }],
    compras: compra ? [...d.compras, compra] : d.compras,
  };
  const quedan = queda === 0 ? 'No queda nada' : queda === 1 ? 'Queda 1' : `Quedan ${queda}`;
  const aviso = compra ? `${quedan}${queda ? `, menos que el mínimo de ${p.minimo}` : ''}: ya pedí ${p.lote} y llegan el ${nombreDia(compra.llega)}.`
    : queda < p.minimo ? `${quedan}. No pido otra vez: ${viene!.cant} ya vienen y llegan el ${nombreDia(viene!.llega)}.` : `${quedan}.`;
  return { demo, cambio: { tipo: 'venta', id, cant, compra, texto: `Vendiste ${cuantos(id, cant)}. ${aviso}` } };
}
export function anular(d: Demo): Paso {
  const v = d.ventas.at(-1);
  if (!d.antes || !v) return { demo: d, cambio: { tipo: 'no', motivo: 'nada-que-anular', texto: d.dia > d.tuyo ? `Hoy no hay ventas que anular. La caja del ${nombreDia(d.dia - 1)} ya cerró.` : 'Hoy todavía no hay ventas que anular.' } };
  const compra = d.compras.length > d.antes.compras.length ? d.compras.at(-1) : undefined;
  return { demo: d.antes, cambio: { tipo: 'anula', id: v.id, cant: v.cant, compra, texto: `Anulé la venta de ${cuantos(v.id, v.cant)}: ${v.cant === 1 ? 'volvió' : 'volvieron'} al stock y salieron ${soles(v.total)} de la caja.${compra ? ' El pedido que nació de esa venta también se canceló.' : ''}` } };
}
export function pasarDia(d: Demo): Paso {
  const dia = d.dia + 1, llegan = d.compras.filter((c) => !c.recibida && c.llega <= dia), stock = { ...d.stock }, hechos = [...d.hechos];
  for (const c of llegan) { stock[c.id] += c.cant; hechos.push({ dia, id: c.id, tipo: 'compra', cant: c.cant, queda: stock[c.id] }); }
  const n = ventasDe(d, d.dia).length, cierre = n ? `El ${nombreDia(d.dia)} cerró con ${soles(cajaDe(d, d.dia))} en ${n === 1 ? '1 venta' : `${n} ventas`}.` : `El ${nombreDia(d.dia)} cerró sin ventas.`;
  const trae = llegan.length ? ` Hoy ${llegan.length === 1 && llegan[0].cant === 1 ? 'llegó' : 'llegaron'} ${listar(llegan.map((c) => cuantos(c.id, c.cant)))}.` : '';
  return { demo: { ...d, dia, stock, hechos, compras: d.compras.map((c) => (llegan.includes(c) ? { ...c, recibida: true } : c)), antes: null }, cambio: { tipo: 'dia', llegan, texto: cierre + trae } };
}
const listar = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`);

/** Lunes, martes y miércoles de muestra, hechos con las mismas reglas. Desde el jueves manda la persona. */
export function crearDemo(): Demo {
  let d: Demo = { dia: 1, tuyo: 4, stock: Object.fromEntries(PRODUCTOS.map((p) => [p.id, p.inicio])) as Record<Id, number>, ventas: [], compras: [], hechos: [], antes: null };
  const dias: [Id, number][][] = [[['cafe', 3], ['leche', 5], ['arroz', 2]], [['aceite', 5], ['cafe', 2], ['leche', 3]], [['leche', 3], ['arroz', 3], ['aceite', 3]]];
  for (const v of dias) { for (const [id, n] of v) d = vender(d, id, n).demo; d = pasarDia(d).demo; }
  return d;
}

/** Un producto en un día: con cuánto abrió, qué pasó y con cuánto cerró. */
export interface Jornada { dia: number; abre: number; llega: number; vende: number; cierra: number; niveles: number[]; pidio: Compra | null }
export function jornadas(d: Demo, id: Id): Jornada[] {
  const o: Jornada[] = [];
  let nivel = producto(id).inicio;
  for (let dia = 1; dia <= d.dia; dia++) {
    const j: Jornada = { dia, abre: nivel, llega: 0, vende: 0, cierra: nivel, niveles: [], pidio: d.compras.find((c) => c.id === id && c.pedida === dia) ?? null };
    for (const h of d.hechos) if (h.dia === dia && h.id === id) { if (h.tipo === 'venta') j.vende += h.cant; else j.llega += h.cant; nivel = h.queda; j.niveles.push(nivel); }
    j.cierra = nivel;
    o.push(j);
  }
  return o;
}
/** La lectura de un día en una frase. */
export function leerDia(d: Demo, id: Id, dia: number): string {
  const j = jornadas(d, id)[dia - 1], p = producto(id), hoy = dia === d.dia;
  if (!j) return '';
  const t = [`abrió con ${j.abre}`];
  if (j.llega) t.push(`llegaron ${j.llega}`);
  t.push(j.vende === 0 ? 'no se vendió nada' : j.vende === 1 ? 'se vendió 1' : `se vendieron ${j.vende}`);
  t.push(`${hoy ? 'va' : 'cerró'} con ${j.cierra}`);
  const pide = j.pidio ? ` Bajó de su mínimo de ${p.minimo} y se pidieron ${j.pidio.cant} para el ${nombreDia(j.pidio.llega)}.` : j.cierra < p.minimo ? ' Sigue debajo del mínimo, con la compra en camino.' : '';
  return `${p.nombre}: ${listar(t)}.${pide}`;
}
/** Resumen corto para adjuntar a la cotización. */
export function resumir(d: Demo): string {
  const mias = d.ventas.filter((v) => v.dia >= d.tuyo), n = mias.length;
  if (!n) return 'Vi la demo de ventas, stock, compras y caja.';
  const dias = d.dia - d.tuyo + 1, pide = d.compras.filter((c) => c.pedida >= d.tuyo).length;
  return `En la demo registré ${n === 1 ? '1 venta' : `${n} ventas`} en ${dias === 1 ? '1 día' : `${dias} días`} por ${soles(mias.reduce((s, v) => s + v.total, 0))}${pide ? ` y el sistema pidió ${pide === 1 ? '1 compra' : `${pide} compras`}` : ''}.`;
}
