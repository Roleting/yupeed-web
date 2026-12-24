import * as THREE from 'three';
import { materialEdificio } from '../../motor/edificios';
import { Espacio, type Cuadro, type TomaE } from '../../motor/espacio';
import type { Volumen } from '../../motor/encuadre';
import { PASO, type Patron } from '../../motor/suelo';
import { caja2d, Lamina, materialPiezas } from '../../motor/taller';
import { entraSale, mezclar, saleRebote, seguir, suave, sujetar } from '../../motor/util';
import { Cajon } from './cajon';
import { ALTO_CAJA, CAJON, Charla } from './charla';
import { estado } from './estado';
import { claveDe, Gondola, mod, PERIODO, SEP } from './gondola';
import { BOLSA, CORTES, DESPEDIDA, FIN_GONDOLA, LLEGADA, MOSTRADOR, PUERTA, TIENDA } from './guion';
import type { IdProducto } from './logica';
import { Viaje } from './viaje';
import { FORMA_CAJA, registrarCaja } from './zipcaja';

const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif', PI = Math.PI;
/** Dónde cae cada producto que salta de la caja en el cierre: x y z desde la caja, giro y tamaño. */
const SALTAN: [IdProducto, number, number, number, number][] = [['zapatilla', -2.25, 1.65, -0.7, 1.24], ['gorra', 2.6, 2.0, -0.5, 1.24], ['taza', -2.75, -0.9, -0.3, 1.2], ['mochila', 2.75, -1.25, -0.4, 1.34], ['lentes', 1.1, 2.7, -0.2, 1.1], ['polo', -0.95, 2.6, 0.1, 1.05]];

/** «Estantes en gradas»: el teclado sube como una góndola sin fin y la cámara camina frente a ella. */
export default class Comercio extends Espacio {
  private mat = materialPiezas();
  private g!: Gondola;
  private v!: Viaje;
  private c!: Charla;
  private regalo!: Cajon;
  private marca = new Lamina(0.52, 0.64, 300);
  /** Todo lo que vive en un lugar fijo del recorrido, contado desde la base de la góndola. */
  private etapa = new THREE.Group();
  /** Lugar de la cámara frente a la góndola, su velocidad y lo que el dedo tiró en este cuadro. */
  private x = 0; private vel = 0; private tira = 0; private agarrada = false; private quieto = 0;
  private escalaPx = 0.01;
  private medio = 9;
  private cuenta = 0; private vistaCuenta = -1; private brinco = 0;
  private mastica = 0;
  private pendulo = 0; private vPendulo = 0;
  // Datos del cuadro que usa el relieve del teclado
  private cajaX = 0; private viaja = 0; private calle = false; private plaza = false; private fin = false; private sorpresa = 0; private ola = 0;
  private abre = 0; private salto = 0; private dio = false;

  async iniciar() {
    registrarCaja();
    this.m.zip.medidas(FORMA_CAJA);
    const matE = materialEdificio();
    this.g = new Gondola(this.m, this.mat);
    this.v = new Viaje(this.m, this.mat, matE);
    this.c = new Charla(this.m, this.mat);
    this.regalo = new Cajon(this.mat, 1.5, 1.5, 1.15, { w: 1.5, h: 0.86, p: [0.55, 0.62, 1.158], ppu: 300 });
    this.regalo.grupo.position.x = DESPEDIDA;
    this.regalo.etiqueta.dibujar((x, w, h) => {
      x.fillStyle = '#BFA4FA'; caja2d(x, 0, 0, w, h, 0.09); x.fill(); x.fillStyle = '#151318'; x.textBaseline = 'middle';
      x.font = `400 .14px ${F}`; x.fillText('Para', 0.13, 0.19); x.font = `700 .25px ${F}`; x.letterSpacing = '-0.012px'; x.fillText('tu negocio', 0.13, 0.42);
      for (let i = 0, a = 0.13; a < w - 0.16; i++) { const b = [0.03, 0.014, 0.044, 0.02, 0.028][i % 5]; x.fillRect(a, 0.62, b, 0.13); a += b + [0.02, 0.03, 0.017][i % 3]; }
    });
    this.regalo.etiqueta.mesh.rotation.z = -0.04;
    this.etapa.add(this.v.grupo, this.c.grupo, this.regalo.grupo);
    this.marca.mesh.matrixAutoUpdate = false;
    this.grupo.add(this.g.grupo, this.etapa, this.marca.mesh);
    this.g.alCaer = (id) => { this.mastica = 1; this.brinco = 1; if (!this.m.calma) { this.m.zip.estallar(0.12); this.m.suelo.golpe(this.m.zip.grupo.position.x, this.m.zip.grupo.position.z, 0.45); this.m.reaccionar('asiente'); } if (this.m.tramoDe('pasos').entra < 0.5) { this.cuenta++; estado.alLlevar?.(id); } };
    await Promise.all([this.v.iniciar(), this.c.iniciar()]);
  }

  entrar() {
    this.x = 0; this.vel = 0; this.cuenta = 0; this.g.base = 0; this.g.fin = 999; this.etapa.position.x = 0;
    this.g.vaciar(); this.g.limpiarSitios(); this.c.reiniciar();
    this.abre = this.salto = 0; this.dio = false;
    this.m.suelo.ponerPatron(this.patron);
  }
  alMedir() { this.escalaPx = 0; }

  /** Un solo relieve para todo el recorrido: góndola, calle, casa, plaza y despedida. */
  private patron: Patron = (cx, cz, t) => {
    const g = this.g, lx = cx - Math.round(g.base / PASO), X = lx * PASO, r = 1 / this.m.suelo.relieve;
    if (this.fin) {
      // La despedida: todas las teclas en lavanda
      const d = Math.hypot(X - DESPEDIDA, cz * PASO);
      return [Math.sin(d * 0.8 - t * 1.3) * 0.05 * Math.min(1, d / 4) * r, 1];
    }
    if (X < g.fin - 0.2) {
      if (cz > -2) return [0, 0];
      const [h, c] = g.relieve(lx, cz);
      return [h * r, c];
    }
    if (X < 32) {
      // La calle: una ola de teclas empuja la caja y deja su rastro encendido
      if (this.calle && X > PUERTA - 1.7 && X < PUERTA + 3.9 && cz <= -1 && cz >= -5) return [-0.3 * r, 0];
      if (cz >= -1 && cz <= 1) { const d = X - this.cajaX, ola = this.viaja * 0.62 * Math.exp(-((d + 1.7) ** 2) / 0.5) - 0.1 * Math.exp(-(d * d) / 1.4); return [ola * r, cz === 0 && X > BOLSA - 0.4 && X < this.cajaX ? 1 : 0]; }
      if (cz <= -3 && this.calle) { const n = mod(cx * 73 + cz * 151, 17) / 17; return [(cz < -9 ? 0.5 + n * 1.5 : cz < -4 && cz > -10 ? 0.16 : 0.16 + n * 0.06) * r, n > 0.93 && cz < -9 ? 1 : 0]; }
      return [0, 0];
    }
    if (X < 50) {
      // La plaza: con cada mensaje el piso se oscurece; con la tienda vuelve a quedar claro
      const d = Math.hypot(X - TIENDA, (cz * PASO - 1.4) * 1.1), k = this.c.k, oscuro = d < this.ola * 1.7 - 1 && d > k * 17 - 1.5;
      const local = this.plaza && Math.abs(X - TIENDA) < 3.1 && cz <= -1 && cz >= -6;
      const aviso = oscuro && !local && mod(cx * 73 + cz * 37 + Math.floor(t * 4) * 11, 47) === 0;
      return oscuro ? [(local ? 0.24 : aviso ? 0.12 : 0) * r, aviso ? 1 : 0, 1] : [(local ? 0.24 : 0) * r, 0, 0];
    }
    return [Math.sin(cx * 0.5 + t * 0.6) * Math.cos(cz * 0.45 - t * 0.4) * 0.05 * r, 0];
  };

  alArrastrar(dx: number, _dy: number, fase: 0 | 1 | 2) {
    if (this.m.tramoDe('pasos').entra > 0.3) return;
    this.quieto = 0;
    if (fase === 0) { this.agarrada = true; this.vel *= 0.2; } else if (fase === 2) this.agarrada = false; else this.tira -= dx * this.escalaPx;
  }
  alTocar(px: number, py: number) {
    if (this.m.tramoDe('pasos').entra < 0.3) return this.sacar(this.g.bajo(px, py, this.x, this.medio), px, py);
    const E = this.m.tramoDe('ejemplo');
    if (E.entra > 0.7 && this.m.tramoDe('demo').entra < 0.3) { const p = this.m.puntoEn(px, py, 'z', 1.2); if (p && Math.abs(p.x - this.g.base - TIENDA) < 3.4 && p.y < 4.6) { estado.alVoltear?.(); return true; } }
    if (this.m.tramoDe('cierre').entra > 0.6) { const p = this.m.puntoEn(px, py, 'z', 1); if (p && Math.abs(p.x - this.g.base - DESPEDIDA) < 1.8) { this.abre = this.abre > 0.5 ? 0 : 1; this.dio = true; return true; } }
    const p = this.m.puntoEn(px, py); if (p) this.m.suelo.golpe(p.x, p.z, 0.8);
    return true;
  }
  private sacar(s: string, px?: number, py?: number) {
    if (s && this.g.sacar(s)) { this.quieto = 0; return true; }
    if (px !== undefined) { const p = this.m.puntoEn(px, py!); if (p && p.z > -1.3) { this.m.suelo.golpe(p.x, p.z, 0.8); return !this.m.tocaZip(px, py!); } }
    return !!s;
  }
  alPasar(px: number, py: number) {
    if (this.m.tramoDe('pasos').entra > 0.2) return false;
    this.g.sobre = this.agarrada || this.m.entrada.tactil ? '' : this.g.bajo(px, py, this.x, this.medio);
    return !!this.g.sobre;
  }

  private contar(n: number) {
    if (n === this.vistaCuenta) return;
    this.vistaCuenta = n;
    this.marca.dibujar((x, w, h) => {
      x.fillStyle = '#BFA4FA'; caja2d(x, 0.01, 0.01, w - 0.02, h - 0.02, 0.1); x.fill(); x.fillStyle = '#151318'; x.beginPath(); x.arc(w / 2, 0.09, 0.036, 0, PI * 2); x.fill();
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${n > 9 ? 0.29 : 0.36}px ${F}`; x.fillText(String(n), w / 2, 0.33); x.font = `700 .092px ${F}`; x.fillText(n === 1 ? 'cosa' : 'cosas', w / 2, 0.54);
    });
  }

  actualizar(c: Cuadro) {
    const { m, g } = this, { dt, movil, calma } = c;
    const P = c.tramo('pasos'), E = c.tramo('ejemplo'), D = c.tramo('demo'), C = c.tramo('cierre');
    // El título se va y el teclado se extiende hacia ti: la entrada y el primer paso son un solo movimiento.
    const q = c.tramo('entrada').dentro * 0.26 + P.entra * 0.74, piso = suave(0.03, 0.44, q);
    const llega = entraSale(suave(0.12, 0.93, q)), ej = entraSale(suave(0.06, 0.94, E.entra)), dem = entraSale(suave(0.05, 0.85, D.entra)), cierra = C.entra > 0.02, d = E.entra > 0 ? 1 : P.dentro;

    /* ---- La góndola corre: arrastre, inercia y un paseo lento cuando nadie la toca */
    const enEntrada = P.entra < 0.5 && !cierra;
    if (!this.escalaPx) { const a = m.puntoEn(m.vw * 0.4, m.vh * 0.4, 'z', -2, A)?.x ?? 0, b = m.puntoEn(m.vw * 0.6, m.vh * 0.4, 'z', -2, B)?.x ?? 0; this.escalaPx = Math.max(0.002, (b - a) / (m.vw * 0.2)); }
    if (estado.empuje) { this.vel += estado.empuje * SEP * 2.5; estado.empuje = 0; this.quieto = 0; }
    this.quieto += dt;
    if (this.agarrada) this.vel = seguir(this.vel, this.tira / Math.max(dt, 0.004), 16, dt);
    else this.vel = seguir(this.vel, !calma && this.quieto > 3.5 && P.entra < 0.05 && !g.sobre ? 0.34 : 0, this.quieto > 3.5 ? 1.2 : 2.3, dt);
    this.vel = sujetar(this.vel, -30, 30);
    if (enEntrada) this.x += this.agarrada ? this.tira : calma && Math.abs(this.vel) < 0.4 ? 0 : this.vel * dt;
    this.tira = 0;
    if (P.entra <= 0.001 && !cierra) { const b = Math.round(this.x / PERIODO) * PERIODO; if (b !== g.base) { g.base = b; this.etapa.position.x = b; } }
    // Más allá del recorrido la góndola termina: del estante se sale a la calle.
    g.fin = llega > 0.45 ? FIN_GONDOLA : 999;
    const b = g.base;
    if (estado.vacia) { estado.vacia = 0; g.vaciar(); this.cuenta = 0; }
    if (estado.elige) { estado.elige = 0; this.quieto = 0; g.sacar(g.escoger(this.x, this.medio, Math.random())); }

    /* ---- Paso a paso: un solo recorrido, atado al desplazamiento */
    const cam = suave(CORTES[0] + 0.035, CORTES[1] + 0.035, d), empaca = d > CORTES[2] + 0.012, guarda = suave(CORTES[2], CORTES[2] + 0.05, d), pliega = suave(CORTES[2] + 0.075, CORTES[2] + 0.165, d), cinta = suave(CORTES[2] + 0.16, CORTES[2] + 0.19, d), pega = suave(CORTES[2] + 0.18, CORTES[2] + 0.215, d);
    const anda = entraSale(sujetar((d - CORTES[3]) / (CORTES[4] - CORTES[3] - 0.01))), abrePuerta = suave(CORTES[4] - 0.01, CORTES[4] + 0.045, d), destapa = suave(CORTES[4] + 0.02, CORTES[4] + 0.07, d), sale = sujetar((d - CORTES[4] - 0.045) / 0.115);
    this.cajaX = mezclar(BOLSA, LLEGADA, anda); this.viaja = seguir(this.viaja, anda > 0.004 && anda < 0.985 ? 1 : 0, 6, dt); this.calle = P.entra > 0.5 && ej < 0.6; this.plaza = E.entra > 0.25 && dem < 0.8; this.fin = cierra;
    const verViaje = P.entra > 0.12 && ej < 0.98 && !cierra;

    /* ---- Zip */
    const z = m.zip, eE = movil ? 1.32 : 1.86, offX = movil ? 0.95 : 3.35, eP = movil ? 1.3 : 1.35;
    z.extra.lleno = 0;
    this.mastica = Math.max(0, this.mastica - dt / 0.75); this.brinco = Math.max(0, this.brinco - dt / 0.4);
    const muerde = calma ? 0 : Math.sin(this.mastica * PI * 5) * 0.62 * this.mastica;
    z.extra.asas = calma ? 0 : muerde - sujetar(this.vel * 0.012, -0.3, 0.3) + Math.sin(c.t * 1.9) * 0.07;
    z.extra.tapas = d >= CORTES[4] ? 1 - destapa : pliega; z.extra.cinta = d >= CORTES[4] ? 1 - suave(0, 0.3, destapa) : cinta;
    if (cierra) {
      // El gato y la caja: espera agachado, salta y se queda sentado adentro.
      const ve = C.entra > 0.62; if (ve && !this.dio) { this.dio = true; this.abre = 1; } if (C.entra < 0.2) { this.dio = false; this.abre = this.salto = 0; }
      this.salto = calma ? +(this.abre > 0.5) : seguir(this.salto, this.abre, this.abre ? 3.4 : 7, dt);
      const s = this.salto, sube = calma ? s : saleRebote(sujetar((s - 0.3) / 0.7), 2.1), tiembla = calma ? 0 : Math.sin(c.t * 34) * 0.03 * suave(0.02, 0.3, s) * (1 - suave(0.3, 0.5, s));
      this.regalo.grupo.rotation.z = tiembla; this.regalo.plegar(1 - suave(0.22, 0.6, s), 1 - suave(0.1, 0.24, s));
      const antes = this.sorpresa; this.sorpresa = calma ? s : seguir(this.sorpresa, s > 0.42 ? 1 : 0, s > 0.42 ? 2.6 : 9, dt);
      if (!calma && antes < 0.02 && this.sorpresa >= 0.02 && s > 0.42) { m.suelo.golpe(b + DESPEDIDA, 0, 1.5); m.reaccionar('saluda'); }
      m.actor({ forma: 'gato', x: b + DESPEDIDA - 0.12, z: -0.12, y: mezclar(-1.75, 0.66, sube), escala: 1.62, giro: movil ? 0 : -0.2, rapidez: 99, animo: estado.boton ? 'feliz' : 'normal', sombra: [0.1, 0] });
    } else if (dem > 0.5) m.actor({ forma: 'comercio', x: b + MOSTRADOR, z: 0, escala: 1.5, giro: movil ? 0 : 0.1, rapidez: 8 });
    else if (ej > 0.42) {
      // Va sentado sobre la pila de mensajes; cuando todo se pliega, salta encima de la caja cerrada.
      const k = this.c.k, s = suave(0.955, 1, k), e = movil ? 1.02 : 1.08;
      m.actor({ forma: 'gato', x: b + TIENDA + CAJON * s - 0.05, z: mezclar(0.55, 1.86, s), y: mezclar(this.c.cima, ALTO_CAJA + 0.06, s) + Math.sin(s * PI) * 1.1, escala: e, giro: mezclar(0, 0.22, s), rapidez: 11, animo: k > 0.9 ? 'feliz' : this.c.caidas > 6 ? 'atento' : 'normal', sombra: [1.2, 0.5 * (1 - sujetar(this.c.cima))] });
      if (k < 0.9) m.atencion = B.set(b + TIENDA + (this.c.caidas % 2 ? 3 : -3), this.c.cima * 0.6, 2);
    } else if (llega > 0.3) {
      // La bolsa espera a las zapatillas, se vuelve caja y viaja sobre la ola.
      const v = this.viaja, lat = calma ? 0 : Math.sin(this.cajaX * 2.1) * 0.035 * v;
      m.actor({ forma: empaca ? FORMA_CAJA : 'comercio', x: b + this.cajaX, z: 0.05, y: v * 0.12, escala: eP, giro: empaca ? -0.02 : -0.24 * (1 - cam), giroZ: -0.07 * v + lat, rapidez: anda > 0 ? 30 : 7, animo: sale > 0.3 ? 'feliz' : 'normal' });
      if (cam > 0.02 && cam < 1) m.atencion = this.v.par[0].getWorldPosition(B);
    } else m.actor({ forma: 'comercio', x: this.x + offX, z: movil ? -0.35 : -0.42, escala: eE, giro: movil ? -0.12 : -0.3, giroZ: sujetar(this.vel * 0.014, -0.16, 0.16), rapidez: 10 });

    /* ---- Lo que hay en escena */
    this.v.actualizar({ ver: verViaje, par: suave(0.55, 0.95, P.entra), camina: cam, guarda, cajaX: this.cajaX, tapada: anda > 0 && sale <= 0 && destapa < 0.3, sale, puerta: abrePuerta, etiqueta: z.forma === FORMA_CAJA && !z.enCambio ? pega : 0, zoom: 1 });
    this.ola = this.c.caidas;
    this.c.actualizar(dt, E.entra > 0.25 && dem < 0.9 && !cierra, ej > 0.82, estado.meta, calma, c.t);
    estado.mensajes = this.c.sueltos; estado.junto = this.c.k > 0.9 && this.c.caidas > 0;
    this.regalo.grupo.visible = cierra;
    if (estado.cola.length && dem > 0.6) { const q = estado.cola.shift()!, zp = z.grupo.position; g.lanzar(claveDe(q.id, q.color), A.set(zp.x - (movil ? 1.6 : 3.4), 0.2, 0.4)); }
    if (dem > 0.5) g.limitar(estado.unidades);
    // En el paso a paso lo que se había metido jugando ya no está: ahora se sigue un solo pedido.
    if (llega > 0.3 && dem < 0.4 && this.cuenta) { g.vaciar(); this.cuenta = 0; estado.alLlevar?.('' as IdProducto); }
    const verGondola = ej < 0.5 && !cierra && !(d > CORTES[3] + 0.12);
    this.medio = movil ? 6.4 : Math.min(11, 7.4 + (m.vw / m.vh) * 1.6);
    g.actualizar(dt, enEntrada ? this.x : b + mezclar(0, BOLSA, cam), this.medio, calma, c.t, verGondola, P.entra > 0.5 ? '0,1' : '');
    if (cierra) for (let i = 0; i < SALTAN.length; i++) {
      const [id, sx, sz, gy, e] = SALTAN[i], u = sujetar(this.sorpresa * 1.5 - i * 0.07), k = 1 - (1 - u) ** 2, x = b + DESPEDIDA + (movil ? sx * 0.62 : sx), zz = movil ? sz * 0.8 + 0.9 : sz;
      const suelo = g.tecla(Math.round(x / PASO), Math.round(zz / PASO), 0);
      g.suelto(id, mezclar(b + DESPEDIDA, x, k), mezclar(0.4, suelo, u) + Math.sin(u * PI) * (2.6 + (i % 3) * 0.5) + (estado.boton && !calma ? Math.abs(Math.sin(c.t * 6 + i)) * 0.22 : 0), mezclar(-0.1, zz, k), (1 - u) * 5, gy + (1 - u) * 4, 0, e * (movil ? 0.86 : 1) * suave(0, 0.2, u));
    }
    g.cerrar();

    /* ---- Etiqueta que cuenta: cuelga del asa y se mece con la velocidad */
    const lleva = dem > 0.5 ? estado.unidades : this.cuenta, L = this.marca.mesh;
    L.visible = lleva > 0 && z.forma === 'comercio' && !z.enCambio && !cierra;
    if (L.visible) {
      this.contar(lleva);
      this.vPendulo += (-this.pendulo * 60 - this.vel * 0.35 + muerde * 10) * dt; this.vPendulo *= Math.exp(-3.4 * dt); this.pendulo = sujetar(this.pendulo + this.vPendulo * dt, -0.7, 0.7);
      z.grupo.updateMatrixWorld(); const s = 0.92 + Math.sin(this.brinco * PI) * 0.26;
      L.matrix.copy(z.grupo.matrixWorld).multiply(MT.compose(A.set(0.53, -0.25, 0.53), QT.setFromEuler(ET.set(0, 0, -0.1 + (calma ? 0 : this.pendulo))), B.set(s, s, s))).multiply(MT.makeTranslation(0, -0.24, 0)); L.matrix.premultiply(MT.copy(this.grupo.matrixWorld).invert());
    }

    /* ---- Luz: siempre lavanda */
    m.ambiente(0.72, cierra ? 8 : 3.2);

    /* ---- Cámara: camina de costado, baja y cerca */
    const cx = this.x, paso = calma ? 0 : Math.sin(c.t * 2.2) * 0.02 * Math.min(1, Math.abs(this.vel)), frente = movil ? 15 : 12;
    m.corrida = cierra ? Math.min(0, C.y) : dem > 0.5 ? Math.max(0, D.y) : 0;
    if (cierra) {
      const X = b + DESPEDIDA;
      m.camara({ pos: [X + (movil ? 0.4 : 1.5), movil ? 5.4 : 4.3, movil ? 15 : 11.4], mira: [X, 1.5, 0], hueco: 'cierre', volumen: [X - (movil ? 2.15 : 2.5), X + (movil ? 2.15 : 2.7), 0, movil ? 3.6 : 3.75, -1, movil ? 3.1 : 2.2], como: { max: 1.7, ax: 0.5, ay: 0.62 }, niebla: [15 + (movil ? 4 : 0), 30 + (movil ? 4 : 0)], paralaje: [0.7, 0.3] });
      m.anclar(X, -2.6); return;
    }
    const T: TomaE[] = [];
    const ancho = movil ? 2.32 : 4.6, vol = (x0: number, x1: number, y1: number, z0 = -1, z1 = 0.9): Volumen => [b + x0, b + x1, 0, y1, z0, z1];
    T.push({ pos: [cx - (movil ? 0 : 0.5), (movil ? 3.5 : 2.7) + paso, movil ? 16.5 : 12.6], mira: [cx, movil ? 2.2 : 2.0, -2], hueco: 'entrada', volumen: [cx - ancho, cx + ancho, -0.46, movil ? 4.2 : 3.42, -3.6, 0.98], como: { max: 1.6, ax: 0.5, ay: 1 }, niebla: movil ? [19, 25] : [15, 20.5], paralaje: [0.9, 0.35] });
    // 1. Las zapatillas en su peldaño
    T.push({ k: llega, pos: [b + 0.7, 3.15, movil ? 8.4 : 5.4], mira: [b + 0.55, 1.9, -2.4], hueco: 'pasos', volumen: [b - 0.7, b + 1.9, 0.9, 3.1, -3.4, -1.2], como: { max: 1.3, ax: 0.5, ay: 0.5 }, niebla: [9 + (movil ? 3 : 0), 19 + (movil ? 3 : 0)], paralaje: [0.6, 0.3] });
    // 2. Bajan caminando hasta la bolsa
    const c2 = suave(0.25, 0.8, cam); T.push({ k: c2, pos: [b + 3.3, 2.1, movil ? 12 : 8], mira: [b + 3.3, 1.25, -0.6], hueco: 'pasos', volumen: vol(movil ? 2.3 : 1.5, 5.9, 3.0), como: { max: 1.3, ax: 0.5, ay: 0.6 }, niebla: [11 + (movil ? 4 : 0), 22 + (movil ? 4 : 0)], paralaje: [0.6, 0.3] });
    // 3. Desde arriba se ve cómo se acomodan y cómo se cierran las tapas
    const c3 = entraSale(suave(CORTES[2] - 0.02, CORTES[2] + 0.06, d)); T.push({ k: c3, pos: [b + BOLSA + 0.35, movil ? 9.6 : 7.7, movil ? 4.2 : 3.3], mira: [b + BOLSA, 0.7, 0.05], hueco: 'pasos', volumen: vol(2.95, 6.45, 1.9, -1.2, 1.1), como: { max: 1.25, ax: 0.5, ay: 0.55 }, niebla: [12 + (movil ? 3 : 0), 22 + (movil ? 3 : 0)], paralaje: [0.5, 0.3] });
    // 4. De costado, a la altura de la caja: cinta, etiqueta y calle
    const X4 = b + this.cajaX, c4 = entraSale(suave(CORTES[2] + 0.12, CORTES[2] + 0.19, d)); T.push({ k: c4, pos: [X4 + mezclar(1.6, 0.2, anda), 1.75, movil ? 11.5 : 7.4], mira: [X4 + 0.5, 1.15, -0.6], hueco: 'pasos', volumen: [X4 - 1.5, X4 + 1.9, 0, 2.4, -0.9, 0.9], como: { max: 1.25, ax: 0.42, ay: 0.72 }, niebla: [12 + (movil ? 4 : 0), 25 + (movil ? 4 : 0)], paralaje: [0.7, 0.3] });
    // 5. La puerta
    const c5 = entraSale(suave(CORTES[4] - 0.075, CORTES[4] + 0.02, d)); T.push({ k: c5, pos: [b + 23.6, 2.3, movil ? 14.5 : 9.6], mira: [b + 24.6, 1.7, -0.8], hueco: 'pasos', volumen: vol(movil ? 21.6 : 21.4, movil ? 26.4 : 28.4, 3.9, -1.4), como: { max: 1.3, ax: 0.5, ay: 0.7 }, niebla: [14 + (movil ? 5 : 0), 27 + (movil ? 5 : 0)], paralaje: [0.7, 0.3] });
    // Ejemplo y demo
    // La toma se acerca a la caja cuando los diez mensajes ya son un solo pedido.
    const kt = entraSale(suave(0.5, 1, this.c.k)), X5 = b + TIENDA;
    T.push({ k: ej, pos: [X5 + mezclar(0.7, movil ? -0.3 : 0.2, kt), movil ? 3.6 : 3.0, movil ? 17 : 12.8], mira: [X5, 2.4, 0], hueco: 'ejemplo', volumen: [X5 - mezclar(movil ? 2.95 : 3.1, 3.25, kt), X5 + mezclar(movil ? 2.95 : 3.1, 2.6, kt), 0, mezclar(5.9, 4.5, kt), -1, mezclar(0.9, 2.2, kt)], como: { max: 1.5, ax: 0.5, ay: movil ? 0.6 : 0.8 }, niebla: [16 + (movil ? 4 : 0), 30 + (movil ? 4 : 0)], paralaje: [1.1, 0.45] });
    T.push({ k: dem, pos: [b + MOSTRADOR + 0.4, 3, movil ? 13 : 10], mira: [b + MOSTRADOR, 1.2, -1], hueco: 'demo', volumen: m.volumenDe('comercio', b + MOSTRADOR, 0, 1.5), como: { max: 1.3, ax: 0.5, ay: 1 }, niebla: [13 + (movil ? 4 : 0), 25 + (movil ? 4 : 0)] });
    m.camara(...T);
    const zA = mezclar((1 - frente) * PASO, movil ? -0.7 : -3.3, piso);
    m.anclar(dem > 0.5 ? b + MOSTRADOR : ej > 0.4 ? b + TIENDA : c4 > 0.5 ? X4 + 1.2 : llega > 0.4 ? b + mezclar(1.4, 3.6, c2) : cx, dem > 0.4 ? 1.6 : ej > 0.4 ? (movil ? -0.4 : -2.6) : zA);
  }
}
const A = new THREE.Vector3(), B = new THREE.Vector3(), MT = new THREE.Matrix4(), QT = new THREE.Quaternion(), ET = new THREE.Euler();
