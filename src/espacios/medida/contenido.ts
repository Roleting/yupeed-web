/** Potencias de diez: qué hacemos en cada escala. */
export const ESCALAS = [
  { t: 'Una tarea', d: 'Miramos cómo trabajas hoy, de cerca y sin suponer nada.', marco: 'una tarea', regla: '1 tecla' },
  { t: 'Un proceso', d: 'Ponemos tus tareas en fila y dibujamos el proceso contigo.', marco: 'un proceso', regla: '7 teclas' },
  { t: 'Tu negocio', d: 'Lo armamos por partes. Cada parte la pruebas tú antes de seguir con la otra.', marco: 'tu negocio', regla: '1 local' },
  { t: 'Tu sistema', d: 'Queda en tus manos. Si algo cambia en tu negocio, se ajusta.', marco: 'tu sistema', regla: '1 cubo' },
];
/** Avance del tramo en el que se detiene cada escala. */
export const PARADA = [0.055, 0.277, 0.5, 0.706];
export const GIRO = 'Y si creces, cambia de escala contigo.';

export const INVITA = 'Gira una capa y cambia la medida de todo.';
export const CAPAS_JUGUETE = ['Chica', 'Mediana', 'Grande'];
export const DICE_LOSA = ['Armado. Cada losa con su medida y todas encajan.', 'Todo en chico.', 'Todo en mediano.', 'Todo en grande.'];
export const DICE_LUZ = ['De noche.', 'Antes de que amanezca.', 'Con la primera luz.', 'A pleno día.'];

export const TALLAS = [
  { t: 'Una tarea', d: 'Chica también vale. Muchas empiezan por una sola tarea que cansa.', cta: 'Cotizar una tarea', apunte: 'una tarea' },
  { t: 'Un proceso', d: 'Varias tareas seguidas. Se dibuja el camino y se arma por partes.', cta: 'Cotizar un proceso', apunte: 'un proceso completo' },
  { t: 'Todo el negocio', d: 'Es grande, así que va por partes. La primera la usas mientras se arma la segunda.', cta: 'Cotizar todo el negocio', apunte: 'todo el negocio, por partes' },
  { t: 'Todavía no sé', d: 'No importa. Para eso es la primera conversación.', cta: 'Conversarlo', apunte: 'todavía no sé el tamaño' },
];
