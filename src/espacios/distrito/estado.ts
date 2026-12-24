/** Lo que la página y la ciudad comparten. */
export const estado = {
  /** Lugares ya respondidos (id de la solución). */
  hechos: new Set<string>(),
  /** Dirección que pide el teclado, de -1 a 1. */
  dir: [0, 0] as [number, number],
  /** Destino pedido desde la lista o un enlace: id de la solución. La escena lo toma y lo borra. */
  ir: null as string | null,
  /** Vista aérea. */
  mapa: false,
  /** Lugar al que Zip está entrando: la cámara se acerca a la puerta. */
  entra: null as string | null,
  /** La escena avisa: llegó a un lugar (o se alejó, null). */
  alLlegar: null as ((id: string | null) => void) | null,
  /** Tocaron un edificio desde la portada. */
  alElegir: null as ((id: string) => void) | null,
  /** Zip ya se movió: la ayuda puede guardarse. */
  alMover: null as (() => void) | null,
};
