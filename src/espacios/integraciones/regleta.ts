import { todos } from '../../app/dom';

const SVG = 'http://www.w3.org/2000/svg';
const trazo = (clase: string, en: Element) => { const p = document.createElementNS(SVG, 'path'); p.setAttribute('class', clase); en.append(p); return p; };
export interface Hilo { de: string; a: string; activo?: boolean; tono?: number }
type Lado = 'izq' | 'der';
interface Op {
  calma(): boolean;
  /** Alguien llevó un cable de un puerto a otro. La página decide y vuelve a llamar a `poner`. */
  une(de: string, a: string, teclado: boolean): void;
  /** Tomó una punta (o la soltó, con null). Devuelve un motivo si ese puerto no se puede tomar. */
  toma(lado: Lado | null, id: string): string | null | void;
  /** Tocó un cable puesto. */
  elige?(de: string, a: string): void;
}
interface Punta { lado: Lado; id: string; boton: HTMLElement }

/**
 * Dos lados y cables entre ellos. Sirve igual para herramientas y para campos: se arrastra de un puerto a otro,
 * se tocan los dos, o con teclado se toma una punta (Intro) y se elige la otra. Escape la suelta.
 * Los botones llevan data-izq o data-der con su nombre y dentro un data-puerto.
 */
export class Regleta {
  private svg = document.createElementNS(SVG, 'svg');
  private red = document.createElementNS(SVG, 'g');
  private libre: SVGPathElement; private libreB: SVGPathElement;
  private hilos: Hilo[] = [];
  private nacen = new Map<string, number>();
  private mano: Punta | null = null;
  private tira: { id: number; x: number; y: number; punta: Punta; movio: boolean } | null = null;
  private noClic = false;
  private viva = false;

  constructor(private raiz: HTMLElement, private op: Op) {
    this.svg.setAttribute('class', 'int-cables'); this.svg.setAttribute('aria-hidden', 'true');
    this.svg.append(this.red); this.libreB = trazo('int-c-borde', this.svg); this.libre = trazo('int-c-hilo int-c-libre', this.svg); this.verLibre(false);
    raiz.append(this.svg);
    raiz.addEventListener('pointerdown', (e) => {
      const p = this.punta(e.target as HTMLElement); this.noClic = false;
      if (!p || e.button) return;
      this.tira = { id: e.pointerId, x: e.clientX, y: e.clientY, punta: p, movio: false };
    });
    addEventListener('pointermove', (e) => {
      const t = this.tira;
      if (t && e.pointerId === t.id) {
        if (!t.movio) { if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 7) return; t.movio = true; if (!this.tomar(t.punta)) { this.tira = null; this.noClic = true; return; } try { t.punta.boton.setPointerCapture(e.pointerId); } catch { /* ya se soltó */ } }
        this.elastico(e.clientX, e.clientY); return;
      }
      if (this.mano && !t && e.pointerType === 'mouse') this.elastico(e.clientX, e.clientY);
    }, { passive: true });
    const fin = (e: PointerEvent, vale: boolean) => {
      const t = this.tira; if (!t || e.pointerId !== t.id) return; this.tira = null;
      if (!t.movio) return;
      this.noClic = true;
      const o = vale ? this.cerca(e.clientX, e.clientY, t.punta.lado === 'izq' ? 'der' : 'izq') : null;
      if (o) this.cerrar(o, false); else this.soltar();
    };
    addEventListener('pointerup', (e) => fin(e, true)); addEventListener('pointercancel', (e) => fin(e, false));
    raiz.addEventListener('click', (e) => {
      if (this.noClic) { this.noClic = false; return; }
      const p = this.punta(e.target as HTMLElement), teclado = (e as MouseEvent).detail === 0;
      if (!p) { if (this.mano && !(e.target as HTMLElement).closest('button')) this.soltar(); return; }
      if (this.mano && this.mano.lado !== p.lado) return this.cerrar(p, teclado);
      if (this.mano && this.mano.id === p.id) return this.soltar();
      if (this.tomar(p) && teclado) this.primero(p.lado === 'izq' ? 'der' : 'izq')?.focus({ preventScroll: true });
    });
    raiz.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.mano) { const b = this.mano.boton; this.soltar(); b.focus({ preventScroll: true }); e.stopPropagation(); } });
    if ('ResizeObserver' in window) new ResizeObserver(() => this.dibujar()).observe(raiz);
  }
  private punta(t: HTMLElement): Punta | null {
    const b = t.closest<HTMLElement>('[data-izq],[data-der]'); if (!b || !this.raiz.contains(b)) return null;
    const lado: Lado = b.dataset.izq !== undefined ? 'izq' : 'der'; return { lado, id: b.dataset[lado]!, boton: b };
  }
  private primero(l: Lado) { return this.raiz.querySelector<HTMLElement>(`[data-${l}]:not([aria-disabled="true"])`); }
  /** Puerto bajo el dedo, o el más cercano a menos de 70 px. */
  private cerca(x: number, y: number, l: Lado): Punta | null {
    const z = document.elementFromPoint(x, y)?.closest<HTMLElement>(`[data-zona-${l}],[data-${l}]`), b = z && this.raiz.contains(z) ? (z.matches(`[data-${l}]`) ? z : z.querySelector<HTMLElement>(`[data-${l}]`)) : null;
    if (b) return { lado: l, id: b.dataset[l]!, boton: b };
    let m: HTMLElement | null = null, d0 = 70;
    for (const k of todos(`[data-${l}]`, this.raiz)) { const [a, c] = this.centro(k, true), d = Math.hypot(a - x, c - y); if (d < d0) { d0 = d; m = k; } }
    return m ? { lado: l, id: m.dataset[l]!, boton: m } : null;
  }
  private tomar(p: Punta) {
    const no = this.op.toma(p.lado, p.id);
    if (no) { p.boton.classList.remove('int-tiembla'); void p.boton.offsetWidth; p.boton.classList.add('int-tiembla'); this.quitarMano(); return false; }
    this.quitarMano(); this.mano = p; p.boton.setAttribute('aria-pressed', 'true'); this.raiz.dataset.mano = p.lado;
    const [x, y] = this.centro(p.boton); this.verLibre(true); this.curva(x, y, x + (p.lado === 'izq' ? 34 : -34), y + 16, true);
    return true;
  }
  private quitarMano() { this.mano?.boton.setAttribute('aria-pressed', 'false'); this.mano = null; delete this.raiz.dataset.mano; this.verLibre(false); }
  soltar(avisa = true) { if (!this.mano) return; const id = this.mano.id; this.quitarMano(); if (avisa) this.op.toma(null, id); }
  private cerrar(o: Punta, teclado: boolean) { const m = this.mano; if (!m) return; this.quitarMano(); const [de, a] = m.lado === 'izq' ? [m, o] : [o, m]; this.op.une(de.id, a.id, teclado); }
  private verLibre(v: boolean) { for (const p of [this.libre, this.libreB]) p.style.display = v ? '' : 'none'; }
  private centro(b: HTMLElement, pantalla = false): [number, number] {
    const p = (b.querySelector('[data-puerto]') ?? b).getBoundingClientRect(), r = this.raiz.getBoundingClientRect();
    return pantalla ? [p.left + p.width / 2, p.top + p.height / 2] : [p.left + p.width / 2 - r.left, p.top + p.height / 2 - r.top];
  }
  private forma(x1: number, y1: number, x2: number, y2: number, cae = 0) {
    const d = Math.abs(x2 - x1), k = Math.max(20, d * 0.46), s = Math.min(34, 6 + d * 0.1) + cae, g = x2 >= x1 ? 1 : -1;
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}C${(x1 + k * g).toFixed(1)} ${(y1 + s).toFixed(1)} ${(x2 - k * g).toFixed(1)} ${(y2 + s).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  private curva(x1: number, y1: number, x2: number, y2: number, corta = false) { const d = this.forma(x1, y1, x2, y2, corta ? 0 : 12); this.libre.setAttribute('d', d); this.libreB.setAttribute('d', d); }
  private elastico(px: number, py: number) { if (!this.mano) return; const [x, y] = this.centro(this.mano.boton), r = this.raiz.getBoundingClientRect(); this.curva(x, y, px - r.left, py - r.top); }

  /** Deja puestos estos cables. Los nuevos entran balanceándose; los que faltan se caen. */
  poner(h: Hilo[]) {
    const antes = new Set(this.hilos.map((x) => `${x.de}>${x.a}`)), ya = performance.now();
    const quedan = new Set(h.map((x) => `${x.de}>${x.a}`));
    if (!this.op.calma()) { for (const g of todos<SVGGElement>('g[data-hilo]', this.red)) if (!quedan.has(g.dataset.hilo!)) { const c = g.cloneNode(true) as SVGGElement; delete c.dataset.hilo; c.classList.add('int-se-cae'); this.svg.append(c); setTimeout(() => c.remove(), 460); } h.forEach((x) => { const k = `${x.de}>${x.a}`; if (antes.size && !antes.has(k)) this.nacen.set(k, ya); }); }
    this.hilos = h; this.dibujar();
    if (this.nacen.size && !this.viva) { this.viva = true; const paso = () => { const t = performance.now(); this.nacen.forEach((v, k) => t - v > 900 && this.nacen.delete(k)); this.dibujar(); if (this.nacen.size) requestAnimationFrame(paso); else this.viva = false; }; requestAnimationFrame(paso); }
  }
  private boton(l: Lado, id: string) { return this.raiz.querySelector<HTMLElement>(`[data-${l}="${id}"]`); }
  dibujar() {
    const r = this.raiz.getBoundingClientRect(); if (!r.width) return;
    this.svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); this.svg.setAttribute('width', String(r.width)); this.svg.setAttribute('height', String(r.height));
    const t = performance.now();
    this.red.replaceChildren(...this.hilos.map((h) => {
      const g = document.createElementNS(SVG, 'g'), k = `${h.de}>${h.a}`, A = this.boton('izq', h.de), B = this.boton('der', h.a);
      g.dataset.hilo = k; g.setAttribute('class', `int-hilo int-hilo--${h.tono ?? 0}${h.activo ? ' activo' : ''}`);
      if (!A || !B) return g;
      const [x1, y1] = this.centro(A), [x2, y2] = this.centro(B), n = this.nacen.get(k), s = n === undefined ? 0 : (t - n) / 900, d = this.forma(x1, y1, x2, y2, n === undefined ? 0 : Math.cos(s * 15) * 42 * (1 - s) ** 2);
      trazo('int-c-borde', g).setAttribute('d', d); trazo('int-c-hilo', g).setAttribute('d', d);
      if (this.op.elige) { const q = trazo('int-c-toque', g); q.setAttribute('d', d); q.addEventListener('click', (e) => { e.stopPropagation(); this.op.elige!(h.de, h.a); }); }
      for (const [x, y] of [[x1, y1], [x2, y2]]) { const c = document.createElementNS(SVG, 'circle'); c.setAttribute('class', 'int-c-clavija'); c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', '7.5'); g.append(c); }
      return g;
    }));
  }
  /** Una luz recorre el cable. */
  correr(de: string, a: string, ms: number, clase = '') {
    if (this.op.calma()) return;
    const h = this.red.querySelector(`[data-hilo="${de}>${a}"] .int-c-hilo`); if (!h) return;
    const p = trazo(`int-c-pulso ${clase}`, this.svg); p.setAttribute('d', h.getAttribute('d')!); p.setAttribute('pathLength', '1');
    p.animate([{ strokeDashoffset: '.3' }, { strokeDashoffset: '-1' }], { duration: ms, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' }).finished.then(() => p.remove(), () => p.remove());
  }
}
