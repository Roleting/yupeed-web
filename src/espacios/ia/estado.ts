import { negocioInicial, type Negocio } from './logica';

/** Lo que la página y la escena 3D comparten. La página escribe; la escena lee en cada cuadro. */
export const estado = {
  /** Conversación elegida en el ejemplo: 0 a 4, o -1. */
  ventana: -1,
  /** Alguien tocó una ventana del edificio: la página elige esa conversación. */
  alElegir: null as ((i: number) => void) | null,
  /** Las ondas de dos preguntas se cruzaron, y al menos una la soltó la persona. */
  alCruzar: null as (() => void) | null,
  /** La persona soltó una pregunta en el agua. */
  alSoltar: null as (() => void) | null,
  /** Documentos de la demo: los mismos que flotan en el paso a paso. `version` sube cuando cambian. */
  negocio: negocioInicial() as Negocio,
  version: 0,
  /** 0 a 1 mientras el cursor o el foco están sobre «Cotizar» en el cierre. */
  boton: 0,
};
