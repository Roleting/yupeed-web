/** Cortes del paso a paso, en fracción del recorrido. La guía de envío y la escena cambian en el mismo punto. */
export const CORTES = [0, 0.24, 0.39, 0.62, 0.83];
/** Momento en que cae cada sello: elegido, pagado, empacado, en camino y el final. */
export const SELLOS = [0.07, 0.31, 0.585, 0.68, 0.945];
/** Lugares del recorrido, en unidades del mundo contadas desde la base de la góndola. */
export const BOLSA = 4.7, LLEGADA = 22.6, PUERTA = 25.4, TIENDA = 41, MOSTRADOR = 56, DESPEDIDA = 71, FIN_GONDOLA = 8.6;
export const tramoDePaso = (d: number) => { let i = 0; CORTES.forEach((c, k) => { if (d >= c) i = k; }); return i; };
/** Dirección de muestra que también va impresa en la caja. */
export const DIRECCION = 'Av. Los Jazmines 340';
