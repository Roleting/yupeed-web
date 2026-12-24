/** Ayudas pequeñas para la página de cada espacio. */
export const uno = <T extends Element = HTMLElement>(q: string, r: ParentNode) => r.querySelector<T>(q)!;
export const todos = <T extends Element = HTMLElement>(q: string, r: ParentNode) => [...r.querySelectorAll<T>(q)];
const SIGNOS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/** Para meter en HTML un texto que escribió la persona. */
export const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => SIGNOS[c]);
export const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Secuencia animada que se puede cortar: al empezar otra (o cortar), la anterior deja de avanzar. */
export class Secuencia {
  private turno = 0;
  get activa() { return this.enCurso === this.turno && this.turno > 0; }
  private enCurso = -1;
  /** El guion recibe pausa(ms): devuelve false si ya no debe seguir. Con `rapido` no espera. */
  async correr(guion: (pausa: (ms: number) => Promise<boolean>) => Promise<void>, rapido = false) {
    const yo = ++this.turno;
    this.enCurso = yo;
    await guion((ms) => rapido ? Promise.resolve(yo === this.turno) : new Promise((r) => setTimeout(() => r(yo === this.turno), ms)));
    if (this.enCurso === yo) this.enCurso = -1;
  }
  cortar() { this.turno++; this.enCurso = -1; }
}

/** Lista vertical que se ordena arrastrando desde su asa. Con teclado se usan los botones de cada elemento. */
export function ordenable(ol: HTMLElement, op: { asa: string; mueve(de: number, a: number): void; activo?(): boolean }) {
  let a: { id: number; de: number; en: number; y0: number; s0: number; li: HTMLElement; lis: HTMLElement[]; cajas: DOMRect[] } | null = null;
  ol.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement, asa = t.closest<HTMLElement>(op.asa);
    if (!asa || e.button || t.closest('button') || !(op.activo?.() ?? true)) return;
    const li = asa.closest('li')!, lis = [...ol.children] as HTMLElement[], de = lis.indexOf(li);
    a = { id: e.pointerId, de, en: de, y0: e.clientY, s0: scrollY, li, lis, cajas: lis.map((x) => x.getBoundingClientRect()) };
    try { asa.setPointerCapture(e.pointerId); } catch { /* el puntero ya se soltó */ }
    li.classList.add('arrastra');
    e.preventDefault();
  });
  ol.addEventListener('pointermove', (e) => {
    if (!a || e.pointerId !== a.id) return;
    const dy = e.clientY - a.y0 + scrollY - a.s0, C = a.cajas, centro = C[a.de].top + C[a.de].height / 2 + dy;
    a.en = C.filter((c, i) => i !== a!.de && c.top + c.height / 2 < centro).length;
    const paso = C[a.de].height + (C.length > 1 ? Math.max(0, C[1].top - C[0].bottom) : 0);
    a.lis.forEach((x, i) => {
      if (i === a!.de) x.style.transform = `translateY(${dy}px)`;
      else x.style.transform = i > a!.de && i <= a!.en ? `translateY(${-paso}px)` : i < a!.de && i >= a!.en ? `translateY(${paso}px)` : '';
    });
  });
  const fin = (e: PointerEvent, vale: boolean) => {
    if (!a || e.pointerId !== a.id) return;
    const { de, en, li, lis } = a;
    a = null;
    lis.forEach((x) => (x.style.transform = ''));
    li.classList.remove('arrastra');
    if (vale && en !== de) op.mueve(de, en);
  };
  ol.addEventListener('pointerup', (e) => fin(e, true));
  ol.addEventListener('pointercancel', (e) => fin(e, false));
}
