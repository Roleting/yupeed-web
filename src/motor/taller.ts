import * as THREE from 'three';
import { indicesCubo, type Forma } from './formas';
import { COLOR, type ClaveColor } from './piezas';

export interface Trozo { f: Forma; p?: [number, number, number]; r?: [number, number, number]; c: ClaveColor; luz?: number }
const IND = indicesCubo();

/** Une trozos con el mismo lenguaje de piezas en una sola malla con color por vértice. */
export function unirTrozos(trozos: Trozo[]): THREE.BufferGeometry {
  const V = trozos[0].f.p.length / 3, n = trozos.length;
  const P = new Float32Array(n * V * 3), N = new Float32Array(n * V * 3), C = new Float32Array(n * V * 3), L = new Float32Array(n * V);
  const I = new Uint32Array(n * IND.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), a = new THREE.Vector3(), b = new THREE.Vector3(1, 1, 1);
  trozos.forEach((t, k) => {
    m.compose(new THREE.Vector3(...(t.p ?? [0, 0, 0])), q.setFromEuler(e.set(...(t.r ?? [0, 0, 0]))), b);
    const c = COLOR[t.c];
    for (let v = 0; v < V; v++) {
      const o = (k * V + v) * 3;
      a.fromArray(t.f.p, v * 3).applyMatrix4(m).toArray(P, o);
      a.fromArray(t.f.n, v * 3).applyQuaternion(q).toArray(N, o);
      c.toArray(C, o);
      L[k * V + v] = t.luz ?? 0;
    }
    for (let i = 0; i < IND.length; i++) I[k * IND.length + i] = IND[i] + k * V;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aEmite', new THREE.BufferAttribute(L, 1));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}

/** Material compartido: satinado, con partes que emiten luz lavanda. */
export function materialPiezas(): THREE.MeshStandardMaterial & { luz: { value: number } } {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }) as THREE.MeshStandardMaterial & { luz: { value: number } };
  m.luz = { value: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uLuz = m.luz;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEmite; varying float vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aEmite;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLuz; varying float vE;')
      .replace('#include <emissivemap_fragment>', `
        float bv = 1. - saturate(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += vColor.rgb * vE * uLuz + vec3(.33,.19,.88) * pow(bv, 2.6) * .22 * (1. - smoothstep(.02,.3,dot(vColor.rgb, vec3(.33))));`);
  };
  return m;
}

/** Lámina con texto dibujado en canvas. */
export class Lamina {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private c = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  readonly x: CanvasRenderingContext2D;
  constructor(readonly w: number, readonly h: number, readonly ppu = 220, aniso = 4) {
    this.c.width = Math.round(w * ppu);
    this.c.height = Math.round(h * ppu);
    this.x = this.c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = aniso;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false }));
  }
  dibujar(f: (x: CanvasRenderingContext2D, w: number, h: number) => void) {
    this.x.setTransform(1, 0, 0, 1, 0, 0);
    this.x.clearRect(0, 0, this.c.width, this.c.height);
    this.x.scale(this.ppu, this.ppu);
    f(this.x, this.w, this.h);
    this.tex.needsUpdate = true;
  }
}

export function caja2d(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) {
  x.beginPath();
  x.roundRect(a, b, w, h, Math.min(r, w / 2, h / 2));
}
/** Texto con saltos de línea. Devuelve el alto usado. */
export function parrafo(x: CanvasRenderingContext2D, t: string, a: number, b: number, max: number, alto: number): number {
  let l = '', y = b, n = 1;
  for (const p of t.split(' ')) {
    const q = l ? l + ' ' + p : p;
    if (x.measureText(q).width > max && l) { x.fillText(l, a, y); l = p; y += alto; n++; } else l = q;
  }
  x.fillText(l, a, y);
  return n * alto;
}
