export const PASOS = [
  { t: 'Cae una pregunta', d: 'Alguien te escribe, a la hora que sea. Zip la recibe.' },
  { t: 'Recorre tus documentos', d: 'La onda pasa por lo que tú le diste: precios, horario, políticas. Por nada más.' },
  { t: 'Se detiene en la línea exacta', d: 'El documento que lo sabe sube y se enciende. Zip lee esa línea y no agrega nada.' },
  { t: 'Vuelve con la respuesta y su fuente', d: 'Tu cliente lee la respuesta. Tú ves de qué documento y de qué línea salió.' },
  { t: '¿Ninguno lo sabe? Llama a una persona', d: 'La onda vuelve vacía. Zip no adivina: te pasa la pregunta a ti.' },
];
/** Fracción del recorrido donde empieza cada paso, después del primero. La página y la cámara usan los mismos cortes. */
export const CORTES = [0.12, 0.42, 0.615, 0.79];
/** Preguntas que caen al agua en la entrada y en el cierre: texto, documento que la contesta (orden de DOCS) y línea. */
export const SUELTAS: [string, number, number][] = [['¿Cuánto cuesta?', 0, 0], ['¿Atienden hoy?', 1, 0], ['¿Hacen envíos?', 4, 2], ['¿Tiene garantía?', 3, 0], ['¿Aceptan Yape?', 4, 0], ['¿Dónde quedan?', 1, 3], ['¿Dan factura?', 4, 1]];
/** Pregunta y respuesta del paso a paso: salen de los mismos documentos que se editan en la demo. */
export const VIAJE = { pregunta: ['¿Hasta qué hora', 'atienden el sábado?'], sin: ['¿Me hacen', 'un descuento?'] };

/** Ejemplo ficticio: una inmobiliaria a las 11:20 p. m. `ventana`: columna y fila en el frente del edificio, desde arriba. */
export interface Caso { corta: string; quien: string; pregunta: string; respuesta: string; doc: string | null; lineas: [string, string][]; usa: number; ventana: [number, number]; porque: string }
export const CASOS: Caso[] = [
  { corta: 'La cuota', quien: 'Pregunta por el mantenimiento', pregunta: '¿Cuánto se paga de mantenimiento al mes?', respuesta: 'S/ 240 al mes. Incluye agua y vigilancia.', doc: 'Ficha del departamento', lineas: [['Área', '72 m²'], ['Dormitorios', '2'], ['Mantenimiento', 'S/ 240, con agua y vigilancia']], usa: 2, ventana: [0, 1], porque: '' },
  { corta: 'El perro', quien: 'Pregunta por su mascota', pregunta: 'Tengo un perro. ¿Lo aceptan?', respuesta: 'Sí. El edificio acepta hasta dos mascotas por departamento.', doc: 'Reglamento del edificio', lineas: [['Mascotas', 'hasta dos por departamento'], ['Ruidos', 'hasta las 10 p. m.'], ['Mudanzas', 'de lunes a sábado']], usa: 0, ventana: [2, 0], porque: '' },
  { corta: 'La visita', quien: 'Quiere visitarlo', pregunta: '¿Puedo ir a verlo el domingo?', respuesta: 'Los domingos no hay visitas. Son de lunes a sábado, de 9 a. m. a 6 p. m.', doc: 'Horario de visitas', lineas: [['Lunes a sábado', '9 a. m. a 6 p. m.'], ['Domingos', 'no hay visitas'], ['Llevar', 'tu DNI']], usa: 1, ventana: [1, 2], porque: '' },
  { corta: 'Los papeles', quien: 'Quiere alquilarlo', pregunta: '¿Qué me piden para alquilar?', respuesta: 'Tu DNI, tus tres últimas boletas de pago y un mes de garantía.', doc: 'Requisitos de alquiler', lineas: [['Contrato', 'un año'], ['Presentar', 'DNI y tres últimas boletas'], ['Garantía', 'un mes']], usa: 1, ventana: [0, 3], porque: '' },
  { corta: 'El precio', quien: 'Quiere negociar el precio', pregunta: '¿Me lo dejan en S/ 1,500?', respuesta: 'Eso lo decide una persona. Ya le pasé tu propuesta: la verá mañana al abrir.', doc: null, lineas: [], usa: -1, ventana: [2, 2], porque: 'Ningún documento dice cuánto se puede bajar. Zip no negocia: lo pasa.' },
];
