/**
 * Reglas de la demo: una tienda de bicicletas de ejemplo con cinco documentos.
 * Todo se deduce de dos cosas, los documentos y las preguntas: por eso la conversación, el gráfico y la conclusión no se pueden contradecir.
 * Sin interfaz: se prueba solo.
 */
export type IdDoc = 'precios' | 'horario' | 'cambios' | 'garantia' | 'frecuentes';
export type IdDato = 'bici' | 'mantenimiento' | 'parche' | 'casco' | 'cierre' | 'cierreSabado' | 'plazo' | 'cuadro' | 'taller' | 'envio' | 'demora';
interface DefDato { inicial: number; min: number; max: number; paso: number; nombre: string; ver(n: number): string }

const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const soles = (n: number) => (n === 0 ? 'gratis' : `S/ ${miles(n)}`);
export const hora = (h: number) => `${h > 12 ? h - 12 : h} ${h >= 12 ? 'p. m.' : 'a. m.'}`;
const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const dias = (n: number) => cuenta(n, 'día', 'días'), meses = (n: number) => cuenta(n, 'mes', 'meses');
export const ABRE = 10;

/** Los números que se pueden cambiar dentro de los documentos. */
export const DATOS: Record<IdDato, DefDato> = {
  bici: { inicial: 890, min: 300, max: 3000, paso: 10, nombre: 'el precio de la bicicleta urbana', ver: soles },
  mantenimiento: { inicial: 60, min: 20, max: 300, paso: 5, nombre: 'el precio del mantenimiento', ver: soles },
  parche: { inicial: 12, min: 3, max: 60, paso: 1, nombre: 'el precio de parchar una llanta', ver: soles },
  casco: { inicial: 95, min: 30, max: 400, paso: 5, nombre: 'el precio del casco', ver: soles },
  cierre: { inicial: 20, min: 13, max: 23, paso: 1, nombre: 'la hora de cierre de lunes a viernes', ver: hora },
  cierreSabado: { inicial: 18, min: 13, max: 23, paso: 1, nombre: 'la hora de cierre del sábado', ver: hora },
  plazo: { inicial: 7, min: 1, max: 60, paso: 1, nombre: 'el plazo para cambios', ver: dias },
  cuadro: { inicial: 12, min: 3, max: 60, paso: 3, nombre: 'la garantía del cuadro', ver: meses },
  taller: { inicial: 30, min: 5, max: 180, paso: 5, nombre: 'la garantía del taller', ver: dias },
  envio: { inicial: 15, min: 0, max: 80, paso: 1, nombre: 'el precio del envío', ver: soles },
  demora: { inicial: 2, min: 1, max: 15, paso: 1, nombre: 'lo que demora un mantenimiento', ver: dias },
};
export interface Linea { id: string; rotulo: string; dato?: IdDato; fijo?: string; antes?: string }
export interface Doc { id: IdDoc; nombre: string; corto: string; lineas: Linea[] }
export const DOCS: Doc[] = [
  { id: 'precios', nombre: 'Lista de precios', corto: 'Precios', lineas: [
    { id: 'bici', rotulo: 'Bicicleta urbana', dato: 'bici' }, { id: 'mantenimiento', rotulo: 'Mantenimiento', dato: 'mantenimiento' },
    { id: 'parche', rotulo: 'Parchar una llanta', dato: 'parche' }, { id: 'casco', rotulo: 'Casco', dato: 'casco' }] },
  { id: 'horario', nombre: 'Horario y dirección', corto: 'Horario', lineas: [
    { id: 'semana', rotulo: 'Lunes a viernes', antes: '10 a. m. a', dato: 'cierre' }, { id: 'sabado', rotulo: 'Sábados', antes: '10 a. m. a', dato: 'cierreSabado' },
    { id: 'domingo', rotulo: 'Domingos', fijo: 'cerrado' }, { id: 'direccion', rotulo: 'Dirección', fijo: 'Jr. Los Sauces 318' }] },
  { id: 'cambios', nombre: 'Política de cambios', corto: 'Cambios', lineas: [
    { id: 'plazo', rotulo: 'Plazo', dato: 'plazo' }, { id: 'estado', rotulo: 'Condición', fijo: 'sin uso y con boleta' }, { id: 'vale', rotulo: 'Si no hay otro igual', fijo: 'te damos un vale' }] },
  { id: 'garantia', nombre: 'Garantía', corto: 'Garantía', lineas: [
    { id: 'cuadro', rotulo: 'Cuadro de la bicicleta', dato: 'cuadro' }, { id: 'taller', rotulo: 'Trabajos del taller', dato: 'taller' }, { id: 'nocubre', rotulo: 'No cubre', fijo: 'golpes ni desgaste' }] },
  { id: 'frecuentes', nombre: 'Preguntas frecuentes', corto: 'Preguntas', lineas: [
    { id: 'pagos', rotulo: 'Pagos', fijo: 'efectivo, Yape, Plin o tarjeta' }, { id: 'comprobante', rotulo: 'Comprobante', fijo: 'boleta o factura' },
    { id: 'envio', rotulo: 'Envíos', antes: 'solo en la ciudad,', dato: 'envio' }, { id: 'demora', rotulo: 'Un mantenimiento demora', dato: 'demora' }] },
];
export const docDe = (id: IdDoc) => DOCS.find((d) => d.id === id)!;

/** Una línea que la persona escribió para responder algo que ningún documento decía. */
export interface Agregada { clave: string; rotulo: string; texto: string }
export interface Negocio { prendido: Record<IdDoc, boolean>; datos: Record<IdDato, number>; agregadas: Agregada[] }
export const MAX_AGREGADAS = 4, MAX_MENSAJES = 16;
export const negocioInicial = (): Negocio => ({
  prendido: { precios: true, horario: true, cambios: true, garantia: true, frecuentes: true },
  datos: Object.fromEntries(Object.entries(DATOS).map(([k, d]) => [k, d.inicial])) as Record<IdDato, number>, agregadas: [],
});
/** Mueve un número un paso, sin salirse de sus límites. */
export const mover = (d: IdDato, v: number, s: 1 | -1) => Math.min(DATOS[d].max, Math.max(DATOS[d].min, v + s * DATOS[d].paso));
export const lineasDe = (d: Doc, n: Negocio): Linea[] => (d.id === 'frecuentes' ? [...d.lineas, ...n.agregadas.map((a) => ({ id: `+${a.clave}`, rotulo: a.rotulo, fijo: a.texto }))] : d.lineas);
export const valorDe = (l: Linea, n: Negocio) => (l.dato ? `${l.antes ? `${l.antes} ` : ''}${DATOS[l.dato].ver(n.datos[l.dato])}` : l.fijo!);

/* ------------------------------------------------------------- Temas */
/** Día (0 domingo) y hora (0 a 24, con decimales) en que se hizo la pregunta. */
export interface Momento { dia: number; hora: number }
type D = Record<IdDato, number>;
interface Tema { doc: IdDoc; lineas: string[]; di(d: D, m: Momento): string; nombre: string }
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MAY = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const cierra = (dia: number, d: D) => (dia === 6 ? d.cierreSabado : d.cierre);
const lineaDia = (dia: number) => (dia === 0 ? 'domingo' : dia === 6 ? 'sabado' : 'semana');
const reloj = (h: number) => { const m = Math.floor(h * 60 + 1e-6), a = Math.floor(m / 60) % 24, b = m % 60; return `${a % 12 || 12}:${String(b).padStart(2, '0')} ${a >= 12 ? 'p. m.' : 'a. m.'}`; };

/** Lo que los documentos sí responden. */
export const TEMAS: Record<string, Tema> = {
  bici: { doc: 'precios', lineas: ['bici'], nombre: 'el precio de la bicicleta', di: (d) => `La bicicleta urbana cuesta ${soles(d.bici)}.` },
  mantenimiento: { doc: 'precios', lineas: ['mantenimiento'], nombre: 'el precio del mantenimiento', di: (d) => `El mantenimiento cuesta ${soles(d.mantenimiento)}.` },
  parche: { doc: 'precios', lineas: ['parche'], nombre: 'el precio de parchar una llanta', di: (d) => `Parchar una llanta cuesta ${soles(d.parche)}.` },
  casco: { doc: 'precios', lineas: ['casco'], nombre: 'el precio del casco', di: (d) => `El casco cuesta ${soles(d.casco)}.` },
  arreglos: { doc: 'precios', lineas: ['mantenimiento', 'parche'], nombre: 'los trabajos del taller', di: (d) => `Hacemos mantenimiento, ${soles(d.mantenimiento)}, y parchamos llantas, ${soles(d.parche)}.` },
  precios: { doc: 'precios', lineas: ['bici', 'mantenimiento', 'parche', 'casco'], nombre: 'la lista de precios', di: (d) => `Bicicleta urbana, ${soles(d.bici)}. Mantenimiento, ${soles(d.mantenimiento)}. Parchar una llanta, ${soles(d.parche)}. Casco, ${soles(d.casco)}.` },
  semana: { doc: 'horario', lineas: ['semana'], nombre: 'el horario de lunes a viernes', di: (d) => `De lunes a viernes atendemos de ${hora(ABRE)} a ${hora(d.cierre)}` },
  sabado: { doc: 'horario', lineas: ['sabado'], nombre: 'el horario del sábado', di: (d) => `Los sábados atendemos de ${hora(ABRE)} a ${hora(d.cierreSabado)}` },
  domingo: { doc: 'horario', lineas: ['domingo'], nombre: 'el horario del domingo', di: () => 'Los domingos no atendemos.' },
  finde: { doc: 'horario', lineas: ['sabado', 'domingo'], nombre: 'el horario del fin de semana', di: (d) => `Los sábados atendemos de ${hora(ABRE)} a ${hora(d.cierreSabado)} Los domingos, no.` },
  horario: { doc: 'horario', lineas: ['semana', 'sabado', 'domingo'], nombre: 'el horario', di: (d) => `De lunes a viernes, de ${hora(ABRE)} a ${hora(d.cierre)} Los sábados, de ${hora(ABRE)} a ${hora(d.cierreSabado)} Los domingos no atendemos.` },
  abren: { doc: 'horario', lineas: ['semana', 'sabado'], nombre: 'la hora de apertura', di: () => `Abrimos a las ${hora(ABRE)}, de lunes a sábado.` },
  cierran: { doc: 'horario', lineas: ['semana', 'sabado'], nombre: 'la hora de cierre', di: (d) => `De lunes a viernes cerramos a las ${hora(d.cierre)} Los sábados, a las ${hora(d.cierreSabado)}` },
  direccion: { doc: 'horario', lineas: ['direccion'], nombre: 'la dirección', di: () => 'Estamos en Jr. Los Sauces 318.' },
  cambio: { doc: 'cambios', lineas: ['plazo', 'estado'], nombre: 'cómo cambiar un producto', di: (d) => `Sí, tienes ${dias(d.plazo)} para cambiarlo. Debe estar sin uso y con su boleta.` },
  devolucion: { doc: 'cambios', lineas: ['plazo', 'vale'], nombre: 'las devoluciones', di: (d) => `Tienes ${dias(d.plazo)} para cambiarlo. Si no hay otro igual, te damos un vale.` },
  garantia: { doc: 'garantia', lineas: ['cuadro', 'taller', 'nocubre'], nombre: 'la garantía', di: (d) => `El cuadro de la bicicleta tiene ${meses(d.cuadro)} de garantía y los trabajos del taller, ${dias(d.taller)}. No cubre golpes ni desgaste.` },
  garantiaBici: { doc: 'garantia', lineas: ['cuadro', 'nocubre'], nombre: 'la garantía de la bicicleta', di: (d) => `El cuadro de la bicicleta tiene ${meses(d.cuadro)} de garantía. No cubre golpes ni desgaste.` },
  garantiaTaller: { doc: 'garantia', lineas: ['taller'], nombre: 'la garantía del taller', di: (d) => `Los trabajos del taller tienen ${dias(d.taller)} de garantía.` },
  nocubre: { doc: 'garantia', lineas: ['nocubre'], nombre: 'lo que no cubre la garantía', di: () => 'La garantía no cubre golpes ni desgaste.' },
  pagos: { doc: 'frecuentes', lineas: ['pagos'], nombre: 'las formas de pago', di: () => 'Puedes pagar con efectivo, Yape, Plin o tarjeta.' },
  comprobante: { doc: 'frecuentes', lineas: ['comprobante'], nombre: 'los comprobantes', di: () => 'Damos boleta o factura.' },
  envio: { doc: 'frecuentes', lineas: ['envio'], nombre: 'los envíos', di: (d) => (d.envio === 0 ? 'Enviamos gratis, solo dentro de la ciudad.' : `Enviamos solo dentro de la ciudad, por ${soles(d.envio)}.`) },
  demora: { doc: 'frecuentes', lineas: ['demora'], nombre: 'cuánto demora el mantenimiento', di: (d) => `Un mantenimiento demora ${dias(d.demora)}.` },
};
for (let i = 0; i < 7; i++) {
  TEMAS[`hoy${i}`] = { doc: 'horario', lineas: [lineaDia(i)], nombre: 'el horario de hoy', di: (d) => (i ? `Hoy es ${DIAS[i]}: atendemos de ${hora(ABRE)} a ${hora(cierra(i, d))}` : 'Hoy es domingo y no atendemos.') };
  TEMAS[`manana${i}`] = { doc: 'horario', lineas: [lineaDia(i)], nombre: 'el horario de mañana', di: (d) => (i ? `Mañana es ${DIAS[i]}: atendemos de ${hora(ABRE)} a ${hora(cierra(i, d))}` : 'Mañana es domingo y no atendemos.') };
  TEMAS[`ahora${i}`] = { doc: 'horario', lineas: [lineaDia(i)], nombre: 'si está abierto ahora', di: (d, m) => {
    if (!i) return 'Hoy es domingo y no atendemos.';
    const c = cierra(i, d), son = `${MAY(DIAS[i])}, ${reloj(m.hora)}:`;
    return m.hora < ABRE ? `${son} todavía no abrimos. Hoy atendemos de ${hora(ABRE)} a ${hora(c)}` : m.hora < c ? `${son} está abierto. Hoy cerramos a las ${hora(c)}` : `${son} ya cerramos. Hoy atendimos hasta las ${hora(c)}`;
  } };
}

/** Lo que nadie escribió todavía. `nombre` completa la frase «Lo que más pasó a una persona: …». */
export interface Vacio { nombre: string; rotulo: string; muestra?: string; dice?: string }
export const VACIOS: Record<string, Vacio> = {
  descuento: { nombre: 'descuentos', rotulo: 'Descuentos', muestra: '5 % desde dos productos', dice: 'Un descuento lo decide una persona. Ya le pasé tu pregunta.' },
  alquiler: { nombre: 'alquiler de bicicletas', rotulo: 'Alquiler', muestra: 'no alquilamos bicicletas' },
  electricas: { nombre: 'bicicletas eléctricas y scooters', rotulo: 'Eléctricas y scooters', muestra: 'no vendemos ni reparamos' },
  ninos: { nombre: 'productos para niños', rotulo: 'Para niños', muestra: 'bicicletas y cascos desde 5 años' },
  modelos: { nombre: 'otros modelos de bicicleta', rotulo: 'Otros modelos', muestra: 'montaña y ruta, a pedido' },
  usadas: { nombre: 'bicicletas usadas', rotulo: 'Usadas', muestra: 'no compramos ni vendemos usadas' },
  repuestos: { nombre: 'repuestos', rotulo: 'Repuestos', muestra: 'llantas, cadenas y frenos en tienda' },
  otroPrecio: { nombre: 'precios que no están en la lista', rotulo: 'Otros precios', muestra: 'pregúntanos en tienda' },
  stock: { nombre: 'stock, tallas y colores', rotulo: 'Stock y tallas', muestra: 'tallas S, M y L en tienda' },
  citas: { nombre: 'citas y reservas', rotulo: 'Citas', muestra: 'no hace falta, es por llegada' },
  feriados: { nombre: 'feriados', rotulo: 'Feriados', muestra: 'cerrado' },
  almuerzo: { nombre: 'la hora de almuerzo', rotulo: 'Almuerzo', muestra: 'atendemos de corrido' },
  cochera: { nombre: 'estacionamiento', rotulo: 'Estacionamiento', muestra: 'no tenemos cochera' },
  telefono: { nombre: 'el teléfono de la tienda', rotulo: 'Teléfono' },
  locales: { nombre: 'otros locales', rotulo: 'Otros locales', muestra: 'solo tenemos una tienda' },
  otroPago: { nombre: 'otras formas de pago', rotulo: 'Otros pagos', muestra: 'transferencia sí, cuotas no' },
  demoraEnvio: { nombre: 'cuánto demora un envío', rotulo: 'Un envío demora', muestra: 'de 1 a 2 días' },
  otraDemora: { nombre: 'cuánto demoran otros trabajos', rotulo: 'Otros trabajos demoran', muestra: 'un parche, media hora' },
  incluye: { nombre: 'qué incluye el mantenimiento', rotulo: 'El mantenimiento incluye', muestra: 'limpieza, frenos y cambios' },
  prueba: { nombre: 'probar una bicicleta antes de comprar', rotulo: 'Prueba', muestra: 'sí, dejando tu DNI' },
  garantiaOtros: { nombre: 'garantía de accesorios', rotulo: 'Garantía de accesorios', muestra: '3 meses por falla' },
  domicilio: { nombre: 'servicio a domicilio', rotulo: 'Taller a domicilio', muestra: 'no vamos a domicilio' },
  trabajo: { nombre: 'quien busca trabajo', rotulo: 'Trabaja aquí', dice: 'Eso lo ve una persona. Ya le pasé tu mensaje.' },
  reclamo: { nombre: 'un reclamo', rotulo: 'Reclamos', dice: 'Siento lo que pasó. Un reclamo lo ve una persona: ya le pasé tu mensaje.' },
  humano: { nombre: 'quien pidió hablar con alguien', rotulo: 'Hablar con una persona', dice: 'Claro. Ya le avisé a una persona para que te escriba.' },
  otro: { nombre: 'temas que nadie escribió', rotulo: 'Otros temas' },
};
/** Pedidos que nunca se arreglan con un documento: siempre los ve una persona. */
const SOLO_PERSONA = ['humano', 'reclamo', 'trabajo'];

/* -------------------------------------------------- Entender la pregunta */
const VOCABULARIO = `precio precios cuesta cuestan costo costos vale valen valor tarifa tarifas cobran cobra sale salen cuanto cuanta cuantos cuantas mantenimiento mantenimientos mantencion revision afinamiento limpieza
parche parches parchar parchan pinchada pinchado pinchazo ponchada desinflada llanta llantas neumatico neumaticos camara camaras casco cascos bicicleta bicicletas horario horarios atienden atiende atencion abren abierto abiertos abierta cierran cierra cerrado cerrados
lunes martes miercoles jueves viernes sabado sabados domingo domingos feriado feriados semana manana direccion ubicacion ubicados quedan queda local locales llegar donde sucursal sucursales
cambio cambios cambiar cambiarlo cambiarla devolver devolverlo devolucion devoluciones reembolso garantia garantias malogrado malograda malogro defecto defectuoso falla fallado cubre taller reparar reparacion reparaciones reparan arreglar arreglan arreglo
pagar pagos tarjeta tarjetas efectivo transferencia deposito cuotas credito factura facturas boleta boletas comprobante delivery envio envios enviar envian despacho domicilio provincia provincias demora demoran tarda tardan listo tiempo
descuento descuentos rebaja rebajas oferta ofertas promocion promociones barato negociar alquilan alquilar alquiler electrica electricas scooter scooters ninos ninas nino nina montana plegable usada usadas segunda repuesto repuestos cadena cadenas frenos pedales asiento
stock tallas talla disponible disponibles cita citas reservar reserva agendar almuerzo refrigerio estacionamiento cochera telefono celular whatsapp numero probar incluye persona asesor humano trabajo vacante empleo reclamo reclamos queja
hola buenas buenos gracias tarde tardes noche noches dias quiero quisiera necesito saber sobre tienen tiene puedo pueden puede hacen hacer aceptan acepta reciben venden vende dan para como cuando cual cuales este esta esto estan ustedes tambien entre desde hasta porque favor
marca marcas marcha carro banco baño bano caso casa cosas cargo cuatro cuadra cuadro cobro corta corto lista listas largo parque parte partes clase clases cliente clientes camino campo canal carta causa central cerca cerrar cierto comer comida comprar compra comprando contar correo correr creo cuenta cuidado curso
color colores hora horas ahora minuto minutos mes meses anos grande grandes chico chica mejor mucho muchos nueva nuevo nuevas nuevos mismo misma otra otras otros pasar pasa pasan persona personas primero producto productos servicio servicios seguro siempre solo sola tengo todo todos todas usar vender venta ventas viene vienen vuelve
regalo regalan perro perros mascota mascotas ropa agua cafe comidas musica internet clave cambian instalan instalar ponen poner cable luces candado timon aros rueda ruedas viaje viajes seguros llamar llaman llama llamada llamen contactar escribir desgaste golpe golpes choque caida lavan lavar pintan pintar inflan inflar inflador
llego llega llegan llegada mandan mandar manda arequipa trujillo lima cusco piura peru envias mandas pasas trabajan trabaja cerraron abrieron quedo quede compre compramos llevar llevo llevan electronica electronicas electronico parqueo parquear personal personales pesa pesan mide plata plaza planta parece vecino pedido pedidos puerta queso amigo amigos bonita bonito calidad marido mujer hombre adulto adultos esposa hijos navidad diciembre enero julio agosto tecnico tecnica mecanico pintura robaron robo ayuda alguien nadie nada poco rapido urgente recoger recojo entrega entregan mitad adelanto
maria mario marta carlos carla karla jorge pedro diego elena sofia laura paola oscar cesar david angel bruno pablo lucia clara marco marcos ramon rosa julia juana juan luis jose daniel andrea sandra monica patricia fernando ricardo eduardo alberto miguel`.split(/\s+/);
const CONOCIDAS = new Set(VOCABULARIO.map((p) => p.normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
const POR_LARGO = new Map<number, string[]>();
CONOCIDAS.forEach((p) => { if (p.length >= 5) { const l = POR_LARGO.get(p.length) ?? []; l.push(p); POR_LARGO.set(p.length, l); } });
/** Como se escribe en el chat. */
const ABREVIA: Record<string, string> = { q: 'que', k: 'que', xq: 'por que', pq: 'por que', x: 'por', tb: 'tambien', tmb: 'tambien', dnd: 'donde', dond: 'donde', cto: 'cuanto', cuant: 'cuanto', hr: 'hora', hrs: 'horas', bici: 'bicicleta', bicis: 'bicicletas', bicla: 'bicicleta', cleta: 'bicicleta', cletas: 'bicicletas', finde: 'fin de semana', info: 'informacion', msj: 'mensaje', wsp: 'whatsapp', wasap: 'whatsapp', cel: 'celular', manto: 'mantenimiento', promo: 'promocion', dcto: 'descuento', dscto: 'descuento', desc: 'descuento', sab: 'sabado', dom: 'domingo', tdc: 'tarjeta', pa: 'para', toy: 'estoy', ps: '', pe: '', pues: '', plis: '', porfa: '', porfis: '' };

/** Errores entre dos palabras: letras de más, de menos, cambiadas o volteadas. Se corta apenas pasa del máximo. */
export function errores(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2: number[] = [], p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const f = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p1[j] + 1, f[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      f.push(v);
      if (v < menor) menor = v;
    }
    if (menor > max) return max + 1;
    p2 = p1; p1 = f;
  }
  return p1[b.length];
}
/** Minúsculas, sin tildes ni signos; las abreviaturas y los errores simples se corrigen con el vocabulario. Conserva comas y signos como cortes. */
export function normalizar(texto: string): string {
  const limpio = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([a-z])\1{2,}/g, '$1').replace(/[¿?¡!.,;:\n]+/g, ' , ').replace(/[^a-z0-9%/ ,]+/g, ' ');
  return limpio.split(/\s+/).map((p) => {
    if (p in ABREVIA) return ABREVIA[p];
    if (p.length < 5 || CONOCIDAS.has(p) || /\d/.test(p)) return p;
    const max = p.length >= 8 ? 2 : 1;
    let mejor = p, n = max + 1;
    for (let l = p.length - max; l <= p.length + max; l++) for (const c of POR_LARGO.get(l) ?? []) {
      // La primera letra casi nunca se equivoca: evita confundir palabras cortas distintas.
      if (c[0] !== p[0] && !(p.length >= 7 && c[1] === p[0])) continue;
      const e = errores(p, c, max);
      if (e < n) { n = e; mejor = c; }
    }
    return mejor;
  }).filter(Boolean).join(' ').replace(/( ,)+/g, ' ,').replace(/^[ ,]+|[ ,]+$/g, '');
}

const VACIAS = new Set('a al algo alguna alguno algun aqui asi buen bien como con cual cuales cuando cuanto cuanta cuantos cuantas de del desde donde el ella en entonces era eres es esa ese eso esta estan estar este esto estoy favor fue ha hay la las le les lo los mas me mi mis muy necesito no nos o para pero por porque puede pueden puedo que quien quiero quisiera se ser si sin sobre son soy su sus tal te tengo tiene tienen todo todos tu tus un una unas uno unos usted ustedes va van venden vende y ya yo saber informacion consulta pregunta preguntar dime digan decir amigo amiga hola buenas buenos dias tardes noches gracias hacen hace dan dame dar ver sera seria podria podrian gustaria comprar compra costaria cada tambien das da den deme pasame mandame hago enviame muestrame cuentame damelo listado catalogo porfavor joven señor senor senorita oye mira bueno pues verdad'.split(' '));
const DE_PRECIO = /^(precios?|cuesta|cuestan|costos?|costar\w*|vale|valen|valor|tarifas?|cobr\w*|sale|salen|lista|listas|servicios?|productos?|general|total|moneda|soles?|sole|nuevo|nueva|actual|hoy)$/;
/** Palabras con contenido, en singular: sirven para reconocer que dos preguntas hablan de lo mismo. */
const claves = (t: string) => [...new Set(t.split(/[ ,]+/).filter((p) => p.length > 2 && !VACIAS.has(p)).map((p) => p.replace(/(?<=[aeiou])s$/, '').replace(/(?<=[^aeiou])es$/, '')))].sort();

const DIA = /\b(domingo|lunes|martes|miercoles|jueves|viernes|sabado)s?\b/;
const PIEZA = /\b(cadenas?|frenos?|pedal(es)?|asientos?|sillin|timon|manubrio|aros?|ruedas?|luces|luz|candados?|repuestos?|accesorios?|guantes?|canastas?|canastillas?|llantas?|neumaticos?|camaras?|cambios shimano|pinones?|cables?)\b/;

const NEUTRA = /^(bicicleta|casco|manten\w*|mantencion|afin\w*|revision|engras\w*|limpieza|service|puesta|punto|parch\w*|pinch\w*|ponch\w*|desinfl\w*|baja|llanta|camara|neumatico|trasera|delantera|arregl\w*|repar\w*|taller|mecanic\w*|tecnico|urbana|adulto|hombre|mujer|dama|varon|nuev[oa]|busc\w*|compr\w*|interes\w*|cotiz\w*|ofrec\w*|tienda|necesit\w*|dos|tres|soy|sus|ofrecen|material|hoy|dia|semana)$/;
const DE_CAMBIO = /^(cambi\w*|devolv\w*|devuel\w*|devoluci\w*|reembols\w*|dinero|plata|vale|qued\w*|gust\w*|chic[oa]|grande|apretad[oa]|ajustad[oa]|talla|color|politica|plazo|tiempo|producto|boleta|usad[oa]|usar|regal\w*|modelo|acept\w*|hacer|hago|despues|condicion\w*|cosa|algo|otro|otra)$/;

/** Temas de una parte de la pregunta. `previo` da contexto a frases sueltas: «¿y el sábado?». */
function clausula(t: string, m: Momento, previo: string | null): string[] {
  const hay = (r: RegExp) => r.test(t);
  const precio = hay(/\b(precios?|cuesta|cuestan|costos?|costar\w*|vale[ns]?|valor|tarifas?|cobr\w*|salen?|a como)\b/) && !hay(/\b(un|el|con|como) vale\b/);
  const cuanto = hay(/\bcuant[oa]s?\b/), bici = hay(/\bbicicletas?\b/), casco = hay(/\bcascos?\b/), pieza = hay(PIEZA);
  const mant = hay(/\b(manten\w*|mantencion|afin\w*|revision|puesta a punto|engras\w*|limpieza|service)\b/);
  const parche = hay(/\b(parch\w*|pinch\w*|ponch\w*|desinfl\w*)\b/) || hay(/\b(arregl|repar)\w* .*\b(llanta|camara|neumatico)s?\b/) || hay(/\bllantas? bajas?\b/);
  const arreglo = hay(/\b(arregl|repar|taller|mecanic)\w*\b|\bservicio tecnico\b/);
  /** Palabras con contenido que no son del producto ni del precio. Si quedan, la pregunta es otra: no se responde con el precio. */
  const extra = claves(t).filter((p) => !NEUTRA.test(p) && !DE_PRECIO.test(p));
  const o: string[] = [];

  // Primero lo que ningún documento decide.
  if (hay(/\b(asesor\w*|humano|operador\w*|encargad\w*)\b/) || hay(/\b(hablar|conversar|comunic\w*|contact\w*|pasame|pasenme|atienda)\b.*\b(persona|alguien|ustedes|duen\w*|vendedor\w*)\b/)) return ['humano'];
  if (hay(/\b(reclam\w*|quej\w*|estaf\w*|indecopi|denunci\w*|pesim\w*)\b/)) return ['reclamo'];
  if (hay(/\b(trabaj(o|ar) (con|ahi|aqui|para)|vacantes?|empleos?|curriculum|cv|practicantes?|contratan|buscan personal)\b/) || t === 'trabajo') return ['trabajo'];
  if (hay(/\b(descuent\w*|rebaj\w*|ofertas?|promoci\w*|negoci\w*|yapa|barat\w*|remate|cupon\w*|ultimo precio|precio final|hac\w* (un )?(buen )?precio|dej(a|an|as|arian?|ame|enme|ale) .*\ben\b|menos precio)\b/)) return ['descuento'];
  if (hay(/\b(alquil\w*|rent(a|an|ar)|prest(an|ar|ame))\b/)) return ['alquiler'];
  if (hay(/\b(electric[ao]s?|scooters?|monopatin\w*|motos?|bateria)\b/)) return ['electricas'];
  if (hay(/\b(nin[oa]s?|hij[oa]s?|bebes?|sobrin[oa]s?|nietos?|pequen[oa]s?|infantil\w*|anos de edad)\b/)) return ['ninos'];
  if (hay(/\b(usad[oa]s?|segunda|segundo uso|parte de pago|(reciben|compran|vender(les)?) mi)\b/)) return ['usadas'];
  if (hay(/\b(montana|montaneras?|ruta|carrera|bmx|plegables?|gravel|fixie|otros? modelos?|que modelos?|que marcas?|marcas?|aro \d+|trek|giant|specialized)\b/)) return ['modelos'];
  if (hay(/\b(citas?|reserv\w*|separ\w*|agend\w*|turnos?)\b/)) return ['citas'];
  if (hay(/\b(prob(ar|arla|arlo|arme)|prueb\w*|test ride)\b/)) return ['prueba'];
  if (hay(/\b(stock|tallas?|disponib\w*|colores|color|medidas?|tamanos?|roj[oa]s?|negr[oa]s?|azul(es)?|blanc[oa]s?|verdes?|celestes?)\b/) && !hay(/\b(cambi|devolv|devuel|devoluc)\w*/)) return ['stock'];
  if (hay(/\b(cochera|estaciona\w*|parque(o|ar|adero))\b/)) return ['cochera'];
  if (hay(/\b(telefonos?|celular|whatsapp|numero de contacto|correo|llam(ar|arlos|enme|ame|an))\b/)) return ['telefono'];
  if (hay(/\b(sucursal\w*|otr[oa]s? (local|tienda|sede)\w*|mas (locales|tiendas|sedes)|sedes)\b/)) return ['locales'];
  if (hay(/\b(cuotas|credito|transferencia|deposit\w*|dolares|paypal|crypto|bitcoin|cheque|financ\w*|bcp|bbva|interbank|scotiabank|partes|mitad|adelanto|fiado|fiar)\b/)) return ['otroPago'];

  // Cambios de producto, sin confundirlos con cambiar una pieza.
  const cambia = hay(/\b(cambi\w*|devolv\w*|devuel\w*|devoluci\w*|reembols\w*|no me qued\w*|no me gust\w*|qued\w* (muy )?(chic[oa]|grande|apretad[oa]|ajustad[oa])|vales?)\b/) && !(precio && !hay(/\b(cambi|devol|devuel|reembols)\w*/));
  if (hay(/\b(cambi|instal|reemplaz|pon(en|er))\w*\b/) && pieza && !parche) return ['repuestos'];
  if (hay(/\bgarant\w*|\bcubre\w*|\bmalogr\w*|\bdefect\w*|\bfall(a|as|o|ada|ado)\b|\b(se )?(rompio|rompe|rompi)\b/)) {
    if (casco || (pieza && !parche)) return ['garantiaOtros'];
    if (hay(/\b(golpe\w*|desgast\w*|choc\w*|choque|ca(ida|igo|i|er)|no cubre)\b/)) return ['nocubre'];
    if (parche || mant || arreglo) return ['garantiaTaller'];
    return [bici ? 'garantiaBici' : 'garantia'];
  }
  if (cambia) return extra.some((p) => !DE_CAMBIO.test(p)) ? ['otro'] : [hay(/\b(devolv\w*|devuel\w*|devoluci\w*|reembols\w*|dinero|plata|vales?)\b/) ? 'devolucion' : 'cambio'];

  // Envíos y taller.
  const envio = hay(/\b(delivery|envi\w*|despach\w*|reparto|repart\w*|mandan|mandar|llevan a|traen|provincias?)\b/) || (hay(/\bdomicilio\b/) && !(arreglo || mant || hay(/\b(van|vienen|atienden)\b/)));
  const demora = hay(/\bdemor\w* .*\blleg\w*/) || hay(/\b(demor\w*|tard(a|an|ara|aran|aria)|cuanto tiempo|cuantos dias|cuando (esta|estaria|estara|me la entregan|queda)|dura el|duran|en cuanto esta)\b/);
  if (demora && hay(/\blleg\w*/)) return ['demoraEnvio'];
  if (hay(/\bdomicilio\b/) && !envio) return ['domicilio'];
  if (envio) { if (demora) o.push('demoraEnvio'); if (!demora || precio) o.push('envio'); return o; }
  if (hay(/\b(incluye|incluyen|en que consiste|que (le )?hacen (en|al)|cada cuanto)\b/)) return ['incluye'];
  if (demora) {
    const otra = parche || casco || (!mant && (previo === 'parche' || previo === 'repuestos' || previo === 'casco'));
    o.push(otra ? 'otraDemora' : 'demora');
    if (precio && !otra) o.push('mantenimiento');
    else if (precio && parche) o.push('parche');
    return o;
  }

  // Precios: solo de lo que está en la lista, y solo si eso es lo que pregunta.
  const loTiene = !precio && hay(/\b(compre|compramos|adquiri|tengo|traje|me vendieron|me dieron|se me)\b/) && !(parche && hay(/\bse me\b/));
  if (loTiene && (casco || bici)) return [casco ? '~casco' : '~bici'];
  const visita = hay(/\b(ir|voy|vamos|paso|pasar|recog\w*|recojo|dej(ar|o|arla|arlo)|llev(ar|o|arla|arlo)|tra(er|igo)|visitar\w*)\b/) && hay(/\b(hoy|manana|ahora|domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/);
  if ((parche || mant || casco || bici || arreglo) && !precio && !visita && extra.length && !hay(/\b(atien\w*|horarios?|abren|cierran)\b/) && !DIA.test(t)) return ['otro'];
  if (parche) o.push('parche');
  if (mant) o.push('mantenimiento');
  if (casco) o.push('casco');
  if (pieza && !parche) o.push('repuestos');
  if (bici && !mant && !parche && !o.length) o.push(arreglo ? 'arreglos' : 'bici');
  else if (arreglo && !o.length) o.push('arreglos');

  // Horario
  if (visita) o.length = 0;
  const dia = t.match(DIA)?.[1], cuando = visita || hay(/\b(horarios?|hora|horas|atien\w*|atenci\w*|abr(en|e|ir|iran)|abiert\w*|cierr\w*|cerr\w*|cuando|que dias)\b/), tempr = hay(/\b(en|por|de|a) la manana\b|\btempran\w*\b/), sinTemprano = t.replace(/\b(en|por|de|a) la manana\b/g, '');
  // «sábado» a secas pide el horario; «pagar mitad ahora» no.
  const pideHora = cuando || (!o.length && !precio && !extra.filter((p) => !/^(domingo|lune|marte|miercole|jueve|vierne|sabado|manana|ahora|ahorita|hoy|fin|semana|trabaj\w*|abiert\w*|siguen|sigue|atendiendo)$/.test(p)).length);
  if (hay(/\bferiad\w*|\bnavid\w*|\bano nuevo\b|\bfiestas\b|\bsemana santa\b|\b(25 de diciembre|1 de enero|28 de julio|29 de julio|1 de mayo)\b/)) return ['feriados'];
  if (cuando && hay(/\b(almuerzo|refrigerio|mediodia|medio dia)\b/)) return ['almuerzo'];
  if (pideHora && hay(/\bfin(es)? de semana\b/)) return ['finde'];
  if (pideHora && dia) {
    const h: string[] = [];
    if (hay(/\bsabados?\b/)) h.push('sabado');
    if (hay(/\bdomingos?\b/)) h.push('domingo');
    if (hay(/\b(lunes|martes|miercoles|jueves|viernes)\b/) && !(hay(/\blunes a (sabado|domingo)\b/))) h.unshift('semana');
    if (hay(/\blunes a (sabado|domingo)\b/)) return ['horario'];
    return h;
  }
  if (pideHora && hay(/\bmanana\b/) && /\bmanana\b/.test(sinTemprano)) return [`manana${(m.dia + 1) % 7}`];
  if (hay(/\bque dias\b/)) return ['horario'];
  if (hay(/\bya (cerr|abr)\w*/) || hay(/\b(ahora|ahorita|en este momento)\b/) && pideHora || hay(/\b(estan?|siguen?|sigue) (abiert|atendiendo|cerrad)\w*/) && !hay(/\bhasta\b/)) return [`ahora${m.dia}`];
  if (pideHora && hay(/\bhoy\b/)) return [`hoy${m.dia}`];
  if (cuando && hay(/\b(abr(en|e|ir|iran))\b/) && !hay(/\bcierr\w*/) || cuando && tempr) return ['abren'];
  if (cuando && hay(/\bcierr\w*|\bhasta\b/)) return ['cierran'];
  if (cuando && !hay(/\bcuando\b/) || hay(/\bcuando (atien|abr)\w*/)) if (!o.length) return ['horario'];
  // Un taller abierto a cierta hora: la lista de precios no viene al caso.
  if (hay(/\b(atien\w*|horarios?|abren|cierran)\b/) && !precio && o.length) return ['horario'];

  // Pagos y dirección
  if (hay(/\b(pag(o|os|ar|arte|arles)|yape\w*|plin\w*|tarjetas?|visa|mastercard|efectivo|pos)\b/) && !precio) return [...o.filter((x) => x === 'repuestos'), 'pagos'];
  if (hay(/\b(facturas?|boletas?|ruc|comprobantes?|recibos?)\b/)) return ['comprobante'];
  if (hay(/\b(donde|direccion|ubica\w*|como llego|llegar|quedan?|mapa|referencia|distrito)\b/) && !o.length) return ['direccion'];
  if (hay(/\bque (productos?|servicios?|cosas|venden|ofrecen|tienen|hacen)\b/) && !extra.length) return ['precios'];
  if (o.length) return precio || cuanto || !previo || TEMAS[previo]?.doc === 'precios' ? o : contexto(o, previo);

  if (precio || (cuanto && claves(t).filter((p) => !DE_PRECIO.test(p)).length > 0)) return claves(t).some((p) => !DE_PRECIO.test(p)) ? ['otroPrecio'] : ['precios'];
  if (/^(cuanto|cuanto es|catalogo|catalogo de productos)$/.test(t)) return ['precios'];
  return [];
}
/** Un producto suelto después de otra pregunta hereda su tema: «¿tienen garantía las bicicletas? ¿y los cascos?». */
function contexto(o: string[], previo: string): string[] {
  if (previo in VACIOS) return [];
  const d = TEMAS[previo]?.doc;
  if (d === 'garantia') return o.map((x) => (x === 'bici' ? 'garantiaBici' : x === 'mantenimiento' || x === 'parche' || x === 'arreglos' ? 'garantiaTaller' : 'garantiaOtros'));
  if (d === 'cambios') return [previo];
  return o;
}
/** «Mándame la lista de precios» no pregunta por envíos: el verbo solo es el pedido. */
const ENCARGO = /\b(envi|mand|pas|muestr|compart|indic|dig|d)(a|as|e|en|an|es)?(me|nos)?(lo|la)? (?=((por favor|la|el|los|las|su|sus|tu|tus|un|una) )*(listas?|precios?|direcc\w*|ubicac\w*|info\w*|catalogo|horarios?|costos?|tarifas?)\b)/g;
const PIDE = /\b(tienen|tiene|hay|atienden|abren|cierran|cuesta|precio|puedo|pueden|puede|venden|vende|hacen|hace|aceptan|acepta|dan|son|es|cuanto|cuanta|cuantos|donde|como|cuando|que|quien|cual|cuales|necesito|quiero|quisiera|busco|se puede|ofrecen|compran|reciben|trabajan|lavan|pintan|inflan)\b/;
const NADA = /^(ja|je|ji|js|xd|lol)+$|^(ayuda|necesito ayuda|hay alguien|alguien|me ayudan|me puedes ayudar)$/;
const SALUDO = /^(hola|holi|buenas?|buenos|dias|tardes|noches|alo|que tal|saludos|oye|disculpa|disculpe|amigo|amiga|señor|joven|una|consulta|pregunta|hey|estimados?|favor|por)( (hola|buenas?|buenos|dias|tardes|noches|que|tal|como|estas|estan|amigos?|una|consulta|pregunta|por|favor|disculpa|disculpe))*$/;
const GRACIAS = /^(muchas |mil )?(gracias|ok|okey|listo|perfecto|genial|chau|adios|bueno|ya|entendido|vale|excelente)( (gracias|muchas|entonces|chau|listo|ok|amigos?|muy|amable))*$/;
const NO_MAS = /\b(no (quiero|necesito) nada|nada mas|no gracias)\b/;
const QUIEN = /\b(eres|soy hablando|es|hablo con|esto es) (un |una )?(robot|bot|maquina|ia|persona|humano|asistente|chatbot)\b|\bquien eres\b|\bcomo te llamas\b|\bque eres\b|\bcon quien hablo\b/;

/** En el chat mucha gente no pone signos: «cuanto cuesta el casco hay descuento» son dos preguntas. Solo se corta si cada mitad se entiende sola. */
const CORTE = /\s(?=(?:hay|cuanto|cuanta|donde|aceptan|atienden|abren|me hacen|hacen|a que hora|hasta que hora|dan|venden|alquilan)\b)/g;
const ABIERTA = /\b(que|hora|horas|dias|si|como|cuando|donde|cual|a|de|del|el|la|los|las|me|no|se|y|o|en|con|por|para|cuanto|tambien|solo|siempre|saber|ustedes)$/;
function partir(c: string, m: Momento): string[] {
  for (const x of c.matchAll(CORTE)) {
    const a = c.slice(0, x.index), b = c.slice(x.index + 1);
    if (a.split(' ').length > 2 && b.includes(' ') && PIDE.test(a) && !ABIERTA.test(a) && clausula(a, m, null).length && clausula(b, m, null).length) return [a, ...partir(b, m)];
  }
  return [c];
}
const producto = (c: string | undefined) => (!c ? null : /\bmanten\w*/.test(c) ? 'mantenimiento' : /\b(parch|pinch)\w*/.test(c) ? 'parche' : /\bcascos?\b/.test(c) ? 'casco' : /\bbicicletas?\b/.test(c) ? 'bici' : null);

export type Charla = 'saludo' | 'gracias' | 'quien';
/** `trozos`: qué parte del mensaje habla de cada tema, como la escribió la persona, y sus palabras clave. */
export interface Entendido { temas: string[]; charla: Charla | null; trozos: Record<string, { texto: string; clave: string }> }
const enTrozos = (t: string) => t.split(/[¿?¡!.,;:\n]+|\s(?:y|e|o|además|ademas|también|tambien)\s(?=\S)/i).map((x) => x.trim()).filter(Boolean);
/** De un texto cualquiera a los temas que pregunta. Si no reconoce nada, el tema es «otro»: nunca adivina. */
export function entender(texto: string, m: Momento): Entendido {
  const t = normalizar(texto).replace(ENCARGO, ''), nada = { temas: [], trozos: {} };
  if (!t) return { ...nada, charla: null };
  if (QUIEN.test(t)) return { ...nada, charla: 'quien' };
  if (NADA.test(t)) return { ...nada, charla: 'saludo' };
  if (NO_MAS.test(t) || GRACIAS.test(t.replace(/ , /g, ' '))) return { ...nada, charla: 'gracias' };
  if (SALUDO.test(t.replace(/ , /g, ' '))) return { ...nada, charla: 'saludo' };
  const temas: string[] = [], partes: Entendido['trozos'] = {};
  let previo: string | null = null;
  // «y» separa preguntas, pero no «sábados y domingos» ni «lunes a viernes».
  const trozos = t.split(/ , | y (?=\S)| e (?=\S)| o (?=\S)| ademas | tambien /).map((x) => x.replace(/^[, ]+|[, ]+$/g, '')).filter(Boolean).flatMap((x) => partir(x, m));
  // Si las partes calzan una a una con las del texto original, se cita solo la que corresponde.
  const suyos = enTrozos(texto), citar = (i: number, c: string) => ({ texto: suyos.length === trozos.length ? suyos[i] : trozos.length === 1 ? texto.trim() : c, clave: claves(c).slice(0, 8).join(' ') });
  for (const [i, c] of trozos.entries()) {
    if (SALUDO.test(c) || GRACIAS.test(c)) continue;
    let r = clausula(c, m, previo);
    // «¿Cuánto cuesta y cuánto demora el mantenimiento?»: el producto viene después.
    if (r.length === 1 && r[0] === 'precios' && !previo && /^(y |hola )?(cuanto|precio|a como)( (cuesta|vale|sale|es|esta|cobran))?$/.test(c)) { const p = producto(trozos[i + 1]); if (p) r = [p]; }
    // «Se me pinchó la llanta, ¿cuánto sale?»: el precio suelto es de lo que se acaba de nombrar.
    if (r.length === 1 && r[0] === 'precios' && previo) r = previo in VACIOS || !['precios', 'frecuentes'].includes(TEMAS[previo].doc) ? r : previo === 'demora' ? ['mantenimiento'] : [previo];
    // Una frase con forma de pregunta que nadie reconoce también cuenta: se pasa a una persona, no se ignora.
    if (!r.length && !(previo && previo in VACIOS) && PIDE.test(c) && claves(c).length > 0) r = ['otro'];
    if (r[0]?.[0] === '~') { previo = r[0].slice(1); continue; }
    if (r[0] === 'garantia' && previo?.startsWith('garantia')) continue;
    for (const x of r) if (!temas.includes(x)) { temas.push(x); partes[x] = citar(i, c); }
    if (r.length) previo = r[r.length - 1];
  }
  // Las partes que se contienen se juntan.
  const quita = new Set<string>();
  if (temas.includes('horario')) ['semana', 'sabado', 'domingo', 'finde', 'abren', 'cierran'].forEach((x) => quita.add(x));
  if (temas.includes('finde')) ['sabado', 'domingo'].forEach((x) => quita.add(x));
  if (temas.includes('precios')) ['bici', 'mantenimiento', 'parche', 'casco', 'arreglos'].forEach((x) => quita.add(x));
  if (temas.includes('garantia')) ['garantiaBici', 'garantiaTaller', 'nocubre'].forEach((x) => quita.add(x));
  if (temas.some((x) => x !== 'otro' && x in VACIOS)) quita.add('otro');
  const f = temas.filter((x) => !quita.has(x)).slice(0, 3);
  if (!f.length) partes.otro = { texto: texto.trim(), clave: claves(t).slice(0, 8).join(' ') };
  return { temas: f.length ? f : ['otro'], charla: null, trozos: partes };
}

/* ---------------------------------------------------------- Contestar */
export interface Mensaje { id: number; texto: string; momento: Momento }
export interface Parte {
  /** Una pregunta con respuesta va a su documento; sin ella, a una persona. */
  responde: boolean;
  doc: IdDoc | null;
  /** Líneas usadas de ese documento. */
  lineas: string[];
  texto: string;
  /** Lo que se preguntó, para nombrarlo: «el precio del casco», «descuentos». */
  nombre: string;
  /** Por qué pasó a una persona: el documento que lo sabe está apagado, o nadie lo escribió. */
  apagado: IdDoc | null;
  /** Tema sin documento: id de VACIOS y clave para escribirlo. */
  falta: string | null;
  clave: string;
  /** La parte del mensaje que preguntaba esto. */
  cita: string;
}
export interface Respuesta { partes: Parte[]; charla: string | null }
export const NO_ESTA = 'Eso no está en los documentos que tengo. Ya se lo pasé a una persona para que te conteste.';
const CHARLA: Record<Charla, string> = {
  saludo: 'Hola. Pregúntame por precios, horario, cambios, garantía o pagos.',
  gracias: 'De nada. Aquí sigo si te queda otra pregunta.',
  quien: 'Soy un asistente. Contesto solo con los documentos de esta tienda y, si algo no está ahí, llamo a una persona.',
};
/** Que la frase cierre con un solo punto: «8 p. m.» ya trae el suyo. */
const cerrar = (t: string) => MAY(t.trim()).replace(/([^.!?])$/, '$1.');
const claveDe = (tema: string, clave: string) => (tema === 'otro' || tema === 'otroPrecio' ? `${tema}:${clave}` : tema);
/** La línea escrita por la persona que sirve para este tema. En temas sueltos basta con que compartan las palabras que importan. */
function escrita(clave: string, n: Negocio): Agregada | undefined {
  const igual = n.agregadas.find((a) => a.clave === clave);
  if (igual || !clave.includes(':')) return igual;
  const [tipo, resto] = clave.split(':'), a = resto.split(' ').filter(Boolean);
  if (!a.length) return undefined;
  return n.agregadas.find((x) => {
    const [t2, r2 = ''] = x.clave.split(':'), b = r2.split(' ').filter(Boolean);
    if (t2 !== tipo || !b.length) return false;
    const comunes = a.filter((p) => b.some((q) => p === q || (p.length > 4 && errores(p, q, 1) <= 1))).length;
    return comunes / Math.min(a.length, b.length) >= 0.6;
  });
}
export function contestar(m: Mensaje, n: Negocio): Respuesta {
  const e = entender(m.texto, m.momento);
  if (e.charla) return { partes: [], charla: CHARLA[e.charla] };
  if (!e.temas.length) return { partes: [], charla: null };
  const partes: Parte[] = [];
  for (const id of e.temas) {
    const t = TEMAS[id];
    if (t) {
      const base = { doc: t.doc, nombre: t.nombre, falta: null, clave: id, cita: e.trozos[id]?.texto ?? m.texto };
      if (!n.prendido[t.doc]) { partes.push({ ...base, responde: false, lineas: [], texto: NO_ESTA, apagado: t.doc }); continue; }
      // Dos partes del mismo documento son una sola respuesta con dos líneas.
      const ya = partes.find((p) => p.responde && p.doc === t.doc && !p.clave.startsWith('+')), texto = cerrar(t.di(n.datos, m.momento));
      if (ya) { ya.texto += ` ${texto}`; ya.nombre += ` y ${t.nombre}`; ya.lineas.push(...t.lineas.filter((l) => !ya.lineas.includes(l))); }
      else partes.push({ ...base, responde: true, lineas: [...t.lineas], texto, apagado: null });
      continue;
    }
    const v = VACIOS[id], cita = e.trozos[id]?.texto ?? m.texto, clave = claveDe(id, e.trozos[id]?.clave ?? ''), a = SOLO_PERSONA.includes(id) ? undefined : escrita(clave, n);
    if (a && n.prendido.frecuentes) partes.push({ responde: true, doc: 'frecuentes', lineas: [`+${a.clave}`], texto: cerrar(a.texto), nombre: v.nombre, apagado: null, falta: null, clave: `+${a.clave}`, cita });
    else partes.push({ responde: false, doc: a ? 'frecuentes' : null, lineas: [], texto: v.dice ?? NO_ESTA, nombre: v.nombre, apagado: a ? 'frecuentes' : null, falta: a ? null : id, clave, cita });
  }
  // Varias partes apagadas del mismo documento pasan juntas a una sola persona.
  const f: Parte[] = [];
  for (const p of partes) { const ya = !p.responde && p.apagado ? f.find((q) => !q.responde && q.apagado === p.apagado) : undefined; if (ya) { if (ya.nombre !== p.nombre) ya.nombre += ` y ${p.nombre}`; } else f.push(p); }
  return { partes: f, charla: null };
}

/* ------------------------------------------------------------ Gráfico */
/** Cada pregunta es una pieza. Un mensaje con dos preguntas trae dos. */
export interface Pieza extends Parte { n: number; id: string; mensaje: number; pregunta: string }
export function piezas(ms: Mensaje[], n: Negocio): Pieza[] {
  const o: Pieza[] = [];
  for (const m of ms) contestar(m, n).partes.forEach((p, i) => o.push({ ...p, n: o.length + 1, id: `${m.id}-${i}`, mensaje: m.id, pregunta: m.texto }));
  return o;
}
export type Accion = { tipo: 'encender'; doc: IdDoc } | { tipo: 'escribir'; clave: string; rotulo: string; muestra: string };
export interface Conclusion { texto: string; accion: Accion | null }
/** Cómo se nombra lo que preguntaron. Lo que no tiene nombre propio se cita tal como lo escribieron. */
export const nombrar = (p: Parte) => (p.falta === 'otro' ? `«${recorta(MAY(p.cita), 40)}»` : p.nombre);
const enlista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);
/** Qué documento falta, con lo que la persona preguntó. */
export function concluir(ps: Pieza[], n: Negocio): Conclusion {
  const van = ps.filter((p) => !p.responde);
  if (!ps.length) return { texto: 'Todavía no hay preguntas.', accion: null };
  if (!van.length) return { texto: ps.length === 1 ? 'La única pregunta salió de tus documentos. Prueba con algo que no digan: un descuento, por ejemplo.' : `Las ${ps.length} salieron de tus documentos. Prueba con algo que no digan: un descuento, por ejemplo.`, accion: null };
  const grupos = new Map<string, Pieza[]>();
  for (const p of van) { const k = p.apagado ? `doc:${p.apagado}` : p.falta === 'otro' || p.falta === 'otroPrecio' ? p.clave : `tema:${p.falta}`; grupos.set(k, [...(grupos.get(k) ?? []), p]); }
  // Gana el grupo con más preguntas; si empatan, el que se puede arreglar con un documento.
  const arregla = (g: Pieza[]) => (g[0].apagado ? 2 : SOLO_PERSONA.includes(g[0].falta!) ? 0 : 1);
  const orden = [...grupos.values()].sort((a, b) => b.length - a.length || arregla(b) - arregla(a)), g = orden[0], p = g[0];
  const veces = g.length === 1 ? '1 pregunta' : `${g.length} preguntas`, unico = orden.length > 1 && g.length === 1;
  if (p.apagado) {
    const d = docDe(p.apagado).nombre;
    return { texto: `Lo que más pasó a una persona: ${p.nombre}. «${d}» está apagado. Enciéndelo y ${g.length === 1 ? 'esa pregunta se responde sola' : `esas ${g.length} preguntas se responden solas`}.`, accion: { tipo: 'encender', doc: p.apagado } };
  }
  if (SOLO_PERSONA.includes(p.falta!)) {
    const suyos = enlista([...new Set(van.filter((x) => x.falta && SOLO_PERSONA.includes(x.falta)).map((x) => x.nombre))]), otra = orden.find((x) => arregla(x) > 0);
    const base = `Pasó a una persona: ${suyos}. Está bien así: eso no lo resuelve un documento.`;
    if (!otra) return { texto: base, accion: null };
    const resto = concluir(otra, n);
    return { texto: `${base} Lo que sí puedes arreglar: ${nombrar(otra[0])}.`, accion: resto.accion };
  }
  const lista = unico ? enlista([...new Set(orden.filter((x) => x.length === 1).map((x) => nombrar(x[0])))].slice(0, 3)) : `${nombrar(p)} (${veces})`;
  const v = VACIOS[p.falta!], suelto = p.falta === 'otro' || p.falta === 'otroPrecio';
  const texto = unico ? `Pasaron a una persona: ${lista}. Ningún documento lo dice. Empieza por el primero.` : `Lo que más pasó a una persona: ${lista}. Ese documento falta.`;
  const lleno = n.agregadas.length >= MAX_AGREGADAS;
  return { texto: lleno ? `${texto} En esta demo ya no caben más líneas.` : texto, accion: lleno ? null : { tipo: 'escribir', clave: p.clave, rotulo: suelto ? recorta(MAY(p.cita), 34) : v.rotulo, muestra: v.muestra ?? '' } };
}
/** Por qué nadie la contestó, para leerlo junto a la pregunta. */
export const porque = (p: Parte) => (p.apagado ? `Está en «${docDe(p.apagado).nombre}», que apagaste.` : p.falta === 'otro' ? 'Ningún documento lo dice.' : p.falta && SOLO_PERSONA.includes(p.falta) ? 'Esto siempre lo ve una persona.' : `Ningún documento habla de ${p.nombre}.`);
export const recorta = (t: string, n: number) => { const s = t.trim().replace(/\s+/g, ' '); return s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`; };
/** Agrega (o reemplaza) la respuesta que faltaba. */
export function escribir(n: Negocio, a: Agregada): Negocio {
  const texto = a.texto.trim().replace(/\s+/g, ' ').slice(0, 90);
  if (!texto) return n;
  const otras = n.agregadas.filter((x) => x.clave !== a.clave);
  if (otras.length >= MAX_AGREGADAS) return n;
  return { ...n, prendido: { ...n.prendido, frecuentes: true }, agregadas: [...otras, { ...a, texto }] };
}

/** Preguntas para empezar, en orden. Dos de ellas ningún documento las sabe. */
export const SUGERIDAS = ['¿Cuánto cuesta el mantenimiento?', '¿Hasta qué hora atienden el sábado?', '¿Me hacen un descuento?', '¿Aceptan Yape?', '¿Puedo cambiar un casco?', '¿Alquilan bicicletas?', '¿La bicicleta tiene garantía?', '¿Hacen envíos a provincia?', '¿Están abiertos ahora?', '¿Cuánto demora un mantenimiento?', '¿Venden repuestos?', '¿Dónde quedan?'];
/** Mientras la persona no pregunte, el gráfico se explica con estas. */
export const MUESTRA = ['¿Cuánto cuesta el casco?', '¿Atienden los domingos?', '¿Me hacen un descuento?', '¿Aceptan Yape?', '¿Cuánto cuesta el mantenimiento?', '¿Alquilan bicicletas?', '¿Y si compro dos me rebajan?'];
