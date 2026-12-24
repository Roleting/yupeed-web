/** Partes de Zip que ya encajaron, una por persona, y la que está bajo el cursor. */
export const estado = { unidas: [false, false, false] as boolean[], mira: -1, alUnir: null as ((i: number) => void) | null };
