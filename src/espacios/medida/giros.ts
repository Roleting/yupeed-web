import { sujetar } from '../../motor/util';

const Q = Math.PI / 2;
/** Tres capas que giran: se arrastran, llevan inercia y encajan en cada cuarto de vuelta. 0 es la de arriba. */
export class Giros {
  /** Ángulo de cada capa en radianes y cuarto de vuelta al que va. */
  ang = [0, 0, 0]; meta = [0, 0, 0];
  vel = [0, 0, 0];
  /** Capa que la persona tiene agarrada, o -1. */
  tira = -1;
  private previo = [0, 0, 0]; private espera = [false, false, false]; private empuje = 0;
  /** alEncajar(capa, cuartos): llegó a su sitio. alSoltar: la persona la dejó ir y ya se sabe dónde va a quedar. */
  constructor(private alEncajar: (capa: number, cuartos: number) => void, private alSoltar?: (capa: number, cuartos: number) => void) {}

  poner(k: number, cuartos: number) { this.meta[k] = this.previo[k] = cuartos; this.espera[k] = false; }
  tomar(k: number) { this.tira = k; this.empuje = 0; this.vel[k] = 0; }
  mover(rad: number) { this.empuje += rad; }
  soltar() {
    const k = this.tira;
    if (k < 0) return;
    this.tira = -1;
    // La inercia decide hasta dónde llega: un empujón corto avanza un cuarto; uno fuerte, dos.
    const lleva = this.ang[k] + sujetar(this.vel[k] * 0.17, -Q * 1.4, Q * 1.4);
    const antes = this.meta[k], m = Math.round(lleva / Q);
    this.girarA(k, m);
    if (m !== antes) this.alSoltar?.(k, m - antes);
  }
  girar(k: number, n: number) { this.girarA(k, this.meta[k] + n); }
  private girarA(k: number, m: number) { this.meta[k] = m; this.espera[k] = m !== this.previo[k]; }
  /** Un toque que la mueve sin sacarla de su sitio. */
  tentar(k: number, fuerza: number) { if (this.tira < 0 && Math.abs(this.vel[k]) < 0.1) this.vel[k] += fuerza; }
  get quieto() { return this.tira < 0 && !this.espera.some(Boolean) && this.vel.every((v) => Math.abs(v) < 0.05); }

  actualizar(dt: number, calma: boolean) {
    for (let k = 0; k < 3; k++) {
      if (k === this.tira) {
        this.ang[k] += this.empuje;
        this.vel[k] += (this.empuje / Math.max(dt, 0.004) - this.vel[k]) * 0.35; this.empuje = 0;
        continue;
      }
      const d = this.meta[k] * Q - this.ang[k];
      if (calma) { this.ang[k] = this.meta[k] * Q; this.vel[k] = 0; }
      else { this.vel[k] = (this.vel[k] + d * 150 * dt) * Math.exp(-13.5 * dt); this.ang[k] += this.vel[k] * dt; }
      if (this.espera[k] && Math.abs(this.meta[k] * Q - this.ang[k]) < 0.07) { const n = this.meta[k] - this.previo[k]; this.previo[k] = this.meta[k]; this.espera[k] = false; this.alEncajar(k, n); }
    }
  }
}
