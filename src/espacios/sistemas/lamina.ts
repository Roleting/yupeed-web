import { todos, uno } from '../../app/dom';
import type { Contexto } from '../tipos';
import { estado } from './estado';
import { cortoDia, jornadas, leerDia, mayus, nombreDia, PRODUCTOS, type Jornada } from './logica';

/** Una sola escala para las cuatro tiras: así se comparan de un vistazo. */
const TOPE = 18, VER = 14, AIRE = 10;
let ALTO = 100;
const Y = (v: number) => ALTO - AIRE - (v / TOPE) * (ALTO - 2 * AIRE);
const f1 = (n: number) => n.toFixed(1);

/** Línea escalonada de un producto: cada venta es un peldaño que baja y cada compra, uno que sube. */
function tira(J: Jornada[], minimo: number, w: number, tuyo: number, sel: number): string {
  const n = J.length, W = w * n;
  let d = `M0 ${f1(Y(J[0].abre))}`, zonas = '', marcas = '', nivel = J[0].abre, xv = 0;
  const cerrar = (x: number) => { if (nivel < minimo) zonas += `<rect x="${f1(xv)}" y="${f1(Y(minimo))}" width="${f1(x - xv)}" height="${f1(Y(nivel) - Y(minimo))}" class="t-bajo"/>`; xv = x; };
  J.forEach((j, i) => {
    j.niveles.forEach((v, k) => {
      const x = (i + (k + 1) / (j.niveles.length + 1)) * w;
      cerrar(x); d += `H${f1(x)}V${f1(Y(v))}`;
      if (v > nivel) marcas += `<path d="M${f1(x - 7)} ${f1(Y(v) - 6)}h14l-7-11z" class="t-llega"/>`;
      nivel = v;
    });
  });
  cerrar(W); d += `H${f1(W)}`;
  const muestra = J.filter((j) => j.dia < tuyo).length * w, i = J.findIndex((j) => j.dia === sel);
  return `<svg viewBox="0 0 ${f1(W)} ${ALTO}" width="${f1(W)}" height="${ALTO}" aria-hidden="true">
    ${muestra ? `<rect x="0" y="0" width="${f1(muestra)}" height="${ALTO}" class="t-muestra"/>` : ''}
    ${i >= 0 ? `<rect x="${f1(i * w)}" y="0" width="${f1(w)}" height="${ALTO}" class="t-dia"/>` : ''}
    <path d="M0 ${Y(0)}H${f1(W)}" class="t-cero"/>${zonas}<path d="${d}V${Y(0)}H0Z" class="t-area"/>
    <path d="M0 ${f1(Y(minimo))}H${f1(W)}" class="t-minimo"/><path d="${d}" class="t-linea" pathLength="1"/>${marcas}</svg>`;
}

/** «Stock por día con tus datos»: una lámina con cuatro tiras, una lectura por día y su tabla. */
export function iniciarLamina(raiz: HTMLElement, ctx: Contexto) {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);
  const plano = q('[data-plano]'), dias = q('[data-dias]'), tiras = q('[data-tiras]'), caja = q('[data-tabla-caja]'), boton = q<HTMLButtonElement>('[data-tabla]');
  let sel = 0, tabla = false, ancho = 0;

  const leer = () => {
    const d = estado.demo, dia = sel || d.dia;
    q('[data-lee-dia]').textContent = `${mayus(nombreDia(dia))}${dia === d.dia ? ', hoy' : dia < d.tuyo ? ', de muestra' : ''}`;
    q('[data-lee-lista]').innerHTML = PRODUCTOS.map((p) => { const [a, ...b] = leerDia(d, p.id, dia).split(': '); return `<li><b>${a}</b> ${b.join(': ')}</li>`; }).join('');
    todos<HTMLButtonElement>('button', dias).forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.dia! === dia)));
  };
  const dibujar = () => {
    const d = estado.demo, desde = Math.max(1, d.dia - VER + 1), n = d.dia - desde + 1, w = Math.max(18, (tiras.clientWidth - parseFloat(getComputedStyle(tiras).getPropertyValue('--nombre') || '0')) / n), dia = sel || d.dia;
    ancho = tiras.clientWidth;
    // Las tiras se reparten el alto del cajetín cuando va al lado.
    const lado = q('.cajetin'), junto = lado.getBoundingClientRect().left > plano.getBoundingClientRect().left + 40; ALTO = junto ? Math.round(Math.min(150, Math.max(96, (lado.offsetHeight - dias.offsetHeight - 10) / 4))) : 96;
    tiras.innerHTML = PRODUCTOS.map((p) => { const J = jornadas(d, p.id).slice(desde - 1), s = d.stock[p.id]; return `<div class="tira${s < p.minimo ? ' tira--baja' : ''}"><div class="tira__nombre"><b>${p.nombre}</b><span>${s === 1 ? 'queda 1' : `quedan ${s}`}</span><small>mínimo ${p.minimo}</small></div>${tira(J, p.minimo, w, d.tuyo, dia)}</div>`; }).join('');
  };
  const pintar = () => {
    const d = estado.demo, desde = Math.max(1, d.dia - VER + 1), foco = (document.activeElement as HTMLElement)?.dataset?.dia;
    if (sel > d.dia || sel < desde) sel = 0;
    dias.replaceChildren(...Array.from({ length: d.dia - desde + 1 }, (_, i) => { const b = document.createElement('button'), n = desde + i; b.type = 'button'; b.dataset.dia = String(n); b.innerHTML = `${cortoDia(n)}<span class="oculto"> (${nombreDia(n)})</span>`; if (n < d.tuyo) b.className = 'muestra-dia'; return b; }));
    if (foco) dias.querySelector<HTMLElement>(`[data-dia="${foco}"]`)?.focus({ preventScroll: true });
    leer(); dibujar();
    q('[data-escala]').textContent = `0 a ${TOPE} unidades en las cuatro tiras`;
    const mias = d.ventas.filter((v) => v.dia >= d.tuyo).length;
    q('[data-datos]').textContent = `Lunes a miércoles son de muestra. ${mias ? `Desde el jueves son tuyos: ${mias === 1 ? '1 venta' : `${mias} ventas`}.` : 'Desde el jueves salen de lo que vendas en la demo.'}`;
    const JS = PRODUCTOS.map((p) => jornadas(d, p.id));
    caja.innerHTML = `<table><caption class="oculto">Unidades al cierre de cada día y por qué cambiaron</caption><thead><tr><th scope="col">Día</th>${PRODUCTOS.map((p) => `<th scope="col">${p.nombre}</th>`).join('')}</tr></thead><tbody>${JS[0].map((_, i) => i).reverse().map((i) => `<tr><th scope="row">${mayus(nombreDia(i + 1))}<small>${i + 1 === d.dia ? 'hoy' : i + 1 < d.tuyo ? 'muestra' : ''}</small></th>${JS.map((J) => { const j = J[i], t = [j.llega ? `llegaron ${j.llega}` : '', j.vende ? `vendió ${j.vende}` : ''].filter(Boolean).join(', '); return `<td><b>${j.cierra}</b>${t ? `<small>${t}</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  };
  const elegir = (n: number) => { if ((sel || estado.demo.dia) === n) return; sel = n; dibujar(); leer(); };
  dias.addEventListener('click', (e) => { const n = (e.target as HTMLElement).closest<HTMLElement>('[data-dia]')?.dataset.dia; if (n) elegir(+n); });
  /** Con el cursor o el dedo sobre las tiras se lee el día que queda debajo. */
  const apunta = (e: PointerEvent) => { const b = todos<HTMLButtonElement>('button', dias).find((x) => { const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right + 1; }); if (b) elegir(+b.dataset.dia!); };
  tiras.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') apunta(e); }); tiras.addEventListener('click', (e) => apunta(e as PointerEvent));
  boton.addEventListener('click', () => { tabla = !tabla; caja.hidden = !tabla; plano.hidden = tabla; boton.textContent = tabla ? 'Ver el dibujo' : 'Ver como tabla'; boton.setAttribute('aria-expanded', String(tabla)); if (!tabla) dibujar(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (tiras.clientWidth && Math.abs(tiras.clientWidth - ancho) > 1) dibujar(); }).observe(tiras);
  if ('IntersectionObserver' in window) new IntersectionObserver((v) => v.forEach((x) => { if (x.isIntersecting) plano.classList.add('dibuja'); }), { threshold: 0.18 }).observe(plano); else plano.classList.add('dibuja');
  pintar(); void ctx;
  return { pintar };
}
