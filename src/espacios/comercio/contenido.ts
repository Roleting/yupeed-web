/** Paso a paso: qué pasa en cada renglón de la guía de envío. */
export const PASOS = [
  { rotulo: 'Producto y talla', valor: 'Zapatillas negras, talla 38', nota: 'Tu cliente solo ve las tallas que de verdad te quedan.', sello: 'Elegido' },
  { rotulo: 'Pago', valor: 'S/ 159, billetera digital', nota: 'Paga ahí mismo. A ti te llega el aviso con el pedido ya armado.', sello: 'Pagado' },
  { rotulo: 'Dirección', valor: 'Av. Los Jazmines 340', nota: 'La escribe una sola vez, con distrito y referencia. Sale en la etiqueta.', sello: 'Empacado' },
  { rotulo: 'Estado', valor: 'En camino', nota: 'Cambias el estado y tu cliente se entera sin preguntarte.', sello: 'En camino' },
];
/** Ejemplo ficticio: el mismo pedido contado por chat. Pregunta del cliente y respuesta de la tienda. */
export const CHAT: [string, string][] = [
  ['¿Hay talla M?', 'Déjame revisar'],
  ['¿Cuánto es?', 'S/ 45 más envío'],
  ['¿Hacen envíos?', 'Sí, ¿a dónde?'],
  ['¿A qué cuenta?', 'Ya te la paso'],
  ['¿Ya salió?', 'Te averiguo'],
];
/** Lo que dice la consola en cada lado del control. */
export const LADOS = ['Tienda de ropa de ejemplo. Cinco preguntas y cinco respuestas para vender un polo.', 'Talla, precio y envío ya estaban a la vista: diez burbujas dobladas en una caja.'];
export const ETIQUETA = ['Polo, talla M', 'S/ 45 + S/ 10 de envío', 'Jr. Las Flores 120', 'Pagado', 'Sale hoy a las 5'];
