/** Lo que la página y la escena 3D comparten. La página escribe; la escena lee en cada cuadro. */
export const estado = {
  /** Entrada: separación de las dos mitades, de 0 (encajadas) a 1 (abiertas). La mueve el imán de la página. */
  abre: 1,
  /** Sube en uno cada vez que encajan: la escena lanza la onda que une los dos colores. */
  encajes: 0,
  /** La escena avisa de un arrastre: píxeles, fase (0 empieza, 1 sigue, 2 suelta), punto y tramo. */
  alTirar: null as ((dx: number, dy: number, fase: 0 | 1 | 2, x: number, y: number, tramo: 'entrada' | 'cierre') => void) | null,
  /** Paso a paso: polos del pedido. Se elige una sola vez, en el formulario. */
  polos: 2,
  /** Ejemplo: 0 hoy, 1 conectado. */
  version: 0 as 0 | 1,
  /** Segundos que lleva contándose esa versión. */
  historia: 0,
  /** Alguien tocó una copia en la escena: la página cambia de versión. */
  alVoltear: null as (() => void) | null,
  /** Dónde corta la costura el borde lejano del teclado, en píxeles: ahí se parte el fondo de la página. */
  costura: 0,
  /** Demo: 0 a 1 según las herramientas que ya reciben el pedido. */
  uniones: 0,
  /** Demo: sube en uno con cada cable enchufado o pedido entregado. */
  toques: 0,
  /** Cierre: cuánto cerró la persona a mano (0 a 1), o -1 si manda el desplazamiento. */
  cremallera: -1,
  /** 0 a 1 mientras el cursor o el foco está sobre «Cotizar». */
  boton: 0,
};
