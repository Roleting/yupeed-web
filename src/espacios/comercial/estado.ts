import type { EnPie } from './logica';

/** Lo que la página y la escena 3D comparten. La página escribe; la escena lee en cada cuadro. */
export const estado = {
  /* ---- Entrada */
  /** Líneas impresas en la cinta, de la más vieja a la más nueva. */
  cinta: ['S/ 0'] as string[],
  /** Sube con cada número marcado y con cada borrado: la escena reacciona cuando cambian. */
  marcas: 0, cortes: 0,
  /** Última cifra marcada y cifra con el foco del teclado (-1 ninguna). */
  cifra: -1, foco: -1,
  /** Alguien pisó un número en la escena. */
  alPulsar: null as ((d: number) => void) | null,
  /* ---- Papel de los pasos, en píxeles */
  /** Ancho de la tira, distancia de su borde al inicio del tramo y altura de la ranura en pantalla. */
  tira: { ancho: 460, arriba: 100, ranura: 560 },
  /** Hoja final: lugar en el que se queda quieta y tamaño. */
  hoja: { y: 60, alto: 480 },
  /** Centro del sello, desde el borde superior de la tira y desde su eje. */
  sello: { x: 0, y: 1200 },
  /** Paso que se está leyendo: 0 a 5, con decimales. Negativo antes de empezar. */
  paso: -1,
  /** La hoja de la página ya fue reemplazada por la que se dobla. */
  doblando: false,
  /** Dibuja en un lienzo lo mismo que muestra la hoja de la página. */
  calcar: null as ((x: CanvasRenderingContext2D, w: number, h: number) => void) | null,
  /* ---- Ejemplo */
  dia: 0, seguimiento: false,
  papeles: [] as EnPie[],
  alElegirPapel: null as ((i: number) => void) | null,
  /* ---- Demo */
  /** Píxeles de boleta que ya salieron de la ranura, su ancho y renglones impresos. */
  salio: 0, boletaAncho: 340, renglon: 0,
  /* ---- Cierre */
  /** Lo que escribe el teclado al final. */
  letrero: 'S/ ?',
  boton: 0,
};
