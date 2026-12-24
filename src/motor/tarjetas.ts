import * as THREE from 'three';
import { SOLUCIONES } from '../contenido/soluciones';
import { losa } from './losa';
import { mezclar, seguir, suave, sujetar } from './util';

export const ANCHO = 2.6, FONDO = 0.65;
const N = SOLUCIONES.length;
interface Rect { x: number; y: number; w: number; h: number }

/**
 * Ocho tarjetas con dos caras: por un lado el mensaje sin responder,
 * por el otro la solución. En la portada flotan; al bajar se voltean
 * y ocupan su sitio como teclas del menú.
 */
export class Tarjetas {
  readonly mesh: THREE.InstancedMesh;
  readonly resueltas = new Set<number>();
  readonly brillo = { value: 0.3 };
  /** 1 = la etiqueta se dibuja en 3D; 0 = la muestra el botón real, más nítida. */
  readonly rotulo = { value: 1 };
  activa = -1;
  sobre = -1;
  calma = false;
  /** Lugares en la portada: x, y en fracción de pantalla (-1..1), profundidad y tamaño. */
  lugares: [number, number, number, number, number][] = [];
  /** Franja de pantalla (de -1 a 1) donde flotan en la portada. */
  zona = { cy: 0, medio: 1, esc: 1 };
  private vuelta = new Float32Array(N);
  private alza = new Float32Array(N);
  private hunde = new Float32Array(N);
  private emp = Array.from({ length: N }, () => new THREE.Vector2());
  private aFila: THREE.InstancedBufferAttribute;
  private aBase: THREE.InstancedBufferAttribute;
  private t = 0;
  readonly pos = Array.from({ length: N }, () => new THREE.Vector3());

  constructor(fuente: string, maxAniso: number) {
    const g = losa(ANCHO / 2, 0.085, FONDO / 2, 0.035, 0.15, 5);
    this.aFila = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
    this.aBase = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
    this.aBase.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < N; i++) this.aFila.setX(i, i);
    g.setAttribute('aFila', this.aFila);
    g.setAttribute('aBase', this.aBase);
    const tex = this.atlas(fuente);
    tex.anisotropy = maxAniso;
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uAtlas = { value: tex };
      s.uniforms.uBrillo = this.brillo;
      s.uniforms.uRotulo = this.rotulo;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aLado; attribute float aFila; attribute vec2 aBase; varying vec2 vU; varying float vL; varying vec2 vB; varying float vF;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vU = uv; vL = aLado; vB = aBase; vF = aFila;`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uAtlas; uniform float uBrillo; uniform float uRotulo; varying vec2 vU; varying float vL; varying vec2 vB; varying float vF;`)
        .replace('#include <color_fragment>', `
          vec3 blanco = vec3(.905,.888,.952), lav = vec3(.5225,.3712,.956), graf = vec3(.0075,.0062,.0105);
          float arriba = step(.5, vL), abajo = step(vL, -.5);
          // Cara superior: solución. Cara inferior: mensaje.
          vec2 uvA = vec2(vU.x, vU.y), uvB = vec2(vU.x, 1. - vU.y);
          vec2 q = arriba > .5 ? vec2(.5 + uvA.x * .5, 1. - (vF + uvA.y) / 8.) : vec2(uvB.x * .5, 1. - (vF + uvB.y) / 8.);
          vec4 tx = texture2D(uAtlas, q);
          vec3 cara = mix(blanco, lav, arriba > .5 ? vB.x : vB.y);
          float hay = max(arriba, abajo);
          diffuseColor.rgb = mix(cara, graf, tx.r * hay * mix(1., uRotulo, arriba));
          diffuseColor.rgb = mix(diffuseColor.rgb, lav, tx.g * hay * (1. - vB.y));`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * uBrillo;`);
    };
    this.mesh = new THREE.InstancedMesh(g, m, N);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  private atlas(fuente: string): THREE.CanvasTexture {
    const W = 2048, H = 2048, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d')!;
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    x.textBaseline = 'middle';
    const ajustar = (t: string, max: number, px: number) => {
      do x.font = `700 ${px}px ${fuente}`; while (x.measureText(t).width > max && (px -= 2) > 20);
      return px;
    };
    SOLUCIONES.forEach((s, i) => {
      const y = i * 256 + 130;
      // Mensaje: punto de «sin leer» en verde del canal (se pinta lavanda) y texto.
      x.fillStyle = '#0f0';
      x.beginPath(); x.arc(92, y, 17, 0, 7); x.fill();
      x.fillStyle = '#f00';
      ajustar(s.mensaje, 830, 72);
      x.letterSpacing = '-1.5px';
      x.textAlign = 'left';
      x.fillText(s.mensaje, 138, y + 2);
      ajustar(s.nombre, 880, 78);
      x.letterSpacing = '-2px';
      x.textAlign = 'center';
      x.fillText(s.nombre, 1024 + 512, y + 2);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }

  /** p: 0 portada, 1 teclado. rects: posición de cada botón real en píxeles. */
  actualizar(dt: number, cam: THREE.PerspectiveCamera, vw: number, vh: number, p: number, rects: Rect[], puntero: THREE.Vector2 | null, visible = 1) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const t = this.calma ? 0 : this.t;
    const tan = Math.tan((cam.fov * Math.PI) / 360), { cy, medio, esc: tamG } = this.zona;
    ADELANTE.set(0, 0, -1).applyQuaternion(cam.quaternion);
    for (let i = 0; i < N; i++) {
      const u = sujetar((p - 0.18 - i * 0.045) / 0.42);
      const v = u * u * (3 - 2 * u);
      // Portada
      const [lx, ly0, prof, tam0, giro] = this.lugares[i] ?? [0, 0, 8, 1, 0], ly = cy + ly0 * medio, tam = tam0 * tamG;
      const e = this.emp[i];
      const ux = lx * cam.aspect * tan * prof, uy = ly * tan * prof;
      if (puntero) {
        const dx = ux + e.x - puntero.x * cam.aspect * tan * prof, dy = uy + e.y - puntero.y * tan * prof;
        const d = Math.hypot(dx, dy) + 0.01;
        const f = Math.max(0, 1 - d / 1.5) * (this.sobre === i ? 0.12 : 0.55);
        e.x = seguir(e.x, (dx / d) * f, 4, dt);
        e.y = seguir(e.y, (dy / d) * f, 4, dt);
      } else { e.x = seguir(e.x, 0, 2, dt); e.y = seguir(e.y, 0, 2, dt); }
      A.set(ux + e.x + Math.sin(t * 0.5 + i * 1.7) * 0.07, uy + e.y + Math.cos(t * 0.43 + i * 2.1) * 0.09, -prof).applyMatrix4(cam.matrixWorld);
      // Teclado: el rayo que pasa por el centro del botón real corta el suelo.
      const r = rects[i];
      let esc = tam;
      if (r) {
        DIR.set(((r.x + r.w / 2) / vw) * 2 - 1, 1 - ((r.y + r.h / 2) / vh) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
        const yy = 0.34;
        const s = DIR.y < -0.02 ? (yy - cam.position.y) / DIR.y : 9;
        B.copy(cam.position).addScaledVector(DIR, Math.min(s, 16));
        const zc = B.clone().sub(cam.position).dot(ADELANTE);
        esc = mezclar(tam, ((r.w / vh) * 2 * tan * zc) / (ANCHO * cam.zoom), v);
      } else B.copy(A);
      const enTeclado = suave(0.75, 1, v);
      this.alza[i] = seguir(this.alza[i], (this.sobre === i || this.activa === i ? 1 : 0) * enTeclado, 11, dt);
      this.hunde[i] = seguir(this.hunde[i], 0, 7, dt);
      const P = this.pos[i].copy(A).lerp(B, v);
      P.addScaledVector(ARRIBA.set(0, 1, 0).applyQuaternion(cam.quaternion), Math.sin(v * Math.PI) * 0.5 + (this.alza[i] * 0.06 - this.hunde[i] * 0.14) * esc);
      const resuelta = this.resueltas.has(i) ? 1 : 0;
      this.vuelta[i] = seguir(this.vuelta[i], Math.max(resuelta, v > 0.25 ? 1 : 0), 6.5, dt);
      // Orientación: cara al usuario; en el teclado, apoyada con inclinación.
      const inclina = mezclar(Math.PI / 2, Math.PI / 2 - 0.13 + this.alza[i] * 0.1, v);
      E.set(inclina, 0, 0, 'XYZ');
      Q.copy(cam.quaternion).multiply(QA.setFromEuler(E));
      E.set((1 - this.vuelta[i]) * Math.PI, 0, 0, 'XYZ');
      QB.setFromEuler(E);
      const vive = 1 - v;
      E.set((Math.sin(t * 0.6 + i) * 0.16 + e.y * 0.5) * vive, (giro + Math.sin(t * 0.4 + i * 2) * 0.05) * vive, (Math.cos(t * 0.5 + i * 1.3) * 0.2 + e.x * 0.6) * vive, 'YXZ');
      Q.multiply(QA.setFromEuler(E)).multiply(QB);
      M.compose(P, Q, S.setScalar(esc * visible + 1e-4));
      this.mesh.setMatrixAt(i, M);
      const lav = Math.max(this.alza[i], resuelta * (1 - v));
      this.aBase.setXY(i, lav, 0);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.aBase.needsUpdate = true;
    this.mesh.computeBoundingSphere();
    this.mesh.visible = visible > 0.01;
  }

  pulsar(i: number) { this.hunde[i] = 1; }
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), DIR = new THREE.Vector3(), ADELANTE = new THREE.Vector3(), ARRIBA = new THREE.Vector3(), S = new THREE.Vector3();
const Q = new THREE.Quaternion(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4();
