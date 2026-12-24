import { limitar } from '../../app/dom';

/** Momentos del corte por capas, en fracción del recorrido. Los leen la página (rótulos) y la escena. */
export const JUNTA: [number, number] = [0.02, 0.2], ABRE: [number, number] = [0.24, 0.37], PISOS: [number, number] = [0.37, 0.93];
const PASO_PISO = (PISOS[1] - PISOS[0]) / 4;
/** Piso que recorre la venta: -1 antes de entrar, 4 cuando ya pasó por todos. */
export const pisoEn = (t: number) => (t < PISOS[0] ? -1 : t >= PISOS[1] ? 4 : Math.floor((t - PISOS[0]) / PASO_PISO + 1e-6));
/** Avance de 0 a 1 dentro de un piso. */
export const enPiso = (t: number, f: number) => limitar((t - PISOS[0] - f * PASO_PISO) / PASO_PISO);
