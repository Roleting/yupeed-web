import { Espacio, type Cuadro } from '../../motor/espacio';
import { PASO, type Patron } from '../../motor/suelo';
import { seguir, suave } from '../../motor/util';
import { estado } from './estado';

/** La flecha de la tecla Enter, dibujada con teclas. */
const FLECHA = ['......##', '..#...##', '.##...##', '########', '.##.....', '..#.....'];
const X0 = -7, X1 = 7, Z0 = -2, Z1 = 5;

/** El siguiente paso es una tecla Enter gigante. Zip está encima: al pisarla, todo el teclado se da vuelta. */
export default class Final extends Espacio {
  private hunde = 0;
  private sobre = false;
  entrar() { this.m.suelo.ponerPatron(this.patron); this.hunde = 0; }
  salir() { this.sobre = false; }
  private patron: Patron = (cx, cz, t) => {
    if (cx >= X0 && cx <= X1 && cz >= Z0 && cz <= Z1) {
      const h = 0.95 - this.hunde * 0.62, borde = cx === X0 || cx === X1 || cz === Z0 || cz === Z1, tinta = FLECHA[cz - Z0 - 1]?.[cx - X0 - 2] === '#';
      return [h, tinta ? 0 : borde ? 0.75 : 1, tinta ? 1 : 0];
    }
    const d = Math.max(X0 - cx, cx - X1, Z0 - cz, cz - Z1), v = this.m.calma ? 0 : t;
    return [Math.sin(d * 0.8 - v * 1.6) * 0.07 * suave(0, 3, d), this.hunde > 0.5 ? 0 : Math.max(0, Math.sin(d * 0.8 - v * 1.6) - 0.72) * 1.6];
  };
  private enTecla(x: number, y: number) { const p = this.m.puntoEn(x, y, 'y', 0.6 * this.m.suelo.relieve); return !!p && p.x > (X0 - 0.5) * PASO && p.x < (X1 + 0.5) * PASO && p.z > (Z0 - 0.5) * PASO && p.z < (Z1 + 0.5) * PASO; }
  alPasar(x: number, y: number) { return (this.sobre = this.enTecla(x, y)); }
  alTocar(x: number, y: number) { if (!this.enTecla(x, y)) return false; this.hunde = 1; this.m.suelo.golpe(0, 1.5, 1.2); estado.alPisar?.(); return true; }
  actualizar(c: Cuadro) {
    const { m } = this, { movil, calma, dt } = c, pisa = estado.pisa || (this.sobre && m.entrada.dentro && !m.entrada.tactil) ? 1 : 0;
    if (pisa && this.hunde < 0.05 && !calma) m.suelo.golpe(0, 1.5, 1);
    this.hunde = calma ? pisa : seguir(this.hunde, pisa, 13, dt);
    const zx = 5.2 * PASO, zz = -0.2 * PASO, e = 1.62;
    m.actor({ forma: 'gato', x: zx, z: zz, y: (0.95 - this.hunde * 0.62) * m.suelo.relieve, escala: e, giro: -0.22, rapidez: 9, sombra: [1.4, 0.6], animo: pisa ? 'feliz' : 'normal' });
    m.ambiente(pisa ? 0.72 : 0, 5);
    m.corrida = Math.min(0, c.tramo('final').y);
    m.camara({ pos: [2.2, movil ? 9.6 : 6.6, movil ? 17.5 : 12.6], mira: [0.2, 0.7, 0.4], hueco: 'final', volumen: [[(X0 - 0.5) * PASO, (X1 + 0.5) * PASO, 0, 0.7, (Z0 - 0.5) * PASO, (Z1 + 0.5) * PASO], m.volumenDe('gato', zx, zz, e)], como: { max: 1.5, ax: 0.5, ay: 0.56 }, niebla: movil ? [17, 31] : [11.5, 24], paralaje: [0.9, 0.4] });
    m.anclar(movil ? 0 : -2.4, movil ? 1.4 : -0.4);
  }
}
