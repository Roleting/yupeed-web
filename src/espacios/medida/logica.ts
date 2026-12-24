/** Reglas de la demo: tres capas del cubo, cuatro caras cada una, 64 reglas. Sin interfaz: se prueba sola. */
export type Evento = 'pedido' | 'deuda' | 'stock' | 'cierre';
export type Condicion = 'todos' | 'conocido' | 'monto' | 'noche';
export type Accion = 'avisame' | 'cliente' | 'anota' | 'proveedor';
/** Cara elegida en cada capa: Cuando, Si, Entonces. */
export type Regla = [number, number, number];
export interface Cara<T> { id: T; texto: string; frase: string }

/** Desde esta hora un celular que suena molesta, y a esta otra cierra la ferretería de ejemplo. */
export const NOCHE = 21, CIERRA = 20, MONTO = 500;
export const CUANDO: Cara<Evento>[] = [
  { id: 'pedido', texto: 'llega un pedido', frase: 'llega un pedido' },
  { id: 'deuda', texto: 'un cliente se atrasa en pagar', frase: 'un cliente se atrasa en pagar' },
  { id: 'stock', texto: 'queda poco de un producto', frase: 'queda poco de un producto' },
  { id: 'cierre', texto: 'termina el día', frase: 'termina el día' },
];
export const SI: Cara<Condicion>[] = [
  { id: 'todos', texto: 'es cualquiera', frase: 'sea cual sea' },
  { id: 'conocido', texto: 'el cliente es de siempre', frase: 'si el cliente es de siempre' },
  { id: 'monto', texto: `pasa de S/ ${MONTO}`, frase: `si pasa de S/ ${MONTO}` },
  { id: 'noche', texto: 'ya son más de las 9 p. m.', frase: 'si ya son más de las 9 p. m.' },
];
export const ENTONCES: Cara<Accion>[] = [
  { id: 'avisame', texto: 'avísame al celular', frase: 'avísame al celular' },
  { id: 'cliente', texto: 'escríbele al cliente', frase: 'escríbele al cliente' },
  { id: 'anota', texto: 'anótalo para mañana', frase: 'anótalo para mañana' },
  { id: 'proveedor', texto: 'pídele más al proveedor', frase: 'pídele más al proveedor' },
];
export const CAPAS = [{ nombre: 'Cuando', caras: CUANDO }, { nombre: 'Si', caras: SI }, { nombre: 'Entonces', caras: ENTONCES }] as const;
export const TOTAL = CUANDO.length * SI.length * ENTONCES.length;
export const INICIAL: Regla = [0, 0, 0];

const partes = (r: Regla) => ({ e: CUANDO[r[0]].id, s: SI[r[1]].id, a: ENTONCES[r[2]].id });
/** La regla en una sola frase. */
export function frase(r: Regla): string {
  const si = r[1] === 0 && CUANDO[r[0]].id === 'deuda' ? 'sea quien sea' : SI[r[1]].frase;
  return `Cuando ${CUANDO[r[0]].frase}, ${si}, ${ENTONCES[r[2]].frase}.`;
}
export const clave = (r: Regla) => r.join('');

/* -------------------------------------------------------------- Casos */
export interface Caso { que: string; hora: number; reloj: string; nombre?: string; deSiempre?: boolean; monto?: number; producto?: string; cuerpo: string }
/** Una ferretería de ejemplo: tres situaciones por cada evento. */
export const CASOS: Record<Evento, [Caso, Caso, Caso]> = {
  pedido: [
    { que: 'Rosa pide por S/ 620', cuerpo: 'Clienta de siempre', nombre: 'Rosa', deSiempre: true, monto: 620, hora: 11, reloj: '11 a. m.' },
    { que: 'Alguien nuevo pide por S/ 45', cuerpo: 'Es su primera compra', nombre: 'El cliente nuevo', deSiempre: false, monto: 45, hora: 23.67, reloj: '11:40 p. m.' },
    { que: 'Don Julio pide por S/ 90', cuerpo: 'Cliente de siempre', nombre: 'Don Julio', deSiempre: true, monto: 90, hora: 16, reloj: '4 p. m.' },
  ],
  deuda: [
    { que: 'Carla debe S/ 80', cuerpo: 'Clienta de siempre', nombre: 'Carla', deSiempre: true, monto: 80, hora: 9, reloj: '9 a. m.' },
    { que: 'Un cliente nuevo debe S/ 120', cuerpo: 'Es su primera compra', nombre: 'El cliente nuevo', deSiempre: false, monto: 120, hora: 23.97, reloj: '11:58 p. m.' },
    { que: 'Luis debe S/ 540', cuerpo: 'Cliente de siempre', nombre: 'Luis', deSiempre: true, monto: 540, hora: 17, reloj: '5 p. m.' },
  ],
  stock: [
    { que: 'Quedan 3 bolsas de cemento', cuerpo: 'Se venden todos los días', producto: 'cemento', hora: 10, reloj: '10 a. m.' },
    { que: 'Queda 1 brocha', cuerpo: 'Se vende de vez en cuando', producto: 'brochas', hora: 21.5, reloj: '9:30 p. m.' },
    { que: 'Quedan 5 focos', cuerpo: 'Se venden seguido', producto: 'focos', hora: 14, reloj: '2 p. m.' },
  ],
  cierre: [
    { que: 'Martes: vendiste S/ 310', cuerpo: 'Un día normal', monto: 310, hora: CIERRA, reloj: '8 p. m.' },
    { que: 'Sábado: vendiste S/ 2150', cuerpo: 'Un gran día', monto: 2150, hora: CIERRA, reloj: '8 p. m.' },
    { que: 'Domingo: vendiste S/ 0', cuerpo: 'No entró nadie', monto: 0, hora: CIERRA, reloj: '8 p. m.' },
  ],
};
export const casosDe = (r: Regla) => CASOS[CUANDO[r[0]].id];

export type Fin = 'bien' | 'molesta' | 'atasca' | 'frena';
/** capas: cuántas del cubo pasó (1 a 3). Con 'frena' se queda en «Si»; con 'atasca', en «Entonces». */
export interface Salida { fin: Fin; capas: 1 | 2 | 3; texto: string }

function condicion(s: Condicion, c: Caso): string | null {
  if (s === 'conocido') return c.deSiempre === undefined ? (c.producto ? 'Un producto no es cliente de nadie.' : 'El día no es cliente de nadie.') : c.deSiempre ? null : 'Es su primera compra: todavía no es de siempre.';
  if (s === 'monto') return c.monto === undefined ? 'El stock se cuenta en unidades, no en soles.' : c.monto > MONTO ? null : `Son S/ ${c.monto}: no llega a S/ ${MONTO}.`;
  if (s === 'noche') return c.hora > NOCHE ? null : `Son las ${c.reloj}: todavía no es tan tarde.`;
  return null;
}
function accion(e: Evento, a: Accion, c: Caso): [Fin, string] {
  const tarde = c.hora > NOCHE;
  if (a === 'anota') return ['bien', e === 'pedido' ? `El pedido de ${c.deSiempre ? c.nombre : 'alguien nuevo'} queda en tu lista de mañana.` : e === 'deuda' ? `${c.nombre} queda en tu lista de cobros de mañana.` : e === 'stock' ? `Mañana compras ${c.producto} y listo.` : `Queda escrito: S/ ${c.monto}.`];
  if (a === 'avisame') {
    if (tarde) return ['molesta', `Tu celular suena a las ${c.reloj}${e === 'stock' ? ' por una brocha.' : '.'}`];
    return ['bien', e === 'pedido' ? `Te enteras a las ${c.reloj} y lo atiendes.` : e === 'deuda' ? `Te enteras de que ${c.nombre} debe S/ ${c.monto}.` : e === 'stock' ? `Te enteras antes de quedarte sin ${c.producto}.` : c.monto ? `Te llega el total: S/ ${c.monto}.` : 'Te llega el total: S/ 0. Duele, pero sirve.'];
  }
  if (a === 'cliente') {
    if (e === 'stock') return ['atasca', `¿Escribirle a quién? ${c.producto === 'cemento' ? 'Una bolsa de cemento' : c.producto === 'focos' ? 'Un foco' : 'Una brocha'} no tiene celular.`];
    if (e === 'cierre') return ['atasca', c.monto ? '¿A cuál? Hoy pasaron varios.' : '¿A cuál? Hoy no vino ninguno.'];
    if (e === 'deuda') return tarde ? ['molesta', `Le cobras a las ${c.reloj}. No es la mejor hora.`] : ['bien', `${c.nombre} recibe un recordatorio a las ${c.reloj}.`];
    return ['bien', tarde ? 'Acaba de pedir, así que está despierto: recibe su confirmación.' : `${c.nombre} recibe su confirmación.`];
  }
  if (e === 'deuda') return ['atasca', `${c.nombre} te debe S/ ${c.monto} y la regla sale a gastar.`];
  if (e === 'stock') return ['bien', tarde ? `El pedido de ${c.producto} sale ahora y tu proveedor lo ve temprano.` : `Sale un pedido de ${c.producto} a tu proveedor.`];
  if ((c.monto ?? 0) > MONTO) return ['bien', e === 'pedido' ? 'Se llevó bastante: repones antes de quedarte sin nada.' : 'Se vendió mucho: toca reponer.'];
  return ['molesta', e === 'pedido' ? `Compras mercadería por un pedido de S/ ${c.monto}.` : c.monto ? 'Compras por costumbre, no porque falte algo.' : 'No vendiste nada y compras más.'];
}
/** Qué le pasa a un caso al caer por las tres capas. */
export function probar(r: Regla, c: Caso): Salida {
  const { e, s, a } = partes(r), no = condicion(s, c);
  if (no) return { fin: 'frena', capas: 2, texto: no };
  const [fin, texto] = accion(e, a, c);
  return { fin, capas: 3, texto };
}
export const probarTodos = (r: Regla) => casosDe(r).map((c) => probar(r, c));

/* ----------------------------------------------------------- Veredicto */
export type Tipo = 'sirve' | 'molesta' | 'contradice' | 'nunca';
export const TIPOS: Record<Tipo, string> = { sirve: 'Sirve', molesta: 'Molesta a alguien', contradice: 'Se contradice', nunca: 'Nunca se cumple' };
export interface Veredicto { tipo: Tipo; texto: string }
export function tipoDe(r: Regla): Tipo {
  const S = probarTodos(r), pasan = S.filter((x) => x.fin !== 'frena');
  if (!pasan.length) return 'nunca';
  if (pasan.some((x) => x.fin === 'atasca')) return 'contradice';
  return pasan.some((x) => x.fin === 'molesta') ? 'molesta' : 'sirve';
}
const DICE: Record<string, string> = {
  // Nunca se cumple
  'stock conocido': 'Un producto no es cliente de nadie.', 'cierre conocido': 'El día no es cliente de nadie.', 'stock monto': 'El stock se cuenta en unidades, no en soles.', 'cierre noche': 'La ferretería cierra a las 8. A las 9 ya no queda nadie para cumplirla.',
  // Se contradice
  'stock cliente': '¿Escribirle a quién? Una bolsa de cemento no contesta.', 'cierre cliente': 'Termina el día y hay que escribirle «al cliente». ¿A cuál?', 'deuda proveedor': 'No te pagan y la regla sale a gastar.',
  // Molesta
  'pedido todos avisame': 'El pedido de las 11:40 p. m. también suena.', 'pedido noche avisame': 'Solo te avisa cuando ya estás durmiendo.', 'deuda todos avisame': 'A medianoche no vas a cobrar, pero tampoco vas a dormir.', 'deuda noche avisame': 'Te quita el sueño por algo que se cobra de día.',
  'stock todos avisame': 'Una brocha te va a despertar.', 'stock noche avisame': 'Solo suena de noche, y por una brocha.', 'deuda todos cliente': 'Cobrar a medianoche funciona una sola vez.', 'deuda noche cliente': 'Solo cobra de noche. Eso no es recordar, es asustar.',
  'pedido todos proveedor': 'Cada venta te hace comprar. Tu almacén pide auxilio.', 'pedido conocido proveedor': 'Don Julio se lleva S/ 90 y tú repones media tienda.', 'pedido noche proveedor': 'Compras mercadería a medianoche por un pedido de S/ 45.', 'cierre todos proveedor': 'Compras todos los días, hasta los domingos sin ventas.',
  // Sirve
  'pedido todos cliente': 'Nadie se queda sin respuesta.', 'pedido todos anota': 'Ningún pedido se pierde.', 'pedido conocido avisame': 'Te enteras cuando vuelve alguien de la casa.', 'pedido conocido cliente': 'Un trato especial para quien ya te eligió.', 'pedido conocido anota': 'Mañana sabes a quién saludar por su nombre.',
  'pedido monto avisame': 'Solo te busca cuando el pedido es grande.', 'pedido monto cliente': 'Los pedidos grandes se confirman en el momento.', 'pedido monto anota': 'Los pedidos grandes amanecen en tu lista.', 'pedido monto proveedor': 'Un pedido grande vacía el estante: repones a tiempo.',
  'pedido noche cliente': 'Quien pide de noche sabe que su pedido llegó.', 'pedido noche anota': 'Tú duermes y la lista trabaja.',
  'deuda todos anota': 'Mañana la lista de cobros ya está hecha.', 'deuda conocido avisame': 'Si es de confianza, lo llamas tú.', 'deuda conocido cliente': 'Un recordatorio amable a quien casi siempre cumple.', 'deuda conocido anota': 'Mañana lo conversas con calma.',
  'deuda monto avisame': 'Te enteras de las deudas que pesan.', 'deuda monto cliente': 'Insiste solo cuando el monto lo vale.', 'deuda monto anota': 'Mañana empiezas por la deuda más grande.', 'deuda noche anota': 'Lo que vence de noche espera hasta la mañana.',
  'stock todos anota': 'Tu lista de compras se escribe sola.', 'stock todos proveedor': 'Repones antes de tener que decir «no hay».', 'stock noche anota': 'Lo que se acaba de noche amanece en tu lista.', 'stock noche proveedor': 'El pedido sale de noche y tu proveedor lo ve temprano.',
  'cierre todos avisame': 'Cada noche sabes cuánto vendiste.', 'cierre todos anota': 'El cierre de caja queda escrito todos los días.', 'cierre monto avisame': 'Solo te avisa los días buenos.', 'cierre monto anota': 'Te queda el registro de tus mejores días.', 'cierre monto proveedor': 'Después de un buen día, toca reponer.',
};
/** Lo que opina Zip de la regla, antes de probarla. */
export function opinar(r: Regla): Veredicto {
  const { e, s, a } = partes(r), tipo = tipoDe(r);
  return { tipo, texto: tipo === 'nunca' ? DICE[`${e} ${s}`] : tipo === 'contradice' ? DICE[`${e} ${a}`] : DICE[`${e} ${s} ${a}`] };
}
/** El giro más corto que la deja sirviendo: siempre basta con mover una capa. null si ya sirve. */
export function arreglar(r: Regla): { capa: 0 | 1 | 2; cara: number; regla: Regla } | null {
  if (tipoDe(r) === 'sirve') return null;
  // Se conserva lo que la persona quería que pasara: primero se toca la acción, luego la condición y al final el evento.
  const orden = tipoDe(r) === 'nunca' ? [1, 2, 0] : [2, 1, 0];
  for (const capa of orden as (0 | 1 | 2)[]) for (const paso of [1, 3, 2]) {
    const q = [...r] as Regla; q[capa] = (r[capa] + paso) % 4;
    if (tipoDe(q) === 'sirve') return { capa, cara: q[capa], regla: q };
  }
  return null;
}
export const todas = (): Regla[] => CUANDO.flatMap((_, a) => SI.flatMap((_, b) => ENTONCES.map((_, c): Regla => [a, b, c])));
