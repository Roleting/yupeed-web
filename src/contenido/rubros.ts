/** Ejemplos por rubro. Todos son simulaciones con datos ficticios. */
export interface Rubro {
  id: string;
  nombre: string;
  negocio: string;
  edificio: 'restaurante' | 'dental' | 'estetica' | 'taller';
  mensaje: string;
  datos: [string, string, string];
  respuesta: string;
  recurso: string;
  recursos: [string, string, string, string];
  horas: [string, string, string, string];
  /** Casilla libre elegida: fila, columna. */
  libre: [number, number];
  aviso: [string, string];
  raro: { pregunta: string; aviso: string };
  falta: { mensaje: string; pregunta: string; respuesta: string };
  recordatorio: string;
  momentos: { hora: string; titulo: string; texto: string }[];
}
export const RUBROS: Rubro[] = [
  {
    id: 'restaurante', nombre: 'Restaurante', negocio: 'un restaurante', edificio: 'restaurante',
    mensaje: '¿Tienen mesa para 4 hoy a las 8?', datos: ['4 personas', 'Hoy', '8:00 p. m.'],
    respuesta: '¡Listo! Mesa para 4 hoy a las 8:00 p. m. Te esperamos.',
    recurso: 'Mesas', recursos: ['Mesa 2', 'Mesa 4', 'Mesa 5', 'Mesa 7'], horas: ['7:00', '7:30', '8:00', '8:30'], libre: [2, 2],
    aviso: ['Mesa 5, 8:00 p. m.', '4 personas'],
    raro: { pregunta: '¿Puedo llevar a mi perro?', aviso: 'Pregunta fuera de lo común: ¿aceptan perros?' },
    falta: { mensaje: 'Hola, quiero reservar', pregunta: '¡Claro! ¿Para cuántas personas y a qué hora?', respuesta: 'Para 4, hoy a las 8' },
    recordatorio: 'Te recordamos tu mesa de hoy a las 8:00 p. m. ¿Confirmas?',
    momentos: [
      { hora: '1:15 p. m.', titulo: 'En plena hora punta', texto: 'Llegan tres mensajes a la vez. Tu equipo sirve; las reservas se anotan solas.' },
      { hora: '5:30 p. m.', titulo: 'Antes de abrir para la cena', texto: 'Cada mesa de la noche recibe su recordatorio y tú ves quién confirmó.' },
      { hora: '11:40 p. m.', titulo: 'Con el local cerrado', texto: 'Alguien pregunta por mañana. Se va a dormir con su mesa reservada.' },
    ],
  },
  {
    id: 'dental', nombre: 'Clínica dental', negocio: 'una clínica dental', edificio: 'dental',
    mensaje: '¿Hay cita para limpieza mañana a las 10?', datos: ['Limpieza', 'Mañana', '10:00 a. m.'],
    respuesta: '¡Listo! Limpieza mañana a las 10:00 a. m. Llega 10 minutos antes.',
    recurso: 'Sillones', recursos: ['Sillón 1', 'Sillón 2', 'Sillón 3', 'Rayos X'], horas: ['9:00', '9:30', '10:00', '10:30'], libre: [1, 2],
    aviso: ['Sillón 2, 10:00 a. m.', 'Limpieza'],
    raro: { pregunta: 'Me duele mucho una muela', aviso: 'Paciente con dolor: llamar ahora' },
    falta: { mensaje: 'Hola, quiero una cita', pregunta: '¡Claro! ¿Para qué tratamiento y qué día?', respuesta: 'Limpieza, mañana a las 10' },
    recordatorio: 'Mañana tienes limpieza a las 10:00 a. m. ¿Confirmas?',
    momentos: [
      { hora: '10:20 a. m.', titulo: 'Con pacientes en sala', texto: 'La recepción atiende a quien está al frente. Las citas nuevas se agendan solas.' },
      { hora: '6:00 p. m.', titulo: 'La tarde anterior', texto: 'Cada paciente de mañana recibe su recordatorio. Si alguien cancela, el horario se libera.' },
      { hora: '10:50 p. m.', titulo: 'Con la clínica cerrada', texto: 'Alguien pide cita desde su casa. Mañana ya está en la agenda.' },
    ],
  },
  {
    id: 'estetica', nombre: 'Centro de estética', negocio: 'un centro de estética', edificio: 'estetica',
    mensaje: '¿Tienen cita para uñas el sábado a las 4?', datos: ['Manicure', 'Sábado', '4:00 p. m.'],
    respuesta: '¡Listo! Manicure el sábado a las 4:00 p. m. Te atiende Camila.',
    recurso: 'Equipo', recursos: ['Camila', 'Lucía', 'Andrea', 'Cabina 1'], horas: ['3:00', '3:30', '4:00', '4:30'], libre: [0, 2],
    aviso: ['Camila, 4:00 p. m.', 'Manicure'],
    raro: { pregunta: 'Soy alérgica al acrílico', aviso: 'Clienta con alergia: revisar antes de la cita' },
    falta: { mensaje: 'Hola, quiero una cita', pregunta: '¡Claro! ¿Qué servicio y qué día te acomoda?', respuesta: 'Manicure, sábado a las 4' },
    recordatorio: 'El sábado tienes manicure a las 4:00 p. m. ¿Confirmas?',
    momentos: [
      { hora: '11:00 a. m.', titulo: 'Con las manos ocupadas', texto: 'Nadie suelta el esmalte para contestar. La cita se agenda igual.' },
      { hora: '4:30 p. m.', titulo: 'El día anterior', texto: 'Sale el recordatorio de cada cita y tú ves los espacios que quedan.' },
      { hora: '9:45 p. m.', titulo: 'Fuera de horario', texto: 'La clienta elige su hora desde el sofá. Tú lo ves al abrir.' },
    ],
  },
  {
    id: 'taller', nombre: 'Taller mecánico', negocio: 'un taller mecánico', edificio: 'taller',
    mensaje: '¿Puedo llevar mi auto a afinar el lunes a las 9?', datos: ['Afinamiento', 'Lunes', '9:00 a. m.'],
    respuesta: '¡Listo! Afinamiento el lunes a las 9:00 a. m. Trae tu tarjeta de propiedad.',
    recurso: 'Bahías', recursos: ['Bahía 1', 'Bahía 2', 'Bahía 3', 'Elevador'], horas: ['8:00', '8:30', '9:00', '9:30'], libre: [1, 2],
    aviso: ['Bahía 2, 9:00 a. m.', 'Afinamiento'],
    raro: { pregunta: 'Se quedó sin frenos en la Panamericana', aviso: 'Urgencia en ruta: llamar ahora' },
    falta: { mensaje: 'Hola, necesito una cita', pregunta: '¡Claro! ¿Qué servicio necesitas y qué día?', respuesta: 'Afinamiento, lunes a las 9' },
    recordatorio: 'El lunes a las 9:00 a. m. te esperamos para el afinamiento. ¿Confirmas?',
    momentos: [
      { hora: '9:30 a. m.', titulo: 'Debajo de un auto', texto: 'Nadie se limpia las manos para responder. La cita entra sola en la bahía libre.' },
      { hora: '3:00 p. m.', titulo: 'Cuando el auto está listo', texto: 'El dueño recibe el aviso para recogerlo sin que nadie tenga que llamar.' },
      { hora: '8:20 p. m.', titulo: 'Con la cortina abajo', texto: 'Alguien agenda para el lunes. A primera hora ya sabes qué auto llega.' },
    ],
  },
];
