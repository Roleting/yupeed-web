import * as THREE from 'three';
import type { Volumen } from '../../motor/encuadre';
import { caja, cilindro, tecla } from '../../motor/formas';
import { caja2d, Lamina, parrafo, unirTrozos, type Trozo } from '../../motor/taller';
import { mezclar, saleRebote, suave, sujetar } from '../../motor/util';
import { CLIENTE, partes, PEDIDO, polosDe, PRECIO, STOCK, totalDe } from './contenido';

/** Las cinco herramientas del camino, hechas con piezas. Ninguna lleva marca: se reconocen por lo que son. */
const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif', G = '#151318', B = '#F7F5FC', L = '#BFA4FA', T = '#5a5368', V = '#5f3dbb';
type V3 = [number, number, number];
type Tinta = CanvasRenderingContext2D;
const letra = (c: Tinta, px: number, color: string, al: CanvasTextAlign = 'left', peso = 700) => { c.font = `${peso} ${px}px ${F}`; c.fillStyle = color; c.textAlign = al; c.textBaseline = 'middle'; c.letterSpacing = `${-px * 0.03}px`; };
/** Primeras letras de un texto según el avance: se escribe solo. */
const tecleo = (t: string, k: number) => t.slice(0, Math.round(t.length * sujetar(k)));

export interface Aparato {
  grupo: THREE.Group;
  /** Lo que ocupa visto de frente, en su propio eje. */
  mide: Volumen;
  /** Dónde aterriza cada parte del dato (pedido, nombre, cantidad, total), o null si no le toca. */
  destino: (V3 | null)[];
  /** Avance de 0 a 1 del llenado, con n polos. Solo redibuja cuando algo cambia. */
  poner(k: number, n: number): void;
}
/** Panel inclinado hacia quien mira: el contenido va en `tabla`. */
function base(mat: THREE.Material, inclina: number, trozos: Trozo[]) {
  const grupo = new THREE.Group(), tabla = new THREE.Group();
  tabla.rotation.x = -inclina;
  tabla.add(new THREE.Mesh(unirTrozos(trozos), mat));
  grupo.add(tabla);
  /** Punto de la tabla en el eje del grupo. */
  const en = (x: number, y: number, z: number): V3 => { const s = Math.sin(-inclina), c = Math.cos(-inclina); return [x, y * c - z * s, y * s + z * c]; };
  return { grupo, tabla, en };
}
const suelta = (t: Trozo[], mat: THREE.Material, p: V3 = [0, 0, 0]) => { const m = new THREE.Mesh(unirTrozos(t), mat); m.position.set(...p); return m; };
const hoja = (w: number, h: number, ppu: number, p: V3) => { const l = new Lamina(w, h, ppu, 8); l.mesh.position.set(...p); return l; };

/** 1. Formulario de la web: una ventana con tres campos y su botón. */
function formulario(mat: THREE.Material): Aparato {
  const Y = [2.05, 1.53, 1.01];
  const { grupo, tabla, en } = base(mat, 0.46, [
    { f: caja(1.96, 1.46, 0.06, 0.17), p: [0, 1.52, -0.1], c: 'lavanda', luz: 0.1 },
    { f: caja(1.9, 1.4, 0.1, 0.15), p: [0, 1.52, 0], c: 'grafito' },
    { f: caja(1.76, 1.08, 0.05, 0.09), p: [0, 1.34, 0.08], c: 'blanco' },
    { f: cilindro(0.075, 0.03, 0.012), p: [-1.6, 2.68, 0.11], c: 'lavanda' }, { f: cilindro(0.075, 0.03, 0.012), p: [-1.38, 2.68, 0.11], c: 'blanco' }, { f: cilindro(0.075, 0.03, 0.012), p: [-1.16, 2.68, 0.11], c: 'metal' },
    { f: caja(1.3, 0.13, 0.025, 0.1), p: [0.42, 2.68, 0.1], c: 'sombra' },
    ...Y.map((y): Trozo => ({ f: caja(1.55, 0.21, 0.045, 0.08), p: [0, y, 0.12], c: 'lila' })),
  ]);
  const boton = suelta([{ f: caja(0.62, 0.21, 0.09, 0.1), c: 'lavanda' }], mat, [0.93, 0.5, 0.2]);
  const h = hoja(3.6, 2.6, 200, [0, 1.52, 0.2]), texto = hoja(1.2, 0.4, 200, [0.93, 0.5, 0.3]);
  texto.dibujar((c, w, a) => { letra(c, 0.24, G, 'center'); c.fillText('Pedir', w / 2, a / 2 + 0.01); });
  tabla.add(boton, h.mesh, texto.mesh);
  let antes = '';
  return {
    grupo, mide: [-1.96, 1.96, 0, 2.75, -1.35, 0.35], destino: [en(-0.6, 0.5, 0.3), en(0.1, Y[0], 0.3), en(0.1, Y[1], 0.3), en(0.1, Y[2], 0.3)],
    poner(k, n) {
      const v = [tecleo(CLIENTE, k / 0.16), tecleo(polosDe(n), (k - 0.18) / 0.14), tecleo(totalDe(n), (k - 0.34) / 0.08)], en = k > 0.5, e = v.join('|') + en + (k > 0.01 && k < 0.44);
      const p = suave(0.44, 0.49, k) * (1 - suave(0.52, 0.6, k)); boton.position.z = 0.2 - p * 0.09; texto.mesh.position.z = 0.3 - p * 0.09;
      if (e === antes) return; antes = e;
      h.dibujar((c, w) => {
        letra(c, 0.16, '#cbc4da', 'left', 400); c.fillText('tu-tienda.pe/pedido', w / 2 - 0.72, 0.15);
        ['Nombre', 'Producto', 'Total'].forEach((t, i) => {
          const y = 1.52 + 1.3 - Y[i];
          letra(c, 0.18, T, 'left', 400); c.fillText(t, w / 2 - 1.42, y);
          letra(c, 0.27, G); c.fillText(v[i], w / 2 - 0.5, y);
          if (k > 0.01 && v[i].length < [CLIENTE, polosDe(n), totalDe(n)][i].length && (i === 0 || v[i - 1].length === [CLIENTE, polosDe(n)][i - 1].length)) c.fillRect(w / 2 - 0.47 + c.measureText(v[i]).width, y - 0.15, 0.03, 0.3);
        });
        if (en) { letra(c, 0.19, V); c.fillText(`Pedido ${PEDIDO}`, w / 2 - 1.42, 1.52 + 1.3 - 0.5); }
      });
    },
  };
}

/** 2. Hoja de cálculo: una placa de celdas con sus números de fila. */
function hojaCalculo(mat: THREE.Material): Aparato {
  const CX = [-1.42, -0.42, 0.55, 1.62], AN = [0.48, 0.48, 0.45, 0.58], FY = [2.62, 2.1, 1.58, 1.06, 0.54], c4 = (w: number) => caja(w, 0.225, 0.06, 0.05);
  const { grupo, tabla, en } = base(mat, 0.86, [
    { f: caja(2.5, 1.5, 0.09, 0.14), p: [0, 1.58, 0], c: 'grafito' },
    ...FY.map((y, i): Trozo => ({ f: caja(0.19, 0.225, 0.05, 0.05), p: [-2.16, y, 0.09], c: i ? 'metal' : 'violeta' })),
    ...CX.map((x, i): Trozo => ({ f: c4(AN[i]), p: [x, FY[0], 0.1], c: 'lavanda' })),
    ...[1, 2, 4].flatMap((f) => CX.map((x, i): Trozo => ({ f: c4(AN[i]), p: [x, FY[f], 0.1], c: 'blanco' }))),
  ]);
  const fila = suelta(CX.map((x, i): Trozo => ({ f: c4(AN[i]), p: [x, FY[3], 0.1], c: 'lila' })), mat);
  const h = hoja(4.7, 2.75, 200, [0, 1.58, 0.19]), t = hoja(4.7, 0.5, 200, [0, FY[3], 0.19]);
  tabla.add(fila, h.mesh, t.mesh);
  const FILAS = [['Pedido', 'Cliente', 'Polos', 'Total'], ['1040', 'Luis', '1', totalDe(1)], ['1041', 'Rosa', '3', totalDe(3)]];
  h.dibujar((c, w) => {
    const X = (x: number) => x + w / 2;
    FILAS.forEach((f, i) => f.forEach((x, k) => { letra(c, i ? 0.23 : 0.21, i ? T : G, 'left', i ? 400 : 700); c.fillText(x, X(CX[k] - AN[k] + 0.12), 1.58 + 1.375 - FY[i]); }));
    for (let i = 1; i < 5; i++) { letra(c, 0.19, G, 'center'); c.fillText(String(i), X(-2.16), 1.58 + 1.375 - FY[i]); }
  });
  let antes = '';
  return {
    grupo, mide: [-2.5, 2.5, 0, 2.2, -2.4, 0.5], destino: CX.map((x) => en(x, FY[3], 0.3)),
    poner(k, n) {
      const a = saleRebote(sujetar((k - 0.3) / 0.3), 1.6) * 0.17; fila.position.z = a; t.mesh.position.z = 0.19 + a;
      const v = [String(PEDIDO), CLIENTE, String(n), totalDe(n)].map((x, i) => (k > 0.34 + i * 0.1 ? x : '')), e = v.join('|');
      if (e === antes) return; antes = e;
      t.dibujar((c, w, a) => v.forEach((x, i) => { letra(c, 0.25, G); c.fillText(x, CX[i] - AN[i] + 0.12 + w / 2, a / 2); }));
    },
  };
}

const polo = (c: Trozo['c'], cuello: Trozo['c'], x = 0): Trozo[] => [
  { f: caja(0.42, 0.5, 0.09, 0.08), p: [x, -0.08, 0], c }, { f: caja(0.2, 0.19, 0.085, 0.07), p: [x - 0.52, 0.24, 0], r: [0, 0, 0.62], c }, { f: caja(0.2, 0.19, 0.085, 0.07), p: [x + 0.52, 0.24, 0], r: [0, 0, -0.62], c },
  { f: caja(0.17, 0.07, 0.1, 0.05), p: [x, 0.41, 0.01], c: cuello }, { f: caja(0.03, 0.12, 0.02, 0.02), p: [x, 0.26, 0.09], c: cuello },
];
/** 3. Almacén: un estante con cajas, polos doblados y la cuenta de lo que queda. */
function almacen(mat: THREE.Material): Aparato {
  const cajas: [number, number, number, number, Trozo['c']][] = [[-1.2, 0.72, 0.42, 0.36, 'blanco'], [-0.22, 0.64, 0.38, 0.28, 'lila'], [0.98, 0.76, 0.6, 0.4, 'violeta'], [-1.05, 2.72, 0.55, 0.34, 'lila'], [0.12, 2.66, 0.4, 0.28, 'violeta'], [1.12, 2.76, 0.42, 0.38, 'blanco']];
  const { grupo, tabla, en } = base(mat, 0.3, [
    ...[-1.86, 1.86].flatMap((x) => [-0.42, 0.42].map((z): Trozo => ({ f: caja(0.08, 1.75, 0.08, 0.03), p: [x, 1.7, z], c: 'grafito' }))),
    ...[0.28, 1.3, 2.3].map((y): Trozo => ({ f: caja(1.92, 0.07, 0.54, 0.04), p: [0, y, 0], c: 'lavanda' })),
    ...cajas.flatMap(([x, y, a, b, c]): Trozo[] => [{ f: caja(a, b, 0.38, 0.05), p: [x, y, 0], c }, { f: caja(0.07, b + 0.006, 0.386, 0.02), p: [x, y, 0], c: 'grafito' }]),
    ...[-1.35, -0.45, 0.45, 1.35].flatMap((x, i) => [0, 1, 2].map((k): Trozo => ({ f: caja(0.36, 0.085, 0.36, 0.06), p: [x, 1.46 + k * 0.175, 0.04], c: (['blanco', 'lavanda', 'lila'] as const)[(i + k) % 3] }))),
    { f: caja(1.24, 0.34, 0.07, 0.12), p: [0, 3.5, 0.42], c: 'lavanda' },
  ]);
  const P = [suelta(polo('lavanda', 'grafito'), mat), suelta(polo('blanco', 'violeta'), mat)];
  const h = hoja(2.4, 0.62, 200, [0, 3.5, 0.5]);
  tabla.add(h.mesh, ...P);
  let antes = '';
  return {
    grupo, mide: [-1.95, 1.95, 0, 3.65, -1.3, 1.1], destino: [null, null, en(0, 1.6, 1.0), null],
    poner(k, n) {
      const r = suave(0.42, 0.62, k), e = `${n}|${r > 0.5}`;
      // Salen los polos pedidos (se ven dos; el letrero lleva la cuenta exacta).
      P.forEach((m, i) => {
        const a = n > i ? saleRebote(sujetar((k - 0.4 - i * 0.1) / 0.34), 1.1) : 0, solo = n === 1;
        m.visible = a > 0.01; m.scale.setScalar(Math.max(0.01, a) * 1.12);
        m.position.set(mezclar(solo ? 0 : i ? 0.45 : -0.45, solo ? 0 : i ? 0.72 : -0.72, a), mezclar(1.55, 1.22, a), mezclar(0.2, 1.0, a)); m.rotation.set(0.05, (1 - a) * (i ? -1.2 : 1.2), i ? -0.07 : 0.07);
      });
      if (e === antes) return; antes = e;
      h.dibujar((c, w, a) => { letra(c, 0.29, G, 'center'); c.fillText(r > 0.5 ? `${STOCK} − ${n} = ${STOCK - n} polos` : `Hay ${STOCK} polos`, w / 2, a / 2 + 0.01); });
    },
  };
}

/** 4. Caja registradora: teclado, cajón que se abre y el total en su pantalla. */
function registradora(mat: THREE.Material): Aparato {
  const grupo = new THREE.Group(), rx = -0.5, C: V3 = [0, 1.18, -0.2];
  const en = (x: number, y: number, z: number): V3 => { const s = Math.sin(rx), c = Math.cos(rx); return [C[0] + x, C[1] + y * c - z * s, C[2] + y * s + z * c]; };
  const teclas: Trozo[] = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) teclas.push({ f: tecla(0.16, 0.12, 0.07, 0.04, 0.84), p: en(-0.86 + i * 0.4, 0.3 - j * 0.31, 0.5), r: [rx, 0, 0], c: i === 4 ? 'lavanda' : i === 3 ? 'lila' : 'blanco' });
  grupo.add(suelta([
    { f: caja(1.75, 0.36, 1.1, 0.12), p: [0, 0.38, 0], c: 'grafito' }, { f: caja(1.77, 0.035, 1.12, 0.03), p: [0, 0.77, 0], c: 'lavanda', luz: 0.15 },
    { f: caja(1.45, 0.62, 0.46, 0.14), p: C, r: [rx, 0, 0], c: 'grafito' }, ...teclas,
    { f: caja(0.09, 0.5, 0.09, 0.03), p: [0.55, 1.95, -0.72], c: 'metal' }, { f: caja(1.06, 0.44, 0.09, 0.12), p: [0.55, 2.55, -0.72], r: [-0.3, 0, 0], c: 'lavanda' }, { f: caja(1.0, 0.38, 0.1, 0.1), p: [0.55, 2.55, -0.69], r: [-0.3, 0, 0], c: 'grafito' },
    { f: caja(0.44, 0.08, 0.16, 0.05), p: [-0.86, 1.62, -0.66], c: 'sombra' },
  ], mat));
  const cajon = suelta([
    { f: caja(1.55, 0.05, 0.9, 0.03), p: [0, -0.16, 0], c: 'sombra' }, { f: caja(1.6, 0.25, 0.06, 0.05), p: [0, 0, 0.95], c: 'lavanda' }, { f: caja(0.34, 0.05, 0.05, 0.04), p: [0, 0.02, 1.04], c: 'grafito' },
    ...[-1.52, 1.52].map((x): Trozo => ({ f: caja(0.05, 0.18, 0.92, 0.03), p: [x, -0.02, 0], c: 'lila' })),
    ...[-1.1, -0.5].flatMap((x) => [0, 1].map((k): Trozo => ({ f: caja(0.25, 0.03, 0.34, 0.02), p: [x, -0.06 + k * 0.07, 0.42], c: k ? 'lila' : 'blanco' }))),
    ...[0.2, 0.62, 1.04].flatMap((x, i) => [0, 1].map((k): Trozo => ({ f: cilindro(0.16, 0.035, 0.012), p: [x, -0.06 + k * 0.075, 0.34 + (i % 2) * 0.24], r: [Math.PI / 2, 0, 0], c: (['lavanda', 'metal', 'blanco'] as const)[i] }))),
  ], mat, [0, 0.38, 0.12]);
  const papel = suelta([{ f: caja(0.36, 0.62, 0.014, 0.01), p: [0, 0.62, 0], c: 'blanco' }], mat, [-0.86, 1.5, -0.66]);
  const recibo = hoja(0.66, 1.2, 260, [0, 0.62, 0.018]), h = hoja(1.9, 0.7, 220, [0.55, 2.55 + 0.034, -0.58]);
  papel.rotation.x = -0.3; papel.add(recibo.mesh); h.mesh.rotation.x = -0.3;
  grupo.add(cajon, papel, h.mesh);
  let antes = '';
  return {
    grupo, mide: [-1.8, 1.8, 0, 2.95, -1.2, 1.9], destino: [null, null, null, [0.55, 2.55, -0.4]],
    poner(k, n) {
      cajon.position.z = 0.12 + saleRebote(sujetar((k - 0.5) / 0.3), 1.2) * 0.98;
      const p = Math.round(suave(0.55, 0.9, k) * 7) / 7; papel.scale.y = 0.16 + p * 0.84;
      const e = `${k > 0.42}|${n}`; if (e === antes) return; antes = e;
      h.dibujar((c, w, a) => { letra(c, 0.46, k > 0.42 ? L : '#6f6685', 'center'); c.fillText(k > 0.42 ? totalDe(n) : 'S/ 0', w / 2, a / 2 + 0.02); });
      recibo.dibujar((c, w) => { letra(c, 0.13, G, 'center'); c.fillText(String(PEDIDO), w / 2, 0.16); letra(c, 0.1, T, 'center', 400); c.fillText(CLIENTE, w / 2, 0.36); c.fillText(polosDe(n), w / 2, 0.52); c.fillRect(0.08, 0.66, w - 0.16, 0.014); letra(c, 0.15, G, 'center'); c.fillText(totalDe(n), w / 2, 0.84); });
    },
  };
}

/** 5. Chat del equipo: un teléfono con burbujas y un aviso que sale de la pantalla. */
function chat(mat: THREE.Material): Aparato {
  const { grupo, tabla, en } = base(mat, 0.44, [
    { f: caja(1.3, 1.82, 0.05, 0.27), p: [0, 1.88, -0.1], c: 'lavanda', luz: 0.1 }, { f: caja(1.24, 1.76, 0.11, 0.25), p: [0, 1.88, 0], c: 'grafito' }, { f: caja(1.1, 1.46, 0.03, 0.14), p: [0, 1.8, 0.1], c: 'sombra' },
    ...[-0.84, -0.52, -0.2].map((x, i): Trozo => ({ f: caja(0.19, 0.19, 0.04, 0.08), p: [x, 3.02, 0.16], c: (['lavanda', 'blanco', 'lila'] as const)[i] })),
    { f: caja(0.66, 0.2, 0.04, 0.12), p: [-0.34, 2.5, 0.15], c: 'blanco' },
  ]);
  const aviso = suelta([{ f: caja(1.72, 0.46, 0.1, 0.24), c: 'lavanda' }, { f: caja(0.15, 0.15, 0.09, 0.04), p: [-1.36, -0.4, 0], r: [0, 0, 0.5], c: 'lavanda' }], mat);
  const listo = suelta([{ f: caja(0.62, 0.2, 0.04, 0.12), c: 'lila' }], mat, [0.36, 0.72, 0.17]);
  const h = hoja(2.2, 3.1, 170, [0, 1.8, 0.21]), t = hoja(3.2, 0.8, 200, [0, 0, 0.12]);
  aviso.add(t.mesh); tabla.add(h.mesh, aviso, listo);
  let antes = '', ant2 = -1;
  return {
    grupo, mide: [-1.72, 1.72, 0, 3.35, -1.5, 0.9], destino: [en(-0.9, 1.65, 0.6), en(-0.3, 1.65, 0.6), en(0.4, 1.65, 0.6), en(1.0, 1.65, 0.6)],
    poner(k, n) {
      const a = saleRebote(sujetar((k - 0.36) / 0.28), 1.5), b = saleRebote(sujetar((k - 0.74) / 0.2), 1.5);
      aviso.visible = a > 0.01; aviso.scale.setScalar(Math.max(0.01, a)); aviso.position.set(0, 1.62, 0.2 + a * 0.32);
      listo.visible = b > 0.01; listo.scale.setScalar(Math.max(0.01, b));
      if (+(k > 0.8) !== ant2) { ant2 = +(k > 0.8); h.dibujar((c, w) => { [-0.84, -0.52, -0.2].forEach((x) => { c.fillStyle = G; c.beginPath(); c.arc(w / 2 + x, 0.27, 0.06, 0, 7); c.fill(); c.beginPath(); c.arc(w / 2 + x, 0.45, 0.1, Math.PI, 0); c.fill(); }); letra(c, 0.17, B); c.fillText('Equipo', w / 2 + 0.08, 0.33); letra(c, 0.17, G); c.fillText('¿Llegó algo?', w / 2 - 0.88, 0.86); if (ant2) c.fillText('Lo separo', w / 2 - 0.05, 2.64); }); }
      if (antes === String(n)) return; antes = String(n);
      t.dibujar((c) => { letra(c, 0.29, G); c.fillText(`Pedido ${PEDIDO}`, 0.14, 0.24); letra(c, 0.23, G, 'left', 400); c.fillText(`${CLIENTE}, ${polosDe(n)}, ${totalDe(n)}`, 0.14, 0.57); });
    },
  };
}

export const aparatos = (mat: THREE.Material): Aparato[] => [formulario(mat), hojaCalculo(mat), almacen(mat), registradora(mat), chat(mat)];

/** Las cuatro partes del dato, cada una en su ficha: viajan en fila sobre el cable. */
export class Fichas {
  readonly grupo = new THREE.Group();
  readonly una: THREE.Group[] = [];
  private hojas: Lamina[] = [];
  private n = -1;
  constructor(mat: THREE.Material) {
    const g = unirTrozos([{ f: caja(0.74, 0.27, 0.06, 0.12), p: [0, -0.05, -0.05], c: 'lavanda', luz: 0.35 }, { f: caja(0.74, 0.27, 0.07, 0.12), c: 'grafito' }]);
    for (let i = 0; i < 4; i++) { const u = new THREE.Group(), h = hoja(1.4, 0.5, 200, [0, 0, 0.08]); u.add(new THREE.Mesh(g, mat), h.mesh); u.rotation.order = 'YXZ'; this.una.push(u); this.hojas.push(h); this.grupo.add(u); }
  }
  poner(n: number) { if (n === this.n) return; this.n = n; partes(n).forEach((t, i) => this.hojas[i].dibujar((c, w, a) => { letra(c, 0.31, B, 'center'); c.fillText(t, w / 2, a / 2 + 0.01); })); }
}

/* ------------------------------------------------------------- Ejemplo */
/** Icono de cada lugar donde se copia el pedido. */
function icono(c: Tinta, k: number, x: number, y: number, s: number) {
  c.lineWidth = s * 0.11; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle; c.beginPath();
  if (k === 0) { c.roundRect(x, y, s, s, s * 0.14); c.moveTo(x, y + s * 0.36); c.lineTo(x + s, y + s * 0.36); c.moveTo(x + s * 0.4, y); c.lineTo(x + s * 0.4, y + s); }
  if (k === 1) { c.roundRect(x, y + s * 0.3, s, s * 0.7, s * 0.1); c.moveTo(x, y + s * 0.3); c.lineTo(x + s * 0.2, y); c.lineTo(x + s * 0.8, y); c.lineTo(x + s, y + s * 0.3); c.moveTo(x + s * 0.5, y); c.lineTo(x + s * 0.5, y + s * 0.55); }
  if (k === 2) { c.roundRect(x, y + s * 0.42, s, s * 0.58, s * 0.1); c.moveTo(x + s * 0.2, y + s * 0.42); c.lineTo(x + s * 0.2, y); c.lineTo(x + s * 0.8, y); c.lineTo(x + s * 0.8, y + s * 0.42); c.moveTo(x + s * 0.36, y + s * 0.71); c.lineTo(x + s * 0.64, y + s * 0.71); }
  if (k === 3) { c.roundRect(x, y, s, s * 0.76, s * 0.2); c.moveTo(x + s * 0.24, y + s * 0.76); c.lineTo(x + s * 0.2, y + s); c.lineTo(x + s * 0.5, y + s * 0.76); }
  c.stroke();
}
/** Una copia del pedido: por delante, lo que alguien escribe hoy; por detrás, lo que llega conectado. */
export class Copia {
  readonly grupo = new THREE.Group();
  private gira = new THREE.Group();
  private frente = hoja(2.3, 1.6, 200, [0, 0, 0.1]);
  private dorso = hoja(2.3, 1.6, 200, [0, 0, -0.1]);
  private antes = ''; private antesD = '';
  constructor(mat: THREE.Material, readonly k: number, private nombre: string) {
    const t = new THREE.Group(); t.rotation.x = -0.42; t.position.y = 1.06;
    this.gira.add(suelta([{ f: caja(1.24, 0.88, 0.05, 0.16), p: [0, 0, 0.045], c: 'blanco' }, { f: caja(1.24, 0.88, 0.05, 0.16), p: [0, 0, -0.045], c: 'grafito' }], mat), this.frente.mesh, this.dorso.mesh);
    this.dorso.mesh.rotation.y = Math.PI; t.add(this.gira); this.grupo.add(t, suelta([{ f: caja(0.52, 0.07, 0.34, 0.06), p: [0, 0.07, 0.12], c: 'lavanda' }, { f: caja(0.08, 0.24, 0.05, 0.03), p: [0, 0.24, 0.3], r: [-0.42, 0, 0], c: 'metal' }], mat));
  }
  /** escrito: cifras de hoy. alerta: 0 a 1, resalta el error. llega: 0 a 1, dato conectado. giro: 0 hoy, 1 conectado. */
  poner(escrito: string, alerta: number, llega: number, giro: number, tiembla: number) {
    this.gira.rotation.set(0, giro * Math.PI, tiembla); this.frente.mesh.visible = giro < 0.5; this.dorso.mesh.visible = giro >= 0.5;
    const mal = alerta > 0.5, e = `${escrito}|${mal}`;
    if (e !== this.antes) { this.antes = e; this.frente.dibujar((c, w) => {
      c.fillStyle = G; icono(c, this.k, 0.14, 0.16, 0.24); letra(c, 0.21, G); c.fillText(this.nombre, 0.52, 0.29);
      if (mal) { letra(c, 0.72, G); const a = c.measureText(escrito.slice(0, 2)).width, b = c.measureText(escrito.slice(2)).width; c.fillStyle = V; caja2d(c, 0.14 + a, 0.5, b + 0.06, 0.74, 0.12); c.fill(); }
      letra(c, 0.72, G); c.fillText(escrito.slice(0, 2), 0.12, 0.89); const a = c.measureText(escrito.slice(0, 2)).width; c.fillStyle = mal ? B : G; c.fillText(escrito.slice(2), 0.14 + a, 0.89);
      letra(c, 0.19, mal ? V : T, 'left', mal ? 700 : 400); c.fillText(mal ? 'No es el pedido de Ana' : escrito.length === 4 ? 'Escrito a mano' : '', 0.14, 1.42); void w;
    }); }
    const d = `${llega > 0.5}`;
    if (d !== this.antesD) { this.antesD = d; this.dorso.dibujar((c) => {
      c.fillStyle = L; icono(c, this.k, 0.14, 0.16, 0.24); letra(c, 0.21, B); c.fillText(this.nombre, 0.52, 0.29);
      if (llega > 0.5) { letra(c, 0.72, L); c.fillText(String(PEDIDO), 0.12, 0.89); letra(c, 0.19, B, 'left', 400); c.fillText('Llegó solo', 0.14, 1.42); }
    }); }
  }
}
/** Lápiz con la punta en el origen. */
export const lapiz = (mat: THREE.Material) => suelta([
  { f: cilindro(0.012, 0.15, 0.004, 0.11), p: [0, 0.15, 0], r: [-Math.PI / 2, 0, 0], c: 'lila' }, { f: cilindro(0.005, 0.045, 0.002, 0.04), p: [0, 0.045, 0], r: [-Math.PI / 2, 0, 0], c: 'grafito' },
  { f: cilindro(0.115, 0.52, 0.02), p: [0, 0.82, 0], r: [-Math.PI / 2, 0, 0], c: 'lavanda' }, { f: cilindro(0.12, 0.06, 0.012), p: [0, 1.38, 0], r: [-Math.PI / 2, 0, 0], c: 'metal' }, { f: cilindro(0.112, 0.09, 0.04), p: [0, 1.52, 0], r: [-Math.PI / 2, 0, 0], c: 'violeta' },
], mat);
/** Quien viene por su pedido. */
export const persona = (mat: THREE.Material) => suelta([
  { f: caja(0.36, 0.42, 0.25, 0.19), p: [0, 0.43, 0], c: 'lavanda' }, { f: caja(0.1, 0.25, 0.12, 0.09), p: [-0.44, 0.42, 0.05], r: [0, 0, -0.1], c: 'violeta' }, { f: caja(0.1, 0.25, 0.12, 0.09), p: [0.44, 0.42, 0.05], r: [0, 0, 0.1], c: 'violeta' },
  { f: caja(0.32, 0.31, 0.28, 0.16), p: [0, 1.13, 0.02], c: 'lila' }, { f: caja(0.36, 0.15, 0.32, 0.13), p: [0, 1.4, -0.02], c: 'grafito' }, { f: caja(0.36, 0.36, 0.12, 0.1), p: [0, 1.13, -0.25], c: 'grafito' },
  { f: caja(0.04, 0.06, 0.02, 0.018), p: [-0.12, 1.12, 0.3], c: 'grafito' }, { f: caja(0.04, 0.06, 0.02, 0.018), p: [0.12, 1.12, 0.3], c: 'grafito' },
], mat);
/** Caja con el pedido que sale del almacén. */
export class Paquete {
  readonly grupo = new THREE.Group();
  private h = hoja(0.86, 0.4, 260, [0, 0.36, 0.46]);
  private antes = '';
  constructor(mat: THREE.Material) { this.grupo.add(suelta([{ f: caja(0.52, 0.38, 0.42, 0.06), p: [0, 0.38, 0], c: 'lavanda' }, { f: caja(0.1, 0.02, 0.425, 0.02), p: [0, 0.755, 0], c: 'grafito' }, { f: caja(0.46, 0.21, 0.02, 0.05), p: [0, 0.36, 0.42], c: 'grafito' }], mat), this.h.mesh); }
  poner(t: string) { if (t === this.antes) return; this.antes = t; this.h.dibujar((c, w, a) => { letra(c, 0.3, B, 'center'); c.fillText(t, w / 2, a / 2 + 0.01); }); }
}
/** Globo que dice cómo le fue a Ana. */
export class Globo {
  readonly grupo = new THREE.Group();
  private h = hoja(2.0, 0.62, 200, [0, 0, 0.09]);
  private antes = '';
  constructor(mat: THREE.Material) { this.grupo.add(suelta([{ f: caja(1.12, 0.4, 0.07, 0.2), c: 'grafito' }, { f: caja(0.13, 0.13, 0.06, 0.04), p: [-0.4, -0.38, 0], r: [0, 0, 0.6], c: 'grafito' }], mat), this.h.mesh); }
  poner(t: string) { if (t === this.antes) return; this.antes = t; this.h.dibujar((c, w, a) => { letra(c, 0.23, B, 'center'); const dos = c.measureText(t).width > w - 0.1; parrafo(c, t, w / 2, dos ? a / 2 - 0.13 : a / 2 + 0.01, w - 0.1, 0.27); }); }
}

/** Diente de la costura: raíz sobre su mitad, cuello y cabeza redonda que entra en la otra. Su origen es el borde. */
export function diente(lado: 1 | -1): THREE.BufferGeometry {
  const c = lado < 0 ? 'grafito' : 'blanco', d = -lado;
  return unirTrozos([
    { f: caja(0.52, 0.2, 0.6, 0.1), p: [-d * 0.62, 0, 0], c }, { f: caja(0.34, 0.17, 0.36, 0.08), p: [0, 0, 0], c }, { f: caja(0.42, 0.22, 0.6, 0.21), p: [d * 0.5, 0.01, 0], c },
    { f: caja(0.17, 0.025, 0.17, 0.02), p: [d * 0.5, 0.235, 0], c: 'lavanda', luz: 0.8 }, { f: caja(0.3, 0.02, 0.05, 0.02), p: [-d * 0.4, 0.2, 0], c: 'lavanda', luz: 0.8 },
  ]);
}
/** Carrito de la cremallera: Zip va sentado encima. */
export const carrito = (mat: THREE.Material) => suelta([
  { f: caja(1.0, 0.15, 0.78, 0.13), p: [0, 0.6, 0], c: 'lavanda', luz: 0.12 }, { f: caja(0.86, 0.09, 0.66, 0.08), p: [0, 0.8, 0], c: 'violeta' },
  { f: caja(0.13, 0.12, 0.2, 0.05), p: [0, 0.74, 0.86], c: 'metal' }, { f: caja(0.3, 0.05, 0.52, 0.05), p: [0, 0.68, 1.42], r: [0.16, 0, 0], c: 'lavanda', luz: 0.12 }, { f: caja(0.13, 0.055, 0.2, 0.04), p: [0, 0.63, 1.62], r: [0.16, 0, 0], c: 'grafito' },
], mat);
