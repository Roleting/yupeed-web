import type { Rubro } from '../contenido/rubros';
import { correr, mensajeDe, ORDEN, PASOS, type Caso, type Evento, type Paso, type Quien } from './flujo';

const $ = <T extends HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)!;
const el = (t: string, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', FLECHAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', EQUIS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const NOMBRES: Record<Quien, string> = { cliente: 'Cliente', zip: 'Zip', equipo: 'Tu equipo' };

export interface Avisos { modulo?: (e: HTMLElement | null) => void; fin?: (estado: 'bien' | 'casi' | 'mal') => void }

export class Demo {
  private flujo: Paso[] = ['leer', 'responder'];
  private caso: Caso = 'normal';
  private rubro: Rubro;
  private turno = 0;
  corriendo = false;
  rapido = false;
  private raiz = $('#demo');
  constructor(r: Rubro, private avisos: Avisos = {}) {
    this.rubro = r;
    $('[data-correr]', this.raiz).addEventListener('click', () => this.correr());
    $('[data-reiniciar]', this.raiz).addEventListener('click', () => { this.flujo = ['leer', 'responder']; this.caso = 'normal'; this.limpiar(); this.todo(); $('[data-reto]').textContent = RETO; });
    this.todo();
  }
  ponerRubro(r: Rubro) { this.rubro = r; this.limpiar(); this.todo(); }

  /** Lo que la persona dejó armado, para adjuntarlo a su consulta. */
  get resumen() { return `Flujo que probé en la demo (${this.rubro.nombre.toLowerCase()}): ${this.flujo.map((p) => PASOS[p]).join(', ') || 'sin pasos'}.`; }
  private todo() { this.casos(); this.pintar(); this.chatInicial(); }

  private casos() {
    const c = $('[data-casos]', this.raiz);
    c.replaceChildren(...(['normal', 'incompleto', 'raro'] as Caso[]).map((k) => {
      const l = el('label', 'opcion'), i = document.createElement('input');
      i.type = 'radio'; i.name = 'caso'; i.value = k; i.checked = k === this.caso;
      i.addEventListener('change', () => { this.caso = k; this.limpiar(); this.chatInicial(); });
      l.append(i, el('span', '', mensajeDe(this.rubro, k)));
      return l;
    }));
  }

  private pintar(nuevo?: Paso, foco?: string) {
    const ol = $('[data-flujo]', this.raiz);
    const fijo = el('li', 'modulo modulo--fijo'), kf = el('div', 'modulo__tecla', 'Llega un mensaje');
    fijo.dataset.modulo = 'entrada'; fijo.append(kf);
    ol.replaceChildren(fijo, ...this.flujo.map((p, i) => {
      const li = el('li', 'modulo' + (p === nuevo ? ' entra' : '')), k = el('div', 'modulo__tecla');
      li.dataset.modulo = p;
      const b = el('div', 'modulo__ordena');
      const boton = (h: string, t: string, dis: boolean, f: () => void, q = '') => {
        const x = document.createElement('button'); x.type = 'button'; x.innerHTML = h; x.setAttribute('aria-label', t); x.disabled = dis; if (q) x.dataset.quita = '';
        x.addEventListener('click', f); x.dataset.clave = t; return x;
      };
      const mueve = (d: number) => {
        const f = this.flujo; [f[i], f[i + d]] = [f[i + d], f[i]]; this.limpiar();
        // Si llegó a un extremo, el foco pasa a la otra flecha: nunca se pierde.
        const j = i + d, borde = d < 0 ? j === 0 : j === f.length - 1;
        this.pintar(undefined, `Mover ${PASOS[p]} ${(d < 0) !== borde ? 'antes' : 'después'}`);
      };
      b.append(boton(FLECHA, `Mover ${PASOS[p]} antes`, i === 0, () => mueve(-1)), boton(FLECHAD, `Mover ${PASOS[p]} después`, i === this.flujo.length - 1, () => mueve(1)), boton(EQUIS, `Quitar ${PASOS[p]}`, false, () => { this.flujo.splice(i, 1); this.limpiar(); this.pintar(); $<HTMLElement>('[data-bandeja] button', this.raiz)?.focus({ preventScroll: true }); }, 'x'));
      k.append(b, el('span', '', PASOS[p]));
      li.append(k);
      return li;
    }));
    const ban = $('[data-bandeja]', this.raiz), libres = ORDEN.filter((p) => !this.flujo.includes(p));
    ban.replaceChildren(...libres.map((p) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ficha-paso'; b.textContent = PASOS[p]; b.dataset.agrega = p;
      b.addEventListener('click', () => {
        // Entra en su lugar natural; después se puede mover.
        const pos = this.flujo.findIndex((q) => ORDEN.indexOf(q) > ORDEN.indexOf(p));
        this.flujo.splice(pos < 0 ? this.flujo.length : pos, 0, p);
        this.limpiar(); this.pintar(p);
        $<HTMLElement>(this.flujo.length < ORDEN.length ? '[data-bandeja] button' : '[data-correr]', this.raiz)?.focus({ preventScroll: true });
      });
      return b;
    }));
    if (!libres.length) ban.append(el('p', 'bandeja__vacia', 'Ya usaste todos los pasos.'));
    const c = $('[data-correr]', this.raiz); if (this.flujo.length) c.removeAttribute('aria-disabled'); else c.setAttribute('aria-disabled', 'true');
    if (foco) { const f = [...ol.querySelectorAll<HTMLButtonElement>('button')].find((x) => x.dataset.clave === foco && !x.disabled); f?.focus({ preventScroll: true }); }
  }

  private limpiar() {
    this.turno++;
    this.corriendo = false;
    this.avisos.modulo?.(null);
    this.raiz.classList.remove('corriendo');
    this.raiz.querySelectorAll('.modulo').forEach((m) => m.classList.remove('corre', 'hecho', 'mal'));
    // Tras una prueba, el globo deja de repetir el resultado anterior.
    if (!$('[data-resultado]', this.raiz).hidden) $('[data-reto]').textContent = 'Cambio hecho. Ponlo a prueba otra vez.';
    $('[data-resultado]', this.raiz).hidden = true;
    $('[data-mini]', this.raiz).hidden = true;
    $('[data-equipo]', this.raiz).replaceChildren(el('p', 'equipo__nada', 'Nada todavía.'));
    $('[data-correr]', this.raiz).textContent = 'Ponerlo a prueba';
    $('[data-estado-chat]', this.raiz).textContent = 'en línea';
    this.chatInicial();
  }
  private chatInicial() { $('[data-chat]', this.raiz).replaceChildren(this.burbuja('cliente', mensajeDe(this.rubro, this.caso))); }
  private burbuja(q: 'cliente' | 'zip' | 'nota', t: string) { return el('p', `burbuja burbuja--${q}`, t); }

  async correr() {
    if (!this.flujo.length) return;
    this.limpiar();
    const yo = this.turno, vigente = () => yo === this.turno;
    this.corriendo = true;
    this.raiz.classList.add('corriendo');
    const r = correr(this.flujo, this.caso, this.rubro);
    const chat = $('[data-chat]', this.raiz), equipo = $('[data-equipo]', this.raiz), boton = $('[data-correr]', this.raiz);
    boton.textContent = 'Corriendo';
    $('[data-reto]').textContent = 'A ver qué pasa.';
    const pausa = (ms: number) => new Promise<void>((ok) => setTimeout(ok, this.rapido ? 30 : ms));
    chat.replaceChildren();
    const baja = () => chat.scrollTo({ top: chat.scrollHeight, behavior: this.rapido ? 'auto' : 'smooth' });
    let activo: HTMLElement | null = null;
    // En el teléfono los pasos quedan arriba, fuera de vista: una tira resume el avance junto al chat.
    const mini = $('[data-mini]', this.raiz), nombres = ['Llega un mensaje', ...this.flujo.map((p) => PASOS[p])], orden = ['entrada', ...this.flujo];
    mini.replaceChildren(el('span'), ...nombres.map(() => el('i')));
    mini.hidden = false;
    const salida = $('.banco__salida', this.raiz).getBoundingClientRect();
    if (salida.top > innerHeight * 0.35 && matchMedia('(max-width: 700px)').matches) scrollTo({ top: scrollY + salida.top - 78, behavior: this.rapido ? 'auto' : 'smooth' });
    const enciende = (p: string) => {
      const m = $(`[data-modulo="${p}"]`, this.raiz);
      if (m === activo) return;
      if (activo) { activo.classList.remove('corre'); if (!activo.classList.contains('mal')) activo.classList.add('hecho'); }
      activo = m; m?.classList.add('corre');
      const k = orden.indexOf(p as Paso); mini.firstElementChild!.textContent = nombres[k]; [...mini.querySelectorAll('i')].forEach((x, i) => { x.className = i < k ? 'hecho' : i === k ? 'corre' : ''; }); this.avisos.modulo?.(m ? $('.modulo__tecla', m) : null);
    };
    for (const e of r.eventos) {
      enciende(e.paso);
      await pausa(e.paso === 'entrada' ? 450 : 620);
      if (!vigente()) return;
      if (e.nota) { chat.append(this.burbuja('nota', e.nota)); baja(); if (e.chat) await pausa(520); if (!vigente()) return; }
      if (e.chat) {
        if (e.quien === 'zip') {
          const w = this.burbuja('zip', ''); w.innerHTML = '<span class="escribiendo" aria-hidden="true"><i></i><i></i><i></i></span>'; chat.append(w); baja();
          $('[data-estado-chat]', this.raiz).textContent = 'escribiendo';
          await pausa(780); if (!vigente()) return;
          w.textContent = e.chat; $('[data-estado-chat]', this.raiz).textContent = 'en línea';
        } else chat.append(this.burbuja('cliente', e.chat));
        baja();
      }
      if (e.equipo) {
        $('.equipo__nada', equipo)?.remove();
        const n = el('div', 'nota-equipo'); n.append(el('b', '', e.equipo[0]), el('span', '', e.equipo[1])); equipo.append(n);
      }
      if (e.mal) (activo as HTMLElement | null)?.classList.add('mal');
      await pausa(560);
      if (!vigente()) return;
    }
    (activo as HTMLElement | null)?.classList.remove('corre'); if (activo && !(activo as HTMLElement).classList.contains('mal')) (activo as HTMLElement).classList.add('hecho');
    this.avisos.modulo?.(null);
    this.corriendo = false;
    this.raiz.classList.remove('corriendo');
    [...mini.querySelectorAll('i')].forEach((x) => { x.className = 'hecho'; });
    boton.textContent = 'Probar otra vez';
    $('[data-res-titulo]', this.raiz).textContent = r.titulo;
    $('[data-res-texto]', this.raiz).textContent = r.texto;
    $('[data-reto]', this.raiz).textContent = r.estado === 'bien' ? 'Funciona. Prueba con los otros mensajes: uno llega incompleto y otro es raro.' : r.texto;
    this.carriles(r.eventos);
    $('[data-resultado]', this.raiz).hidden = false;
    this.avisos.fin?.(r.estado);
  }

  /** Gráfico propio de la prueba: quién hizo cada paso, en orden. */
  private carriles(ev: Evento[]) {
    const f = $('[data-carriles]', this.raiz), lee = el('p', 'carriles__lee');
    const n = { zip: ev.filter((e) => e.quien === 'zip').length, equipo: ev.filter((e) => e.quien === 'equipo').length };
    const base = `Zip hizo ${n.zip} ${n.zip === 1 ? 'paso' : 'pasos'}. Tu equipo intervino ${n.equipo === 0 ? 'cero veces' : n.equipo === 1 ? 'una vez' : `${n.equipo} veces`}.`;
    lee.textContent = base;
    f.replaceChildren(...(['cliente', 'zip', 'equipo'] as Quien[]).map((q) => {
      const fila = el('div', 'carriles__fila'), pista = el('div', 'carriles__pista');
      ev.forEach((e, i) => {
        if (e.quien !== q) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'carriles__marca'; b.dataset.quien = q; b.textContent = String(i + 1);
        b.style.left = `${ev.length > 1 ? 4 + (i / (ev.length - 1)) * 92 : 50}%`;
        const t = `${i + 1}. ${NOMBRES[q]}: ${e.que.charAt(0).toLowerCase()}${e.que.slice(1)}${e.que.endsWith('.') ? '' : '.'}`;
        b.setAttribute('aria-label', t);
        const ve = () => (lee.textContent = t), va = () => (lee.textContent = base);
        b.addEventListener('pointerenter', ve); b.addEventListener('focus', ve); b.addEventListener('click', ve); b.addEventListener('pointerleave', va); b.addEventListener('blur', va);
        pista.append(b);
      });
      fila.append(el('span', '', NOMBRES[q]), pista);
      return fila;
    }), lee);
  }
}
const RETO = 'Así como está, el cliente se queda esperando. ¿Qué paso le falta?';
