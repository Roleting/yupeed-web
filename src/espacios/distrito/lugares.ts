import { SOLUCIONES } from '../../contenido/soluciones';
import type { IdEdificio } from '../../motor/edificios';

/** Los ocho lugares del distrito. Cada uno guarda uno de los mensajes sin responder de la portada. */
export interface Lugar {
  /** Solución que abre. */
  id: string;
  edificio: IdEdificio | 'libre';
  negocio: string;
  /** Lugar en la cuadrícula de 3 x 3 manzanas: columna y fila, de -1 a 1. El centro es la plaza. */
  gx: number;
  gz: number;
  mensaje: string;
  respuesta: string;
  texto: string;
}
const m = (id: string) => SOLUCIONES.find((s) => s.id === id)!.mensaje;
export const LUGARES: Lugar[] = [
  { id: 'web', edificio: 'estetica', negocio: 'Centro de estética', gx: -1, gz: 0, mensaje: m('web'), respuesta: 'En tu página, a toda hora', texto: 'Precios, horario y dirección a la vista. Quien pregunta ya sabe lo que quiere.' },
  { id: 'comercio', edificio: 'tienda', negocio: 'Tienda', gx: 0, gz: 1, mensaje: m('comercio'), respuesta: 'Sí, y el pedido llega completo', texto: 'Catálogo, bolsa y pedido en un solo lugar, con todo lo que hace falta para prepararlo.' },
  { id: 'sistemas', edificio: 'distribuidora', negocio: 'Distribuidora', gx: 1, gz: -1, mensaje: m('sistemas'), respuesta: 'Salió hoy, va en camino', texto: 'Ventas, stock y pedidos en una pantalla. La respuesta está a la vista de todos.' },
  { id: 'automatizaciones', edificio: 'restaurante', negocio: 'Restaurante', gx: -1, gz: 1, mensaje: m('automatizaciones'), respuesta: 'Mesa lista, confirmada', texto: 'La reserva se anota y se confirma sola. Tu equipo atiende a quien ya está sentado.' },
  { id: 'ia', edificio: 'inmobiliaria', negocio: 'Inmobiliaria', gx: -1, gz: -1, mensaje: m('ia'), respuesta: 'Zip contestó con tus datos', texto: 'Un asistente que responde con tus documentos y llama a una persona cuando no sabe.' },
  { id: 'comercial', edificio: 'taller', negocio: 'Taller mecánico', gx: 1, gz: 0, mensaje: m('comercial'), respuesta: 'Enviada y con recordatorio', texto: 'Cotizas en minutos y sabes a quién le debes una llamada.' },
  { id: 'integraciones', edificio: 'dental', negocio: 'Clínica dental', gx: 0, gz: -1, mensaje: m('integraciones'), respuesta: 'Ya se copió solo', texto: 'La agenda, la hoja de cálculo y la caja se pasan los datos entre ellas.' },
  { id: 'medida', edificio: 'libre', negocio: 'Terreno libre', gx: 1, gz: 1, mensaje: m('medida'), respuesta: 'Aquí se construye lo tuyo', texto: 'Si ningún programa hecho te calza, este terreno es para el que necesitas.' },
];
export const porLugar = (id: string) => LUGARES.findIndex((l) => l.id === id);
