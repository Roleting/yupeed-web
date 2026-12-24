import * as THREE from 'three';

/** Hueco libre en pantalla, en píxeles. Lo mide la página y Zip se acomoda dentro. */
export interface Caja { x: number; y: number; w: number; h: number }
/** Acercamiento y desplazamiento de la imagen final. Mueve la vista sin tocar la escena. */
export interface Lente { z: number; x: number; y: number }
/** x0, x1, y0, y1, z0, z1 en el mundo. */
export type Volumen = [number, number, number, number, number, number];
export interface ComoEncaja {
  /** Acercamiento máximo. */
  max?: number;
  /** 0 a 1: a qué lado del hueco se arrima. Sin valor, solo se mueve si se sale. */
  ax?: number;
  ay?: number;
}

const V = new THREE.Vector3();
const limitar = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

export class Encuadre {
  /** Cámara de cálculo: siempre en reposo, sin el paralaje del cursor. */
  readonly cam = new THREE.PerspectiveCamera();
  vw = 1; vh = 1;

  medir(de: THREE.PerspectiveCamera, vw: number, vh: number) {
    this.vw = vw; this.vh = vh;
    this.cam.fov = 32; this.cam.aspect = vw / vh; this.cam.near = de.near; this.cam.far = de.far;
    this.cam.updateProjectionMatrix();
  }

  /** Ángulo de visión y vertical de la toma que se va a calcular. */
  lente(fov: number, arriba: THREE.Vector3) {
    this.cam.up.copy(arriba);
    if (this.cam.fov !== fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }

  /** Lente que deja uno o varios volúmenes del mundo dentro de un hueco de la pantalla. */
  encajar(o: Lente, volumenes: Volumen | Volumen[], hueco: Caja | undefined, pos: THREE.Vector3, mira: THREE.Vector3, como: ComoEncaja = {}): Lente {
    o.z = 1; o.x = 0; o.y = 0;
    if (!hueco || hueco.w < 20 || hueco.h < 20) return o;
    const { cam, vw, vh } = this;
    cam.position.copy(pos); cam.lookAt(mira); cam.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const lista = (Array.isArray(volumenes[0]) ? volumenes : [volumenes]) as Volumen[];
    for (const v of lista) for (let k = 0; k < 8; k++) {
      V.set(v[k & 1], v[2 + ((k >> 1) & 1)], v[4 + (k >> 2)]).project(cam);
      const x = (V.x + 1) * 0.5 * vw, y = (1 - V.y) * 0.5 * vh;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const z = Math.min(como.max ?? 1, hueco.w / (x1 - x0), hueco.h / (y1 - y0));
    const w = (x1 - x0) * z, h = (y1 - y0) * z;
    const X = vw / 2 + (x0 - vw / 2) * z, Y = vh / 2 + (y0 - vh / 2) * z;
    const px = como.ax === undefined ? limitar(X, hueco.x, hueco.x + hueco.w - w) : hueco.x + (hueco.w - w) * como.ax;
    const py = como.ay === undefined ? limitar(Y, hueco.y, hueco.y + hueco.h - h) : hueco.y + (hueco.h - h) * como.ay;
    o.z = z; o.x = X - px; o.y = Y - py;
    return o;
  }
}

export const lente = (): Lente => ({ z: 1, x: 0, y: 0 });
/** Mezcla b sobre a. */
export function mezclaLente(a: Lente, b: Lente, k: number): Lente {
  a.z += (b.z - a.z) * k; a.x += (b.x - a.x) * k; a.y += (b.y - a.y) * k;
  return a;
}
