/** Reglas de la demo: qué pasa cuando un pedido entra por el formulario y sigue los cables que alguien conectó. Sin interfaz: se prueba sola. */
export type Campo = 'nombre' | 'celular' | 'fecha' | 'monto';
export type Id = 'formulario' | 'hoja' | 'calendario' | 'correo' | 'chat' | 'facturacion';
/** Una casilla de texto acepta cualquier cosa; las demás solo lo suyo. */
export interface Casilla { id: string; nombre: string; tipo: 'texto' | 'celular' | 'fecha' | 'monto'; espera: Campo }
export interface Herramienta { id: Id; nombre: string; con: string; entra: Casilla[]; sale: boolean }
const c = (id: string, nombre: string, espera: Campo): Casilla => ({ id, nombre, espera, tipo: espera === 'nombre' ? 'texto' : espera });
export const HERR: Record<Id, Herramienta> = {
  formulario: { id: 'formulario', nombre: 'Formulario web', con: 'el formulario web', entra: [], sale: true },
  hoja: { id: 'hoja', nombre: 'Hoja de cálculo', con: 'la hoja de cálculo', entra: [c('cliente', 'Cliente', 'nombre'), c('celular', 'Celular', 'celular'), c('entrega', 'Entrega', 'fecha'), c('total', 'Total', 'monto')], sale: true },
  calendario: { id: 'calendario', nombre: 'Calendario', con: 'el calendario', entra: [c('titulo', 'Título', 'nombre'), c('dia', 'Día', 'fecha')], sale: true },
  correo: { id: 'correo', nombre: 'Correo', con: 'el correo', entra: [c('saludo', 'Saludo', 'nombre'), c('entrega', 'Entrega', 'fecha')], sale: true },
  chat: { id: 'chat', nombre: 'Chat del equipo', con: 'el chat del equipo', entra: [c('quien', 'Quién', 'nombre'), c('cobrar', 'Cobrar', 'monto')], sale: true },
  facturacion: { id: 'facturacion', nombre: 'Facturación', con: 'facturación', entra: [c('cliente', 'Cliente', 'nombre'), c('importe', 'Importe', 'monto')], sale: false },
};
export const ORDEN = Object.keys(HERR) as Id[];
export const CAMPOS: Record<Campo, { nombre: string; el: string; muestra: string }> = {
  nombre: { nombre: 'Nombre', el: 'el nombre', muestra: 'Ana' },
  celular: { nombre: 'Celular', el: 'el celular', muestra: '900 000 000' },
  fecha: { nombre: 'Fecha', el: 'la fecha', muestra: '24 dic.' },
  monto: { nombre: 'Monto', el: 'el monto', muestra: 'S/ 118' },
};
const FORM: Casilla[] = (Object.keys(CAMPOS) as Campo[]).map((k) => c(k, CAMPOS[k].nombre, k));
/** Lo que una herramienta puede entregar: el formulario, sus campos; las demás, lo que recibieron. */
export const entrega = (h: Id): Casilla[] => (h === 'formulario' ? FORM : HERR[h].entra);

/** une: casilla de llegada → campo de salida, o null si quedó suelta. */
export interface Cable { de: Id; a: Id; une: Record<string, string | null> }
export const clave = (k: Pick<Cable, 'de' | 'a'>) => `${k.de}>${k.a}`;
const pareja = (de: Id, x: Casilla) => entrega(de).find((y) => y.espera === x.espera)?.id ?? null;
/** Cable nuevo. Completo une todo lo que la otra punta tenga; si no, solo la primera casilla: el resto lo decide la persona. */
export function cable(de: Id, a: Id, completo = false): Cable {
  return { de, a, une: Object.fromEntries(HERR[a].entra.map((x, i) => [x.id, completo || i === 0 ? pareja(de, x) : null])) };
}
/** Motivo por el que dos puertos no se pueden unir, o null. */
export function impide(de: Id, a: Id, cables: Cable[] = []): string | null {
  const D = HERR[de], A = HERR[a];
  if (!D.sale) return `${D.nombre} solo recibe: su programa no deja sacar datos. Ponla al final del camino.`;
  if (!A.entra.length) return `${A.nombre} solo envía. Es por donde entra el pedido.`;
  if (de === a) return `${A.nombre} ya tiene ese dato. Lleva el cable a otra herramienta.`;
  if (cables.some((k) => k.de === de && k.a === a)) return `Ese cable ya está puesto.`;
  return null;
}

/** Lo que de verdad es un dato, aunque alguien lo haya puesto en otra casilla. */
export interface Valor { campo: Campo; texto: string }
export type Estado = 'bien' | 'suelta' | 'sin-dato' | 'no-calza' | 'cruzada';
/** trajo: el texto que la casilla rechazó. */
export interface Puesto { estado: Estado; valor: Valor | null; trajo?: string }
export interface Llegada { cable: string; de: Id; a: Id; turno: number; puesto: Record<string, Puesto>; vuelta: number }
export type Tipo = 'nada' | 'vuelta' | 'doble' | 'no-calza' | 'suelta' | 'cruzada' | 'sin-pedido';
export interface Hallazgo { tipo: Tipo; que: string; como: string; boton: string; arreglo: Cable[]; cable: string }
export interface Resultado { llegadas: Llegada[]; hallazgos: Hallazgo[]; reciben: Id[]; veces: Partial<Record<Id, number>>; frenado: boolean; bien: boolean }

const VUELTAS = 3;
const mayus = (t: string) => t[0].toUpperCase() + t.slice(1);
const lista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
const deEl = (t: string) => (t.startsWith('el ') ? `del ${t.slice(3)}` : `de ${t}`), aEl = (t: string) => (t.startsWith('el ') ? `al ${t.slice(3)}` : `a ${t}`);
const salidas = (h: Id, cables: Cable[]) => cables.filter((k) => k.de === h);
const pedido = (): Record<string, Puesto> => Object.fromEntries(FORM.map((x) => [x.id, { estado: 'bien' as const, valor: { campo: x.espera, texto: CAMPOS[x.espera].muestra } }]));

function pasar(k: Cable, tiene: Record<string, Puesto>): Record<string, Puesto> {
  return Object.fromEntries(HERR[k.a].entra.map((x): [string, Puesto] => {
    const o = k.une[x.id]; if (!o) return [x.id, { estado: 'suelta', valor: null }];
    const v = tiene[o]?.valor ?? null; if (!v) return [x.id, { estado: 'sin-dato', valor: null }];
    if (v.campo === x.espera) return [x.id, { estado: 'bien', valor: v }];
    return [x.id, x.tipo === 'texto' ? { estado: 'cruzada', valor: v } : { estado: 'no-calza', valor: null, trajo: v.texto }];
  }));
}
/** Camino más corto del formulario a cada herramienta que recibe algo. */
export function alcance(cables: Cable[]): Map<Id, Id[]> {
  const m = new Map<Id, Id[]>([['formulario', ['formulario']]]), q: Id[] = ['formulario'];
  for (let h = q.shift(); h; h = q.shift()) for (const k of salidas(h, cables)) if (!m.has(k.a)) { m.set(k.a, [...m.get(h)!, k.a]); q.push(k.a); }
  return m;
}
/** Vuelta más corta a la que llega el pedido: herramientas en orden, empezando por la primera que lo recibe. */
export function vuelta(cables: Cable[]): Id[] | null {
  const m = alcance(cables);
  let mejor: Id[] | null = null;
  for (const [h, camino] of m) {
    const ant = new Map<Id, Id>(), q: Id[] = [h];
    let fin: Id | null = null;
    for (let x = q.shift(); x && !fin; x = q.shift()) for (const k of salidas(x, cables)) { if (k.a === h) { fin = x; break; } if (!ant.has(k.a)) { ant.set(k.a, x); q.push(k.a); } }
    if (!fin) continue;
    const c: Id[] = [fin]; while (c[0] !== h) c.unshift(ant.get(c[0])!);
    if (!mejor || c.length < mejor.length || (c.length === mejor.length && camino.length < m.get(mejor[0])!.length)) mejor = c;
  }
  return mejor;
}
const sin = (cables: Cable[], k: string) => cables.filter((x) => clave(x) !== k);

/** Manda el pedido de prueba y cuenta qué pasó, siempre con una forma de arreglarlo. */
export function mandar(cables: Cable[]): Resultado {
  const llegadas: Llegada[] = [], veces: Partial<Record<Id, number>> = {}, hallazgos: Hallazgo[] = [];
  const de = (a: Id, b: Id) => cables.find((k) => k.de === a && k.a === b)!;
  const llega = (k: Cable, turno: number, puesto: Record<string, Puesto>, v = 0) => { llegadas.push({ cable: clave(k), de: k.de, a: k.a, turno, puesto, vuelta: v }); veces[k.a] = (veces[k.a] ?? 0) + 1; };
  const fin = (frenado = false): Resultado => ({ llegadas, hallazgos, reciben: [...new Set(llegadas.map((l) => l.a))], veces, frenado, bien: !hallazgos.length });
  if (!salidas('formulario', cables).length) {
    hallazgos.push({ tipo: 'nada', que: 'El pedido entró por el formulario web y ahí se quedó.', como: 'Ningún cable sale de él. Llévalo a otra herramienta.', boton: 'Conectar con la hoja', arreglo: [...cables, cable('formulario', 'hoja', true)], cable: 'formulario>hoja' });
    return fin();
  }
  // Vuelta sin fin: se muestra dar tres vueltas y se frena.
  const c = vuelta(cables);
  if (c) {
    const camino = alcance(cables).get(c[0])!;
    let tiene = pedido(), turno = 0;
    for (let i = 1; i < camino.length; i++) { const k = de(camino[i - 1], camino[i]); tiene = pasar(k, tiene); llega(k, turno++, tiene); }
    for (let v = 1; v <= VUELTAS; v++) for (let i = 0; i < c.length; i++) { const k = de(c[i], c[(i + 1) % c.length]); tiene = pasar(k, tiene); llega(k, turno++, tiene, v); }
    const ult = de(c.at(-1)!, c[0]), n = c.map((x) => HERR[x].con);
    hallazgos.push({ tipo: 'vuelta', que: `El pedido da vueltas entre ${lista(n)}: cada una le avisa a la otra y no termina nunca. Lo frenamos en la vuelta ${VUELTAS}.`, como: `Quita el cable que regresa ${deEl(HERR[ult.de].con)} ${aEl(HERR[ult.a].con)}.`, boton: 'Quitar el cable de regreso', arreglo: sin(cables, clave(ult)), cable: clave(ult) });
    return fin(true);
  }
  // Sin vueltas: el pedido recorre todos los caminos, y cada llegada vuelve a salir.
  let ola: { h: Id; tiene: Record<string, Puesto> }[] = [{ h: 'formulario', tiene: pedido() }];
  for (let turno = 0; ola.length; turno++) {
    const sig: typeof ola = [];
    for (const n of ola) for (const k of salidas(n.h, cables)) { const p = pasar(k, n.tiene); llega(k, turno, p); sig.push({ h: k.a, tiene: p }); }
    ola = sig;
  }
  const m = alcance(cables);
  // Llega dos veces: el origen es quien tiene más de un cable con pedido.
  for (const h of ORDEN) {
    const entran = cables.filter((k) => k.a === h && m.has(k.de)); if (entran.length < 2) continue;
    const orden = [...entran].sort((a, b) => m.get(a.de)!.length - m.get(b.de)!.length || faltas(a) - faltas(b)), sobra = orden.at(-1)!;
    hallazgos.push({ tipo: 'doble', que: `${mayus(HERR[h].con)} recibió el mismo pedido ${veces[h]} veces: por ${lista(orden.map((k) => HERR[k.de].con))}. Queda repetido.`, como: `Deja un solo camino: quita el cable que viene ${deEl(HERR[sobra.de].con)}.`, boton: 'Quitar el cable que sobra', arreglo: sin(cables, clave(sobra)), cable: clave(sobra) });
  }
  const visto = new Set<string>();
  for (const t of ['no-calza', 'suelta', 'cruzada'] as const) for (const l of llegadas) for (const x of HERR[l.a].entra) {
    const p = l.puesto[x.id], id = `${l.cable}.${x.id}`; if (p.estado !== t || visto.has(id)) continue;
    visto.add(id);
    const k = de(l.de, l.a), H = HERR[l.a], o = pareja(l.de, x), O = entrega(l.de).find((y) => y.id === o), puso = entrega(l.de).find((y) => y.id === k.une[x.id]);
    const que = t === 'suelta' ? `En ${H.con}, «${x.nombre}» quedó en blanco: nadie unió ese campo.`
      : t === 'no-calza' ? `${mayus(H.con)} rechazó «${p.trajo}» en «${x.nombre}»: ahí va ${CAMPOS[x.espera].el.replace(/^el |^la /, (a) => (a === 'la ' ? 'una ' : 'un '))} y le diste «${puso?.nombre}».`
      : `En ${H.con}, «${x.nombre}» ahora dice «${p.valor!.texto}». Entró, porque ahí cabe cualquier texto, pero no es ${CAMPOS[x.espera].el}.`;
    // Bien unido, pero con un dato que ya venía cambiado: se arregla más arriba, no aquí.
    if (O && k.une[x.id] === O.id) continue;
    if (O) hallazgos.push({ tipo: t, que, como: `Une «${O.nombre}» con «${x.nombre}».`, boton: `Unir ${O.nombre} con ${x.nombre}`, arreglo: cables.map((y) => (y === k ? { ...y, une: { ...y.une, [x.id]: O.id } } : y)), cable: l.cable });
    // La herramienta de origen no tiene ese dato: hay que traerlo de donde nace.
    else hallazgos.push({ tipo: t, que, como: `${mayus(HERR[l.de].con)} no guarda ${CAMPOS[x.espera].el}, así que no puede darlo. Tráelo directo del formulario web.`, boton: 'Cambiar el cable', arreglo: [...sin(sin(cables, l.cable), `formulario>${l.a}`), cable('formulario', l.a, true)], cable: l.cable });
  }
  const suelto = cables.find((k) => !m.has(k.de));
  if (suelto) hallazgos.push({ tipo: 'sin-pedido', que: `El cable ${deEl(HERR[suelto.de].con)} ${aEl(HERR[suelto.a].con)} no llevó nada: ${aEl(HERR[suelto.de].con)} no le llega el pedido.`, como: `Conecta el formulario web con ${HERR[suelto.de].con}.`, boton: `Llevarle el pedido`, arreglo: [...cables, cable('formulario', suelto.de, true)], cable: clave(suelto) });
  return fin();
}
const faltas = (k: Cable) => HERR[k.a].entra.filter((x) => { const o = entrega(k.de).find((y) => y.id === k.une[x.id]); return !o || o.espera !== x.espera; }).length;
/** Con qué arranca la demo: un cable puesto y un campo sin unir. */
export const INICIAL = (): Cable[] => [{ ...cable('formulario', 'hoja', true), une: { ...cable('formulario', 'hoja', true).une, total: null } }];
/** Enredos reales para desenredar. */
export const CASOS: { id: string; nombre: string; arma(): Cable[] }[] = [
  { id: 'doble', nombre: 'Llega dos veces', arma: () => [cable('formulario', 'hoja', true), cable('formulario', 'calendario', true), { ...cable('calendario', 'hoja', true) }] },
  { id: 'vuelta', nombre: 'Da vueltas sin parar', arma: () => [cable('formulario', 'hoja', true), cable('hoja', 'calendario', true), cable('calendario', 'hoja', true)] },
  { id: 'cambiado', nombre: 'La fecha cayó en el monto', arma: () => [{ ...cable('formulario', 'facturacion', true), une: { cliente: 'nombre', importe: 'fecha' } }] },
  { id: 'cortado', nombre: 'El camino está cortado', arma: () => [cable('formulario', 'hoja', true), cable('correo', 'chat', true)] },
];

/* ------------------------------------------------------------- Gráfico */
/** Lugares donde suele terminar escrito un mismo pedido. */
export const LUGARES_COPIA = ['Chat o llamada', 'Cuaderno', 'Hoja de cálculo', 'Almacén', 'Caja', 'Facturación', 'Calendario', 'Correo'];
export const PEDIDOS_MAX = 40;
/** Copias a mano: el pedido llega a la primera herramienta y alguien lo vuelve a escribir en cada una de las demás. */
export function copias(usa: boolean[], pedidos: number) {
  const i = usa.map((u, k) => (u ? k : -1)).filter((k) => k >= 0), saltos = i.slice(1).map((a) => ({ de: i[0], a }));
  return { origen: i[0] ?? -1, saltos, porPedido: saltos.length, total: saltos.length * pedidos };
}
