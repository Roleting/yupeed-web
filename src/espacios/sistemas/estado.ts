import { crearDemo, PEDIDO, SEMANA, type Demo, type Semana } from './logica';

/** Lo que la página y la escena 3D comparten. La página escribe; la escena lee en cada cuadro. */
export const estado = {
  /** Entrada: lo que queda de cada producto, día por día. */
  semana: SEMANA as Semana,
  /** Barra señalada con el cursor o con el botón. */
  barra: null as { p: number; d: number } | null,
  /** Barra que se quedó en cero y espera su compra. */
  alerta: null as { p: number; d: number } | null,
  /** La escena avisa: tocaron una barra. */
  alTocarBarra: null as ((p: number, d: number) => void) | null,
  /** Ejemplo: tamaño del pedido y si contesta el sistema o la memoria. */
  pedido: PEDIDO.inicial, sistema: true,
  demo: crearDemo() as Demo,
  /** Producto elegido en la caja registradora. */
  elegido: 0,
  /** Cierre: 1 mientras el cursor está sobre «Cotizar»; giro que da el botón o el arrastre, en radianes. */
  boton: 0, giro: 0,
};
