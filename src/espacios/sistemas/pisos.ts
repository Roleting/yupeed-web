import * as THREE from 'three';
import type { Cuadro } from '../../motor/espacio';
import { caja, cilindro } from '../../motor/formas';
import { losa } from '../../motor/losa';
import { COLOR } from '../../motor/piezas';
import { materialPiezas, unirTrozos, type Trozo } from '../../motor/taller';
import { azar, entraSale, mezclar, saleRebote, suave, sujetar } from '../../motor/util';
import { FUENTE } from './barras';
import { ABRE, enPiso, JUNTA, pisoEn } from './guion';
import { cajaBisel, Instancias, trazos, type P3 } from './solidos';

/** Medio ancho, medio fondo y medio grosor de cada lámina. */
export const W = 2, L = 1.5;
const E = 0.07, EH = 0.045;
/** Por aquí baja la venta: el mismo punto en los cuatro pisos. */
const S: [number, number] = [1.12, 0.7];
export const NOMBRES = ['Ventas', 'Stock', 'Compras', 'Caja'];
const POR_PISO = 3, CAPAS = 4 * (POR_PISO + 1);
const R = new THREE.Vector3(1, 0, -1).normalize(), U = new THREE.Vector3(-1, 2, -1).normalize(), F = new THREE.Vector3(1, 1, 1).normalize();

/** Plano técnico de cada piso, en blanco sobre negro: la lámina lo usa como máscara de tinta. */
function plano(f: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
  const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 768); x.scale(256, 256); x.translate(W, L);
  x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
  const l = (g: number, ...p: number[]) => { x.lineWidth = g; x.beginPath(); for (let i = 0; i < p.length; i += 2) i ? x.lineTo(p[i], p[i + 1]) : x.moveTo(p[i], p[i + 1]); x.stroke(); };
  const caj = (a: number, b: number, w: number, h: number, r = 0.05, g = 0.022) => { x.lineWidth = g; x.beginPath(); x.roundRect(a, b, w, h, r); x.stroke(); };
  const raya = (on: boolean) => x.setLineDash(on ? [0.07, 0.06] : []);
  caj(-W + 0.1, -L + 0.1, 2 * W - 0.2, 2 * L - 0.2, 0.1, 0.018);
  // Marca por donde pasa la venta
  caj(S[0] - 0.27, S[1] - 0.27, 0.54, 0.54, 0.09, 0.03); l(0.018, S[0] - 0.4, S[1], S[0] - 0.3, S[1]); l(0.018, S[0] + 0.3, S[1], S[0] + 0.4, S[1]); l(0.018, S[0], S[1] - 0.4, S[0], S[1] - 0.3); l(0.018, S[0], S[1] + 0.3, S[0], S[1] + 0.4);
  if (f === 0) { x.lineWidth = 0.02; x.beginPath(); x.arc(-0.6, -0.42, 0.62, 0, 7); x.stroke(); raya(true); l(0.018, -1.5, -0.42, 0.35, -0.42); l(0.018, -0.6, -1.3, -0.6, 0.45); l(0.022, 0.1, -0.2, 0.55, 0.1, S[0], 0.32); raya(false); caj(0.62, -1.12, 0.86, 0.6); }
  if (f === 1) { caj(-1.72, -1.2, 2.9, 0.66); for (let i = 1; i < 5; i++) l(0.014, -1.72 + i * 0.58, -1.2, -1.72 + i * 0.58, -0.54); l(0.014, -1.72, -0.32, 1.18, -0.32); l(0.014, -1.72, -0.4, -1.72, -0.24); l(0.014, 1.18, -0.4, 1.18, -0.24); raya(true); l(0.022, 0.9, -0.2, S[0], 0.32); raya(false); }
  if (f === 2) { caj(-1.7, -1.14, 0.95, 0.5); l(0.018, -0.5, -0.86, 1.8, -0.86); l(0.018, -0.5, 0.12, 1.8, 0.12); raya(true); l(0.018, -0.4, -0.37, 1.8, -0.37); raya(false); l(0.022, -0.5, -0.86, -0.5, 0.12); }
  if (f === 3) { caj(-1.62, -1.08, 1.6, 1.02); caj(-1.42, -0.06, 1.2, 0.5); for (const [a, b] of [[0.62, -0.72], [1.16, -0.72]]) { x.lineWidth = 0.02; x.beginPath(); x.arc(a, b, 0.26, 0, 7); x.stroke(); } raya(true); l(0.022, -0.2, 0.2, 0.5, S[1], 0.8, S[1]); raya(false); }
  x.font = `700 .46px ${FUENTE}`; x.textBaseline = 'alphabetic'; x.letterSpacing = '-.02px'; x.fillText(NOMBRES[f], -W + 0.24, L - 0.27);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8;
  return t;
}
type MatPlano = THREE.MeshStandardMaterial & { bano: { value: number }; vivo: { value: number } };
/** Lámina oscura con tinta lila. La luz de la venta la baña desde el punto donde cae y la tinta se invierte. */
function materialPlano(mascara: THREE.Texture): MatPlano {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55 }) as MatPlano;
  m.bano = { value: 0 }; m.vivo = { value: 0 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uMascara: { value: mascara }, uBano: m.bano, uVivo: m.vivo });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLado; varying vec2 vU; varying vec2 vP; varying float vArriba;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv; vP = position.xz; vArriba = aLado;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMascara; uniform float uBano; uniform float uVivo; varying vec2 vU; varying vec2 vP; varying float vArriba;')
      .replace('#include <color_fragment>', `float d = distance(vP, vec2(${S[0].toFixed(3)}, ${S[1].toFixed(3)}));
        float bano = 1. - smoothstep(uBano - .3, uBano, d); if (uBano < .02) bano = 0.;
        float tinta = texture2D(uMascara, vU).r * step(.5, vArriba);
        vec3 fondoP = mix(vec3(.034,.025,.062), vec3(.5225,.3712,.956), bano);
        diffuseColor.rgb = mix(fondoP, mix(vec3(.62,.52,.93), vec3(.0098,.0083,.0132), bano), tinta);`)
      .replace('#include <emissivemap_fragment>', `float ola = exp(-pow((d - uBano) / .16, 2.)) * uVivo * step(.02, uBano);
        totalEmissiveRadiance += vec3(.72,.6,1.) * ola * .9 + fondoP * bano * .16 * (1. - tinta) + vec3(.62,.52,.93) * tinta * (1. - bano) * .3;`);
  };
  return m;
}

/** Cuatro dibujos para los papeles sueltos: hoja, cuaderno, mensaje y cuentas. */
function papeles(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
  const x = c.getContext('2d')!;
  const r = azar(9);
  const garabato = (a: number, b: number, w: number, g = 7, col = '#4c4066') => { x.strokeStyle = col; x.lineWidth = g; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); for (let i = 1; i <= 14; i++) x.lineTo(a + (w * i) / 14, b + (r() - 0.5) * 17); x.stroke(); };
  const celda = (i: number, fondo: string) => { x.setTransform(1, 0, 0, 1, (i % 2) * 512, Math.floor(i / 2) * 384); x.fillStyle = fondo; x.fillRect(0, 0, 512, 384); };
  celda(0, '#f7f5fc'); x.strokeStyle = '#d6cbef'; x.lineWidth = 3; for (let y = 70; y < 380; y += 56) { x.beginPath(); x.moveTo(20, y); x.lineTo(492, y); x.stroke(); }
  x.fillStyle = '#151318'; x.font = `700 52px ${FUENTE}`; x.fillText('Pedido', 42, 58); garabato(44, 112, 300); garabato(44, 168, 380); garabato(44, 224, 210); garabato(44, 280, 330); garabato(36, 224, 240, 6, '#8465cc'); x.fillText('?', 420, 300);
  celda(1, '#231c30'); x.fillStyle = '#bfa4fa'; x.fillRect(0, 0, 66, 384); x.fillStyle = '#f7f5fc'; x.beginPath(); x.roundRect(130, 96, 300, 150, 18); x.fill(); x.fillStyle = '#151318'; x.font = `700 60px ${FUENTE}`; x.fillText('Ventas', 178, 192); x.fillStyle = '#151318'; for (let y = 34; y < 380; y += 52) { x.beginPath(); x.arc(33, y, 11, 0, 7); x.fill(); }
  celda(2, '#bfa4fa'); x.fillStyle = '#151318'; x.beginPath(); x.roundRect(36, 44, 330, 112, 34); x.fill(); x.fillStyle = '#f7f5fc'; x.font = `700 50px ${FUENTE}`; x.fillText('¿Quedan 3?', 72, 117); x.fillStyle = '#f7f5fc'; x.beginPath(); x.roundRect(150, 208, 326, 112, 34); x.fill(); x.fillStyle = '#151318'; x.fillText('Creo que sí', 182, 281);
  celda(3, '#e4dafd'); x.strokeStyle = '#8f7fbd'; x.lineWidth = 4; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(24, 56 + i * 70); x.lineTo(488, 56 + i * 70); x.stroke(); } for (let i = 0; i <= 3; i++) { x.beginPath(); x.moveTo(24 + i * 154.6, 56); x.lineTo(24 + i * 154.6, 336); x.stroke(); }
  x.fillStyle = '#151318'; x.font = `700 40px ${FUENTE}`; ['14', '9', '12', '7'].forEach((t, i) => { x.fillText(t, 212, 106 + i * 70); garabato(44, 92 + i * 70, 100, 6); }); garabato(340, 92, 120, 6); x.strokeStyle = '#5f3dbb'; x.lineWidth = 9; x.beginPath(); x.moveTo(196, 176); x.lineTo(276, 150); x.stroke(); x.fillText('8', 360, 176);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}
/** Papeles sueltos: losas con su dibujo en la cara de arriba. Un solo dibujo para todas. */
class Papeles {
  readonly mesh: THREE.InstancedMesh;
  constructor(n: number, tipos: number[]) {
    const g = losa(W, EH, L, 0.02, 0.12, 3), m = new THREE.MeshStandardMaterial({ roughness: 0.7 }), tex = papeles();
    g.setAttribute('aTipo', new THREE.InstancedBufferAttribute(new Float32Array(tipos), 1));
    m.onBeforeCompile = (s) => {
      s.uniforms.uPapel = { value: tex };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLado; attribute float aTipo; varying vec2 vU; varying float vArriba; varying float vTipo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv; vArriba = aLado; vTipo = aTipo;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPapel; varying vec2 vU; varying float vArriba; varying float vTipo;')
        .replace('#include <color_fragment>', `float tp = floor(vTipo + .5); vec2 q = clamp(vU, .008, .992) * .5 + vec2(mod(tp, 2.), floor(tp / 2.)) * .5;
          vec3 canto = vTipo < .5 ? vec3(.8,.78,.9) : vTipo < 1.5 ? vec3(.5225,.3712,.956) : vTipo < 2.5 ? vec3(.44,.3,.83) : vec3(.66,.58,.86);
          diffuseColor.rgb = vArriba > .5 ? texture2D(uPapel, q).rgb : canto;`);
    };
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
}

/** Lo que hay en cada piso, plegado en el papel hasta que la lámina se abre. */
const MUEBLES: Trozo[][] = [
  [{ f: caja(0.4, 0.16, 0.24, 0.05), p: [1.05, 0.16, -0.82], c: 'grafito' }, { f: caja(0.41, 0.03, 0.25, 0.02), p: [1.05, 0.1, -0.82], c: 'lavanda', luz: 0.25 }, { f: caja(0.24, 0.02, 0.05, 0.02), p: [1.05, 0.33, -0.82], c: 'lila' }, { f: cilindro(0.05, 0.02, 0.008), p: [1.36, 0.16, -0.575], c: 'lavanda', luz: 0.5 }],
  [...[-1.68, -0.27, 1.14].flatMap((a): Trozo[] => [-1.16, -0.58].map((b) => ({ f: caja(0.035, 0.62, 0.035, 0.015), p: [a, 0.62, b], c: 'violeta' }))), ...[0.06, 0.46, 0.86].map((y): Trozo => ({ f: caja(1.46, 0.025, 0.31, 0.015), p: [-0.27, y, -0.87], c: 'blanco' }))],
  [{ f: caja(0.44, 0.03, 0.22, 0.02), p: [-1.22, 0.4, -0.9], c: 'blanco' }, ...[-1.6, -0.84].map((a): Trozo => ({ f: caja(0.03, 0.2, 0.2, 0.012), p: [a, 0.2, -0.9], c: 'violeta' })), { f: caja(0.24, 0.11, 0.17, 0.04), p: [-1.22, 0.54, -0.9], c: 'grafito' }, { f: caja(0.17, 0.012, 0.02, 0.01), p: [-1.22, 0.6, -0.73], c: 'lavanda', luz: 0.6 }],
  [{ f: caja(0.78, 0.3, 0.48, 0.06), p: [-0.82, 0.3, -0.58], c: 'grafito' }, { f: caja(0.79, 0.03, 0.49, 0.02), p: [-0.82, 0.5, -0.58], c: 'lavanda', luz: 0.25 }, { f: caja(0.3, 0.05, 0.16, 0.04), p: [-0.82, 0.64, -0.62], c: 'lila' }, ...[0, 1, 2, 3, 4].map((i): Trozo => ({ f: cilindro(0.22, 0.045, 0.014), p: [0.62, 0.05 + i * 0.093, -0.72], r: [Math.PI / 2, 0, 0], c: i % 2 ? 'lila' : 'lavanda' })), ...[0, 1, 2].map((i): Trozo => ({ f: cilindro(0.22, 0.045, 0.014), p: [1.16, 0.05 + i * 0.093, -0.72], r: [Math.PI / 2, 0, 0], c: i % 2 ? 'lila' : 'lavanda' }))],
];
/** Camión visto desde el plano: caja de carga, cabina y ruedas. Avanza hacia -X. */
export const camion = (): Trozo[] => [
  { f: caja(0.42, 0.3, 0.27, 0.03), p: [0.2, 0.46, 0], c: 'blanco' }, { f: caja(0.425, 0.05, 0.275, 0.02), p: [0.2, 0.32, 0], c: 'lavanda', luz: 0.2 },
  { f: caja(0.19, 0.22, 0.25, 0.06), p: [-0.46, 0.38, 0], c: 'grafito' }, { f: caja(0.02, 0.085, 0.2, 0.015), p: [-0.645, 0.46, 0], c: 'lila', luz: 0.35 }, { f: caja(0.09, 0.08, 0.01, 0.01), p: [-0.47, 0.47, 0.25], c: 'lila', luz: 0.35 },
  { f: caja(0.64, 0.04, 0.22, 0.02), p: [-0.02, 0.14, 0], c: 'sombra' },
  ...[-0.42, 0.36].flatMap((a): Trozo[] => [-0.24, 0.24].flatMap((b) => [{ f: cilindro(0.115, 0.045, 0.02), p: [a, 0.115, b] as P3, c: 'grafito' as const }, { f: cilindro(0.05, 0.05, 0.01), p: [a, 0.115, b] as P3, c: 'metal' as const }])),
];

interface Capa { q: THREE.Quaternion; esc: number; w: number; k: number; y: number; g: number; pos: THREE.Vector3 }
/** Dónde flota cada papel antes de encajar: derecha y arriba, en unidades. Apaisado deja libre el título; de pie, a Zip. */
const SUELTOS = [[-1.8, 3], [-5.2, -0.4], [-3.2, -0.7], [1, 3.4], [5.9, 2.9], [3.3, 2.5], [6.5, 1], [-6.5, -1.6], [4.1, 0.6], [-4.5, -2.7], [-1.9, -2.4], [5.9, -1.1], [3.2, -1.5], [0.7, -3], [5.2, -3], [2.7, -3.4]];
const SUELTOS_V = [[-1.5, 3.3], [1.3, 3.6], [3.1, 2.5], [-3.3, 2.1], [-3, 0.4], [2.9, 0.8], [-3.2, -1.4], [3.3, -0.8], [2.4, -2.3], [-1.9, -2.7], [0.3, -3], [-3.4, -3.4], [1.7, -3.9], [3.5, -3.4], [-0.9, -4.2], [0.2, 2.5]];

/** «Corte por capas»: papeles sueltos que se encajan en un bloque, y el bloque que se abre en cuatro pisos. */
export class Pisos {
  readonly grupo = new THREE.Group();
  private pisos: { g: THREE.Group; muebles: THREE.Group; mat: MatPlano; luz: ReturnType<typeof materialPiezas> }[] = [];
  private papeles: Papeles;
  private capas: Capa[] = [];
  private ticket: THREE.Mesh; private orden: THREE.Mesh; private carro: THREE.Mesh; private cajon: THREE.Mesh; private moneda: THREE.Mesh;
  private cajas = new Instancias(cajaBisel(0.17, 0.15, 0.17, 0.025), 15, [0.17, 0.15, 0.17], { cinta: 'violeta' });
  private venta: Instancias; private haz: THREE.Mesh; private guias: THREE.Mesh;
  /** Altura donde se para Zip: la cima de la pila. */
  cima = 0;
  /** Separación actual entre pisos y altura de cada lámina. */
  readonly y = [0, 0, 0, 0];
  abierto = 0;
  /** Altura que el acordeón le da ahora a cada piso. */
  private alza = [0, 0, 0, 0];

  constructor() {
    const pz = materialPiezas(), g = this.grupo, r = azar(23);
    for (let f = 0; f < 4; f++) {
      const p = new THREE.Group(), mat = materialPlano(plano(f)), luz = materialPiezas(), muebles = new THREE.Group();
      p.add(new THREE.Mesh(losa(W, E, L, 0.025, 0.14, 3), mat));
      muebles.add(new THREE.Mesh(unirTrozos(MUEBLES[f]), luz)); muebles.position.y = E; p.add(muebles);
      g.add(p); this.pisos.push({ g: p, muebles, mat, luz });
    }
    const pieza = (t: Trozo[], f: number) => { const m = new THREE.Mesh(unirTrozos(t), pz); this.pisos[f].muebles.add(m); return m; };
    this.ticket = pieza([{ f: caja(0.2, 0.3, 0.012, 0.012), p: [0, 0.3, 0], c: 'blanco' }, ...[0.44, 0.34, 0.24].map((y, i): Trozo => ({ f: caja([0.13, 0.09, 0.12][i], 0.018, 0.006, 0.006), p: [-0.03 + i * 0.01, y, 0.016], c: 'violeta' }))], 0);
    this.ticket.position.set(1.05, 0.26, -0.82);
    this.orden = pieza([{ f: caja(0.32, 0.42, 0.02, 0.03), p: [0, 0.42, 0], c: 'blanco' }, { f: caja(0.12, 0.04, 0.035, 0.02), p: [0, 0.83, 0.01], c: 'violeta' }, ...[0.64, 0.5, 0.36].map((y, i): Trozo => ({ f: caja([0.2, 0.16, 0.19][i], 0.02, 0.008, 0.006), p: [0, y, 0.026], c: 'violeta' })), { f: caja(0.1, 0.022, 0.012, 0.01), p: [0.1, 0.17, 0.03], r: [0, 0, 0.8], c: 'lavanda', luz: 0.5 }, { f: caja(0.05, 0.022, 0.012, 0.01), p: [0.0, 0.14, 0.03], r: [0, 0, -0.8], c: 'lavanda', luz: 0.5 }], 2);
    this.orden.position.set(-1.22, 0.62, -0.88);
    this.carro = pieza(camion(), 2); this.carro.position.z = -0.37;
    this.cajon = pieza([{ f: caja(0.62, 0.14, 0.4, 0.03), p: [0, 0, 0], c: 'lila' }, { f: caja(0.54, 0.02, 0.32, 0.01), p: [0, 0.13, 0], c: 'grafito' }, { f: caja(0.16, 0.05, 0.03, 0.02), p: [0, 0, 0.41], c: 'violeta' }, ...[-0.3, 0, 0.3].map((a): Trozo => ({ f: caja(0.11, 0.05, 0.24, 0.02), p: [a, 0.14, 0], c: a ? 'lavanda' : 'blanco' }))], 3);
    this.moneda = pieza([{ f: cilindro(0.24, 0.05, 0.016), r: [Math.PI / 2, 0, 0], c: 'blanco' }, { f: cilindro(0.15, 0.056, 0.01), r: [Math.PI / 2, 0, 0], c: 'violeta' }], 3);
    this.pisos[1].muebles.add(this.cajas.mesh);
    this.venta = new Instancias(cajaBisel(0.2, 0.09, 0.2, 0.04), 1, [0.2, 0.09, 0.2], { rugoso: 0.3 });
    this.haz = trazos([{ a: [0, 0, 0], b: [0, 1, 0], g: 0.02 }], '#cdb7fc');
    this.guias = trazos([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ({ a: [a * (W - 0.05), 0, b * (L - 0.05)] as P3, b: [a * (W - 0.05), 1, b * (L - 0.05)] as P3, g: 0.011, raya: [0.016, 0.011] as [number, number] })), '#e4dafd', 0.75);
    g.add(this.venta.mesh, this.haz, this.guias);
    const tipos = [0, 2, 1, 3, 0, 2, 0, 1, 3, 2, 0, 3];
    this.papeles = new Papeles(tipos.length, tipos); g.add(this.papeles.mesh);
    for (let i = 0; i < CAPAS; i++) {
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), F.clone().negate(), U)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + (r() - 0.5) * 1.1, (r() - 0.5) * 1.2, (r() - 0.5) * 0.9)));
      this.capas.push({ q, esc: 0.38 + r() * 0.15, w: (r() - 0.5) * 2, k: 0, y: 0, g: i % (POR_PISO + 1) === 0 ? 2 * E : 2 * EH, pos: new THREE.Vector3() });
    }
  }

  /** Esquina de una lámina para colgar su rótulo: lado 1 derecha, -1 izquierda. */
  esquina(f: number, lado: number, out: THREE.Vector3) { return out.set(lado * W, this.y[f] + 0.02, -lado * L); }
  /** Un papel suelto, para nombrarlo. */
  papel(i: number, out: THREE.Vector3, movil: boolean) { return out.copy(this.capas[(movil ? [5, 13, 6] : [5, 13, 7])[i]].pos); }

  /**
   * t: recorrido del tramo; llega: entrada; pliega: 0 a 1 mientras los pisos se vuelven a cerrar y el bloque se guarda.
   */
  actualizar(c: Cuadro, t: number, llega: number, pliega: number) {
    const { calma, movil } = c, lugares = movil ? SUELTOS_V : SUELTOS, chico = movil ? 0.72 : 1, gap = mezclar(1.85, 2.3, suave(0.94, 1, t)), vaiven = calma ? 0 : 1;
    const abre = entraSale(suave(ABRE[0], ABRE[1], t)) * (1 - entraSale(suave(0.04, 0.5, pliega)));
    this.abierto = abre;
    const hunde = entraSale(suave(0.42, 0.85, pliega)) * 2.6;
    // Como un acordeón: el piso por donde pasa la venta se abre del todo y los demás le ceden altura.
    for (let i = 3, h = 0; i >= 0; i--) {
      this.alza[i] = h;
      const q = i ? suave(0, 0.26, enPiso(t, i)) * (i < 3 ? 1 - suave(0, 0.26, enPiso(t, i + 1)) : 1 - suave(0.94, 1, t)) : 0, algo = suave(0, 0.26, enPiso(t, 1)) * (1 - suave(0.94, 1, t));
      h += mezclar(mezclar(gap, 1.22, algo), 3.45, q);
    }
    // De abajo arriba: cada papel que llega levanta a los que ya estaban.
    let y = -hunde;
    for (let i = CAPAS - 1; i >= 0; i--) {
      const P = this.capas[i], f = Math.floor(i / (POR_PISO + 1)), t0 = JUNTA[0] + (i / CAPAS) * (JUNTA[1] - JUNTA[0]) * 0.72;
      P.k = entraSale(sujetar((t - t0) / ((JUNTA[1] - JUNTA[0]) * 0.34)));
      const sitio = suave(0.6, 1, P.k);
      P.y = y + P.g / 2 + this.alza[f] * abre;
      y += P.g * sitio;
      if (i % (POR_PISO + 1) === 0) this.y[f] = P.y + E;
    }
    this.cima = this.y[0];
    let hoja = 0;
    for (let i = 0; i < CAPAS; i++) {
      const P = this.capas[i], k = P.k, [u, v] = lugares[i], fuera = 1 + (1 - suave(0.1, 0.95, llega)) * 1.5, o = Math.sin(c.t * 0.7 + i * 1.7) * 0.1 * vaiven * (1 - k);
      V.set(0, 2.3, 0).addScaledVector(R, u * fuera + c.px * 0.25 * (1 + P.w * 0.4)).addScaledVector(U, v * fuera + o + c.py * 0.16).addScaledVector(F, 1.5 + P.w);
      V.lerp(B.set(0, P.y, 0), k); V.addScaledVector(R, Math.sin(k * Math.PI) * 0.5 * Math.sign(u)); P.pos.copy(V);
      Q.copy(P.q).slerp(QI, k); if (vaiven && k < 1) Q.multiply(Q2.setFromAxisAngle(EJE, Math.sin(c.t * 0.5 + i * 2.1) * 0.12 * (1 - k)));
      const s = mezclar(P.esc * chico, 1, k);
      if (i % (POR_PISO + 1) === 0) { const p = this.pisos[i / (POR_PISO + 1)].g; p.position.copy(V); p.quaternion.copy(Q); p.scale.setScalar(s); }
      else this.papeles.mesh.setMatrixAt(hoja++, M.compose(V, Q, ESC.setScalar(s)));
    }
    this.papeles.mesh.instanceMatrix.needsUpdate = true;

    // ---- Los pisos: se despliegan al abrir y cada uno reacciona cuando la venta pasa por él
    const f = pisoEn(t), sale = suave(0, 0.3, pliega);
    for (let i = 0; i < 4; i++) {
      const p = this.pisos[i], q = enPiso(t, i), pop = saleRebote(sujetar(abre * 1.7 - 0.55 - i * 0.05), 1.4);
      p.muebles.visible = abre > 0.33; p.muebles.scale.set(1, Math.max(0.001, pop), 1);
      p.mat.bano.value = suave(0.26, 0.62, q) * 4.4 * (1 - sale); p.mat.vivo.value = calma ? 0 : 1 - suave(0.5, 0.75, q);
      p.luz.luz.value = 0.4 + suave(0.3, 0.6, q) * 1.6;
    }
    const v = enPiso(t, 0), s = enPiso(t, 1), co = enPiso(t, 2), ca = enPiso(t, 3);
    this.ticket.scale.y = Math.max(0.001, saleRebote(suave(0.42, 0.72, v), 1.2));
    // Stock: la caja sale del estante y se para en la marca
    let n = 0; const va = suave(0.36, 0.6, s), baja = entraSale(suave(0.55, 0.9, s));
    for (let fila = 0; fila < 3; fila++) for (let k = 0; k < 5; k++) {
      const x = -1.38 + k * 0.555, yy = 0.24 + fila * 0.4, z = -0.87;
      if (fila === 1 && k === 4) { this.cajas.pon(n, mezclar(x, 0.28, baja), mezclar(yy, 0.16, baja * baja) + Math.sin(baja * Math.PI) * 0.3, z + va * 0.42 + baja * 1.0, 1); this.cajas.tono(n++, COLOR.lavanda, 0.1 + suave(0.3, 0.6, s) * 0.5); }
      else { this.cajas.pon(n, x, yy, z, 1); this.cajas.tono(n++, COLOR.blanco, 0.08); }
    }
    this.cajas.subir(n);
    // Compras: el pedido se imprime y el camión se pone en marcha
    this.orden.scale.y = Math.max(0.001, saleRebote(suave(0.34, 0.58, co), 1.3)); this.orden.visible = co > 0.33;
    const m = entraSale(suave(0.5, 0.94, co)); this.carro.position.x = mezclar(1.15, 0.2, m); this.carro.scale.setScalar(Math.max(0.001, saleRebote(suave(0.42, 0.62, co), 1.1) * 1.12));
    // Caja: cae la moneda y el cajón se cierra
    const cae = suave(0.3, 0.52, ca), cierra = entraSale(suave(0.62, 0.86, ca));
    this.cajon.position.set(-0.82, 0.26, mezclar(-0.05, -0.56, cierra) + (1 - suave(0.08, 0.3, ca)) * -0.5);
    this.moneda.position.set(S[0], 0.06 + (1 - cae * cae) * 1.2, S[1]); this.moneda.visible = ca > 0.3;

    // ---- La venta: una tecla encendida que atraviesa los cuatro pisos
    const activa = t > ABRE[1] - 0.02 && f < 4 && pliega < 0.3 && abre > 0.9;
    let yv = 0;
    if (activa && f >= 0) {
      const q = enPiso(t, f), cae2 = suave(0, 0.28, q), suelo = this.y[f] + 0.1, crece = f === 3 ? 1 - suave(0.26, 0.32, q) : f ? 1 : suave(0, 0.1, q);
      yv = f ? mezclar(this.y[f - 1] + 0.1, suelo, cae2 * cae2) : mezclar(this.y[0] + 0.95, suelo, cae2) + Math.sin(cae2 * Math.PI) * 0.75;
      this.venta.pon(0, f ? S[0] : mezclar(-0.2, S[0], cae2), yv - suave(0.9, 1, q) * 0.2, f ? S[1] : mezclar(0, S[1], cae2), Math.max(0.001, crece)); this.venta.tono(0, COLOR.blanco, 0.9); this.venta.subir(1);
    } else this.venta.subir(0);
    // Un haz une los pisos por donde ya pasó
    const abajo = f >= 4 ? this.y[3] : yv;
    this.haz.visible = (activa && f > 0) || (f >= 4 && abre > 0.9);
    this.haz.position.set(S[0], abajo, S[1]); this.haz.scale.y = Math.max(0.01, this.y[0] - abajo);
    this.guias.visible = abre > 0.03; this.guias.position.y = this.y[3]; this.guias.scale.y = Math.max(0.01, this.y[0] - this.y[3]);
  }
}
const V = new THREE.Vector3(), B = new THREE.Vector3(), ESC = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QI = new THREE.Quaternion(), M = new THREE.Matrix4(), EJE = new THREE.Vector3(0, 0, 1);
