/** Reglas de la tienda de la demo: existencias, bolsa, entrega, pago y pedidos. Sin interfaz: se prueban solas. */
export type IdProducto = 'gorra' | 'lentes' | 'mochila' | 'zapatilla' | 'taza' | 'polo';
export type Entrega = 'envio' | 'recojo';
export type Pago = 'billetera' | 'tarjeta' | 'efectivo';
export interface Opcion { id: string; uno: string; varios: string; hay: number }
export interface Producto { id: IdProducto; nombre: string; uno: string; varios: string; ultimo: 'el último' | 'la última'; precio: number; que: 'talla' | 'color'; opciones: Opcion[] }
const talla = (id: string, hay: number): Opcion => ({ id, uno: id, varios: id, hay });
const color = (id: string, uno: string, varios: string, hay: number): Opcion => ({ id, uno, varios, hay });
/** Catálogo de muestra. Precios en soles. */
export const CATALOGO: Producto[] = [
  { id: 'polo', nombre: 'Polo', uno: 'polo', varios: 'polos', ultimo: 'el último', precio: 45, que: 'talla', opciones: [talla('S', 2), talla('M', 1), talla('L', 3)] },
  { id: 'zapatilla', nombre: 'Zapatillas', uno: 'par de zapatillas', varios: 'pares de zapatillas', ultimo: 'el último', precio: 159, que: 'talla', opciones: [talla('37', 1), talla('38', 2), talla('39', 0), talla('40', 1)] },
  { id: 'gorra', nombre: 'Gorra', uno: 'gorra', varios: 'gorras', ultimo: 'la última', precio: 39, que: 'color', opciones: [color('grafito', 'negra', 'negras', 2), color('lavanda', 'lavanda', 'lavanda', 1)] },
  { id: 'lentes', nombre: 'Lentes', uno: 'par de lentes', varios: 'pares de lentes', ultimo: 'el último', precio: 55, que: 'color', opciones: [color('grafito', 'negros', 'negros', 1), color('blanco', 'blancos', 'blancos', 2)] },
  { id: 'mochila', nombre: 'Mochila', uno: 'mochila', varios: 'mochilas', ultimo: 'la última', precio: 119, que: 'color', opciones: [color('lavanda', 'lavanda', 'lavanda', 1), color('grafito', 'negra', 'negras', 1)] },
  { id: 'taza', nombre: 'Taza', uno: 'taza', varios: 'tazas', ultimo: 'la última', precio: 25, que: 'color', opciones: [color('blanco', 'blanca', 'blancas', 4), color('grafito', 'negra', 'negras', 2)] },
];
/** Reglas de esta tienda de ejemplo, a la vista de todos. */
export const ENVIO = 10, GRATIS_DESDE = 150;
export const NOMBRE_PAGO: Record<Pago, string> = { billetera: 'Billetera digital', tarjeta: 'Tarjeta', efectivo: 'Efectivo al recoger' };

export interface Linea { sku: string; n: number }
export interface Datos { nombre: string; celular: string; direccion: string }
export type Campo = 'bolsa' | 'entrega' | 'direccion' | 'pago' | 'nombre' | 'celular';
export interface Pedido { n: number; lineas: Linea[]; subtotal: number; envio: number; total: number; entrega: Entrega; pago: Pago; datos: Datos; quedan: Record<string, number> }
export interface Tienda { hay: Record<string, number>; bolsa: Linea[]; entrega: Entrega | null; pago: Pago | null; datos: Datos; pedidos: Pedido[] }
/** Lo que cambió, qué pasó en palabras y si salió bien. */
export interface Paso { t: Tienda; dice: string; bien: boolean; sku?: string; falta?: Campo; pedido?: Pedido }

export const TODOS = CATALOGO.flatMap((p) => p.opciones.map((o) => `${p.id}/${o.id}`));
export function partes(sku: string): { p: Producto; o: Opcion } {
  const [a, b] = sku.split('/'), p = CATALOGO.find((x) => x.id === a)!;
  return { p, o: p.opciones.find((x) => x.id === b)! };
}
export const soles = (n: number) => `S/ ${n}`;
/** «2 polos, talla M», «1 gorra negra». Con n en 0 omite el número. */
export function comoSeLee(sku: string, n = 0): string {
  const { p, o } = partes(sku), v = n > 1;
  return `${n ? `${n} ` : ''}${v ? p.varios : p.uno}${p.que === 'talla' ? `, talla ${o.id}` : ` ${v ? o.varios : o.uno}`}`;
}
const inicial = () => Object.fromEntries(CATALOGO.flatMap((p) => p.opciones.map((o) => [`${p.id}/${o.id}`, o.hay])));
const VACIOS: Datos = { nombre: '', celular: '', direccion: '' };
export const abrirTienda = (): Tienda => ({ hay: inicial(), bolsa: [], entrega: null, pago: null, datos: { ...VACIOS }, pedidos: [] });
export const enBolsa = (t: Tienda, sku: string) => t.bolsa.find((l) => l.sku === sku)?.n ?? 0;
/** Lo que todavía puedes sumar de una opción. */
export const libres = (t: Tienda, sku: string) => (t.hay[sku] ?? 0) - enBolsa(t, sku);
export function cuenta(t: Pick<Tienda, 'bolsa' | 'entrega'>) {
  const subtotal = t.bolsa.reduce((s, l) => s + partes(l.sku).p.precio * l.n, 0), envio = t.entrega === 'envio' && t.bolsa.length ? (subtotal >= GRATIS_DESDE ? 0 : ENVIO) : 0;
  return { subtotal, envio, total: subtotal + envio, unidades: t.bolsa.reduce((s, l) => s + l.n, 0) };
}
const poner = (t: Tienda, sku: string, n: number): Tienda => {
  const hay = t.bolsa.some((l) => l.sku === sku);
  return { ...t, bolsa: n <= 0 ? t.bolsa.filter((l) => l.sku !== sku) : hay ? t.bolsa.map((l) => (l.sku === sku ? { sku, n } : l)) : [...t.bolsa, { sku, n }] };
};
/** Otras tallas o colores del mismo producto que todavía quedan. */
export function otras(t: Tienda, sku: string): string {
  const { p, o } = partes(sku), q = p.opciones.filter((x) => x.id !== o.id && t.hay[`${p.id}/${x.id}`] > 0).map((x) => x.uno);
  return q.length ? `Queda en ${q.length > 1 ? `${q.slice(0, -1).join(', ')} y ${q.at(-1)}` : q[0]}.` : `No queda en otra ${p.que === 'talla' ? 'talla' : 'opción'}.`;
}

export function agregar(t: Tienda, sku: string): Paso {
  const n = enBolsa(t, sku), hay = t.hay[sku] ?? 0;
  if (!hay) return { t, bien: false, sku, dice: `Se acabó: ${comoSeLee(sku)}. ${otras(t, sku)}` };
  if (n >= hay) return { t, bien: false, sku, dice: hay === 1 ? `Solo quedaba 1 y ya está en tu bolsa.` : `Solo quedan ${hay} y ya están en tu bolsa.` };
  return { t: poner(t, sku, n + 1), bien: true, sku, dice: `A la bolsa: ${comoSeLee(sku, 1)}.${hay === 1 ? ' Es lo último que queda.' : ''}` };
}
export function quitar(t: Tienda, sku: string, todo = false): Paso {
  const n = enBolsa(t, sku);
  return { t: poner(t, sku, todo ? 0 : n - 1), bien: true, sku, dice: n ? `Fuera de la bolsa: ${comoSeLee(sku, todo ? n : 1)}.` : 'Eso no está en tu bolsa.' };
}
export function elegirEntrega(t: Tienda, entrega: Entrega): Paso {
  // El efectivo se entrega en el mostrador: con envío deja de valer.
  if (entrega === 'envio' && t.pago === 'efectivo') return { t: { ...t, entrega, pago: null }, bien: false, falta: 'pago', dice: 'Con envío se paga antes de que salga. Elige billetera o tarjeta.' };
  return { t: { ...t, entrega }, bien: true, dice: entrega === 'envio' ? `Con envío: ${soles(ENVIO)}, gratis desde ${soles(GRATIS_DESDE)}.` : 'Lo recogen en la tienda.' };
}
export function elegirPago(t: Tienda, pago: Pago): Paso {
  if (pago === 'efectivo' && t.entrega === 'envio') return { t, bien: false, falta: 'pago', dice: 'El efectivo se paga al recoger. Cambia a recojo o elige otra forma de pago.' };
  return { t: { ...t, pago }, bien: true, dice: `${NOMBRE_PAGO[pago]}: anotado.` };
}
export const escribir = (t: Tienda, k: keyof Datos, v: string): Tienda => ({ ...t, datos: { ...t.datos, [k]: v } });
export const celularValido = (c: string) => /^9\d{8}$/.test(c.replace(/[\s-]/g, ''));

/** Lo que falta para poder confirmar, en el orden en que se pide. */
export function faltan(t: Tienda): { campo: Campo; dice: string }[] {
  const o: { campo: Campo; dice: string }[] = [], d = t.datos;
  if (!t.bolsa.length) o.push({ campo: 'bolsa', dice: 'La bolsa está vacía. Elige algo del estante.' });
  if (!t.entrega) o.push({ campo: 'entrega', dice: 'Falta elegir envío o recojo.' });
  if (t.entrega === 'envio' && d.direccion.trim().length < 6) o.push({ campo: 'direccion', dice: 'Falta la dirección de entrega.' });
  if (!t.pago || (t.pago === 'efectivo' && t.entrega === 'envio')) o.push({ campo: 'pago', dice: 'Falta la forma de pago.' });
  if (d.nombre.trim().length < 2) o.push({ campo: 'nombre', dice: 'Falta el nombre de quien recibe.' });
  if (!celularValido(d.celular)) o.push({ campo: 'celular', dice: d.celular.trim() ? 'El celular debe tener 9 dígitos y empezar con 9.' : 'Falta un celular para avisar.' });
  return o;
}
export function confirmar(t: Tienda): Paso {
  const f = faltan(t)[0];
  if (f) return { t, bien: false, falta: f.campo, dice: f.dice };
  const hay = { ...t.hay }, c = cuenta(t);
  for (const l of t.bolsa) { if (l.n > hay[l.sku]) return { t: poner(t, l.sku, hay[l.sku]), bien: false, falta: 'bolsa', dice: `Ya no alcanza: ${comoSeLee(l.sku)}. ${otras(t, l.sku)}` }; hay[l.sku] -= l.n; }
  const d = t.datos, pedido: Pedido = {
    n: t.pedidos.length + 1, lineas: t.bolsa.map((l) => ({ ...l })), subtotal: c.subtotal, envio: c.envio, total: c.total, entrega: t.entrega!, pago: t.pago!,
    datos: { nombre: d.nombre.trim(), celular: d.celular.replace(/[\s-]/g, ''), direccion: t.entrega === 'envio' ? d.direccion.trim() : '' }, quedan: Object.fromEntries(t.bolsa.map((l) => [l.sku, hay[l.sku]])),
  };
  return { t: { hay, bolsa: [], entrega: null, pago: null, datos: { ...VACIOS }, pedidos: [...t.pedidos, pedido] }, bien: true, pedido, dice: `Salió el pedido ${numero(pedido.n)}.` };
}
/** Otra persona compra mientras decides. Si tienes lo último de algo en la bolsa, se lleva justo eso. `r` va de 0 a 1. */
export function otroCliente(t: Tienda, r: number): Paso {
  const hay = TODOS.filter((s) => t.hay[s] > 0), justo = t.bolsa.map((l) => l.sku).filter((s) => t.hay[s] === enBolsa(t, s));
  const de = justo.length ? justo : hay;
  if (!de.length) return { t, bien: false, dice: 'Entró otro cliente y no encontró nada. Repón los estantes.' };
  const sku = de[Math.min(de.length - 1, Math.floor(r * de.length))], q = t.hay[sku] - 1, mio = enBolsa(t, sku), { p } = partes(sku);
  let n: Tienda = { ...t, hay: { ...t.hay, [sku]: q } };
  if (mio > q) {
    n = poner(n, sku, q);
    return { t: n, bien: false, sku, dice: q ? `Otro cliente se llevó 1. De ${comoSeLee(sku)} solo te quedan ${q}.` : `Otro cliente se llevó ${p.ultimo} ${comoSeLee(sku)}. Salió de tu bolsa. ${otras(n, sku)}` };
  }
  return { t: n, bien: true, sku, dice: q ? `Otro cliente se llevó ${comoSeLee(sku, 1)}. ${q === 1 ? 'Queda 1' : `Quedan ${q}`}.` : `Otro cliente se llevó ${p.ultimo} ${comoSeLee(sku)}.` };
}
export const reponer = (t: Tienda): Paso => ({ t: { ...t, hay: inicial() }, bien: true, dice: 'Estantes llenos otra vez.' });
export const sinNada = (t: Tienda) => TODOS.every((s) => !t.hay[s]);
export const numero = (n: number) => String(n).padStart(3, '0');

/** Regla del gráfico: cada dato que el pedido ya trae es una pregunta que nadie tuvo que hacer. */
export interface Dato { id: string; dato: string; valor: string; pregunta: string; quien: 'cliente' | 'tienda' }
export function datosDe(p: Pedido): Dato[] {
  const o: Dato[] = p.lineas.map((l) => { const { p: q, o: x } = partes(l.sku), c = q.que === 'talla' ? `en talla ${x.id}` : `en ${l.n > 1 ? x.varios : x.uno}`; return { id: l.sku, dato: 'Producto', valor: comoSeLee(l.sku, l.n), pregunta: q.que === 'talla' ? `¿Hay ${q.id === 'zapatilla' ? 'zapatillas' : q.varios} ${c}?` : `¿Tienen ${q.id === 'lentes' ? 'lentes' : q.varios} ${x.varios}?`, quien: 'cliente' as const }; });
  o.push({ id: 'total', dato: 'Total', valor: soles(p.total), pregunta: '¿Cuánto es todo?', quien: 'cliente' });
  if (p.entrega === 'envio') o.push({ id: 'entrega', dato: 'Entrega', valor: 'Envío a domicilio', pregunta: '¿Hacen envíos?', quien: 'cliente' }, { id: 'envio', dato: 'Costo de envío', valor: p.envio ? soles(p.envio) : `Gratis desde ${soles(GRATIS_DESDE)}`, pregunta: '¿Cuánto cobran por llevarlo?', quien: 'cliente' }, { id: 'direccion', dato: 'Dirección', valor: p.datos.direccion, pregunta: '¿A qué dirección va?', quien: 'tienda' });
  else o.push({ id: 'entrega', dato: 'Entrega', valor: 'Recojo en tienda', pregunta: '¿Puedo pasar a recogerlo?', quien: 'cliente' });
  o.push({ id: 'pago', dato: 'Pago', valor: NOMBRE_PAGO[p.pago], pregunta: p.pago === 'billetera' ? '¿A qué número te pago?' : p.pago === 'tarjeta' ? '¿Aceptan tarjeta?' : '¿Puedo pagar en efectivo?', quien: 'cliente' });
  if (p.pago !== 'efectivo') o.push({ id: 'pagado', dato: 'Estado del pago', valor: 'Pagado', pregunta: '¿Me mandas la captura del pago?', quien: 'tienda' });
  o.push({ id: 'nombre', dato: 'Recibe', valor: p.datos.nombre, pregunta: '¿A nombre de quién?', quien: 'tienda' }, { id: 'celular', dato: 'Celular', valor: p.datos.celular.replace(/(\d{3})(?=\d)/g, '$1 '), pregunta: '¿Me pasas tu número?', quien: 'tienda' });
  o.push({ id: 'estado', dato: 'Estado', valor: 'Por preparar', pregunta: '¿Ya está mi pedido?', quien: 'cliente' });
  return o;
}
/** Pedido de muestra para el gráfico cuando la persona todavía no hizo ninguno. */
export const EJEMPLO: Pedido = { n: 0, lineas: [{ sku: 'polo/M', n: 1 }], subtotal: 45, envio: 10, total: 55, entrega: 'envio', pago: 'billetera', datos: { nombre: 'Rosa', celular: '900000000', direccion: 'Jr. Las Flores 120' }, quedan: { 'polo/M': 0 } };
