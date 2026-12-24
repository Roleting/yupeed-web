/** Reglas de la demo: qué pasa cuando una visita recorre la página que armaste. Sin interfaz: se prueba sola. */
export type Bloque = 'portada' | 'servicios' | 'precios' | 'fotos' | 'horario' | 'opiniones' | 'preguntas' | 'contacto';
/** alto: pantallas de teléfono que ocupa. */
export const BLOQUES: Record<Bloque, { nombre: string; alto: number }> = {
  portada: { nombre: 'Portada', alto: 1 },
  servicios: { nombre: 'Lo que haces', alto: 0.9 },
  precios: { nombre: 'Precios', alto: 0.7 },
  fotos: { nombre: 'Fotos', alto: 0.9 },
  horario: { nombre: 'Horario y ubicación', alto: 0.7 },
  opiniones: { nombre: 'Opiniones', alto: 0.8 },
  preguntas: { nombre: 'Preguntas frecuentes', alto: 0.8 },
  contacto: { nombre: 'Tu botón de contacto', alto: 0.5 },
};
export const ORDEN = Object.keys(BLOQUES) as Bloque[];
export const INICIAL: Bloque[] = ['portada', 'servicios', 'fotos'];
export type IdVisita = 'precio' | 'hoy' | 'nueva';
export interface Visita { id: IdVisita; nombre: string; corto: string; busca: Bloque[]; que: string }
export const VISITAS: Visita[] = [
  { id: 'precio', nombre: 'Quiere saber cuánto cuesta', corto: 'Cuánto cuesta', busca: ['precios'], que: 'el precio' },
  { id: 'hoy', nombre: 'Quiere ir hoy', corto: 'Ir hoy', busca: ['horario'], que: 'el horario y la dirección' },
  { id: 'nueva', nombre: 'Todavía no te conoce', corto: 'No te conoce', busca: ['opiniones', 'fotos'], que: 'algo que le dé confianza' },
];
/** Reglas del juego, a la vista de todos: pantallas que baja una visita sin encontrar nada y cuánto busca el botón después. */
export const PACIENCIA = 3, CERCA = 2;

export type Fin = 'escribe' | 'pregunta' | 'se-va';
export interface Recorrido {
  id: IdVisita;
  /** Pantalla donde encuentra lo que busca, o null. */
  halla: number | null;
  bloque: Bloque | null;
  /** Pantalla donde termina su visita. */
  hasta: number;
  fin: Fin;
  motivo: string;
}
export interface Consejo { texto: string; boton: string; pagina: Bloque[] }

const r1 = (n: number) => Math.round(n * 10) / 10;
export const comas = (n: number) => r1(n).toLocaleString('es-PE', { maximumFractionDigits: 1 });
/** Pantalla donde empieza cada bloque. */
export function alturas(p: Bloque[]): number[] {
  let y = 0;
  return p.map((b) => { const a = y; y = r1(y + BLOQUES[b].alto); return a; });
}
export const largo = (p: Bloque[]) => r1(p.reduce((s, b) => s + BLOQUES[b].alto, 0));

export function visitar(p: Bloque[], v: Visita): Recorrido {
  const y = alturas(p), total = largo(p), base = { id: v.id, halla: null, bloque: null } as const;
  if (!p.length) return { ...base, hasta: 0, fin: 'se-va', motivo: 'La página está vacía.' };
  // Sin portada al inicio cuesta entender dónde llegó: aguanta una pantalla menos.
  const aguante = p[0] === 'portada' ? PACIENCIA : PACIENCIA - 1;
  const i = p.findIndex((b) => v.busca.includes(b)), c = p.indexOf('contacto');
  if (i < 0) {
    if (c >= 0 && y[c] <= aguante) return { ...base, hasta: y[c], fin: 'pregunta', motivo: `No encontró ${v.que} y te escribe para preguntarlo.` };
    return { ...base, hasta: Math.min(aguante, total), fin: 'se-va', motivo: `No encontró ${v.que}.` };
  }
  if (y[i] > aguante) return { ...base, hasta: aguante, fin: 'se-va', motivo: `${mayus(v.que)} ${v.id === 'hoy' ? 'están' : 'está'} en la pantalla ${comas(y[i])} y se cansó en la ${comas(aguante)}.` };
  const halla = y[i], b = p[i];
  if (c < 0) return { id: v.id, halla, bloque: b, hasta: r1(Math.min(total, halla + BLOQUES[b].alto)), fin: 'se-va', motivo: `Encontró ${v.que}, pero no por dónde escribirte.` };
  const lejos = r1(Math.abs(y[c] - (c > i ? halla + BLOQUES[b].alto : halla)));
  if (lejos > CERCA) return { id: v.id, halla, bloque: b, hasta: r1(halla + BLOQUES[b].alto), fin: 'se-va', motivo: `Encontró ${v.que}, pero el botón queda ${comas(lejos)} pantallas más ${c > i ? 'abajo' : 'arriba'}.` };
  return { id: v.id, halla, bloque: b, hasta: c > i ? y[c] : halla, fin: 'escribe', motivo: `Encontró ${v.que} y te escribió.` };
}
export const visitarTodas = (p: Bloque[]) => VISITAS.map((v) => visitar(p, v));

const mayus = (t: string) => t[0].toUpperCase() + t.slice(1);
const poner = (p: Bloque[], b: Bloque, i: number) => { const q = p.filter((x) => x !== b); q.splice(Math.min(i, q.length), 0, b); return q; };
const buenas = (p: Bloque[]) => visitarTodas(p).filter((r) => r.fin === 'escribe').length;

/** Un solo cambio, el que más ayuda ahora. null si ya no hace falta nada. */
export function aconsejar(p: Bloque[]): Consejo | null {
  const total = buenas(p);
  if (total === VISITAS.length) return null;
  // El primer consejo siempre es lo que bloquea a todas.
  if (!p.includes('contacto')) { const q = [...p, 'contacto' as Bloque]; if (buenas(q) > total || !p.some((b) => ['precios', 'horario'].includes(b))) return { texto: 'Nadie tiene por dónde escribirte.', boton: 'Agregar el botón', pagina: q }; }
  // Se prueba primero con lo que buscan las visitas que se fueron; mover otra cosa solo si eso no alcanza.
  const faltan = VISITAS.filter((_, i) => visitarTodas(p)[i].fin !== 'escribe').flatMap((v) => v.busca.filter((b) => p.includes(b)).concat(v.busca)).slice();
  let mejor: { q: Bloque[]; n: number; costo: number; b: Bloque; nuevo: boolean } | null = null;
  for (const b of new Set<Bloque>([...faltan, 'contacto', 'portada'])) for (let i = p.includes('portada') ? 1 : 0; i <= p.length; i++) {
    const q = poner(p, b, b === 'portada' ? 0 : i);
    if (q.join() === p.join()) continue;
    const n = buenas(q), nuevo = !p.includes(b), costo = (faltan.includes(b) ? 0 : 1) + (nuevo ? 0.3 : 0) + Math.abs(i - p.indexOf(b)) * 0.01;
    if (!mejor || n > mejor.n || (n === mejor.n && costo < mejor.costo)) mejor = { q, n, costo, b, nuevo };
  }
  if (!mejor || mejor.n <= total) {
    // Ningún cambio solo arregla otra visita: se ofrece el orden que sí funciona con lo que ya elegiste.
    const q = ORDEN_BUENO.filter((b) => p.includes(b) || ['portada', 'precios', 'horario', 'fotos', 'contacto'].includes(b));
    return { texto: 'Lo que buscan quedó muy abajo.', boton: 'Ordenarla por mí', pagina: q };
  }
  const nombre = `«${BLOQUES[mejor.b].nombre}»`, sube = mejor.q.indexOf(mejor.b) < p.indexOf(mejor.b);
  return mejor.nuevo ? { texto: `Falta ${nombre}.`, boton: `Agregar ${nombre}`, pagina: mejor.q } : { texto: `${nombre} está muy ${sube ? 'abajo' : 'arriba'}.`, boton: `${sube ? 'Subir' : 'Bajar'} ${nombre}`, pagina: mejor.q };
}
const ORDEN_BUENO: Bloque[] = ['portada', 'precios', 'horario', 'fotos', 'contacto', 'servicios', 'opiniones', 'preguntas'];
