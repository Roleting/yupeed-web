/**
 * La página que Zip imprime sobre el teclado: cada letra es una tecla.
 * «#» grafito, «o» lavanda, «-» lila, espacio en blanco. Se lee desde arriba.
 */
const ARTE = [
  ' ################## ',
  '#  ooo             #',
  '#  o o  ######  #  #',
  '#  ooo          #  #',
  '#     o            #',
  ' ################## ',
  '                    ',
  '#########  ooooooooo',
  '#########  oo     oo',
  '           o  ###  o',
  '-------    o ##### o',
  '-----      ooooooooo',
  '                    ',
  '------ ------ ------',
  '--##-- --##-- --##--',
  '-####- -####- -####-',
  '------ ------ ------',
  '                    ',
  'oooooooooo    ##### ',
  'oo######oo    ##### ',
  'oooooooooo    #     ',
];
export const COLS = 20, FILAS = ARTE.length, X0 = -10, Z0 = -10;
/** Filas que imprime cada pasada de Zip: buscador, portada, dudas y contacto. */
export const FRANJAS: [number, number][] = [[0, 5], [7, 11], [13, 16], [18, 20]];
export type Tinta = 0 | 1 | 2 | 3; // nada, grafito, lavanda, lila
export function tinta(col: number, fila: number): Tinta {
  const c = ARTE[fila]?.[col];
  return c === '#' ? 1 : c === 'o' ? 2 : c === '-' ? 3 : 0;
}
export const franjaDe = (fila: number) => FRANJAS.findIndex(([a, b]) => fila >= a && fila <= b);
/** Zonas que se levantan como bloques en el ejemplo. */
export type Zona = 'titulo' | 'foto' | 'carta0' | 'carta1' | 'carta2' | 'boton' | 'otro';
export function zonaDe(col: number, fila: number): Zona {
  if (fila >= 7 && fila <= 11) return col >= 11 ? 'foto' : 'titulo';
  if (fila >= 13 && fila <= 16) return col < 6 ? 'carta0' : col >= 7 && col < 13 ? 'carta1' : col >= 14 ? 'carta2' : 'otro';
  if (fila >= 18 && col < 10) return 'boton';
  return 'otro';
}
