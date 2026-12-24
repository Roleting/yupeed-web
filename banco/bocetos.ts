import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Mundo } from '../src/motor/mundo';
import { Zip } from '../src/motor/zip';
const c = document.querySelector('canvas') as HTMLCanvasElement;
(window as any).listo = (async () => {
  const m = new Mundo(c); await m.iniciar(); m.resolucion(1);
  m.alColor = (k) => (document.body.style.background = `#${k.getHexString()}`);
  m.asentar(1); m.vista = 'libre' as any; m.verTarjetas = 0; m.suelo.limiteZ = 99; m.suelo.orden = 1; m.tarjetas.mesh.visible = false;
  const W: any = m; W.cotizar = () => {}; // la vista «libre» no mueve nada por su cuenta
  const camara = (p: number[], q: number[]) => { W.camP.set(...p); W.camM.set(...q); W.camPS.copy(W.camP); W.camMS.copy(W.camM); };
  const corre = (n: number) => { for (let i = 0; i < n; i++) m.actualizar(1 / 30); m.pintar(); };
  const distrito = async () => {
    const g = (await new GLTFLoader().loadAsync('/recursos/05-ciudad/distrito.glb')).scene;
    g.traverse((o: any) => { if (o.isMesh) { const mt = (o.material = o.material.clone()); if (/Pizarra|Cristal/.test(mt.name)) { mt.onBeforeCompile = (s: any) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN2=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN2;').replace('#include <emissivemap_fragment>', 'float ven=step(abs(vN2.y),.3)*step(.12,vP.y); totalEmissiveRadiance += vec3(.72,.56,1.)*ven*.75;'); }; } } });
    return g;
  };
  return { m, zip: m.zip, corre: Object.assign(corre, { camara, distrito, THREE, Zip }) };
})();
