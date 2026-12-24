import * as THREE from 'three';
import { PASO, type Suelo } from '../../motor/suelo';

/**
 * Superficie oscura que pasa entre las teclas, a media altura de cada una, y sube y baja con ellas.
 * Sin ella, por las juntas asoma el reverso blanco y el agua se llena de brillitos.
 */
export class Piel {
  readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#0f0a19' }));
  private de: THREE.InstancedMesh | null = null;
  private p!: THREE.BufferAttribute;
  constructor() { this.mesh.frustumCulled = false; }
  private armar(s: Suelo) {
    const { cols, filas } = s, I: number[] = [];
    for (let j = 0; j < filas - 1; j++) for (let k = 0; k < cols - 1; k++) { const a = j * cols + k, b = a + 1, c = a + cols, d = c + 1; I.push(a, c, b, b, c, d); }
    this.mesh.geometry.dispose();
    const g = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(cols * filas * 3), 3); this.p.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.p); g.setIndex(I);
    this.mesh.geometry = g; this.de = s.mesh;
  }
  /** Lee dónde quedó cada tecla. El teclado reutiliza sus teclas al avanzar: aquí se vuelven a poner en orden. */
  actualizar(s: Suelo) {
    if (this.de !== s.mesh) this.armar(s);
    const { cols, filas } = s, M = s.mesh.instanceMatrix.array, P = this.p.array as Float32Array;
    let x0 = 1e9, z0 = 1e9;
    for (let k = 0; k < cols; k++) x0 = Math.min(x0, Math.round(M[k * 16 + 12] / PASO));
    for (let j = 0; j < filas; j++) z0 = Math.min(z0, Math.round(M[j * cols * 16 + 14] / PASO));
    const mod = (a: number, n: number) => ((a % n) + n) % n;
    for (let j = 0, v = 0; j < filas; j++) {
      const fj = mod(z0 + j, filas) * cols;
      for (let k = 0; k < cols; k++, v += 3) { const o = (fj + mod(x0 + k, cols)) * 16; P[v] = M[o + 12]; P[v + 1] = M[o + 13] + 0.014; P[v + 2] = M[o + 14]; }
    }
    this.p.needsUpdate = true;
  }
}
