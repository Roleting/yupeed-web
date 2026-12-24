/** Pedido de ejemplo. Todo sale de estas reglas: nada de esto es un cliente real. */
export const PEDIDO = 1042, MAL = 1024, CLIENTE = 'Ana', PRECIO = 59, STOCK = 14;
export const POLOS = [1, 2, 3, 4, 5];
export const polosDe = (n: number) => `${n} ${n === 1 ? 'polo' : 'polos'}`;
export const totalDe = (n: number) => `S/ ${PRECIO * n}`;
/** Las cuatro partes del dato que viajan por el cable. */
export const partes = (n: number) => [String(PEDIDO), CLIENTE, polosDe(n), totalDe(n)];

/** Paso a paso. {n} polos, {t} total, {q} lo que queda en el almacén. */
export const PASOS = [
  { id: 'formulario', t: 'Ana pide por tu web', d: 'Pedido 1042: Ana, {n}, {t}. Es la única vez que alguien lo escribe.' },
  { id: 'hoja', t: 'Tu hoja de cálculo se llena sola', d: 'Cada dato cae en su columna. No hay que abrirla ni pegar nada.' },
  { id: 'almacen', t: 'El almacén descuenta', d: 'Recibe solo lo que le toca: {n}. Había 14, quedan {q}.' },
  { id: 'caja', t: 'La caja ya sabe cuánto cobrar', d: '{t}. Nadie vuelve a sumar ni a preguntar.' },
  { id: 'chat', t: 'Y tu equipo se entera', d: 'El pedido completo llega al chat. De la web hasta aquí, nadie copió nada.' },
];
export const escribir = (t: string, n: number) => t.replace('{n}', polosDe(n)).replace('{t}', totalDe(n)).replace('{q}', String(STOCK - n));

/** Ejemplo en una tienda: cuatro lugares donde hoy se copia el mismo pedido. */
export const COPIAS = ['Hoja de cálculo', 'Almacén', 'Caja', 'Chat del equipo'];
/** Copia en la que alguien se equivoca. */
export const FALLA = 1;
export const HOY = [
  'Entra por la web y alguien lo copia en la hoja, en el almacén, en la caja y en el chat.',
  'En el almacén escribe 1024. Los otros tres dicen 1042.',
  'Separan un pedido que no es. Ana llega y sus polos no están.',
];
export const CONECTADO = [
  'Entra por la web y ahí queda escrito. Una vez.',
  'La hoja, el almacén, la caja y el chat reciben el mismo 1042.',
  'Separan lo correcto. Ana llega y se lleva sus polos.',
];
/** Segundo en que empieza cada momento de la historia: hoy y conectado. */
export const TIEMPOS = [[0.6, 1.9, 6.2], [0.9, 2.1, 3.4]];
/** Hoy: segundo en que se empieza a escribir cada copia y cuánto tarda cada cifra. */
export const ESCRIBE = { desde: 0.9, cada: 1.2, cifra: 0.15 }, FIN_HISTORIA = 12;
