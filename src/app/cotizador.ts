import { porId } from '../contenido/soluciones';

export type Gesto = 'asiente' | 'saluda' | 'salta' | 'duda';
export interface Datos { objetivo: string[]; servicio: string[]; negocio: string; otro: string; hoy: string; presupuesto: string; plazo: string; nombre: string; contacto: string; empresa: string; detalle: string; adjuntos: string[] }
interface Borrador { d: Datos; p: number; l: number; propio?: string | null; base?: string; a?: [string, string][] }

export const esContacto = (v: string) => {
  const t = v.trim(), n = t.replace(/[\s().+-]/g, '');
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t) || (/^\d+$/.test(n) && n.length >= 9 && n.length <= 13 && !/^(\d)\1+$/.test(n));
};
/** «a, b y c», con «e» delante de «i»: «Automatizaciones e Integraciones». */
export const lista = (a: string[]) => {
  if (a.length < 2) return a.join('');
  const u = a[a.length - 1];
  return `${a.slice(0, -1).join(', ')} ${/^h?i(?![ae])/i.test(u) ? 'e' : 'y'} ${u}`;
};
const ORIENTA = 'Necesito orientación';
const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const punto = (t: string) => (/[.!?…]$/.test(t) ? t : `${t}.`);

export function redactar(d: Datos): string {
  const neg = d.negocio === 'Otro' ? d.otro.trim() : d.negocio.toLowerCase(), l: string[] = [];
  l.push(`Hola, Yupeed. Soy ${d.nombre.trim()}${d.empresa.trim() ? `, de ${d.empresa.trim()}` : ''}.${neg ? ` Mi negocio: ${neg}.` : ''}`);
  const metas = d.objetivo.filter((o) => o !== ORIENTA);
  if (metas.length) l.push(`Quiero ${lista(metas.map(minuscula))}.`);
  if (d.objetivo.includes(ORIENTA)) l.push(metas.length ? 'También necesito orientación para elegir.' : 'Necesito orientación para saber por dónde empezar.');
  if (d.servicio.length) l.push(`Me interesa: ${lista(d.servicio.map((s) => porId(s)?.nombre ?? s))}.`);
  if (d.hoy.trim()) l.push(punto(`Hoy lo hago así: ${d.hoy.trim()}`));
  if (d.presupuesto.trim()) l.push(punto(`Presupuesto orientativo: S/ ${d.presupuesto.trim().replace(/^s\/\.?\s*/i, '')}`));
  if (d.plazo.trim()) l.push(punto(`Plazo: ${d.plazo.trim()}`));
  if (d.detalle.trim()) l.push(d.detalle.trim());
  for (const a of d.adjuntos ?? []) l.push(punto(a));
  l.push(`Pueden escribirme ${d.contacto.includes('@') ? 'a' : 'al'} ${d.contacto.trim()}.`);
  return l.join('\n');
}

const GLOBOS = ['Empecemos por lo que más te pesa.', 'Bien. ¿Y a qué te dedicas?', 'Casi listo. ¿A quién le respondemos?', 'Mira si está todo. Puedes cambiar lo que quieras.'];
const SIN_ENVIO = 'Todavía no se envía nada. Cópiala y mándala por el chat donde ya hablas con Yupeed.';
const CLAVE = 'yupeed-cotizacion';

export class Cotizador {
  private f = document.querySelector<HTMLFormElement>('[data-cotizador]')!;
  private globo = document.querySelector<HTMLElement>('[data-globo]')!;
  private paso = 0;
  private lejos = 0;
  /** Mensaje escrito a mano, y el automático del que partió. Nunca se pisa sin preguntar. */
  private propio: string | null = null;
  private base = '';
  /** Lo que dejaste armado en las demos, por solución. Se puede quitar en el resumen. */
  private adjuntos = new Map<string, string>();
  constructor(private zip: (g: Gesto) => void, private avance: (n: number) => void) {
    const { f } = this;
    f.addEventListener('submit', (e) => { e.preventDefault(); this.sigue(); });
    this.q('[data-atras]').addEventListener('click', () => this.ir(this.paso - 1));
    f.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach((b) => b.addEventListener('click', () => this.saltar(+b.dataset.ir!)));
    f.addEventListener('change', (e) => this.cambia(e.target as HTMLInputElement));
    f.addEventListener('input', () => { this.guardar(); });
    f.addEventListener('focusin', (e) => { const t = e.target as HTMLElement; if (t.matches('#c-nombre') && !this.datos().nombre) this.di('¿Cómo te llamas?'); if (t.matches('#c-contacto')) { const n = this.nombre(); this.di(n ? `Mucho gusto, ${n}. ¿Un celular o un correo?` : 'Un celular o un correo, el que más uses.'); } });
    f.querySelector<HTMLInputElement>('#c-nombre')!.addEventListener('blur', () => { const n = this.nombre(); if (n) { this.di(`Mucho gusto, ${n}.`); this.zip('saluda'); } });
    this.q<HTMLTextAreaElement>('#c-texto').addEventListener('input', (e) => {
      if (this.propio === null) this.base = redactar(this.datos());
      this.propio = (e.target as HTMLTextAreaElement).value;
      this.q('[data-estado]').textContent = SIN_ENVIO;
      this.guardar();
    });
    this.q('[data-actualiza]').addEventListener('click', () => { this.propio = null; this.resumen(); this.guardar(); this.q('#c-texto').focus({ preventScroll: true }); });
    this.q('[data-conserva]').addEventListener('click', () => { this.base = redactar(this.datos()); this.resumen(); this.guardar(); this.q('#c-texto').focus({ preventScroll: true }); });
    this.recuperar();
    this.marcados();
    this.pintar();
    this.di(GLOBOS[this.paso]);
  }
  private q<T extends HTMLElement>(s: string) { return this.f.querySelector<T>(s)!; }
  /** Primer nombre, si ya lo escribió. */
  private nombre() { const n = this.datos().nombre.trim().split(/\s+/)[0]; return n.length > 1 ? n : ''; }
  private di(t: string) { if (this.globo.textContent !== t) this.globo.textContent = t; }

  datos(): Datos {
    const d = new FormData(this.f), s = (k: string) => String(d.get(k) ?? '');
    return { objetivo: d.getAll('objetivo').map(String), servicio: d.getAll('servicio').map(String), negocio: s('negocio'), otro: s('otro'), hoy: s('hoy'), presupuesto: s('presupuesto'), plazo: s('plazo'), nombre: s('nombre'), contacto: s('contacto'), empresa: s('empresa'), detalle: s('detalle'), adjuntos: [...this.adjuntos.values()] };
  }

  /** Llega desde un apartado: el servicio ya viene marcado y se dice en voz alta. */
  venirDe(id: string, apunte?: string) {
    const sol = porId(id);
    if (!sol) return;
    const c = this.q<HTMLInputElement>(`[name="servicio"][value="${id}"]`);
    c.checked = true;
    if (apunte) this.adjuntos.set(id, apunte);
    this.marcados();
    this.ir(0, true);
    this.di(apunte ? `${sol.nombre} y lo que armaste en la demo: anotado.` : `${sol.nombre}, anotado. ¿Qué quieres mejorar?`);
    this.guardar();
  }

  /** Servicios ya elegidos, a la vista y fáciles de quitar, sin abrir la lista completa. */
  private marcados() {
    const c = this.q('[data-marcados]'), ids = this.datos().servicio;
    c.hidden = !ids.length;
    c.replaceChildren(...ids.map((id) => {
      const b = document.createElement('button'), n = porId(id)?.nombre ?? id;
      b.type = 'button'; b.className = 'marcado'; b.setAttribute('aria-label', `Quitar ${n}`);
      b.innerHTML = '<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      b.firstElementChild!.textContent = n;
      b.addEventListener('click', () => { this.q<HTMLInputElement>(`[name="servicio"][value="${id}"]`).checked = false; this.adjuntos.delete(id); this.marcados(); this.di(`Listo, sin ${n}.`); this.guardar(); this.q<HTMLInputElement>('[name="objetivo"]').focus({ preventScroll: true }); });
      return b;
    }));
  }

  private cambia(t: HTMLInputElement) {
    if (t.name === 'servicio') this.marcados();
    if (t.name === 'objetivo' || t.name === 'servicio') {
      if (t.checked) { this.zip('asiente'); this.di(t.name === 'servicio' ? `${porId(t.value)?.nombre}, anotado.` : t.value === ORIENTA ? 'Para eso estamos. Lo vemos juntos.' : RESPONDE[t.value] ?? 'Anotado.'); }
      this.error('');
    }
    if (t.name === 'negocio') {
      this.q('[data-otro]').hidden = t.value !== 'Otro';
      this.zip('asiente'); this.di(t.value === 'Otro' ? 'Cuéntame cuál es.' : `${t.value}, anotado.`);
      this.error('');
    }
  }

  private error(t: string, campo?: HTMLElement) {
    const p = this.q(`[data-paso="${this.paso}"] [data-error]`);
    if (p) p.textContent = t;
    this.f.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
    if (t) this.zip('duda');
    if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
  }

  /** Lo que falta en un paso, o null si está completo. */
  private falta(paso: number): [string, string] | null {
    const d = this.datos();
    if (paso === 0 && !d.objetivo.length && !d.servicio.length) return ['Elige al menos una opción. Si no sabes cuál, marca «Necesito orientación».', '[name="objetivo"]'];
    if (paso === 1 && !d.negocio) return ['Elige el que más se parezca, o marca «Otro».', '[name="negocio"]'];
    if (paso === 1 && d.negocio === 'Otro' && d.otro.trim().length < 2) return ['Escribe en una o dos palabras a qué te dedicas.', '#c-otro'];
    if (paso === 2 && d.nombre.trim().length < 2) return ['Escribe tu nombre para saber a quién respondemos.', '#c-nombre'];
    if (paso === 2 && !esContacto(d.contacto)) return ['Revisa el celular (9 dígitos) o el correo: parece incompleto.', '#c-contacto'];
    return null;
  }

  /** Avanza solo si lo anterior está completo; si no, te lleva a lo que falta. */
  private saltar(n: number) {
    for (let k = 0; k < n; k++) {
      const f = this.falta(k);
      if (f) { if (this.paso !== k) this.ir(k); this.error(f[0], this.q(f[1])); return; }
    }
    this.ir(n);
  }

  private sigue() { return this.paso === 3 ? this.copiar() : this.saltar(this.paso + 1); }

  private async copiar() {
    const t = this.q<HTMLTextAreaElement>('#c-texto'), e = this.q('[data-estado]');
    try {
      await navigator.clipboard.writeText(t.value);
      e.textContent = 'Copiada. Pégala en el chat donde ya hablas con Yupeed; desde aquí todavía no se envía nada.';
      this.zip('salta'); this.di('¡Listo! Ya la tienes.');
    } catch {
      t.focus(); t.select();
      e.textContent = 'Tu navegador no permitió copiarla. El texto ya está seleccionado: cópialo con Ctrl+C o manteniendo pulsado.';
      this.zip('duda'); this.di('Falta un paso: cópiala tú.');
    }
  }

  ir(n: number, quieto = false) {
    if (n < 0 || n > 3) return;
    const atras = n < this.paso;
    this.f.querySelectorAll('[data-error]').forEach((e) => (e.textContent = ''));
    this.f.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
    this.paso = n; this.lejos = Math.max(this.lejos, n);
    this.pintar(atras);
    if (n === 3) this.resumen();
    if (!quieto) {
      this.di(GLOBOS[n]); this.zip(n === 3 ? 'salta' : 'asiente');
      this.q<HTMLElement>(`[data-paso="${n}"] h2`)?.focus({ preventScroll: true });
      scrollTo({ top: 0 });
    }
    this.guardar();
  }

  private pintar(atras = false) {
    this.f.querySelectorAll<HTMLElement>('[data-paso]').forEach((p) => {
      const si = +p.dataset.paso! === this.paso;
      p.hidden = !si; p.classList.remove('llega', 'llega--atras');
      if (si) { void p.offsetWidth; p.classList.add('llega'); if (atras) p.classList.add('llega--atras'); }
    });
    this.f.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach((b, i) => { b.disabled = i > this.lejos; if (i === this.paso) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    this.q('[data-atras]').hidden = this.paso === 0;
    this.q('[data-sigue]').textContent = ['Continuar', 'Continuar', 'Ver mi consulta', 'Copiar mi consulta'][this.paso];
    this.avance(this.paso);
  }

  private resumen() {
    const d = this.datos(), auto = redactar(d), filas: [string, string, number][] = [
      ['Objetivo', [...d.objetivo, ...d.servicio.map((s) => porId(s)?.nombre ?? s)].join(', '), 0],
      ['Negocio', [d.negocio === 'Otro' ? d.otro : d.negocio, d.hoy && `hoy: ${d.hoy}`, d.presupuesto && `S/ ${d.presupuesto.replace(/^s\/\.?\s*/i, '')}`, d.plazo].filter(Boolean).join(', '), 1],
      ['Contacto', [d.nombre, d.contacto, d.empresa, d.detalle].filter(Boolean).join(', '), 2],
    ];
    this.q('[data-resumen]').replaceChildren(...filas.map(([t, v, n]) => {
      const f = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'), c = document.createElement('dd'), e = document.createElement('button');
      a.textContent = t; b.textContent = v; e.type = 'button'; e.textContent = 'Editar'; e.setAttribute('aria-label', `Editar ${t.toLowerCase()}`); e.addEventListener('click', () => this.ir(n));
      c.append(e); f.append(a, b, c); return f;
    }));
    for (const [id, t] of this.adjuntos) {
      const f = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'), c = document.createElement('dd'), e = document.createElement('button');
      a.textContent = 'De la demo'; b.textContent = t; e.type = 'button'; e.textContent = 'Quitar'; e.setAttribute('aria-label', `Quitar lo que armé en ${porId(id)?.nombre}`);
      e.addEventListener('click', () => { this.adjuntos.delete(id); this.resumen(); this.guardar(); this.q('#c-texto').focus({ preventScroll: true }); });
      c.append(e); f.append(a, b, c); this.q('[data-resumen]').append(f);
    }
    this.q<HTMLTextAreaElement>('#c-texto').value = this.propio ?? auto;
    // Editó el mensaje a mano y después cambió una respuesta: decide la persona, no la página.
    this.q('[data-choque]').hidden = this.propio === null || this.base === auto;
    this.q('[data-estado]').textContent = SIN_ENVIO;
  }

  private guardar() { try { sessionStorage.setItem(CLAVE, JSON.stringify({ d: this.datos(), p: this.paso, l: this.lejos, propio: this.propio, base: this.base, a: [...this.adjuntos] } satisfies Borrador)); } catch { /* sin almacenamiento: se conserva en pantalla */ } }
  private recuperar() {
    try {
      const g = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as Borrador | null;
      if (!g) return;
      for (const [k, v] of Object.entries(g.d)) this.f.querySelectorAll<HTMLInputElement>(`[name="${k}"]`).forEach((e) => { if (e.type === 'checkbox' || e.type === 'radio') e.checked = Array.isArray(v) ? v.includes(e.value) : v === e.value; else e.value = String(v); });
      this.q('[data-otro]').hidden = g.d.negocio !== 'Otro';
      this.propio = g.propio ?? null; this.base = g.base ?? '';
      this.adjuntos = new Map(g.a ?? []);
      this.paso = Math.min(3, Math.max(0, g.p || 0)); this.lejos = Math.min(3, Math.max(this.paso, g.l || 0));
      if (this.paso === 3) this.resumen();
    } catch { /* borrador ilegible: se empieza de cero */ }
  }
}
const RESPONDE: Record<string, string> = { 'Conseguir más clientes': 'Que te encuentren y te escriban.', 'Ordenar ventas y stock': 'Todo en un solo lugar.', 'Responder más rápido': 'Que nadie se quede esperando.', 'Gestionar reservas': 'Mesas o citas: anotado.', 'Conectar mis herramientas': 'Adiós a copiar y pegar.' };
