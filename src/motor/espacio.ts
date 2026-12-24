import * as THREE from 'three';
import type { Caja, ComoEncaja, Volumen } from './encuadre';
import type { Mundo } from './mundo';
import type { Animo } from './zip';

export type V3 = [number, number, number];

/** Avance de un tramo de la página marcado con data-tramo="nombre". Ya viene suavizado, salvo `y`. */
export interface Tramo {
  /** 0 cuando su borde superior asoma por abajo; 1 cuando toca el borde superior de la pantalla. */
  entra: number;
  /** 0 a 1 mientras se recorre por dentro (tramos más altos que la pantalla, con contenido fijo). */
  dentro: number;
  /** 0 hasta que su borde inferior asoma por abajo; 1 cuando ya salió por arriba. */
  sale: number;
  /** Píxeles, sin suavizar, que su contenido fijo ya subió con la página al terminar el tramo. `m.corrida = t.fuera` despide la escena junto con el texto. */
  fuera: number;
  /** Píxeles recorridos, sin suavizar, desde que su borde superior tocó el de la pantalla (negativo antes de llegar). */
  y: number;
}
export const SIN_TRAMO: Tramo = { entra: 0, dentro: 0, sale: 0, fuera: 0, y: -1e6 };

/** Lo que la página le cuenta a la escena en cada cuadro. */
export interface Cuadro {
  /** Segundos desde el cuadro anterior, ya limitados. */
  dt: number;
  /** Segundos desde que se entró al espacio. */
  t: number;
  /** Composición vertical: teléfono o tableta de pie. */
  movil: boolean;
  /** Sin animaciones: ir directo al estado final, sin vaivenes. */
  calma: boolean;
  /** Cursor suavizado, de -1 a 1 (y hacia arriba). Vale 0 si no hay cursor. */
  px: number;
  py: number;
  /** Punto del teclado bajo el cursor, o null. No lo guardes: se reutiliza. */
  suelo: THREE.Vector3 | null;
  tramo(nombre: string): Tramo;
  hueco(nombre: string): Caja | undefined;
}

/** Una vista de cámara en reposo. El mundo le suma el paralaje del cursor y la suaviza. */
export interface TomaE {
  pos: V3;
  mira: V3;
  /** Peso de 0 a 1 sobre las tomas anteriores de la misma llamada. La primera siempre pesa 1. */
  k?: number;
  /** Cuánto mueve el cursor la cámara: lado y altura, en unidades del mundo. */
  paralaje?: [number, number];
  /** Hueco libre de la página (data-hueco) donde debe caber `volumen`. */
  hueco?: string;
  volumen?: Volumen | Volumen[];
  como?: ComoEncaja;
  /** Ángulo de visión vertical. Por defecto 32. Pequeño y con la cámara lejos, la vista se vuelve isométrica. */
  fov?: number;
  /** Hacia dónde es arriba. Para mirar desde el techo: [0, 0, -1]. */
  arriba?: V3;
  /** Niebla: distancia donde empieza y donde termina. */
  niebla?: [number, number];
}

export interface Actor {
  /** Una de las ocho herramientas o 'gato'. */
  forma: string;
  x: number;
  z: number;
  /** Altura extra sobre el teclado. Por defecto 0: apoyado. */
  y?: number;
  escala: number;
  /** Giro sobre su eje vertical. Con giroX = -π/2 queda acostado mirando al techo y su rumbo lo da giroZ. */
  giro?: number;
  giroX?: number;
  giroZ?: number;
  /** Qué tan rápido llega a su sitio. Por defecto 6; 99 lo pone al instante. */
  rapidez?: number;
  /** Para la muñeca del brazo (forma 'automatizaciones'). */
  objetivo?: V3 | null;
  /** Radio y fuerza (0 a 1) de la sombra en el suelo. */
  sombra?: [number, number];
  /** Ánimo cuando no está haciendo un gesto (solo se nota en el gato y en su rostro). */
  animo?: Animo;
}

/**
 * Escena 3D de un espacio. Se crea la primera vez que se entra y se conserva.
 * En `actualizar` se dice, cada cuadro, dónde está Zip (m.actor), desde dónde mira la cámara (m.camara)
 * y qué luz hay (m.ambiente). El mundo lo suaviza y se encarga de las transiciones entre espacios.
 */
export abstract class Espacio {
  /** Todo lo propio va aquí. Se hunde y se oculta solo al salir. */
  readonly grupo = new THREE.Group();
  constructor(protected readonly m: Mundo) {}
  /** Prepara mallas y texturas. Se llama una sola vez. */
  iniciar(): Promise<void> | void {}
  /** Al entrar, antes del primer cuadro: relieve del teclado y estado inicial. */
  entrar(): void {}
  salir(): void {}
  /** La pantalla cambió de composición (vertical o apaisada) o de tamaño. */
  alMedir?(): void;
  abstract actualizar(c: Cuadro): void;
  /** Clic o toque en una zona libre de la página. Devuelve true si lo usó. */
  alTocar?(x: number, y: number): boolean;
  /** Cursor sobre una zona libre. Devuelve true para mostrar la mano. */
  alPasar?(x: number, y: number): boolean;
  /** Arrastre sobre un elemento con data-arrastra: píxeles desde el evento anterior. fase: 0 empieza, 1 sigue, 2 suelta. */
  alArrastrar?(dx: number, dy: number, fase: 0 | 1 | 2, x: number, y: number): void;
}
export type ClaseEspacio = new (m: Mundo) => Espacio;
