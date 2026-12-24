import * as THREE from 'three';
import { caja } from '../../motor/formas';
import type { ClaveColor } from '../../motor/piezas';
import { Lamina } from '../../motor/taller';
import { mezclar, suave } from '../../motor/util';
import { unirLigero } from './productos';

type P3 = [number, number, number];
/** Caja de cartón blanca con cuatro tapas que se pliegan, cinta y etiqueta. Apoyada en y = 0. */
export class Cajon {
  readonly grupo = new THREE.Group();
  readonly etiqueta: Lamina;
  private tapas: THREE.Group[] = [];
  private cinta: THREE.Mesh;
  constructor(mat: THREE.Material, readonly hx: number, readonly alto: number, readonly hz: number, eti: { w: number; h: number; p: P3; ppu?: number }) {
    const e = 0.05, t = (h: P3, p: P3, c: ClaveColor) => ({ f: caja(h[0], h[1], h[2], 0.035), p, c, n: 4 as const }), cy = alto / 2;
    // Dos capas: blanco por fuera, lavanda por dentro.
    const paredes = [1, -1].flatMap((s) => [
      t([hx, cy, e / 2], [0, cy, s * (hz - e / 2)], 'blanco'), t([hx - 0.03, cy - 0.01, e / 2], [0, cy - 0.01, s * (hz - e * 1.4)], 'violeta'),
      t([e / 2, cy, hz], [s * (hx - e / 2), cy, 0], 'blanco'), t([e / 2, cy - 0.01, hz - 0.03], [s * (hx - e * 1.4), cy - 0.01, 0], 'violeta'),
    ]);
    this.grupo.add(new THREE.Mesh(unirLigero([...paredes, t([hx - 0.02, e / 2, hz - 0.02], [0, e / 2 + 0.01, 0], 'violeta')]), mat));
    // Tapas: dos cortas a los lados y dos largas que se encuentran en el medio.
    const tapa = (w: number, l: number, eje: 'x' | 'z', s: number, y: number) => {
      const a = (c: ClaveColor, d: number): ReturnType<typeof t> => eje === 'x' ? t([w, l / 2, e / 2.6], [0, l / 2, s * d], c) : t([e / 2.6, l / 2, w], [s * d, l / 2, 0], c);
      const m = new THREE.Mesh(unirLigero([a('blanco', 0.012), a('lavanda', -0.018)]), mat), g = new THREE.Group();
      g.add(m); g.position.set(eje === 'x' ? 0 : s * (hx - e / 2), alto + y, eje === 'x' ? s * (hz - e / 2) : 0); g.userData = { eje, s };
      this.grupo.add(g); this.tapas.push(g);
    };
    tapa(hz - 0.05, Math.min(hz, hx) * 0.92, 'z', -1, -0.02); tapa(hz - 0.05, Math.min(hz, hx) * 0.92, 'z', 1, -0.02);
    tapa(hx - 0.01, hz - 0.03, 'x', -1, 0.02); tapa(hx - 0.01, hz - 0.03, 'x', 1, 0.02);
    this.cinta = new THREE.Mesh(unirLigero([t([hx + 0.02, 0.012, 0.1], [0, alto + 0.06, 0], 'lavanda'), t([0.012, 0.2, 0.1], [hx + 0.008, alto - 0.14, 0], 'lavanda'), t([0.012, 0.2, 0.1], [-hx - 0.008, alto - 0.14, 0], 'lavanda')]), mat);
    this.grupo.add(this.cinta);
    this.etiqueta = new Lamina(eti.w, eti.h, eti.ppu ?? 260);
    this.etiqueta.mesh.position.set(...eti.p); this.grupo.add(this.etiqueta.mesh);
  }
  /** k: 0 abierta de par en par, 1 cerrada. `sello`: 0 a 1, cinta puesta. */
  plegar(k: number, sello = k) {
    const a = suave(0, 0.55, k), b = suave(0.35, 1, k);
    this.tapas.forEach((g) => { const { eje, s } = g.userData as { eje: string; s: number }; if (eje === 'z') g.rotation.z = mezclar(-s * 1.7, (s * Math.PI) / 2, a); else g.rotation.x = mezclar(s > 0 ? 1.34 : -0.42, (-s * Math.PI) / 2, b); });
    this.cinta.visible = sello > 0.02; this.cinta.scale.set(Math.max(0.001, sello), 1, 1);
  }
}
