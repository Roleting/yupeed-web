import * as THREE from 'three';
import { VERTS, N, indicesCubo, type Forma } from './formas';

/** Colores de marca y materiales del modelo original, en espacio lineal. */
export const COLOR = {
  grafito: new THREE.Color(0.0098, 0.0083, 0.0132),
  sombra: new THREE.Color('#2c2539'),
  pizarra: new THREE.Color(0.0316, 0.0231, 0.06),
  lavanda: new THREE.Color('#BFA4FA'),
  violeta: new THREE.Color('#8f6fe0'),
  lila: new THREE.Color('#e2d6fd'),
  blanco: new THREE.Color('#F7F5FC'),
  metal: new THREE.Color('#a9a2ba'),
} as const;
export type ClaveColor = keyof typeof COLOR;

/**
 * Una sola malla instanciada para todas las piezas. La forma de cada pieza
 * sale de una textura de datos: aForma = (fila A, fila B, mezcla).
 * Una llamada de dibujo para Zip y para cualquiera de sus herramientas.
 */
export class MallaPiezas {
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.MeshStandardMaterial;
  readonly aForma: THREE.InstancedBufferAttribute;
  readonly aFuera: THREE.InstancedBufferAttribute;
  readonly aDentro: THREE.InstancedBufferAttribute;
  readonly aCanto: THREE.InstancedBufferAttribute;
  readonly aLuz: THREE.InstancedBufferAttribute;
  readonly uniforms = {
    uFormas: { value: null as THREE.DataTexture | null },
    uJunta: { value: 0 },
    uContraluz: { value: new THREE.Color('#9a78f2') },
    uFuerzaContraluz: { value: 1 },
    uLuzColor: { value: new THREE.Color('#BFA4FA') },
  };
  private datos: Float32Array;
  private filas = 0;

  constructor(readonly max: number, readonly maxFormas = 512) {
    this.datos = new Float32Array(VERTS * 2 * 4 * maxFormas);
    const tex = new THREE.DataTexture(this.datos, VERTS * 2, maxFormas, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    this.uniforms.uFormas.value = tex;

    const g = new THREE.BufferGeometry();
    g.setIndex(new THREE.BufferAttribute(indicesCubo(), 1));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(VERTS * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(VERTS * 3), 3));
    const borde = new Float32Array(VERTS);
    const cara = new Float32Array(VERTS);
    for (let k = 0; k < VERTS; k++) {
      const f = Math.floor(k / (N * N));
      const i = k % N;
      const j = Math.floor(k / N) % N;
      cara[k] = f === 4 ? 0 : f === 5 ? 1 : 2;
      const orilla = i === 0 || j === 0 || i === N - 1 || j === N - 1;
      // Filo exterior: borde de la cara +Z y su línea gemela en los costados.
      const arriba =
        (f === 4 && orilla) ||
        (f === 0 && i === 0) || (f === 1 && i === N - 1) || (f === 2 && j === 0) || (f === 3 && j === N - 1);
      borde[k] = arriba ? 1 : 0;
    }
    g.setAttribute('aBorde', new THREE.BufferAttribute(borde, 1));
    g.setAttribute('aCara', new THREE.BufferAttribute(cara, 1));
    const inst = (n: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    g.setAttribute('aForma', (this.aForma = inst(3)));
    g.setAttribute('aFuera', (this.aFuera = inst(3)));
    g.setAttribute('aDentro', (this.aDentro = inst(3)));
    g.setAttribute('aCanto', (this.aCanto = inst(3)));
    g.setAttribute('aLuz', (this.aLuz = inst(2)));

    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform highp sampler2D uFormas; uniform float uJunta;
          attribute float aBorde; attribute float aCara; attribute vec2 aLuz;
          attribute vec3 aForma; attribute vec3 aFuera; attribute vec3 aDentro; attribute vec3 aCanto;
          varying vec3 vTinte; varying float vLuz;
          vec3 leeForma(float fila, int c){ return texelFetch(uFormas, ivec2(c, int(fila + .5)), 0).xyz; }`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 objectNormal = normalize(mix(leeForma(aForma.x, gl_VertexID + ${VERTS}), leeForma(aForma.y, gl_VertexID + ${VERTS}), aForma.z) + 1e-5);`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = mix(leeForma(aForma.x, gl_VertexID), leeForma(aForma.y, gl_VertexID), aForma.z);
          transformed *= aCara > 1.5 && aLuz.y < .02 ? 0. : 1. - aBorde * uJunta + (1. - aLuz.y) * .012;
          vTinte = aCara < .5 ? aFuera : aCara < 1.5 ? aDentro : mix(aFuera, aCanto, aLuz.y);
          vLuz = aLuz.x * (aCara < .5 ? .22 : 1.);`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uContraluz; uniform float uFuerzaContraluz; uniform vec3 uLuzColor;
          varying vec3 vTinte; varying float vLuz;`,
        )
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vTinte;')
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = roughness + .16 * smoothstep(.03, .45, dot(vTinte, vec3(.33)));',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `float bordeV = 1. - saturate(dot(normal, normalize(vViewPosition)));
          float oscuro = 1. - smoothstep(.02, .3, dot(vTinte, vec3(.33)));
          float lado = smoothstep(.25, .95, abs(normal.x)) * smoothstep(-.75, .35, normal.y + .25);
          totalEmissiveRadiance += uContraluz * uFuerzaContraluz * oscuro * (pow(bordeV, 2.4) * lado * .34 + pow(bordeV, 5.) * .1);
          totalEmissiveRadiance += uLuzColor * vLuz;`,
        );
    };
    this.material = m;
    this.mesh = new THREE.InstancedMesh(g, m, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  registrar(f: Forma): number {
    const fila = this.filas++;
    if (fila >= this.maxFormas) throw new Error('Sin espacio para más formas');
    const o = fila * VERTS * 2 * 4;
    for (let k = 0; k < VERTS; k++) {
      this.datos.set([f.p[k * 3], f.p[k * 3 + 1], f.p[k * 3 + 2], 1], o + k * 4);
      this.datos.set([f.n[k * 3], f.n[k * 3 + 1], f.n[k * 3 + 2], 0], o + (k + VERTS) * 4);
    }
    this.uniforms.uFormas.value!.needsUpdate = true;
    return fila;
  }

  subir() {
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const a of [this.aForma, this.aFuera, this.aDentro, this.aCanto, this.aLuz]) a.needsUpdate = true;
  }
}
