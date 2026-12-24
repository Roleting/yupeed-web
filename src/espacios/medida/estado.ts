import type { Tipo } from './logica';
import type { Fila } from './quesera';

/** Dónde va cada caso de prueba al caer por el cubo: capa a la que llegó (-1 espera arriba, 0 Cuando, 1 Si, 2 Entonces) y cómo terminó. */
export interface Ficha { capa: number; fin: '' | 'bien' | 'molesta' | 'atasca' | 'frena' }
export interface Rect { x: number; y: number; w: number; h: number }

/** Lo que la página y la escena 3D comparten. La página escribe; la escena lee en cada cuadro (y avisa con las funciones `al…`). */
export const estado = {
  /* ---- Entrada: el cubo de juguete */
  /** Giros pedidos desde los botones: [capa de arriba abajo, cuartos]. La escena los consume. */
  pide: [] as [number, number][],
  /** Una capa encajó. losa: 1, 2 o 3 teclas de lado; 0, a medida (el cubo quedó armado). luz: 0 grafito, 1 morado, 2 lavanda, 3 blanco. */
  alEncajar: null as ((e: { capa: number; losa: number; luz: number }) => void) | null,

  /* ---- Potencias de diez */
  /** 0 tarea, 1 proceso, 2 negocio, 3 sistema, 4 la escala que sigue. */
  nivel: 0,

  /* ---- Quesera */
  llegadas: [] as Fila[],
  /** true: el programa hecho a su medida. false: uno de ventas cualquiera. */
  aMedida: true,
  /** Intentos con el programa ajeno: cada uno hace rebotar un porongo. */
  intentos: 0,
  /** Lugar de la página (en píxeles) al que vuela el audio para volverse fila. */
  destino: null as { x: number; y: number } | null,

  /* ---- Reglas */
  /** Cuartos de vuelta de cada capa: Cuando, Si, Entonces. La cara elegida es el resto entre 4. */
  vueltas: [0, 0, 0],
  alGirar: null as ((capa: number, cuartos: number) => void) | null,
  tipo: 'sirve' as Tipo,
  fichas: [] as Ficha[],

  /* ---- Cierre */
  /** 0 tarea, 1 proceso, 2 todo el negocio, 3 todavía no sé. */
  talla: 0,
  boton: 0,
};
