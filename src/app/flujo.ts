import type { Rubro } from '../contenido/rubros';

/** Motor de la demo: reglas reales sobre datos de ejemplo. Sin DOM, se puede probar aparte. */
export type Paso = 'leer' | 'agenda' | 'responder' | 'avisar' | 'recordar';
export type Caso = 'normal' | 'incompleto' | 'raro';
export type Quien = 'cliente' | 'zip' | 'equipo';
export const PASOS: Record<Paso, string> = { leer: 'Sacar los datos', agenda: 'Revisar la agenda', responder: 'Responder al cliente', avisar: 'Avisar al equipo', recordar: 'Programar recordatorio' };
export const ORDEN: Paso[] = ['leer', 'agenda', 'responder', 'avisar', 'recordar'];

export interface Evento { paso: Paso | 'entrada'; quien: Quien; que: string; chat?: string; nota?: string; equipo?: [string, string]; mal?: boolean }
export interface Resultado { eventos: Evento[]; estado: 'bien' | 'casi' | 'mal'; titulo: string; texto: string; pista?: Paso }

export function mensajeDe(r: Rubro, c: Caso) { return c === 'normal' ? r.mensaje : c === 'incompleto' ? r.falta.mensaje : r.raro.pregunta; }
/** «4 personas, hoy, 8:00 p. m.»: en una frase solo la primera palabra lleva mayúscula. */
const enFrase = (d: readonly string[]) => d.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(', ');

export function correr(flujo: Paso[], caso: Caso, r: Rubro): Resultado {
  const ev: Evento[] = [{ paso: 'entrada', quien: 'cliente', que: 'Escribe', chat: mensajeDe(r, caso) }];
  const tiene = (p: Paso) => flujo.includes(p), detalle = enFrase(r.datos);
  let datos = false, cupo = false, confirmado = false, avisado = false, recordado = false;
  for (const p of flujo) {
    if (p === 'leer') {
      if (caso === 'raro') {
        ev.push({ paso: p, quien: 'zip', que: 'Reconoce que no es una reserva y lo pasa a una persona', chat: 'Eso lo ve mejor una persona del equipo. Ya le avisé y te responde por aquí.' });
        ev.push({ paso: p, quien: 'equipo', que: 'Recibe el caso y responde', equipo: ['Te necesitan en un chat', r.raro.aviso] });
        return { eventos: ev, estado: 'bien', titulo: 'Zip no inventó una respuesta.', texto: 'Reconoció un caso distinto y se lo pasó a tu equipo. El cliente sabe que alguien le va a responder.' };
      }
      if (caso === 'incompleto') {
        ev.push({ paso: p, quien: 'zip', que: 'Nota que faltan datos y los pregunta', chat: r.falta.pregunta });
        ev.push({ paso: p, quien: 'cliente', que: 'Completa los datos', chat: r.falta.respuesta });
      }
      ev.push({ paso: p, quien: 'zip', que: `Anota: ${detalle}`, nota: detalle });
      datos = true;
    } else if (p === 'agenda') {
      if (datos) { cupo = true; ev.push({ paso: p, quien: 'zip', que: `Encuentra espacio: ${r.aviso[0]}`, nota: `Libre: ${r.aviso[0]}` }); }
      else ev.push({ paso: p, quien: 'zip', que: 'No sabe qué día ni qué hora buscar', nota: 'No sé qué día ni qué hora buscar', mal: true });
    } else if (p === 'responder') {
      if (cupo) { confirmado = true; ev.push({ paso: p, quien: 'zip', que: 'Confirma y separa el espacio', chat: r.respuesta }); }
      else if (datos) ev.push({ paso: p, quien: 'zip', que: 'Responde, pero sin confirmar', chat: 'Recibimos tu pedido. En un momento te confirmamos.', mal: true });
      else ev.push({ paso: p, quien: 'zip', que: 'Saluda sin resolver', chat: '¡Hola! Gracias por escribirnos.', mal: true });
    } else if (p === 'avisar') {
      if (cupo) { avisado = true; ev.push({ paso: p, quien: 'equipo', que: 'Recibe el aviso con todo listo', equipo: r.aviso }); }
      else if (datos) ev.push({ paso: p, quien: 'equipo', que: 'Tiene que revisar la agenda a mano', equipo: ['Pedido por confirmar', detalle], mal: true });
      else ev.push({ paso: p, quien: 'equipo', que: 'Tiene que abrir el chat y leerlo', equipo: ['Mensaje nuevo sin leer', mensajeDe(r, caso)], mal: true });
    } else if (p === 'recordar') {
      if (confirmado) { recordado = true; ev.push({ paso: p, quien: 'zip', que: 'Deja programado el recordatorio', nota: 'Más tarde, antes de la hora', chat: r.recordatorio }); }
      else ev.push({ paso: p, quien: 'zip', que: 'No hay nada confirmado que recordar', nota: 'Todavía no hay nada que recordar', mal: true });
    }
  }
  const fin = (estado: Resultado['estado'], titulo: string, texto: string, pista?: Paso): Resultado => ({ eventos: ev, estado, titulo, texto, pista });
  if (caso === 'raro') return fin('mal', 'La pregunta quedó en el aire.', 'Nadie leyó de qué se trataba. Con «Sacar los datos», Zip reconoce cuándo pasarle el caso a una persona.', 'leer');
  if (!tiene('responder')) return fin('mal', 'El cliente nunca recibió respuesta.', 'Tu flujo trabaja por dentro, pero el cliente no lo sabe. Agrega «Responder al cliente».', 'responder');
  if (!tiene('leer')) return fin('mal', 'Zip respondió sin entender el pedido.', 'Agrega «Sacar los datos» al inicio para que sepa qué le están pidiendo.', 'leer');
  if (!confirmado) {
    if (!tiene('agenda')) return fin('casi', 'El cliente se quedó esperando.', 'Zip entendió el pedido, pero nadie revisó si había espacio. Agrega «Revisar la agenda» antes de responder.', 'agenda');
    // El paso está, pero en mal lugar.
    if (!cupo) return fin('casi', 'Zip miró la agenda a ciegas.', 'Todavía no sabía qué día ni qué hora buscar. Mueve «Sacar los datos» antes de «Revisar la agenda».', 'leer');
    return fin('casi', 'Respondió antes de mirar la agenda.', 'El orden importa: mueve «Responder al cliente» después de «Revisar la agenda».', 'responder');
  }
  if (!avisado) return tiene('avisar')
    ? fin('casi', 'El aviso salió demasiado pronto.', 'Tu equipo recibió un pedido por confirmar, no la reserva. Mueve «Avisar al equipo» después de «Revisar la agenda».', 'avisar')
    : fin('casi', 'El cliente va a llegar y nadie lo sabe.', 'La reserva quedó confirmada, pero tu equipo no se enteró. Agrega «Avisar al equipo».', 'avisar');
  if (recordado) return fin('bien', 'Todo quedó cerrado.', 'Reserva confirmada, equipo avisado y recordatorio programado. Nadie tuvo que copiar un dato.');
  if (tiene('recordar')) return fin('casi', 'El recordatorio no tenía qué recordar.', 'Se programó antes de confirmar la reserva. Mueve «Programar recordatorio» al final.', 'recordar');
  return fin('bien', 'Reserva confirmada y equipo avisado.', 'Nadie tuvo que copiar un dato. ¿Y si el cliente se olvida? Prueba con el recordatorio.', 'recordar');
}
