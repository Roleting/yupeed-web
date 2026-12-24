/** Catálogo que comparten Zip, el menú y el cotizador. */
export interface Solucion {
  id: string;
  nombre: string;
  /** Mensaje suelto de la portada que esta solución resuelve. */
  mensaje: string;
  linea: string;
  herramienta: string;
  listo: boolean;
}
/** Espacios que todavía se construyen: se pueden elegir y cotizar, pero no se entra. */
const EN_OBRA: string[] = [];
const TODAS: Omit<Solucion, 'listo'>[] = [
  { id: 'web', nombre: 'Desarrollo web', mensaje: '¿Dónde veo sus precios?', linea: 'Una página que explica lo que haces y te trae consultas.', herramienta: 'una ventana' },
  { id: 'comercio', nombre: 'Comercio electrónico', mensaje: '¿Lo puedo pedir por aquí?', linea: 'Catálogo, carrito y pedidos en un solo lugar.', herramienta: 'una bolsa de compras' },
  { id: 'sistemas', nombre: 'Sistemas empresariales', mensaje: '¿Ese pedido ya salió?', linea: 'Ventas, stock y pedidos en una sola pantalla.', herramienta: 'un tablero' },
  { id: 'automatizaciones', nombre: 'Automatizaciones', mensaje: '¿Tienen mesa para hoy?', linea: 'Reservas, avisos y recordatorios que salen solos.', herramienta: 'un brazo robótico' },
  { id: 'ia', nombre: 'Inteligencia artificial', mensaje: '¿Hola? ¿Hay alguien?', linea: 'Un asistente que responde con la información de tu negocio.', herramienta: 'un chip' },
  { id: 'comercial', nombre: 'Herramientas comerciales', mensaje: '¿Me mandan la cotización?', linea: 'Cotizaciones y seguimiento para que nadie se quede esperando.', herramienta: 'una caja registradora' },
  { id: 'integraciones', nombre: 'Integraciones', mensaje: 'Otra vez copiar todo al Excel', linea: 'Tus herramientas se pasan los datos sin copiar y pegar.', herramienta: 'un conector' },
  { id: 'medida', nombre: 'Soluciones a medida', mensaje: 'Eso solo pasa en mi negocio', linea: 'Si tu proceso es distinto, lo construimos a tu manera.', herramienta: 'un cubo que se rearma' },
];
export const SOLUCIONES: Solucion[] = TODAS.map((s) => ({ ...s, listo: !EN_OBRA.includes(s.id) }));
export const porId = (id: string) => SOLUCIONES.find((s) => s.id === id);
