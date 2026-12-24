import * as THREE from 'three';
import { arco, caja, cilindro } from '../../motor/formas';
import { caja2d, Lamina, materialPiezas, parrafo, unirTrozos, type Trozo } from '../../motor/taller';
import { suave } from '../../motor/util';
import { DOCS, lineasDe, valorDe, type Doc, type Negocio } from './logica';

export const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
type MatPiezas = ReturnType<typeof materialPiezas>;
const TINTA = '#151318';

/* ------------------------------------------------------------ Mensajes */
/** Un mensaje con forma de tecla y su colita. Lleva una pregunta (blanco) o una respuesta (lavanda). */
export class Capsula {
  readonly grupo = new THREE.Group();
  private lamina: Lamina;
  constructor(mat: MatPiezas, readonly hx: number, readonly hy: number, lavanda = false) {
    const t: Trozo[] = [
      { f: caja(hx, hy, 0.085, 0.085), c: lavanda ? 'lavanda' : 'blanco', luz: lavanda ? 0.34 : 0.22 },
      { f: caja(0.15, 0.15, 0.06, 0.05), p: [-hx + 0.42, -hy + 0.02, 0], r: [0, 0, Math.PI / 4], c: lavanda ? 'lavanda' : 'blanco', luz: lavanda ? 0.34 : 0.22 },
    ];
    this.lamina = new Lamina(hx * 2 - 0.16, hy * 2 - 0.08, 200);
    this.lamina.mesh.position.z = 0.092;
    this.grupo.add(new THREE.Mesh(unirTrozos(t), mat), this.lamina.mesh);
    this.grupo.visible = false;
  }
  /** Una o dos líneas grandes y, si hay, una nota chica debajo. */
  escribir(lineas: string[], nota = '', alto = 0.31) {
    this.lamina.dibujar((c, w, h) => {
      c.fillStyle = TINTA; c.textBaseline = 'middle'; c.textAlign = 'left'; c.letterSpacing = '-0.012px';
      const extra = nota ? 0.27 : 0;
      let y = h / 2 - (lineas.length - 1) * alto * 0.56 - extra / 2;
      for (const l of lineas) {
        let t = alto; c.font = `700 ${t}px ${F}`;
        while (c.measureText(l).width > w - 0.24 && t > 0.12) { t -= 0.01; c.font = `700 ${t}px ${F}`; }
        c.fillText(l, 0.14, y); y += alto * 1.12;
      }
      if (nota) { c.font = `400 0.185px ${F}`; c.fillText(nota, 0.145, y + 0.0); }
    });
  }
}

/* ---------------------------------------------------------- Documentos */
/** Medias medidas de una hoja. */
export const HX = 1.12, HY = 1.5;
const APAGADA = new THREE.Color('#4a3f68'), PRENDIDA = new THREE.Color('#ffffff'), LETRA_NOCHE = new THREE.Color('#cbbfe8'), LETRA_DIA = new THREE.Color(TINTA);
const geoHoja = () => unirTrozos([
  { f: caja(HX, HY, 0.055, 0.055), c: 'blanco', luz: 0.5 },
  { f: caja(0.46, 0.13, 0.05, 0.05), p: [-0.54, HY + 0.03, 0], c: 'lavanda', luz: 0.4 },
]);
/** Altura de cada línea en la hoja, desde su centro. */
export const yLinea = (i: number) => HY - 0.05 - 0.9 - i * 0.53;
export const ALTO_LINEA = 0.25;
/** Texto en blanco: el material le da el color, así la hoja puede estar de noche (letra clara) o encendida (letra oscura). */
function dibujarHoja(l: Lamina, titulo: string, lineas: [string, string][]) {
  l.dibujar((c, w) => {
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.letterSpacing = '-0.012px';
    let t = 0.29; c.font = `700 ${t}px ${F}`;
    while (c.measureText(titulo).width > w - 0.28 && t > 0.17) { t -= 0.005; c.font = `700 ${t}px ${F}`; }
    c.fillText(titulo, 0.13, 0.43);
    c.fillRect(0.13, 0.565, w - 0.26, 0.014);
    lineas.slice(0, 4).forEach(([a, b], i) => {
      const y = 0.9 + i * 0.53;
      c.globalAlpha = 0.86; c.font = `400 0.165px ${F}`; c.fillText(a, 0.13, y - 0.045); c.globalAlpha = 1;
      let q = 0.215; c.font = `700 ${q}px ${F}`;
      while (c.measureText(b).width > w - 0.26 && q > 0.13) { q -= 0.005; c.font = `700 ${q}px ${F}`; }
      c.fillText(b, 0.13, y + 0.18);
    });
  });
}
interface PoseHoja { x: number; y: number; z: number; ry?: number; rx?: number; rz?: number; e?: number; luz: number }
const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4(), C = new THREE.Color();

/** Los cinco documentos de la demo, de pie en el agua. Una sola malla repetida y una lámina de texto por hoja. */
export class Hojas {
  readonly grupo = new THREE.Group();
  private cuerpo: THREE.InstancedMesh;
  private laminas: Lamina[];
  private marca: THREE.Mesh;
  constructor(mat: MatPiezas) {
    this.cuerpo = new THREE.InstancedMesh(geoHoja(), mat, DOCS.length);
    this.cuerpo.frustumCulled = false;
    this.laminas = DOCS.map(() => { const l = new Lamina(HX * 2 - 0.06, HY * 2 - 0.1, 290); l.mesh.renderOrder = 2; return l; });
    this.marca = new THREE.Mesh(unirTrozos([{ f: caja(1, ALTO_LINEA, 0.012, 0.012), p: [1, 0, 0], c: 'lavanda', luz: 0.5 }]), mat);
    this.marca.visible = false;
    this.grupo.add(this.cuerpo, ...this.laminas.map((l) => l.mesh), this.marca);
    DOCS.forEach((_, i) => this.cuerpo.setColorAt(i, PRENDIDA));
  }
  dibujar(n: Negocio) { DOCS.forEach((d: Doc, i) => dibujarHoja(this.laminas[i], d.nombre, lineasDe(d, n).map((l) => [l.rotulo, valorDe(l, n)]))); }
  poner(i: number, p: PoseHoja) {
    const m = this.laminas[i].mesh, e = Math.max(0.0001, p.e ?? 1);
    Q.setFromEuler(E.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ'));
    this.cuerpo.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), Q, S.setScalar(e)));
    this.cuerpo.setColorAt(i, C.copy(APAGADA).lerp(PRENDIDA, p.luz * p.luz));
    m.quaternion.copy(Q); m.scale.setScalar(e);
    m.position.set(0, 0, 0.078 * e).applyQuaternion(Q).add(P);
    m.material.color.copy(LETRA_NOCHE).lerp(LETRA_DIA, suave(0.42, 0.62, p.luz));
    m.visible = p.y > -HY * e - 0.6;
  }
  /** Resalta una línea de una hoja: la marca crece de izquierda a derecha. */
  resaltar(i: number, linea: number, k: number) {
    this.marca.visible = k > 0.005;
    if (!this.marca.visible) return;
    const m = this.laminas[i].mesh, e = m.scale.x;
    this.marca.quaternion.copy(m.quaternion);
    this.marca.scale.set((HX - 0.08) * k * e, e, e);
    this.marca.position.set((-HX + 0.08) * e, (yLinea(linea) + 0.015) * e, -0.016 * e).applyQuaternion(m.quaternion).add(m.position);
  }
  subir() { this.cuerpo.instanceMatrix.needsUpdate = true; this.cuerpo.instanceColor!.needsUpdate = true; }
}
/** Una hoja suelta que cambia de texto: el documento que usó cada respuesta del ejemplo. */
export class Ficha {
  readonly grupo = new THREE.Group();
  private lamina = new Lamina(HX * 2 - 0.06, HY * 2 - 0.1, 260);
  private marca: THREE.Mesh;
  constructor(mat: MatPiezas) {
    this.lamina.mesh.position.z = 0.078; this.lamina.mesh.renderOrder = 2; this.lamina.mesh.material.color.set(TINTA);
    this.marca = new THREE.Mesh(unirTrozos([{ f: caja(HX - 0.08, ALTO_LINEA, 0.012, 0.012), c: 'lavanda', luz: 0.5 }]), mat);
    this.marca.position.z = 0.062;
    this.grupo.add(new THREE.Mesh(geoHoja(), mat), this.lamina.mesh, this.marca);
    this.grupo.visible = false;
  }
  escribir(titulo: string, lineas: [string, string][], usa: number) { dibujarHoja(this.lamina, titulo, lineas); this.marca.position.y = yLinea(usa) + 0.015; }
}

/* ------------------------------------------------------------- Persona */
/** Alguien del equipo en su escritorio, con audífonos. Hecha con las mismas piezas que Zip. */
export const persona = () => unirTrozos([
  { f: caja(1.12, 0.075, 0.5, 0.06), p: [0, 0.74, 0.34], c: 'blanco', luz: 0.12 },
  { f: caja(0.96, 0.32, 0.06, 0.05), p: [0, 0.36, 0.62], c: 'lavanda', luz: 0.1 },
  { f: caja(0.56, 0.46, 0.29, 0.26), p: [0, 1.12, -0.1], c: 'violeta' },
  { f: caja(0.15, 0.17, 0.15, 0.1), p: [0, 1.62, -0.08], c: 'lila' },
  { f: caja(0.35, 0.37, 0.32, 0.2), p: [0, 2.02, -0.05], c: 'lila', luz: 0.05 },
  { f: caja(0.4, 0.18, 0.37, 0.17), p: [0, 2.33, -0.09], c: 'grafito' },
  { f: caja(0.4, 0.36, 0.14, 0.13), p: [0, 2.1, -0.32], c: 'grafito' },
  { f: caja(0.036, 0.055, 0.02, 0.02), p: [-0.13, 2.05, 0.275], c: 'grafito' },
  { f: caja(0.036, 0.055, 0.02, 0.02), p: [0.13, 2.05, 0.275], c: 'grafito' },
  { f: arco(0.47, 0.035, Math.PI * 0.03, Math.PI * 0.97, 0.05), p: [0, 2.05, -0.06], c: 'blanco' },
  { f: cilindro(0.13, 0.06, 0.03), p: [-0.41, 2.02, -0.05], r: [0, Math.PI / 2, 0], c: 'blanco' },
  { f: cilindro(0.13, 0.06, 0.03), p: [0.41, 2.02, -0.05], r: [0, Math.PI / 2, 0], c: 'blanco' },
  { f: caja(0.025, 0.17, 0.025, 0.02), p: [0.34, 1.87, 0.17], r: [1.1, 0, -0.35], c: 'blanco' },
  { f: caja(0.24, 0.09, 0.12, 0.08), p: [-0.52, 0.99, 0.34], r: [0, 0.5, 0], c: 'lila' },
  { f: caja(0.24, 0.09, 0.12, 0.08), p: [0.52, 0.99, 0.34], r: [0, -0.5, 0], c: 'lila' },
]);
/** La luna es una tecla. */
export const luna = () => unirTrozos([{ f: caja(1, 1, 0.3, 0.26), c: 'lila', luz: 0.62 }, { f: caja(0.74, 0.74, 0.33, 0.2), c: 'blanco', luz: 0.9 }]);

/* ------------------------------------------------------------ Edificio */
/** Ventanas del frente: tres columnas y cuatro filas, contadas desde arriba. */
export const VX = [-0.46, 0, 0.46], VY = [2.21, 1.675, 1.14, 0.605], VZ = 0.7;
const OTRAS = 12;
export type MatVentanas = THREE.MeshStandardMaterial & { luces: Float32Array };
/** Copia el edificio y le pone número a cada ventana del frente, para encenderlas por separado. */
export function conVentanas(original: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = original.clone(), p = g.getAttribute('position'), e = g.getAttribute('aEmite'), v = new Float32Array(p.count).fill(-1);
  for (let k = 0; k < p.count; k++) {
    if (e.getX(k) < 0.5) continue;
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    if (z > 0.64 && Math.abs(x) < 0.66) v[k] = (y > 1.94 ? 0 : y > 1.42 ? 1 : y > 0.88 ? 2 : 3) * 3 + (x < -0.23 ? 0 : x < 0.23 ? 1 : 2);
    else if (Math.abs(x) > 0.72 && Math.abs(x) < 0.79 && Math.abs(z) < 0.55) v[k] = OTRAS;
  }
  g.setAttribute('aVentana', new THREE.BufferAttribute(v, 1));
  return g;
}
export function materialVentanas(): MatVentanas {
  // De noche las paredes se apagan: lo que brilla son las ventanas.
  const m = new THREE.MeshStandardMaterial({ color: '#7a68ad', vertexColors: true, roughness: 0.5 }) as MatVentanas;
  m.luces = new Float32Array(OTRAS + 1);
  m.onBeforeCompile = (s) => {
    s.uniforms.uVentanas = { value: m.luces };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aVentana; uniform float uVentanas[${OTRAS + 1}]; varying float vE;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aVentana < -.5 ? 0. : uVentanas[int(aVentana + .5)];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE;').replace('#include <emissivemap_fragment>', `
      float bv = 1. - saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += mix(vec3(.72, .56, 1.), vec3(1., .98, 1.), saturate(vE - 1.)) * vE * 1.25 + vec3(.33,.19,.88) * pow(bv, 2.6) * .22 * (1. - smoothstep(.02,.3,dot(vColor.rgb, vec3(.33))));`);
  };
  return m;
}
export { caja2d, parrafo };
