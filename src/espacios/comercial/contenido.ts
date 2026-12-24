/** Ejemplo ficticio: la cotización de un taller, impresa paso a paso. Los montos cuadran con la lista de precios de la demo. */
export const PEDIDO = [
  { t: 'Pastillas de freno', n: 1, importe: 18000 },
  { t: 'Horas de trabajo', n: 2, importe: 9000 },
  { t: 'Foco delantero', n: 1, importe: 2790 },
];
export const TOTAL = PEDIDO.reduce((s, p) => s + p.importe, 0);
/** Semana del paso 4: cuándo se envía y cuándo se recuerda. */
export const SEMANA = [
  { d: 'Lun', que: 'Sale' }, { d: 'Mar', que: '' }, { d: 'Mié', que: 'Recordatorio' }, { d: 'Jue', que: '' }, { d: 'Vie', que: 'Vence' },
];
