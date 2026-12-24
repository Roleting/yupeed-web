/** Reglas del espacio comercial, sin interfaz: se prueban solas. Todo el dinero va en céntimos enteros. */

/* ------------------------------------------------------------- Dinero */
/** 125050 → «S/ 1,250.50». El espacio no se parte de renglón. */
export function soles(c: number): string {
  const s = Math.abs(Math.round(c)), e = String(Math.floor(s / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${c < 0 ? '-' : ''}S/\u00a0${e}.${String(s % 100).padStart(2, '0')}`;
}
/** Igual que `soles`, sin la moneda: para las columnas de montos. */
export const monto = (c: number) => soles(c).replace('S/\u00a0', '');
/** Teclado de la entrada: hasta seis cifras de soles enteros, sin ceros delante. */
export const CIFRAS = 6;
export function marcar(actual: string, d: number): string {
  if (!Number.isInteger(d) || d < 0 || d > 9 || actual.length >= CIFRAS) return actual;
  return actual === '' && d === 0 ? '' : actual + d;
}

/* --------------------------------------------------------------- Demo */
export interface Concepto { id: string; nombre: string; corto: string; precio: number }
/** Lista de precios de un taller de ejemplo. */
export const LISTA: Concepto[] = [
  { id: 'aceite', nombre: 'Cambio de aceite', corto: 'Aceite', precio: 12000 },
  { id: 'filtro', nombre: 'Filtro de aceite', corto: 'Filtro', precio: 3550 },
  { id: 'pastillas', nombre: 'Pastillas de freno', corto: 'Pastillas', precio: 18000 },
  { id: 'mano', nombre: 'Hora de trabajo', corto: 'Hora', precio: 4500 },
  { id: 'alinea', nombre: 'Alineamiento', corto: 'Alineam.', precio: 6000 },
  { id: 'escaneo', nombre: 'Escaneo', corto: 'Escaneo', precio: 5000 },
  { id: 'bateria', nombre: 'Batería', corto: 'Batería', precio: 38990 },
  { id: 'foco', nombre: 'Foco delantero', corto: 'Foco', precio: 2790 },
];
export const porConcepto = (id: string) => LISTA.find((c) => c.id === id);
export const VIGENCIAS = [3, 7, 10] as const;
/** Descuento que el vendedor puede dar solo, y el tope que ofrece la demo. */
export const LIMITE = 10, TOPE = 30, IGV = 18, MAXIMO = 99;
export type ModoIgv = 'incluido' | 'aparte';
export interface Borrador {
  cliente: string;
  lineas: { id: string; n: number }[];
  descuento: number;
  vigencia: number;
  igv: ModoIgv;
  nota: string;
  /** Firma del borrador que aprobó el dueño. Si algo cambia, deja de valer. */
  visto: string | null;
}
export const vacio = (): Borrador => ({ cliente: '', lineas: [], descuento: 0, vigencia: 7, igv: 'incluido', nota: '', visto: null });
export interface Cuenta {
  lineas: { id: string; nombre: string; n: number; precio: number; importe: number }[];
  subtotal: number;
  descuento: number;
  /** Lo que queda antes del IGV. */
  base: number;
  igv: number;
  total: number;
}
/** Suma, descuenta y separa el IGV. Siempre cuadra: subtotal - descuento = lo cobrado, y base + igv = total. */
export function calcular(b: Pick<Borrador, 'lineas' | 'descuento' | 'igv'>): Cuenta {
  const lineas = b.lineas.flatMap(({ id, n }) => { const c = porConcepto(id); return c && n > 0 ? [{ id, nombre: c.nombre, n, precio: c.precio, importe: c.precio * n }] : []; });
  const subtotal = lineas.reduce((s, l) => s + l.importe, 0), descuento = Math.round((subtotal * b.descuento) / 100), neto = subtotal - descuento;
  if (b.igv === 'aparte') { const igv = Math.round((neto * IGV) / 100); return { lineas, subtotal, descuento, base: neto, igv, total: neto + igv }; }
  const base = Math.round((neto * 100) / (100 + IGV));
  return { lineas, subtotal, descuento, base, igv: neto - base, total: neto };
}
/** Agrega, quita o fija la cantidad de un concepto. En cero, la línea desaparece. */
export function cantidad(b: Borrador, id: string, n: number): Borrador {
  if (!porConcepto(id)) return b;
  const v = Math.max(0, Math.min(MAXIMO, Math.round(n) || 0)), hay = b.lineas.some((l) => l.id === id);
  const lineas = v === 0 ? b.lineas.filter((l) => l.id !== id) : hay ? b.lineas.map((l) => (l.id === id ? { id, n: v } : l)) : [...b.lineas, { id, n: v }];
  return { ...b, lineas };
}
export const cuantos = (b: Borrador, id: string) => b.lineas.find((l) => l.id === id)?.n ?? 0;
/** Lo que el dueño aprueba: ese descuento sobre esas líneas, nada más. */
export const firma = (b: Borrador) => `${b.descuento}|${b.igv}|${b.lineas.map((l) => `${l.id}x${l.n}`).join(',')}`;
export const pideVisto = (b: Borrador) => b.descuento > LIMITE && b.lineas.length > 0 && b.visto !== firma(b);
export type Falta = 'vacia' | 'nombre' | 'visto';
/** Lo primero que impide enviarla, o null si ya puede salir. */
export function falta(b: Borrador): Falta | null {
  if (!calcular(b).lineas.length) return 'vacia';
  if (!b.cliente.trim()) return 'nombre';
  return pideVisto(b) ? 'visto' : null;
}

/* --------------------------------------------------------------- Días */
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const diaDe = (d: number) => DIAS[((d % 7) + 7) % 7];
/** Dos semanas a la vista. La demo empieza un jueves. */
export const HOY0 = 3, FINAL = 14;
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/* ------------------------------------------------ Camino de cada una */
export type Estado = 'aceptada' | 'responder' | 'vista' | 'enviada' | 'vencida';
/** De arriba hacia abajo, como se dibujan. */
export const ESTADOS: { id: Estado; nombre: string }[] = [
  { id: 'aceptada', nombre: 'Aceptada' }, { id: 'responder', nombre: 'Por responder' }, { id: 'vista', nombre: 'Vista' }, { id: 'enviada', nombre: 'Enviada' }, { id: 'vencida', nombre: 'Vencida' },
];
/** Lo que hará el cliente de esta simulación, en días desde que recibe la cotización. */
export interface Guion {
  /** Día en que la abre. null: no la abre si nadie le recuerda. */
  vista: number | null;
  /** Día en que pregunta algo. */
  pregunta: number | null;
  /** Días que tarda en aceptar: desde tu respuesta si preguntó, o desde el envío. null: no acepta. */
  decide: number | null;
  /** Qué hace al día siguiente de un recordatorio. */
  alRecordar?: 'abre' | 'pregunta';
}
export interface Cotizacion {
  n: number;
  cliente: string;
  total: number;
  /** Día en que se envió y días que vale. */
  dia: number;
  vigencia: number;
  ejemplo: boolean;
  guion: Guion;
  /** Días en que la atendiste: le respondiste o le recordaste. */
  atenciones: number[];
}
export const venceEl = (q: Cotizacion) => q.dia + q.vigencia;
export interface Punto { dia: number; estado: Estado; /** Desde cuándo está así. */ desde: number; /** Último día en que le recordaste y en que le respondiste. */ recordada: number | null; respondida: number | null }
/** Recorre los días uno por uno: primero actúa el cliente, después tú. */
export function camino(q: Cotizacion, hasta: number): Punto[] {
  const r: Punto[] = [], fin = venceEl(q), g = q.guion, a: { s: Estado; desde: number } = { s: 'enviada', desde: q.dia };
  let pregunto = false, respondida: number | null = null, recordada: number | null = null;
  const pasa = (e: Estado, d: number) => { if (e !== a.s) { a.s = e; a.desde = d; } };
  for (let d = q.dia; d <= hasta; d++) {
    const n = d - q.dia;
    if (n > 0 && a.s !== 'aceptada' && a.s !== 'vencida') {
      const toco = recordada !== null && d > recordada;
      if (d > fin) pasa('vencida', d);
      else {
        if (a.s === 'enviada' && ((g.vista !== null && n >= g.vista) || (toco && g.alRecordar))) pasa('vista', d);
        if (a.s === 'vista' && !pregunto && ((g.pregunta !== null && n >= g.pregunta) || (toco && g.alRecordar === 'pregunta'))) { pasa('responder', d); pregunto = true; }
        else if (a.s === 'vista' && g.decide !== null && (pregunto ? respondida !== null && d >= respondida + g.decide : g.pregunta === null && g.alRecordar !== 'pregunta' && n >= g.decide)) pasa('aceptada', d);
      }
    }
    if (q.atenciones.includes(d)) { if (a.s === 'responder') { pasa('vista', d); respondida = d; } else if (a.s === 'enviada' || a.s === 'vista') recordada = d; }
    r.push({ dia: d, estado: a.s, desde: a.desde, recordada, respondida });
  }
  return r;
}
export const estadoEn = (q: Cotizacion, dia: number): Punto | null => camino(q, dia).at(-1) ?? null;
export interface Turno { q: Cotizacion; tipo: 'responder' | 'recordar'; motivo: string; peso: number }
/** A quién atender hoy, en orden: primero quien espera tu respuesta, después lo que está por vencer y lo que nadie abrió. */
export function turnos(qs: Cotizacion[], hoy: number): Turno[] {
  const r: Turno[] = [];
  for (const q of qs) {
    const p = estadoEn(q, hoy);
    if (!p || p.estado === 'aceptada' || p.estado === 'vencida') continue;
    const espera = hoy - p.desde, queda = venceEl(q) - hoy, cuando = queda === 0 ? 'vence hoy' : queda === 1 ? 'vence mañana' : `vence en ${queda} días`;
    if (p.estado === 'responder') { r.push({ q, tipo: 'responder', peso: 1000 + espera * 20 - queda, motivo: `Te hizo una pregunta ${espera === 0 ? 'hoy' : espera === 1 ? 'ayer' : `hace ${espera} días`} y ${cuando}.` }); continue; }
    // Quien ya fue atendido ayer u hoy puede respirar un día.
    if (hoy - Math.max(p.recordada ?? -9, p.respondida ?? -9) < 2) continue;
    const abierta = p.estado === 'vista', dias = hoy - q.dia;
    if (queda <= 1) r.push({ q, tipo: 'recordar', peso: 500 - queda * 10 + (abierta ? 1 : 0), motivo: `${p.respondida !== null ? 'Ya le respondiste y no se decide' : abierta ? 'La abrió y no dijo nada' : 'Todavía no la abre'}: ${cuando}.` });
    else if (!abierta && dias >= 2) r.push({ q, tipo: 'recordar', peso: 100 + dias, motivo: `Se la mandaste hace ${dias} días y no la abre.` });
  }
  return r.sort((a, b) => b.peso - a.peso || a.q.n - b.q.n);
}
/** Atender hoy borra lo que hubieras hecho en días posteriores: ese futuro todavía no ocurre. */
export const atender = (q: Cotizacion, dia: number): Cotizacion => ({ ...q, atenciones: [...q.atenciones.filter((d) => d < dia), dia] });
export const contar = (qs: Cotizacion[], dia: number) => {
  const r: Record<Estado, number> = { aceptada: 0, responder: 0, vista: 0, enviada: 0, vencida: 0 };
  for (const q of qs) { const p = estadoEn(q, dia); if (p) r[p.estado]++; }
  return r;
};
/** Las de muestra, con las que el gráfico empieza. */
export const EJEMPLOS: Cotizacion[] = [
  { n: 1, cliente: 'Rosa', total: 29800, dia: 0, vigencia: 7, ejemplo: true, guion: { vista: 1, pregunta: 2, decide: 2 }, atenciones: [] },
  { n: 2, cliente: 'Carla', total: 38990, dia: 0, vigencia: 10, ejemplo: true, guion: { vista: 1, pregunta: null, decide: 2 }, atenciones: [] },
  { n: 3, cliente: 'Luis', total: 64000, dia: 1, vigencia: 3, ejemplo: true, guion: { vista: 1, pregunta: null, decide: null }, atenciones: [] },
  { n: 4, cliente: 'Pedro', total: 5000, dia: 2, vigencia: 7, ejemplo: true, guion: { vista: null, pregunta: null, decide: null, alRecordar: 'pregunta' }, atenciones: [] },
];
/** Los clientes de las tuyas se turnan: uno pregunta y acepta, otro decide solo, otro no abre hasta que le recuerdas y otro pregunta pero no se anima. */
const GUIONES: Guion[] = [
  { vista: 1, pregunta: 2, decide: 1 },
  { vista: 1, pregunta: null, decide: 3 },
  { vista: null, pregunta: null, decide: 1, alRecordar: 'pregunta' },
  { vista: 1, pregunta: 2, decide: null },
];
export const TUYAS = 5;
/** Suma una tuya a la lista. Se conservan las de ejemplo y las cinco últimas que hiciste. */
export function sumar(qs: Cotizacion[], cliente: string, total: number, vigencia: number, dia: number): Cotizacion[] {
  const n = Math.max(0, ...qs.map((q) => q.n)) + 1, nueva: Cotizacion = { n, cliente: cliente.trim(), total, dia, vigencia, ejemplo: false, guion: GUIONES[(n - EJEMPLOS.length - 1) % GUIONES.length], atenciones: [] };
  return [...qs.filter((q) => q.ejemplo), ...qs.filter((q) => !q.ejemplo).slice(-(TUYAS - 1)), nueva];
}
export interface Acomodo { /** Renglones que necesita cada estado. */ alto: Record<Estado, number>; /** Por cotización y por día desde su envío: su renglón dentro del estado. */ fila: Map<number, number[]> }
/** Reparte las cintas en renglones: dos nunca comparten el mismo sitio, ni justo cuando una sale y otra entra. */
export function acomodar(qs: Cotizacion[], hasta = FINAL): Acomodo {
  const ocupa: Record<Estado, number[][]> = { aceptada: [], responder: [], vista: [], enviada: [], vencida: [] }, fila = new Map<number, number[]>();
  const trozos = qs.flatMap((q) => {
    const c = camino(q, hasta), t: { n: number; e: Estado; a: number; b: number }[] = [];
    for (const p of c) { const u = t.at(-1); if (u && u.e === p.estado) u.b = p.dia; else t.push({ n: q.n, e: p.estado, a: p.dia, b: p.dia }); }
    fila.set(q.n, []);
    return t;
  }).sort((x, y) => x.a - y.a || x.n - y.n);
  for (const t of trozos) {
    const filas = ocupa[t.e];
    let f = filas.findIndex((o) => o.every((d) => d < t.a - 1));
    if (f < 0) { f = filas.length; filas.push([]); }
    for (let d = t.a; d <= t.b; d++) { filas[f].push(d); fila.get(t.n)!.push(f); }
  }
  return { alto: Object.fromEntries(ESTADOS.map(({ id }) => [id, Math.max(1, ocupa[id].length)])) as Record<Estado, number>, fila };
}

/* ------------------------------------------ Ejemplo: cinco del lunes */
export interface Papel { cliente: string; que: string; total: number }
export const PAPELES: Papel[] = [
  { cliente: 'Luis', que: 'Embrague', total: 64000 },
  { cliente: 'Rosa', que: 'Frenos', total: 29800 },
  { cliente: 'Carla', que: 'Batería', total: 38990 },
  { cliente: 'Pedro', que: 'Escaneo', total: 5000 },
  { cliente: 'Julia', que: 'Alineamiento', total: 6000 },
];
export interface EnPie {
  /** 1 entero a la vista; 0 tragado por el teclado. */
  alto: number;
  estado: string;
  /** Orden para llamar hoy, o null si no toca. */
  turno: number | null;
  /** Ya se sabe en qué quedó. */
  cerrada: boolean;
}
/** Cuánto asoma un papel según los días que lleva sin noticias. */
const ASOMA = [1, 0.9, 0.7, 0.48, 0.29, 0.13];
/** Día en que sale el recordatorio y lo que pasa después con cada cliente de ejemplo. */
export const RECUERDA = 2;
export function ejemploEn(dia: number, seguimiento: boolean): EnPie[] {
  const sin = (n: number) => (n === 0 ? 'Enviada hoy' : `Sin noticias, ${plural(n, 'día', 'días')}`);
  return PAPELES.map(({ cliente }) => {
    const abierta: EnPie = { alto: ASOMA[dia], estado: sin(dia), turno: null, cerrada: false };
    // Rosa contesta sola: no todo depende de recordar.
    if (cliente === 'Rosa') return dia >= 1 ? { alto: 1, estado: 'Aceptada', turno: null, cerrada: true } : abierta;
    if (!seguimiento || dia < RECUERDA) return abierta;
    if (dia === RECUERDA) return { ...abierta, alto: 1, estado: 'Recordatorio enviado' };
    const n = dia - RECUERDA - 1;
    if (cliente === 'Pedro') return { alto: 1, estado: 'Dijo que no', turno: null, cerrada: true };
    if (cliente === 'Luis') return { alto: 1, estado: n ? `Preguntó hace ${plural(n, 'día', 'días')}` : 'Preguntó hoy', turno: 1, cerrada: false };
    if (cliente === 'Carla') return { alto: 1, estado: n ? `La abrió hace ${plural(n, 'día', 'días')}` : 'La abrió hoy', turno: 2, cerrada: false };
    return { alto: ASOMA[Math.min(1, n)], estado: 'No contesta', turno: 3, cerrada: false };
  });
}
/** Lectura en palabras de lo que se ve. */
export function leerEjemplo(dia: number, seguimiento: boolean): string {
  const e = ejemploEn(dia, seguimiento), mudas = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco'][e.filter((x) => !x.cerrada && x.turno === null).length];
  if (dia === 0) return 'Las cinco salieron hoy. Todas están a la vista.';
  if (dia === 1) return 'Rosa aceptó. De las otras cuatro todavía no hay noticias.';
  if (!seguimiento) return dia >= 4 ? `Rosa aceptó. De las otras ${mudas} no sabes nada, y ya casi no se ven.` : `Rosa aceptó. De las otras ${mudas} no sabes nada: cada día se hunden un poco más.`;
  if (dia === RECUERDA) return 'A las cuatro sin noticias les llegó un recordatorio, y vuelven a subir.';
  return 'Pedro dijo que no y ya no lo persigues. Llama primero a Luis, que preguntó por el plazo; después a Carla y a Julia.';
}
