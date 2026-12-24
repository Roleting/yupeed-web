import * as THREE from 'three';
import { edificio, materialEdificio } from '../../motor/edificios';
import type { Mundo } from '../../motor/mundo';
import { caja2d } from '../../motor/taller';
import { azar, entraSale, mezclar, saleRebote, suave, sujetar } from '../../motor/util';
import { Cajon } from './cajon';
import { CHAT, ETIQUETA } from './contenido';
import { TIENDA } from './guion';

const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif', PI = Math.PI;
/** La caja espera al costado de la puerta: el local se sigue viendo. */
export const CAJON = -1.75, ALTO_CAJA = 1.4;
const N = CHAT.length * 2, W = 2.78, H = 0.69, D = 0.3, PISO = 0.75;

/**
 * Las burbujas son una sola malla: cada mitad lleva su número y el sombreador le aplica su matriz.
 * Así se pliegan por el medio como un papel, con su texto, y cuestan una llamada de dibujo.
 */
class Burbujas {
  readonly mesh: THREE.Mesh;
  private mats = Array.from({ length: N * 2 }, () => new THREE.Matrix4());
  constructor() {
    // Texto: una hoja con las diez burbujas dibujadas
    const ppu = 180, cw = Math.ceil(W * ppu) + 8, ch = Math.ceil(H * ppu) + 8, c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
    const x = c.getContext('2d')!; x.textBaseline = 'middle';
    const celda = (i: number) => [(i % 2) * (cw + 4), Math.floor(i / 2) * (ch + 4)];
    const P: number[] = [], Nn: number[] = [], U: number[] = [], C: number[] = [], A: number[] = [], I: number[] = [];
    for (let i = 0; i < N; i++) {
      const suyo = i % 2 === 0, t = CHAT[Math.floor(i / 2)][i % 2], [ox, oy] = celda(i), fondo = suyo ? '#F7F5FC' : '#1a1720', tinta = suyo ? '#151318' : '#F7F5FC';
      x.fillStyle = fondo; x.fillRect(ox, oy, cw, ch); x.fillStyle = tinta; x.font = `700 ${Math.round(0.285 * ppu)}px ${F}`; x.letterSpacing = '-1.6px'; x.fillText(t, ox + 4 + 0.24 * ppu, oy + ch / 2 + 2, (W - 0.44) * ppu);
      const col = new THREE.Color(suyo ? '#e9e3f7' : '#0b090e').toArray();
      for (const s of [-1, 1]) {
        // Media burbuja: la esquina de la cola es casi recta, como en el chat de la página
        const r = 0.25, q = (s < 0) === suyo ? 0.05 : r, hw = W / 2, hh = H / 2, f = new THREE.Shape();
        const c0 = -s * 0.034; f.moveTo(c0, -hh); f.lineTo(s * (hw - q), -hh); f.quadraticCurveTo(s * hw, -hh, s * hw, -hh + q); f.lineTo(s * hw, hh - r); f.quadraticCurveTo(s * hw, hh, s * (hw - r), hh); f.lineTo(c0, hh); f.closePath();
        const g = new THREE.ExtrudeGeometry(f, { depth: D - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 2, curveSegments: 5 }), p = g.getAttribute('position'), n = g.getAttribute('normal'), b = P.length / 3;
        for (let v = 0; v < p.count; v++) {
          const px = p.getX(v), py = p.getY(v), pz = p.getZ(v) - (D - 0.08) / 2, frente = n.getZ(v) > 0.9 ? 1 : 0;
          P.push(px, py, pz); Nn.push(n.getX(v), n.getY(v), n.getZ(v)); C.push(...col); A.push(i * 2 + (s > 0 ? 1 : 0));
          U.push((ox + 4 + (px + hw) * ppu) / 1024, 1 - (oy + 4 + (hh - py) * ppu) / 1024, frente);
        }
        for (let v = 0; v < p.count; v++) I.push(b + v);
        g.dispose();
      }
    }
    const g = new THREE.BufferGeometry(), at = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    at('position', P, 3); at('normal', Nn, 3); at('aHoja', U, 3); at('color', C, 3); at('aId', A, 1); g.setIndex(I);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uM = { value: this.mats }; s.uniforms.uHoja = { value: tex };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform mat4 uM[${N * 2}]; attribute float aId; attribute vec3 aHoja; varying vec3 vHoja;`)
        .replace('#include <beginnormal_vertex>', 'mat4 suya = uM[int(aId + .5)]; vec3 objectNormal = normalize(mat3(suya) * normal);').replace('#include <begin_vertex>', 'vec3 transformed = (suya * vec4(position, 1.)).xyz; vHoja = aHoja;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHoja; varying vec3 vHoja;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vColor.rgb, texture2D(uHoja, vHoja.xy).rgb, step(.5, vHoja.z));');
    };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false;
  }
  /** `pliega` 0..1: la mitad derecha se cierra sobre la izquierda. */
  poner(i: number, base: THREE.Matrix4, pliega: number) {
    this.mats[i * 2].copy(base);
    G1.makeTranslation(0, 0, D / 2).multiply(G2.makeRotationY(-PI * pliega)).multiply(G3.makeTranslation(0, 0, -D / 2));
    this.mats[i * 2 + 1].copy(base).multiply(G1);
  }
}

/** «El mismo pedido, por chat y por tu tienda»: diez mensajes tapan el local; plegados, caben en una caja con su etiqueta. */
export class Charla {
  readonly grupo = new THREE.Group();
  private b = new Burbujas();
  readonly cajon: Cajon;
  private matE = materialEdificio();
  private local!: THREE.Mesh;
  /** Altura de la cima de la pila: ahí va sentado Zip. */
  cima = 0;
  /** Pila: 0 a 10 mensajes ya acomodados. */
  caidas = 0;
  private t = new Float32Array(N);
  k = 0;
  /** Mensajes que siguen sueltos (cayeron y todavía no entran en la caja). */
  sueltos = 0;
  private lineas = -1;
  private az = (() => { const r = azar(21); return Array.from({ length: N }, () => [r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5]); })();
  constructor(private m: Mundo, mat: THREE.Material) {
    this.cajon = new Cajon(mat, 1.36, ALTO_CAJA, 0.86, { w: 2.36, h: 1.2, p: [0, 0.71, 0.866], ppu: 280 });
    this.cajon.grupo.position.set(TIENDA + CAJON, 0, 1.9);
    this.grupo.add(this.b.mesh, this.cajon.grupo);
  }
  async iniciar() { this.local = new THREE.Mesh(await edificio('tienda'), this.matE); this.local.position.set(TIENDA, 0.24, -2.3); this.local.scale.setScalar(2.05); this.grupo.add(this.local); this.etiquetar(0); }
  /** La etiqueta gana un renglón por cada pregunta que entra resuelta. */
  private etiquetar(n: number) {
    if (n === this.lineas) return;
    this.lineas = n;
    this.cajon.etiqueta.dibujar((x, w, h) => {
      x.fillStyle = '#F7F5FC'; caja2d(x, 0, 0, w, h, 0.09); x.fill(); x.strokeStyle = '#BFA4FA'; x.lineWidth = 0.022; caja2d(x, 0.03, 0.03, w - 0.06, h - 0.06, 0.07); x.stroke();
      x.textBaseline = 'middle';
      ETIQUETA.forEach((t, i) => { const y = 0.19 + i * 0.205, va = i < n; x.fillStyle = va ? '#BFA4FA' : '#e4dafd'; caja2d(x, 0.12, y - 0.07, 0.14, 0.14, 0.04); x.fill(); if (!va) { caja2d(x, 0.36, y - 0.035, 1.1 + (i % 3) * 0.24, 0.07, 0.035); x.fill(); return; } x.strokeStyle = '#151318'; x.lineWidth = 0.026; x.beginPath(); x.moveTo(0.152, y); x.lineTo(0.182, y + 0.03); x.lineTo(0.232, y - 0.032); x.stroke(); x.fillStyle = '#151318'; x.font = `700 .168px ${F}`; x.letterSpacing = '-0.004px'; x.fillText(t, 0.36, y + 0.005); });
    });
  }
  reiniciar() { this.t.fill(0); this.caidas = 0; }
  /** `ver`: se dibuja. `caen`: los mensajes ya pueden caer. `meta`: 0 por chat, 1 por la tienda. */
  actualizar(dt: number, ver: boolean, caen: boolean, meta: number, calma: boolean, t: number) {
    this.grupo.visible = ver;
    if (!ver) { this.k = meta; return; }
    const falta = meta - this.k, tope = (0.35 + Math.abs(falta) * 0.9) * dt;
    this.k = calma || Math.abs(falta) <= tope ? meta : this.k + Math.sign(falta) * tope;
    const k = this.k;
    let n = 0, dentro = 0, cima = 0.06, fila0 = 0;
    for (let i = 0; i < N; i++) {
      // Llegan de a uno: los del cliente por la izquierda, los de la tienda por la derecha
      const antes = this.t[i];
      if (calma) this.t[i] = caen ? 1 : 0;
      else if (caen) { if (i === 0 || this.t[i - 1] > 0.4) this.t[i] = Math.min(1, antes + dt / 0.62); } else this.t[i] = Math.max(0, antes - dt / 0.3);
      const u = this.t[i], fila = Math.floor(i / 2), suyo = i % 2 === 0, z = this.az[i];
      if (u > 0.55) n++;
      if (antes < 0.55 && u >= 0.55 && k < 0.2) this.m.suelo.golpe((this.grupo.parent?.position.x ?? 0) + TIENDA + (suyo ? -2.2 : 2.2), 0.6, 0.26);
      const cae = u < 0.6 ? 1 - (1 - u / 0.6) ** 2.4 : 1 - Math.sin(((u - 0.6) / 0.4) * PI) * 0.012, lado = suyo ? -1 : 1;
      const x0 = TIENDA + lado * (1.45 + (1 - cae) * 11) + z[0] * 0.26, y0 = 0.42 + fila * PISO, z0 = 0.62 + z[1] * 0.2;
      // Plegado: se cierra, se aplana y vuela a su lugar dentro de la caja. Sale primero lo de arriba.
      const v = sujetar((k - 0.05 - (N - 1 - i) * 0.055) / 0.27), pl = entraSale(sujetar(v / 0.42)), va = sujetar((v - 0.3) / 0.7), w = va * va * (3 - 2 * va);
      if (v > 0.9) dentro++;
      // Cada fila levanta a Zip al entrar y lo baja al irse
      const peso = suave(0.2, 0.55, u) * (1 - suave(0.3, 0.62, v)); fila0 = suyo ? peso : Math.max(fila0, peso); if (!suyo) cima += fila0 * PISO;
      const xd = TIENDA + CAJON + (W / 4) * 0.86, yd = 0.52, zd = 1.9 - 0.62 + (i / (N - 1)) * 1.2;
      V.set(mezclar(x0, xd, w), mezclar(y0, yd, w * w) + Math.sin(va * PI) * (2.3 - fila * 0.22), mezclar(z0, zd, w));
      Q.setFromEuler(R.set(Math.sin(va * PI) * 0.5, z[2] * 0.16 * (1 - w) - lado * (1 - cae) * 0.5, z[3] * 0.06 * (1 - w) - lado * (1 - cae) * 0.35));
      const flot = v <= 0 && !calma ? Math.sin(t * 1.3 + i) * 0.006 : 0; V.y += flot;
      S.set(mezclar(1, 0.86, w), mezclar(1, 0.92, w), mezclar(1, 0.24, pl));
      this.b.poner(i, M.compose(V, Q, u > 0 ? S : S.setScalar(0.0001)), pl);
    }
    this.cima = cima; this.caidas = n; this.sueltos = Math.max(0, n - dentro);
    this.etiquetar(k > 0.02 ? Math.floor(dentro / 2) : 0);
    const sale = saleRebote(suave(0, 0.13, k), 0.9), c = this.cajon.grupo;
    c.visible = k > 0.004; c.scale.setScalar(Math.max(0.001, sale));
    this.cajon.plegar(suave(0.84, 0.985, k), suave(0.96, 1, k));
    this.matE.luz.value = k * 0.8;
    this.b.mesh.visible = n > 0 && k < 0.997;
  }
}
const M = new THREE.Matrix4(), G1 = new THREE.Matrix4(), G2 = new THREE.Matrix4(), G3 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Euler(), S = new THREE.Vector3();
