/** Lo que la página y la escena 3D comparten. La página escribe; la escena lee en cada cuadro. */
export const estado = {
  /** Texto que el teclado escribe en la entrada. */
  nombre: '',
  /** Pregunta elegida en el ejemplo: 0 a 2, o -1. */
  pregunta: -1,
  /** Alguien tocó una tarjeta en la escena: la página elige esa pregunta. */
  alPreguntar: null as ((i: number) => void) | null,
  /** 0 a 1 mientras el cursor está sobre «Cotizar» en el cierre. */
  boton: 0,
};
