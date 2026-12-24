import { uno } from '../../app/dom';
import { concluir, docDe, DOCS, lineasDe, nombrar, porque, type Accion, type Negocio, type Pieza } from './logica';

const COL = Object.fromEntries(DOCS.map((d, i) => [d.id, i])) as Record<string, number>;
const HOJA = '<svg viewBox="0 0 44 48"><path class="cuerpo" d="M7 1.5h20.5L42.5 16v25.5a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5v-35a5 5 0 0 1 5-5z"/><path class="pliegue" d="M27.5 1.5V12a4 4 0 0 0 4 4h11"/></svg>';
const GENTE = '<svg viewBox="0 0 44 48"><path class="cuerpo" d="M16.5 1.5h11a5.5 5.5 0 0 1 5.5 5.5v6.5a5.5 5.5 0 0 1-3.4 5.1C38 20.4 42.5 25 42.5 33v13.500h-41V33c0-8 4.500-12.600 12.900-14.400A5.500 5.500 0 0 1 11 13.500V7a5.500 5.500 0 0 1 5.500-5.500z"/></svg>';

/**
 * «Qué respondió sola y qué pasó a una persona»: cada documento es una balsa que carga las preguntas que contestó.
 * Las que nadie sabe van al muelle, que es firme y tiene a una persona. La forma de cada pieza lo dice sin color.
 */
export class Grafico {
  private elegida = 0;
  private lista: Pieza[] = [];
  private nodos = new Map<string, HTMLElement>();
  private n!: Negocio;
  constructor(private raiz: HTMLElement, private al: { accion(a: Accion, texto?: string): void }) {
    const q = <T extends HTMLElement>(s: string) => uno<T>(s, raiz);
    q('[data-antes]').addEventListener('click', () => this.ir(this.elegida - 1));
    q('[data-despues]').addEventListener('click', () => this.ir(this.elegida + 1));
    q('[data-piezas]').addEventListener('click', (e) => { const x = (e.target as HTMLElement).closest<HTMLElement>('[data-pieza]'); if (x) this.ir(this.lista.findIndex((p) => p.id === x.dataset.pieza)); });
    q('[data-lector]').addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); this.ir(this.elegida + d); } });
    if ('ResizeObserver' in window) new ResizeObserver(() => this.fase()).observe(q('.ia-mar'));
    if ('IntersectionObserver' in window) new IntersectionObserver((v) => v.forEach((x) => x.isIntersecting && q('.ia-mar').classList.add('cayo')), { threshold: 0.3 }).observe(q('.ia-mar'));
    else q('.ia-mar').classList.add('cayo');
  }
  /** Las balsas se mecen con las teclas que tienen debajo. */
  private fase() {
    const mar = uno<HTMLElement>('.ia-mar', this.raiz), w = mar.clientWidth, fila = uno<HTMLElement>('.ia-mar__fila', this.raiz), x0 = fila.offsetLeft, a = fila.clientWidth / 6, k = parseFloat(getComputedStyle(mar).getPropertyValue('--tecla')) || 30;
    if (w) for (let c = 0; c < 6; c++) mar.style.setProperty(`--f${c}`, `${(-(x0 + a * (c + 0.5)) / k) * 0.17}s`);
  }
  private ir(i: number) {
    if (!this.lista.length) return;
    this.elegida = (i + this.lista.length) % this.lista.length;
    this.leer();
  }
  private leer() {
    const p = this.lista[this.elegida], q = (s: string) => uno(s, this.raiz);
    this.nodos.forEach((e, id) => e.classList.toggle('elegida', id === p?.id));
    q('[data-l-n]').textContent = `Pregunta ${this.elegida + 1} de ${this.lista.length}`;
    q('[data-l-q]').textContent = `«${p.pregunta}»`;
    const varias = this.lista.filter((x) => x.mensaje === p.mensaje).length > 1 ? `Sobre ${nombrar(p)}. ` : '';
    if (p.responde) {
      const d = docDe(p.doc!), n = p.lineas.map((l) => lineasDe(d, this.n).findIndex((x) => x.id === l) + 1);
      q('[data-l-r]').textContent = `${varias}La contestó «${d.nombre}», ${lineas(n)}: ${p.texto}`;
    } else q('[data-l-r]').textContent = `${varias}Pasó a una persona. ${porque(p)}`;
  }
  pintar(ps: Pieza[], n: Negocio, muestra: boolean) {
    const q = (s: string) => uno(s, this.raiz), antes = this.lista[this.elegida]?.id;
    this.lista = ps; this.n = n;
    this.elegida = Math.max(0, ps.findIndex((p) => p.id === antes));
    q('[data-es-muestra]').hidden = !muestra;
    const bien = ps.filter((p) => p.responde).length, k = ps.length, c = concluir(ps, n);
    q('[data-g-n]').textContent = `${bien} de ${k}`;
    q('[data-g-t]').textContent = `${bien === 1 ? 'pregunta salió' : 'preguntas salieron'} de los documentos`;
    q('[data-g-conclusion]').textContent = c.texto;
    this.boton(c.accion);
    for (const d of DOCS) q(`[data-balsa="${d.id}"]`).classList.toggle('hundida', !n.prendido[d.id]);
    // Cada pieza conserva su nodo: si un documento se apaga o se escribe, viaja a su nuevo lugar.
    const caja = q('[data-piezas]'), pila = [0, 0, 0, 0, 0, 0], vivos = new Set<string>();
    ps.forEach((p, i) => {
      const col = p.responde ? COL[p.doc!] : 5;
      let e = this.nodos.get(p.id);
      if (!e) { e = document.createElement('span'); e.dataset.pieza = p.id; this.nodos.set(p.id, e); e.style.setProperty('--d', String(i)); caja.append(e); }
      const clase = p.responde ? 'hoja' : 'gente';
      if (e.dataset.clase !== clase) { e.dataset.clase = clase; e.innerHTML = `${p.responde ? HOJA : GENTE}<b>${p.n}</b>`; } else uno('b', e).textContent = String(p.n);
      e.className = `ia-pieza ia-pieza--${clase}`;
      e.style.setProperty('--c', String(col)); e.style.setProperty('--f', String(pila[col]++)); e.style.setProperty('--fase', `var(--f${col})`);
      vivos.add(p.id);
    });
    this.nodos.forEach((e, id) => { if (!vivos.has(id)) { e.remove(); this.nodos.delete(id); } });
    this.raiz.style.setProperty('--max', String(Math.max(1, ...pila)));
    uno('.ia-mar', this.raiz).setAttribute('role', 'group');
    uno('.ia-mar', this.raiz).setAttribute('aria-label', [...DOCS.map((d, i) => `${d.nombre}: ${pila[i]}`), `Una persona: ${pila[5]}`].join('. '));
    this.leer();
  }
  private firma = '';
  private boton(a: Accion | null) {
    const caja = uno('[data-g-accion]', this.raiz), f = JSON.stringify(a);
    if (f === this.firma) return;
    this.firma = f;
    const tenia = caja.contains(document.activeElement);
    caja.replaceChildren();
    if (a?.tipo === 'encender') {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tecla tecla--oscura'; b.textContent = `Encender «${docDe(a.doc).nombre}»`;
      b.addEventListener('click', () => this.al.accion(a)); caja.append(b);
    } else if (a) {
      const form = document.createElement('form'); form.className = 'ia-escribe';
      form.innerHTML = '<label for="ia-falta"></label><div><input id="ia-falta" type="text" maxlength="90" autocomplete="off" /><button type="submit" class="tecla tecla--oscura">Agregarlo</button></div>';
      const i = uno<HTMLInputElement>('input', form);
      uno('label', form).textContent = `Escríbelo tú. ${a.rotulo}:`;
      i.value = a.muestra; i.placeholder = 'Escribe la respuesta';
      form.addEventListener('submit', (e) => { e.preventDefault(); if (i.value.trim()) this.al.accion(a, i.value); else i.focus(); });
      caja.append(form);
    }
    if (tenia) (caja.querySelector<HTMLElement>('input,button') ?? uno<HTMLElement>('[data-despues]', this.raiz)).focus({ preventScroll: true });
  }
}
export const lineas = (n: number[]) => (n.length === 1 ? `línea ${n[0]}` : `líneas ${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}`);
