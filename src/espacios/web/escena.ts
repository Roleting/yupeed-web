import * as THREE from 'three';
import { edificio, materialEdificio } from '../../motor/edificios';
import { Espacio, type Cuadro } from '../../motor/espacio';
import { caja, cilindro, esfera } from '../../motor/formas';
import { paginas, type Letrero } from '../../motor/letras';
import { PASO, type Patron } from '../../motor/suelo';
import { caja2d, Lamina, materialPiezas, parrafo, unirTrozos } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { PREGUNTAS } from './contenido';
import { COLS, FILAS, FRANJAS, franjaDe, tinta, X0, Z0, zonaDe } from './dibujo';
import { estado } from './estado';

const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const x = (col: number) => (X0 + col) * PASO, z = (fila: number) => (Z0 + fila) * PASO;
/** Centro de cada tarjeta de dudas y de la foto, en el mundo. */
const CARTA = [2.5, 9.5, 16.5].map((c) => new THREE.Vector3(x(c), 0, z(14.5)));
const FOTO = new THREE.Vector3(x(15), 0, z(9.2)), BOTON = new THREE.Vector3(x(4.5), 0, z(19));
/** Altura de cada zona cuando la hoja se vuelve maqueta. */
const RELIEVE: Record<string, number> = { titulo: 0.42, foto: 0.86, carta0: 0.5, carta1: 0.5, carta2: 0.5, boton: 0.4, otro: 0.12 };

/** «Hoja en blanco»: el teclado es una hoja vista desde el techo y cada tecla, un píxel que se voltea. */
export default class Web extends Espacio {
  private mat = materialPiezas();
  private matE = materialEdificio();
  private local!: THREE.Mesh;
  private iconos: THREE.Mesh[] = [];
  private manecilla!: THREE.Mesh;
  private capsula = new THREE.Group();
  private cara = new Lamina(2.5, 0.72, 220);
  private dorso = new Lamina(2.5, 0.72, 220);
  private rotulo = new Lamina(5.6, 1.5, 120);
  private sube = [0, 0, 0];
  private vista = -1;
  private viaje = 0;
  /** Avance de la impresión: 0 a 4. */
  private s = 0;
  private alza = 0;
  private noche = 0;
  private rastro = new Map<number, number>();
  /** El nombre, repartido en páginas: cambia de una a otra como un tablero de aeropuerto. */
  private hojas: Letrero[][] = [];
  private leido = '';
  private hoja = 0;
  private renglones = 1;
  private verTexto = 1;
  private cabeza = new THREE.Vector3();
  private cab = 0;
  private reloj = 0;
  private franja = 0;
  private pisa = 0;

  async iniciar() {
    const g = this.grupo;
    this.local = new THREE.Mesh(await edificio('estetica'), this.matE);
    this.local.rotation.y = -0.2;
    g.add(this.local);
    const icono = (t: Parameters<typeof unirTrozos>[0], i: number) => { const m = new THREE.Mesh(unirTrozos(t), this.mat); m.position.copy(CARTA[i]); g.add(m); this.iconos.push(m); return m; };
    // Etiqueta de precio
    const precio = icono([{ f: caja(0.62, 0.4, 0.1, 0.1), c: 'lavanda' }, { f: caja(0.3, 0.3, 0.095, 0.08), p: [-0.6, 0, 0], r: [0, 0, Math.PI / 4], c: 'lavanda' }, { f: cilindro(0.09, 0.12, 0.02), p: [-0.66, 0, 0], c: 'grafito' }], 0);
    const s = new Lamina(0.9, 0.6, 160);
    s.dibujar((c, w, h) => { c.fillStyle = '#151318'; c.font = `700 .44px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('S/', w / 2, h / 2 + 0.02); });
    s.mesh.position.set(0.12, 0, 0.105); precio.add(s.mesh);
    // Reloj
    const reloj = icono([{ f: cilindro(0.56, 0.1, 0.05), c: 'grafito' }, { f: cilindro(0.46, 0.115, 0.02), c: 'blanco' }, { f: caja(0.035, 0.11, 0.02, 0.02), p: [0, 0.12, 0.135], c: 'grafito' }, { f: cilindro(0.055, 0.03, 0.012), p: [0, 0, 0.14], c: 'violeta' }], 1);
    this.manecilla = new THREE.Mesh(unirTrozos([{ f: caja(0.03, 0.16, 0.018, 0.018), p: [0, 0.15, 0], c: 'violeta' }]), this.mat);
    this.manecilla.position.z = 0.145; reloj.add(this.manecilla);
    // Pin de mapa
    icono([{ f: cilindro(0.05, 0.34, 0.03, 0.36), p: [0, -0.28, 0], r: [-Math.PI / 2, 0, 0], c: 'lavanda' }, { f: esfera(0.42, 0.42, 0.42), p: [0, 0.2, 0], c: 'lavanda' }, { f: esfera(0.17), p: [0, 0.22, 0.32], c: 'grafito' }], 2);
    // La pregunta entra por un lado y sale respondida por el otro
    this.cara.mesh.position.z = 0.066; this.dorso.mesh.position.z = -0.066; this.dorso.mesh.rotation.y = Math.PI;
    this.capsula.add(new THREE.Mesh(unirTrozos([{ f: caja(1.3, 0.42, 0.06, 0.06), c: 'blanco' }, { f: caja(1.31, 0.05, 0.05, 0.05), p: [0, -0.4, 0], c: 'lavanda', luz: 0.2 }]), this.mat), this.cara.mesh, this.dorso.mesh);
    this.capsula.visible = false;
    g.add(this.capsula);
    // Letras sobre el botón gigante del cierre
    this.rotulo.mesh.rotation.x = -Math.PI / 2;
    this.rotulo.mesh.position.set(BOTON.x, 0.5, BOTON.z);
    this.rotulo.dibujar((c, w, h) => { c.fillStyle = '#151318'; c.font = `700 .98px ${F}`; c.letterSpacing = '-0.05px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Escríbenos', w / 2, h / 2 + 0.04); });
    this.rotulo.mesh.visible = false;
    g.add(this.rotulo.mesh);
  }

  entrar() {
    this.m.suelo.ponerPatron(this.patron);
    this.rastro.clear();
    this.verTexto = 1;
    this.leido = '';
  }
  alMedir() { this.leido = ''; }

  /** Tres capas sobre la misma hoja: el nombre que escribes, el rastro del cursor y la página impresa. */
  private patron: Patron = (cx, cz, t) => {
    const col = cx - X0, fila = cz - Z0, osc = this.noche > 0.5;
    // Página impresa
    if (this.s > 0 && col >= 0 && col < COLS && fila >= 0 && fila < FILAS) {
      const c = tinta(col, fila);
      if (c) {
        const n = franjaDe(fila), hecho = this.s >= n + 1 || (Math.floor(this.s) === n && (this.m.calma ? this.s > n + 0.3 : this.paso(n, col)));
        if (hecho) {
          const zona = zonaDe(col, fila), carta = zona === 'carta0' ? 0 : zona === 'carta1' ? 1 : zona === 'carta2' ? 2 : -1;
          let h = mezclar(0.05, RELIEVE[zona], this.alza);
          if (carta >= 0) h += this.sube[carta] * 0.55;
          if (zona === 'boton') h -= this.pisa * 0.34;
          const viva = carta >= 0 && this.sube[carta] > 0.4;
          if (osc) return zona === 'boton' ? [h, 1, 0] : [h, c === 1 ? 0 : c === 2 ? 0.85 : 0.3, c === 1 ? 0 : 1];
          return [h, c === 2 || viva ? 1 : c === 3 ? 0.34 : 0, c === 1 ? 1 : 0];
        }
      }
    }
    // Nombre escrito en grande, con el cursor de escribir al final
    if (this.verTexto > 0.5) {
      const P = this.hojas[this.hoja], f0 = this.renglones === 1 ? -1 : this.renglones === 2 ? -4 : -7, k = Math.floor((cz - f0) / 6), f = cz - f0 - k * 6, l = P?.[k];
      if (l && f >= 0 && f < 5) {
        const ultima = k === P.length - 1, q = cx + Math.floor((l.ancho + (ultima && l.ancho < 14 ? 2 : 0)) / 2);
        if (l.en(q, f)) return [0.2, 0, 1];
        if (ultima && q === l.ancho + 1 && (this.m.calma || t % 1.1 < 0.62)) return [0.2, 1, 0];
      }
    }
    // El cursor raya la hoja y la hoja se limpia sola
    const e = this.rastro.get(cx * 1000 + cz);
    if (e !== undefined) return [-0.04, sujetar((2.4 - e) / 0.9), 0];
    return [0, 0];
  };
  /** ¿La cabeza de Zip ya pasó por esa columna en la pasada n? */
  private paso(n: number, col: number) {
    const cab = this.cab, xx = x(col);
    return n % 2 ? xx > cab - 0.2 : xx < cab + 0.2;
  }

  private escribir(i: number) {
    const q = PREGUNTAS[i];
    this.cara.dibujar((c, w, h) => { c.fillStyle = '#151318'; c.font = `700 .23px ${F}`; c.textBaseline = 'middle'; const dos = c.measureText(q.pregunta).width > w - 0.3; parrafo(c, q.pregunta, 0.14, dos ? h / 2 - 0.13 : h / 2, w - 0.28, 0.27); });
    this.dorso.dibujar((c, w, h) => {
      c.fillStyle = '#BFA4FA'; caja2d(c, 0, 0, w, h, 0.1); c.fill();
      c.fillStyle = '#151318'; c.textBaseline = 'middle'; c.font = `700 .27px ${F}`; c.fillText(q.respuesta[0], 0.14, h / 2 - 0.15); c.font = `400 .23px ${F}`; c.fillText(q.respuesta[1], 0.14, h / 2 + 0.16);
    });
  }

  alTocar(px: number, py: number) {
    const E = this.m.tramoDe('ejemplo'), D = this.m.tramoDe('demo');
    const p = this.m.puntoEn(px, py);
    if (!p) return false;
    if (E.entra > 0.7 && D.entra < 0.4) {
      const i = CARTA.findIndex((c) => Math.abs(p.x - c.x) < 2.1 && Math.abs(p.z - c.z) < 2);
      if (i >= 0) { estado.alPreguntar?.(i); return true; }
      return false;
    }
    this.m.suelo.golpe(p.x, p.z, 0.8);
    return true;
  }
  alPasar(px: number, py: number) {
    if (this.m.tramoDe('ejemplo').entra < 0.7 || this.m.tramoDe('demo').entra > 0.4) return false;
    const p = this.m.puntoEn(px, py);
    return !!p && CARTA.some((c) => Math.abs(p.x - c.x) < 2.1 && Math.abs(p.z - c.z) < 2);
  }

  actualizar(c: Cuadro) {
    const { m } = this, { dt, movil, calma } = c;
    const P = c.tramo('pasos'), E = c.tramo('ejemplo'), D = c.tramo('demo'), C = c.tramo('cierre');
    const techo = entraSale(suave(0.05, 0.92, P.entra)), baja = entraSale(suave(0.1, 0.95, E.entra)), demo = entraSale(suave(0.04, 0.82, D.entra)), cierra = C.entra > 0.02;
    // ---- Nombre
    const quiere = estado.nombre.trim() || 'Tu web', lineas = movil ? 3 : 2;
    if (quiere !== this.leido) {
      this.leido = quiere; this.hoja = 0; this.reloj = 0;
      this.hojas = paginas(quiere, movil ? 19 : 31, lineas);
      if (!this.hojas.length) this.hojas = paginas('Tu web', movil ? 19 : 31, lineas);
      this.renglones = Math.max(...this.hojas.map((h) => h.length));
    }
    if (this.hojas.length > 1) { this.reloj += dt; if (this.reloj > 2.6) { this.reloj = 0; this.hoja = (this.hoja + 1) % this.hojas.length; } }
    this.verTexto = P.entra > 0.55 ? 0 : 1;
    // ---- Rastro del cursor
    this.rastro.forEach((v, k) => { const n = v + dt; if (n > 2.4) this.rastro.delete(k); else this.rastro.set(k, n); });
    if (c.suelo && !calma && P.entra < 0.5) {
      const a = Math.round(c.suelo.x / PASO), b = Math.round(c.suelo.z / PASO);
      this.rastro.set(a * 1000 + b, 0);
    }
    // ---- Impresión: cada paso es una pasada de Zip
    const avance = P.dentro * 4.02, sMeta = E.entra > 0 ? 4 : P.entra < 0.6 ? 0 : Math.max(0.001, avance);
    // En la demo la hoja vuelve a quedar en blanco: ahora la armas tú.
    this.s = demo > 0.55 && !cierra ? 0 : sMeta;
    this.grupo.visible = demo < 0.6 || cierra;
    const n = Math.min(3, Math.floor(sMeta)), f = sMeta - n;
    const [r0, r1] = FRANJAS[n], va = sujetar((f - 0.08) / 0.62), izq = x(-1), der = x(COLS);
    this.cab = n % 2 ? mezclar(der, izq, entraSale(va)) : mezclar(izq, der, entraSale(va));
    // Zip no se sale de la hoja: en los extremos se frena y la última columna la termina igual.
    this.cabeza.set(sujetar(this.cab, x(movil ? 2.6 : 1.4), x(COLS - (movil ? 3.6 : 1.2))), 0, z((r0 + r1) / 2));
    if (sMeta >= 4) this.cabeza.set(x(movil ? 15 : 15.6), 0, z(19.2));
    if (n !== this.franja) { this.franja = n; if (!calma && P.entra > 0.6) m.suelo.golpe(this.cabeza.x, this.cabeza.z, 0.35); }
    this.alza = calma ? +(baja > 0.5) : suave(0.3, 0.95, baja);
    // ---- Preguntas del ejemplo
    const q = estado.pregunta;
    if (q !== this.vista) { this.vista = q; this.viaje = 0; if (q >= 0) this.escribir(q); }
    this.viaje = q < 0 ? 0 : calma ? 1 : Math.min(1, this.viaje + dt / 1.5);
    const llego = suave(0.45, 0.62, this.viaje);
    for (let i = 0; i < 3; i++) this.sube[i] = calma ? +(i === q) : seguir(this.sube[i], i === q ? llego : 0, 7, dt);
    const alto = this.alza;
    this.local.visible = alto > 0.02;
    this.local.scale.setScalar(Math.max(0.001, saleRebote(sujetar((alto - 0.35) / 0.65), 1) * 1.32));
    // El teclado del teléfono tiene menos relieve: lo que se apoya en él usa el mismo factor.
    const rel = m.suelo.relieve;
    this.local.position.set(FOTO.x, RELIEVE.foto * alto * rel + 0.02, FOTO.z);
    this.matE.luz.value = this.noche * 0.85;
    this.iconos.forEach((o, i) => {
      const a = saleRebote(sujetar((alto - 0.45 - i * 0.08) / 0.4), 1.2);
      o.visible = alto > 0.4;
      o.scale.setScalar(Math.max(0.001, a) * (1 + this.sube[i] * 0.25));
      o.position.y = 0.08 + RELIEVE.carta0 * alto * rel + 0.78 + this.sube[i] * 0.55 + (calma ? 0 : Math.sin(c.t * 1.4 + i) * 0.05);
      o.rotation.y = 0.22 + (calma ? 0 : Math.sin(c.t * 0.7 + i * 2) * 0.12) + this.sube[i] * Math.sin(llego * Math.PI) * 1.4;
    });
    this.manecilla.rotation.z = calma ? -2 : -c.t * 0.9 - this.sube[1] * 3;
    this.capsula.visible = q >= 0 && alto > 0.6 && this.viaje > 0.01 && D.entra < 0.7;
    if (q >= 0) {
      const v = entraSale(sujetar(this.viaje / 0.6)), g = CARTA[q], giro = entraSale(sujetar((this.viaje - 0.5) / 0.4));
      const lado = movil ? 0 : (q - 1) * -0.5;
      this.capsula.position.set(mezclar(g.x + 3.4, g.x + lado, v), mezclar(1.4, 3.15, v) + (calma ? 0 : Math.sin(c.t * 1.6) * 0.04), mezclar(g.z + 6.5, g.z + 0.25, v));
      this.capsula.rotation.set(-0.12, giro * Math.PI + 0.18, 0);
      this.capsula.scale.setScalar(mezclar(0.6, movil ? 1.35 : 1.2, v));
    }
    // ---- Cierre: cae la noche y la página sigue encendida
    this.pisa = seguir(this.pisa, estado.boton, calma ? 99 : 12, dt);
    this.noche = cierra ? 1 : 0;
    this.rotulo.mesh.visible = cierra;
    this.rotulo.mesh.position.y = (RELIEVE.boton - this.pisa * 0.34) * rel + 0.03;
    m.ambiente(cierra ? 0 : 1, cierra ? 6 : 3.2);

    // ---- Zip
    const eE = movil ? 2 : 2.15, eT = movil ? 1.9 : 1.75, gx = movil ? 0.4 : 4.6, gz = (movil ? -3.4 : -3.2) - this.renglones * 1.5;
    if (cierra) m.actor({ forma: 'gato', x: BOTON.x + 2.3, z: BOTON.z - 2.5, escala: 1.5, giro: -0.12, rapidez: C.entra < 0.3 ? 99 : 5, animo: estado.boton ? 'feliz' : 'normal' });
    else if (demo > 0.5) m.actor({ forma: 'web', x: 0, z: -4.6, escala: 1.5, rapidez: 7 });
    else if (baja > 0.45) m.actor({ forma: 'web', x: x(4), z: z(8.2), y: RELIEVE.titulo * rel, escala: 1.12, giro: 0.16, rapidez: 5 });
    else if (techo > 0.35) {
      // Acostado sobre la hoja, como el cabezal de una impresora
      const e = sMeta >= 4 ? eT * 0.72 : eT;
      m.actor({ forma: 'web', x: this.cabeza.x, z: this.cabeza.z, y: 0.85 - 0.94 * e, escala: e, giroX: -Math.PI / 2, rapidez: calma ? 99 : 11, sombra: [2.1, 0.55] });
    } else m.actor({ forma: 'web', x: gx, z: gz, escala: eE, giro: movil ? 0 : -0.2, sombra: [2.6, 0.7] });
    if (q >= 0 && baja > 0.45 && demo < 0.5) m.atencion = this.iconos[q].position;

    // ---- Cámara
    const ancho = (movil ? 9.6 : 14) * PASO, fila = this.renglones === 1 ? [-1, 3] : this.renglones === 2 ? [-4, 6] : [-7, 9], hoja: [number, number, number, number, number, number] = [x(0) - 0.35, x(COLS - 1) + 0.35, 0, 0.3, z(0) - 0.35, z(FILAS - 1) + 0.35];
    // En la demo y en el cierre la escena se mueve pegada a la página.
    m.corrida = cierra ? Math.min(0, C.y) : demo > 0.5 ? Math.max(0, D.y) : 0;
    if (cierra) {
      m.camara({ pos: [BOTON.x + 0.6, movil ? 6.8 : 5.4, BOTON.z + (movil ? 13 : 9.4)], mira: [BOTON.x + 0.2, 0.8, BOTON.z - 1.6], hueco: 'cierre', volumen: [[BOTON.x - 3.4, BOTON.x + 3.4, 0, 0.6, BOTON.z - 1, BOTON.z + 1], m.volumenDe('gato', BOTON.x + 2.3, BOTON.z - 2.5, 1.5)], como: { max: 1.4, ax: 0.5, ay: 0.6 }, niebla: [12, 27] });
      m.anclar(BOTON.x, BOTON.z - 4);
      return;
    }
    const ny = movil ? 5 : 0;
    m.camara(
      { pos: [0, 10.2 + ny, 13 + ny * 1.6], mira: [0, 0.6, 0], hueco: 'entrada', volumen: [[-ancho, ancho, 0, 0.3, fila[0] * PASO - 0.3, fila[1] * PASO + 0.5], m.volumenDe('web', gx, gz, eE)], como: { max: 1.5, ax: 0.5, ay: movil ? 0.5 : 1 }, niebla: [24 + ny * 3, 44 + ny * 3], paralaje: [0.8, 0.4] },
      { k: techo, pos: [(hoja[0] + hoja[1]) / 2, 25, (hoja[4] + hoja[5]) / 2 + 0.02], mira: [(hoja[0] + hoja[1]) / 2, 0, (hoja[4] + hoja[5]) / 2], arriba: [0, 0, -1], hueco: 'pasos', volumen: hoja, como: { max: 1.4, ax: 0.5, ay: movil ? 0 : 0.5 }, niebla: [50, 90], paralaje: [0.5, 0.35] },
      { k: baja, pos: movil ? [1.2, 13, 20] : [5.6, 8.8, 14.6], mira: movil ? [0, 0.4, 0.6] : [-0.4, 0.4, 0.4], hueco: 'ejemplo', volumen: [hoja[0], hoja[1], 0, movil ? 2.2 : 1.5, z(7), z(17)], como: { max: 1.7, ax: 0.5, ay: 0.6 }, niebla: [26 + ny, 46 + ny], paralaje: [1.1, 0.5] },
      { k: demo, pos: [0, 3.6, movil ? 13 : 9.6], mira: [0, 1, -3], hueco: 'demo', volumen: m.volumenDe('web', 0, -4.6, 1.5), como: { max: 1.2, ax: 0.5, ay: 1 }, niebla: [14 + ny, 26 + ny] },
    );
    if (demo > 0.4) m.anclar(0, 1.4); else if (techo > 0.5 && baja < 0.5) m.anclar(movil ? 0 : -3.4, 0);
  }
}
