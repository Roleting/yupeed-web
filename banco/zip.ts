import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Zip } from '../src/motor/zip';
import { crearEntorno } from '../src/motor/estudio';

const W = 1600, H = 1000;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.toneMapping = THREE.NeutralToneMapping;
r.toneMappingExposure = 1.05;
document.body.append(r.domElement);
const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60); (window as any).__cam = cam;
(window as any).listo = (async () => {
  const envO = crearEntorno(r), envC = crearEntorno(r, true);
  const zip = await Zip.cargar();
  const esc = new THREE.Scene();
  esc.add(zip.grupo);
  const k = new THREE.DirectionalLight('#fff', 1.6); k.position.set(-3, 6, 6); esc.add(k);
  const orig = (await new GLTFLoader().loadAsync('/recursos/03-personaje/zip.glb')).scene;
  const eo = new THREE.Scene();
  eo.add(orig);
  const pinta = (c: number, f: number, cols: number, filas: number, s: THREE.Scene, claro: boolean, pos: number[], mira = [0, 0, 0]) => {
    const w = W / cols, h = H / filas;
    s.environment = claro ? envC : envO;
    s.background = new THREE.Color(claro ? '#F7F5FC' : '#151318');
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.position.set(pos[0], pos[1], pos[2]);
    cam.lookAt(mira[0], mira[1], mira[2]);
    r.setScissorTest(true);
    r.setViewport(c * w, H - (f + 1) * h, w, h);
    r.setScissor(c * w, H - (f + 1) * h, w, h);
    r.render(s, cam);
  };
  return { zip, esc, eo, pinta, r };
})();
