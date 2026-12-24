import * as THREE from 'three';
import { caja, cilindro, deformar, esfera } from '../../motor/formas';
import { teclaDoble } from '../../motor/suelo';
import { Lamina, unirTrozos, type Trozo } from '../../motor/taller';
import { seguir } from '../../motor/util';

export const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const BLANCO = new THREE.Color('#f4effe'), GRAFITO = new THREE.Color('#151318');

/** Cifras de 5 x 7 para el contador, y la marca final. */
const CIFRA: Record<string, string> = {
  ' ': '....................................',
  1: '..#...##....#....#....#....#...###.', 2: '.###.#...#....#...#...#...#...#####', 3: '####.....#....#.###.....#....#####.',
  4: '#...##...##...######....#....#....#', 5: '######....####.....#....##...#.###.', v: '..........#...#...##...#.#.#...#...',
};
/** Contador de tablero: treinta y cinco teclas de pie que se voltean una por una para escribir el número del paso. */
export class Contador {
  readonly mesh: THREE.InstancedMesh;
  private giro = new Float32Array(35); private vel = new Float32Array(35);
  private meta = ' '; private t = 9;
  constructor(readonly paso = 0.074) {
    const g = teclaDoble(paso * 0.46, paso * 0.16, paso * 0.07), n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) (g.attributes.position.getY(i) > 0 ? BLANCO : GRAFITO).toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.rotateX(Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), 35);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false;
  }
  /** Una vuelta completa de todas las teclas, en ola. */
  voltear() { this.vueltas++; this.t = 0; }
  private vueltas = 0;
  poner(c: string) { if (c !== this.meta) { this.meta = c; this.t = 0; } }
  mover(dt: number, calma: boolean, px = 0) {
    this.t += dt;
    const p = CIFRA[this.meta] ?? CIFRA[' '];
    for (let i = 0; i < 35; i++) {
      const x = i % 5, y = Math.floor(i / 5), m = (p[i] === '#' ? Math.PI : 0) + this.vueltas * Math.PI * 2;
      if (calma) this.giro[i] = m;
      else if (this.t > (x + y) * 0.035) { this.vel[i] += (m - this.giro[i]) * 90 * dt; this.vel[i] *= Math.exp(-10 * dt); this.giro[i] += this.vel[i] * dt; }
      const s = Math.sin((this.giro[i] / Math.PI) * Math.PI);
      M.makeRotationX(-this.giro[i]).setPosition((x - 2) * this.paso, (3 - y) * this.paso, Math.abs(s) * this.paso * 0.9 + Math.sin(x * 0.9 + y * 0.6 + px * 2) * this.paso * 0.1);
      this.mesh.setMatrixAt(i, M);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const M = new THREE.Matrix4();

const texto = (l: Lamina, t: string, px: number, color = '#151318', y = 0.5) => { const { x } = l; x.fillStyle = color; x.font = `700 ${px}px ${F}`; x.letterSpacing = `${-px * 0.04}px`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, l.w / 2, l.h * y, l.w * 0.92); };

/** Lo que te piden: un globo de mensaje. */
export function globo(mat: THREE.Material): THREE.Group {
  const o = new THREE.Group(), l = new Lamina(0.62, 0.34, 460);
  l.dibujar(() => { texto(l, '¿Cuánto me', 0.094, '#151318', 0.35); texto(l, 'sale?', 0.094, '#151318', 0.66); });
  l.mesh.position.z = 0.052;
  o.add(new THREE.Mesh(unirTrozos([{ f: caja(0.33, 0.19, 0.05, 0.05), c: 'blanco' }, { f: caja(0.32, 0.03, 0.045, 0.03), p: [0, -0.18, 0], c: 'lila' }, { f: caja(0.07, 0.07, 0.035, 0.02), p: [-0.2, -0.2, 0], r: [0, 0, Math.PI / 4], c: 'blanco' }]), mat), l.mesh);
  return o;
}
/** Tres teclas anchas con rótulo: la lista de precios y, después, los estados. */
export class Fichas {
  readonly grupo = new THREE.Group();
  private teclas: THREE.Mesh[] = [];
  private z = [0, 0, 0];
  constructor(mat: THREE.Material, rotulos: [string, string][], ancho = 0.64) {
    const g = unirTrozos([{ f: caja(ancho / 2, 0.075, 0.04, 0.035), c: 'blanco' }, { f: caja(ancho / 2 - 0.004, 0.03, 0.036, 0.03), p: [0, -0.05, -0.012], c: 'violeta' }]);
    const gl = unirTrozos([{ f: caja(ancho / 2, 0.075, 0.04, 0.035), c: 'lavanda' }, { f: caja(ancho / 2 - 0.004, 0.03, 0.036, 0.03), p: [0, -0.05, -0.012], c: 'violeta' }]);
    rotulos.forEach(([a, b], i) => {
      const t = new THREE.Mesh(g, mat), l = new Lamina(ancho - 0.04, 0.13, 460);
      t.userData = { g, gl };
      l.dibujar((x) => { x.fillStyle = '#151318'; x.textBaseline = 'middle'; x.letterSpacing = '-0.002px'; x.font = `700 .058px ${F}`; x.fillText(a, 0.02, 0.066); x.textAlign = 'right'; x.font = `400 .055px ${F}`; x.fillText(b, l.w - 0.02, 0.066); });
      l.mesh.position.z = 0.0415; t.add(l.mesh); t.position.y = 0.19 - i * 0.19;
      this.teclas.push(t); this.grupo.add(t);
    });
  }
  /** hechas: cuántas ya se pulsaron. */
  mover(dt: number, hechas: number, calma: boolean) {
    this.teclas.forEach((t, i) => {
      const on = i < hechas;
      this.z[i] = calma ? (on ? -0.035 : 0) : seguir(this.z[i], on ? -0.035 : 0, 14, dt);
      t.position.z = this.z[i]; t.geometry = on ? t.userData.gl : t.userData.g;
    });
  }
}
/** Sello de goma: el mango queda hacia quien mira y la base cae sobre el papel. */
export function selloGoma(mat: THREE.Material): THREE.Mesh {
  const pera = deformar(esfera(0.075, 0.075, 0.085), (x, y, z) => { const k = 1 - 0.32 * Math.max(0, Math.min(1, (0.03 - z) / 0.12)); return [x * k, y * k, z]; });
  return new THREE.Mesh(unirTrozos([
    { f: caja(0.19, 0.085, 0.018, 0.014), p: [0, 0, 0.018], c: 'violeta' }, { f: caja(0.2, 0.095, 0.03, 0.025), p: [0, 0, 0.062], c: 'grafito' },
    { f: cilindro(0.045, 0.07, 0.014, 0.03), p: [0, 0, 0.15], c: 'grafito' }, { f: cilindro(0.05, 0.012, 0.008), p: [0, 0, 0.1], c: 'lavanda' }, { f: pera, p: [0, 0, 0.27], c: 'lavanda' },
  ]), mat);
}
/** Campana del recordatorio, colgada de su asa. El origen es el punto del que cuelga. */
export function campana(mat: THREE.Material): THREE.Mesh {
  const copa = deformar(cilindro(0.17, 0.16, 0.03), (x, y, z) => { const t = (z + 0.16) / 0.32, r = 1.22 - 0.72 * t + 0.42 * Math.max(0, 0.32 - t) - 0.34 * Math.pow(t, 6); return [x * r, y * r, z]; });
  const t: Trozo[] = [
    { f: copa, p: [0, -0.24, 0], r: [-Math.PI / 2, 0, 0], c: 'lavanda' }, { f: cilindro(0.252, 0.022, 0.018), p: [0, -0.405, 0], r: [-Math.PI / 2, 0, 0], c: 'grafito' },
    { f: esfera(0.058), p: [0, -0.45, 0], c: 'grafito' }, { f: esfera(0.05, 0.05, 0.05), p: [0, -0.055, 0], c: 'grafito' },
  ];
  return new THREE.Mesh(unirTrozos(t), mat);
}
