import type { Bloque } from './logica';

export const PASOS = [
  { t: 'Te buscan', d: 'En Google, o tocan el enlace de tu perfil. Llegan con una pregunta en la cabeza.' },
  { t: 'Entienden qué haces', d: 'La primera pantalla lo dice sin rodeos: qué ofreces, para quién y dónde estás.' },
  { t: 'Resuelven sus dudas', d: 'Precio, horario y dirección a la vista. No tienen que preguntarte lo mismo de siempre.' },
  { t: 'Te escriben', d: 'El botón está a mano y el mensaje te llega con lo que les interesa.' },
];
/** Ejemplo ficticio: un centro de estética. */
export const PREGUNTAS = [
  { corta: '¿Cuánto cuesta?', pregunta: '¿Cuánto cuesta el manicure?', respuesta: ['Manicure', 'S/ 35'], lee: 'Precios a la vista: manicure, S/ 35. Nadie tuvo que contestar.' },
  { corta: '¿Atienden hoy?', pregunta: '¿Atienden hoy hasta tarde?', respuesta: ['Lunes a sábado', '9 a. m. a 8 p. m.'], lee: 'Horario al día: lunes a sábado, de 9 a. m. a 8 p. m.' },
  { corta: '¿Dónde quedan?', pregunta: '¿Dónde quedan?', respuesta: ['Jr. Las Flores 120', 'Cómo llegar'], lee: 'Dirección con mapa: Jr. Las Flores 120. Un toque y ya va en camino.' },
];
/** Contenido de muestra de cada bloque de la página armada. {n} es el nombre del negocio. */
export const MUESTRA: Record<Bloque, string> = {
  portada: '<div class="m-portada"><b>{n}</b><span>Uñas, cejas y cabello</span></div>',
  servicios: '<div class="m-serv"><span>Manicure</span><span>Cejas</span><span>Color</span></div>',
  precios: '<dl class="m-precios"><div><dt>Manicure</dt><dd>S/ 35</dd></div><div><dt>Cejas</dt><dd>S/ 25</dd></div></dl>',
  fotos: '<div class="m-fotos"><i></i><i></i><i></i></div>',
  horario: '<div class="m-hora"><span>Lun. a sáb.<br>9 a 8</span><i></i></div>',
  opiniones: '<div class="m-opina"><i></i><span>Aquí van las opiniones reales de tus clientes</span></div>',
  preguntas: '<div class="m-preg"><span>¿Puedo ir sin cita?</span><span>¿Cómo pago?</span></div>',
  contacto: '<div class="m-boton"><span>Escríbenos</span></div>',
};
