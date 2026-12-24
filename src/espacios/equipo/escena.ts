import { Espacio, type Cuadro } from '../../motor/espacio';
import { PASO, type Patron } from '../../motor/suelo';
import { entraSale, mezclar, seguir, suave } from '../../motor/util';
import { EQUIPO } from '../../contenido/equipo';
import { estado } from './estado';

const E = 1.72;

/** Blanco, casi vacío: Zip está separado en tres y solo camina cuando las tres partes están juntas. */
export default class Equipo extends Espacio {
  private k = [0, 0, 0];
  private v = [0, 0, 0];
  private alza = [0, 0, 0];
  private hecho = false;
  private t = 0;
  /** Teclas entre una parte y otra: en el teléfono se acercan para verse más grandes. */
  private paso = 5;

  entrar() { this.m.suelo.ponerPatron(this.patron); this.hecho = estado.unidas.every(Boolean); this.k = estado.unidas.map(Number); this.v = [0, 0, 0]; }

  private patron: Patron = (cx, cz, t) => {
    const S = this.paso;
    for (let i = 0; i < 3; i++) if (Math.abs(cx - (i - 1) * S) <= 1 && Math.abs(cz) <= 1) return [0.16 + this.alza[i] * 0.3 - this.k[i] * (i === 1 ? 0 : 0.16), this.k[i] > 0.5 || this.alza[i] > 0.4 ? 1 : 0.18];
    // Cada parte que encaja enciende su tramo hacia el centro
    if (cz === 0 && Math.abs(cx) < S) { const i = cx < 0 ? 0 : 2, u = this.k[i] > 0.5 ? 1 : 0; return [-0.03, u ? 1 : this.m.calma ? 0.12 : 0.1 + 0.12 * Math.max(0, Math.sin(t * 2 - Math.abs(cx)))]; }
    return [Math.sin(Math.hypot(cx, cz) * 0.5 - (this.m.calma ? 0 : t) * 0.8) * 0.03, 0];
  };
  private parteEn(x: number, y: number) { const p = this.m.puntoEn(x, y, 'z', 0); return p && p.y > -0.4 && p.y < 4 && Math.abs(p.x) < this.paso * PASO * 1.5 ? Math.max(0, Math.min(2, Math.round(p.x / (this.paso * PASO)) + 1)) : -1; }
  alTocar(x: number, y: number) { const i = this.parteEn(x, y); if (i < 0 || this.hecho) return false; estado.alUnir?.(i); return true; }
  alPasar(x: number, y: number) { const i = this.hecho ? -1 : this.parteEn(x, y); estado.mira = i; return i >= 0; }

  actualizar(c: Cuadro) {
    const { m } = this, { dt, calma, movil } = c, T = c.tramo('equipo'), P = m.zip.partes;
    this.t += dt;
    this.paso = movil ? 4 : 5;
    const X = this.paso * PASO;
    // Dónde espera cada parte, en unidades de Zip: cabeza a la izquierda, cuerpo al centro, cola a la derecha.
    LEJOS[0][0] = -X / E; LEJOS[2][0] = X / E + 0.42;
    // Al terminar de recorrer el tramo se juntan solas: nadie se queda sin verlo entero.
    const solas = T.dentro > 0.86;
    const cerca = suave(0, 0.8, T.dentro) * 0.16, entra = calma ? 1 : entraSale(suave(0.35, 0.95, T.entra));
    for (let i = 0; i < 3; i++) {
      const meta = estado.unidas[i] || solas ? 1 : 0;
      if (calma) this.k[i] = meta;
      else { this.v[i] += (meta - this.k[i]) * 95 * dt; this.v[i] *= Math.exp(-(meta ? 9 : 14) * dt); const antes = this.k[i]; this.k[i] += this.v[i] * dt; if (meta && antes < 0.97 && this.k[i] >= 0.97) { m.suelo.golpe(0, 0, 0.7); m.zip.estallar(0.22); } }
      this.alza[i] = seguir(this.alza[i], estado.mira === i && !meta ? 1 : 0, 9, dt);
    }
    const juntas = this.k.every((v) => v > 0.94);
    if (juntas && !this.hecho) { this.hecho = true; if (T.entra > 0.6) m.reaccionar('salta'); } else if (!juntas && this.k.some((v) => v < 0.6)) this.hecho = false;
    EQUIPO.forEach((p, i) => {
      const f = Math.max(0, 1 - this.k[i]) * (1 - cerca), [x, y, z] = LEJOS[i], o = P[p.parte], flota = calma ? 0 : Math.sin(this.t * 1.3 + i * 2.1) * 0.05 * Math.min(1, f * 2);
      // El cuerpo no se mueve de sitio: las otras dos vienen hacia él. Llegan desde arriba al entrar.
      o.set(x * f, (y * f + (this.alza[i] * 0.16 + flota) * (i === 1 && f > 0 ? 0.4 : 1) + (1 - entra) * (3.2 + i * 0.7)) * (i === 1 ? 0.5 : 1), z * f);
      if (i === 1 && f > 0) o.y += 0.02;
    });
    m.actor({ forma: 'gato', x: 0, z: 0, y: 0.16 * m.suelo.relieve, escala: E, giro: mezclar(0, 0.12, +juntas), sombra: [1.5 + (juntas ? 0.4 : 0), 0.55], animo: juntas ? 'feliz' : 'normal' });
    m.ambiente(1);
    m.camara({ pos: [0.4, movil ? 3.6 : 2.7, movil ? 15.5 : 11.2], mira: [0, 1.5, 0], hueco: 'equipo', volumen: [-X * 1.5, X * 1.5, 0, 3.5, -0.5, 0.8], como: { max: 1.4, ax: 0.5, ay: 1 }, niebla: movil ? [17, 30] : [12, 24], paralaje: [0.8, 0.3] });
    m.anclar(0, 1.8);
    m.corrida = T.fuera;
  }
}
const LEJOS: [number, number, number][] = [[0, -0.42, 0.1], [0, 0, 0], [0, 0.06, 0.25]];
