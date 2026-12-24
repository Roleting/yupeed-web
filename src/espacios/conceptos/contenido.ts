/** Prototipos propios, con datos de ejemplo. Ninguno es un proyecto de cliente: cuando haya uno autorizado, se agrega aquí con su permiso. */
export interface Concepto { id: string; nombre: string; texto: string }
export const CONCEPTOS: Concepto[] = [
  { id: 'automatizaciones', nombre: 'El que contesta', texto: 'Lee el mensaje, busca un espacio libre, confirma y avisa a tu equipo. Si le falta un paso, el cliente se queda esperando.' },
  { id: 'comercio', nombre: 'La tienda de bolsillo', texto: 'Llenas la bolsa, eliges cómo recibirla y el pedido sale con todo lo que hace falta para prepararlo.' },
  { id: 'sistemas', nombre: 'El que cuenta', texto: 'Registras una venta y baja el stock. Cuando algo está por acabarse, la compra ya está pedida.' },
  { id: 'comercial', nombre: 'El que no se olvida', texto: 'Arma una cotización, la imprime y te dice a quién toca llamar hoy.' },
];
