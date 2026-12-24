import * as THREE from 'three';

/** Estudio de luz propio: cajas de luz blancas y contraluces lavanda. */
export function crearEntorno(r: THREE.WebGLRenderer, claro = false): THREE.Texture {
  const s = new THREE.Scene();
  const mat = (c: THREE.ColorRepresentation, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  const fondo = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true }));
  const pos = fondo.geometry.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const a = new THREE.Color(claro ? '#8b84a0' : '#0b0910');
  const b = new THREE.Color(claro ? '#ffffff' : '#231c33');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    c.copy(a).lerp(b, THREE.MathUtils.smoothstep(pos.getY(i) / 20, -0.7, 0.9));
    c.toArray(col, i * 3);
  }
  fondo.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  s.add(fondo);
  const panel = (w: number, h: number, p: [number, number, number], c: string, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(c, k));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(9, 5, [-3.5, 9.5, 5], '#ffffff', claro ? 5 : 6.5);
  panel(3, 9, [-11, 1.5, -3], '#a583ff', claro ? 3 : 7);
  panel(3, 10, [11, 2, -4], '#b79bff', claro ? 3 : 8);
  panel(5, 1.2, [6, 5, 9], '#ffffff', claro ? 2 : 2.4);
  panel(12, 2, [0, -8, 4], claro ? '#ffffff' : '#6d50c0', claro ? 1.6 : 1.1);
  const p = new THREE.PMREMGenerator(r);
  const t = p.fromScene(s, 0.035).texture;
  p.dispose();
  return t;
}
