import type { IdProducto } from './logica';

/** Lo que la página y la escena 3D comparten. La página escribe; la escena lee en cada cuadro. */
export const estado = {
  /** Entrada: impulso que dan los botones de la góndola y pedido de que Zip elija. */
  empuje: 0,
  elige: 0,
  vacia: 0,
  /** Un producto cayó en la bolsa de la entrada. */
  alLlevar: null as ((id: IdProducto) => void) | null,
  /** Ejemplo: 0 por chat, 1 por tu tienda. */
  meta: 0,
  /** Tocaron la escena del ejemplo: la página cambia de lado. */
  alVoltear: null as (() => void) | null,
  /** Lo escribe la escena: mensajes sueltos ahora mismo y si ya son un solo pedido. */
  mensajes: 0,
  junto: false,
  /** Demo: productos que van en camino a la bolsa y unidades que lleva. */
  cola: [] as { id: IdProducto; color?: string }[],
  unidades: 0,
  /** 1 mientras el cursor está sobre «Cotizar» en el cierre. */
  boton: 0,
};
