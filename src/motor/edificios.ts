import * as THREE from 'three';
import { COLOR, type ClaveColor } from './piezas';
import { binario, json } from './recursos';

/** Edificios del distrito original de Yupeed. */
export type IdEdificio = 'restaurante' | 'dental' | 'estetica' | 'taller' | 'tienda' | 'distribuidora' | 'inmobiliaria';
interface Meta { materiales: string[]; edificios: { id: string; v: number; i: number; e: number }[] }
const COLOR_MATERIAL: Record<string, ClaveColor> = { Grafito: 'grafito', Lavanda: 'lavanda', 'Blanco frio': 'blanco', Sombra: 'sombra', Pizarra: 'pizarra', Lila: 'lila', Metal: 'metal', 'Cristal oscuro': 'pizarra', Violeta: 'violeta' };
/** Altura desde la que ya es techo: sobre ella nada se enciende. */
const TECHO: Record<string, number> = { restaurante: 1.1, dental: 1.5, estetica: 1.25, taller: 0.98, tienda: 1.1, distribuidora: 1.05, inmobiliaria: 2.55 };
const ARCHIVO: Record<string, string> = { restaurante: 'edificios', dental: 'edificios', estetica: 'edificios', taller: 'edificios' };
const cache = new Map<string, Promise<Map<string, THREE.BufferGeometry>>>();

async function leer(archivo: string) {
  const [meta, bin] = await Promise.all([json<Meta>(`/datos/${archivo}.json`), binario(`/datos/${archivo}.bin`)]);
  const m = new Map<string, THREE.BufferGeometry>();
  let o = 0;
  const lee = (n: number) => { const r = o; o += n + ((4 - (n % 4)) % 4); return r; };
  for (const e of meta.edificios) {
    const p = new Int16Array(bin, lee(e.v * 6), e.v * 3), n = new Int8Array(bin, lee(e.v * 3), e.v * 3), mt = new Uint8Array(bin, lee(e.v), e.v), ix = new Uint16Array(bin, lee(e.i * 2), e.i);
    const P = new Float32Array(e.v * 3), N = new Float32Array(e.v * 3), C = new Float32Array(e.v * 3), L = new Float32Array(e.v);
    for (let k = 0; k < e.v * 3; k++) { P[k] = (p[k] / 32767) * e.e; N[k] = n[k] / 127; }
    for (let k = 0; k < e.v; k++) {
      const nombre = meta.materiales[mt[k]];
      COLOR[COLOR_MATERIAL[nombre] ?? 'grafito'].toArray(C, k * 3);
      // Solo las ventanas y la puerta se encienden; el techo no.
      if ((nombre === 'Pizarra' || nombre === 'Cristal oscuro') && P[k * 3 + 1] < (TECHO[e.id] ?? -1)) L[k] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)).setAttribute('normal', new THREE.BufferAttribute(N, 3)).setAttribute('color', new THREE.BufferAttribute(C, 3)).setAttribute('aEmite', new THREE.BufferAttribute(L, 1));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.computeBoundingBox();
    m.set(e.id, g);
  }
  return m;
}
/** Pieza del distrito: un edificio, 'Base', 'Plaza', 'Parque' o 'Movilidad'. Apoyada en y = 0 y centrada. */
export async function edificio(id: string): Promise<THREE.BufferGeometry> {
  const a = ARCHIVO[id] ?? 'distrito';
  let p = cache.get(a);
  if (!p) { p = leer(a); p.catch(() => cache.delete(a)); cache.set(a, p); }
  return (await p).get(id)!;
}
export type MaterialEdificio = THREE.MeshStandardMaterial & { luz: { value: number } };
/** Material de los edificios. `luz.value` enciende puerta y ventanas (0 apagado, 0.85 de noche). */
export function materialEdificio(): MaterialEdificio {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }) as MaterialEdificio;
  m.luz = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uLuz = m.luz;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aEmite; varying float vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = aEmite;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLuz; varying float vE;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(.72,.56,1.) * vE * uLuz;');
  };
  return m;
}
