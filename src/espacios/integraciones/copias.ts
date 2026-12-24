import { todos, uno } from '../../app/dom';
import type { Contexto } from '../tipos';
import { copias, LUGARES_COPIA } from './logica';

const SVG = 'http://www.w3.org/2000/svg';
const lista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
/** «Veces que hoy copias el mismo dato»: un arco por cada vez que alguien vuelve a escribir. Las teclas son los puntos del gráfico y también sus controles. */
export function iniciarCopias(raiz: HTMLElement, ctx: Contexto, alUsar: () => void) {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz), caja = q('[data-arcos]'), svg = q<SVGSVGElement>('[data-arcos-svg]'), nodos = todos<HTMLButtonElement>('[data-lugar]', raiz), rango = q<HTMLInputElement>('[data-pedidos]');
  const usa = nodos.map((b) => b.getAttribute('aria-pressed') === 'true'), arcos = new Map<string, SVGPathElement>();
  let vista = false, mira = -1;
  function dibujar() {
    const n = +rango.value, r = copias(usa, n), R = caja.getBoundingClientRect(); if (!R.width) return;
    const N = nodos.map((b) => { const c = b.getBoundingClientRect(); return { x: c.left - R.left, y: c.top - R.top, w: c.width, h: c.height }; });
    // De pie las teclas van en columna y los arcos salen hacia la derecha.
    const pie = Math.abs(N[1].x - N[0].x) < 4, largo = (k: number) => (pie ? N[k].h : N[k].w), centro = (k: number) => (pie ? N[k].y + N[k].h / 2 : N[k].x + N[k].w / 2);
    const base = pie ? N[0].x + N[0].w + 3 : N[0].y - 3, tope = pie ? R.width - base - 4 : base - 8;
    svg.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
    const total = r.total, o = r.origen, hay = new Set<string>(), max = r.saltos.length ? Math.abs(centro(r.saltos.at(-1)!.a) - centro(o)) + largo(0) : 1;
    // Ningún arco cruza a otro: los que van más lejos salen del borde de afuera.
    const paso = Math.min(4.5, (largo(0) * 0.86) / Math.max(1, total)), t = Math.min(4.5, (largo(0) * 0.86) / n);
    let i = 0;
    [...r.saltos].reverse().forEach(({ a }) => { for (let j = 0; j < n; j++, i++) {
      const u = centro(o) - ((total - 1) * paso) / 2 + i * paso, v = centro(a) + ((n - 1) * t) / 2 - j * t, s = Math.max(4, v - u), alto = Math.min(tope, 14 + (s / max) * (tope - 14)), k = `${a}-${j}`, d = pie ? `M${base} ${u.toFixed(1)}A${alto.toFixed(1)} ${(s / 2).toFixed(1)} 0 0 1 ${base} ${v.toFixed(1)}` : `M${u.toFixed(1)} ${base}A${(s / 2).toFixed(1)} ${alto.toFixed(1)} 0 0 1 ${v.toFixed(1)} ${base}`;
      let p = arcos.get(k);
      if (!p) { p = document.createElementNS(SVG, 'path'); p.setAttribute('pathLength', '1'); p.dataset.a = String(a); arcos.set(k, p); svg.append(p); p.style.setProperty('--i', String(j % 40)); if (vista && !ctx.calma) { p.classList.add('nace'); void p.getBoundingClientRect(); p.classList.remove('nace'); } }
      p.setAttribute('d', d); p.style.strokeWidth = String(Math.min(2.2, Math.max(0.9, Math.min(paso, t) * 0.62))); p.classList.toggle('mira', a === mira); hay.add(k);
    } });
    arcos.forEach((p, k) => { if (!hay.has(k)) { p.remove(); arcos.delete(k); } });
    nodos.forEach((b, k) => { b.classList.toggle('origen', k === o); uno('small', b).textContent = k === o ? 'Aquí llega' : usa[k] ? `${n} al día` : 'No lo uso'; });
    q('[data-total]').textContent = String(total); q('[data-total-t]').textContent = total === 1 ? 'vez al día alguien vuelve a escribir un pedido' : 'veces al día alguien vuelve a escribir un pedido';
    q('[data-pedidos-n]').textContent = String(n);
    const p = r.porPedido;
    q('[data-cuenta]').textContent = o < 0 ? 'Marca los lugares donde terminas anotando un pedido.' : !p ? 'Con un solo lugar no copias nada. ¿Seguro que no lo anotas en otro?' : `${n} ${n === 1 ? 'pedido' : 'pedidos'} × ${p} ${p === 1 ? 'lugar donde alguien lo copia' : 'lugares donde alguien lo copia'} = ${total}. El primero no cuenta: ahí es donde llega.`;
    svg.setAttribute('aria-label', !p ? 'Sin copias.' : `Cada pedido llega a ${LUGARES_COPIA[o].toLowerCase()} y alguien lo vuelve a escribir en ${lista(r.saltos.map((x) => LUGARES_COPIA[x.a].toLowerCase()))}: ${total} veces al día.`);
  }
  nodos.forEach((b, k) => {
    b.addEventListener('click', () => { alUsar(); usa[k] = !usa[k]; b.setAttribute('aria-pressed', String(usa[k])); dibujar(); });
    for (const [ev, v] of [['pointerenter', k], ['focus', k], ['pointerleave', -1], ['blur', -1]] as const) b.addEventListener(ev, () => { mira = v; arcos.forEach((p) => p.classList.toggle('mira', +p.dataset.a! === mira)); });
  });
  rango.addEventListener('input', () => { alUsar(); dibujar(); });
  if ('ResizeObserver' in window) new ResizeObserver(dibujar).observe(caja);
  if ('IntersectionObserver' in window) new IntersectionObserver((v) => v.forEach((x) => { vista = x.isIntersecting; caja.classList.toggle('dibuja', vista); }), { threshold: 0.2 }).observe(caja); else caja.classList.add('dibuja');
  dibujar();
  return { resumen: () => { const r = copias(usa, +rango.value); return r.porPedido ? `Hoy cada pedido se escribe en ${lista(usa.flatMap((u, k) => (u ? [LUGARES_COPIA[k].toLowerCase()] : [])))}: ${rango.value} pedidos al día, ${r.total} copias a mano.` : ''; } };
}
