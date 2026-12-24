import { limitar } from '../../app/dom';

/** Cuándo se enganchan, cuándo se sueltan y desde dónde se resisten. */
export const ENGANCHE = 0.24, SUELTA = 0.36, RESISTE = 0.52;

/** Las dos mitades de la entrada: se resisten como imanes y, de cerca, encajan de golpe. Sin DOM: se prueba sola. */
export class Iman {
  /** Separación real: 0 encajadas, 1 abiertas. */
  g: number;
  /** Lo que piden la mano, el botón o las flechas. */
  pide: number;
  unida: boolean;
  private v = 0;
  private meta: number | null = null;
  constructor(abre = 1) { this.g = this.pide = abre; this.unida = abre === 0; }
  /** Mueve la mano: positivo separa. */
  lleva(d: number) { this.meta = null; this.pide = limitar(this.pide + d, 0, 1.1); }
  /** Suelta: si ya estaban cerca terminan de juntarse; si no, se abren. */
  suelta() { this.meta = this.unida || this.pide < 0.66 ? 0 : 1; }
  /** Va solo hasta juntarse (0) o abrirse (1). */
  ve(a: 0 | 1) { this.meta = a; }
  get quieto() { return this.meta === null && Math.abs(this.v) < 1e-3 && Math.abs(this.destino() - this.g) < 1e-3; }
  private destino() {
    if (this.unida) return this.pide * 0.14;
    return this.pide > RESISTE ? this.pide : RESISTE - (RESISTE - this.pide) * 0.45;
  }
  /** Avanza dt segundos. Dice si acaban de encajar o de soltarse. */
  paso(dt: number, calma = false): 'une' | 'suelta' | null {
    let ev: 'une' | 'suelta' | null = null;
    if (this.meta !== null) {
      const d = this.meta - this.pide, p = calma ? 9 : dt / 0.75;
      if (Math.abs(d) <= p) { this.pide = this.meta; this.meta = null; } else this.pide += Math.sign(d) * p;
    }
    if (this.unida && this.pide > SUELTA) { this.unida = false; ev = 'suelta'; }
    else if (!this.unida && this.pide < ENGANCHE) { this.unida = true; this.pide = 0; this.meta = null; ev = 'une'; }
    if (calma) { this.g = this.destino(); this.v = 0; return ev; }
    // Pasos cortos: el resorte duro del encaje no se desboca con pocos cuadros por segundo.
    for (let q = Math.min(dt, 0.1); q > 0; q -= 0.008) {
      const h = Math.min(q, 0.008);
      this.v += (this.destino() - this.g) * (this.unida ? 520 : 190) * h;
      this.v *= Math.exp(-(this.unida ? 24 : 22) * h);
      this.g += this.v * h;
      if (this.g < 0) { this.g = 0; this.v *= -0.32; }
    }
    return ev;
  }
}
