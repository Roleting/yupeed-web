import type { ClaseEspacio, Espacio, Tramo } from '../motor/espacio';

/** Lo que la página le presta a cada espacio. */
export interface Contexto {
  /** Escena 3D de este espacio, o null si no hay 3D o todavía no carga. Pídela cada vez; no la guardes. */
  escena<T extends Espacio>(): T | null;
  /** Sin animaciones (preferencia del equipo o del menú). Consúltalo cada vez: puede cambiar. */
  readonly calma: boolean;
  /** Gesto breve de Zip. */
  zip(gesto: 'asiente' | 'saluda' | 'salta' | 'duda'): void;
  /** Onda en el teclado que nace en Zip. */
  golpe(fuerza?: number): void;
  irA(hash: string): void;
  /** Guarda lo que la persona armó en la demo: si pide cotizar, puede adjuntarlo a su mensaje. */
  apuntar(texto: string): void;
  /** Avance de un tramo (data-tramo) con el desplazamiento de este instante. Funciona también sin 3D. */
  tramo(nombre: string): Tramo;
  /** Vuelve a medir tramos y huecos. Solo hace falta si algo se movió sin cambiar de tamaño. */
  medir(): void;
}
export interface Control {
  alEntrar?(ancla: string): void;
  alSalir?(): void;
  alCambiarCalma?(calma: boolean): void;
  /** La página se movió o cambió de medidas. */
  alDesplazar?(): void;
  /** En cada cuadro del 3D, después de mover la escena (para rótulos que siguen a un objeto). */
  cuadro?(dt: number): void;
}
export type IniciarVista = (raiz: HTMLElement, ctx: Contexto) => Control | void;
export interface DefEspacio {
  /** Título de la pestaña. */
  titulo?: string;
  /** Ambiente con el que recibe: 0 grafito, 0.4 morado, 0.72 lavanda, 1 blanco. */
  luz: number;
  vista?: () => Promise<{ iniciar: IniciarVista }>;
  escena: () => Promise<{ default: ClaseEspacio }>;
}
