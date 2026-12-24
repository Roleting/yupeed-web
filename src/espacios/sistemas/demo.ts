import { Secuencia, todos, uno } from '../../app/dom';
import type { Contexto } from '../tipos';
import type Sistemas from './escena';
import { estado } from './estado';
import { anular, cajaDe, crearDemo, cuantos, enCamino, nombreDia, pasarDia, PRODUCTOS, producto, resumir, soles, vender, ventasDe, type Cambio, type Demo, type Id, type Paso } from './logica';

const TOPE_CANT = 18;
/** La caja registradora: vende, anula, pasa el día y muestra, una por una, las cosas que se movieron. */
export function iniciarDemo(raiz: HTMLElement, ctx: Contexto, alCambiar: () => void) {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz), escena = () => ctx.escena<Sistemas>();
  const dice = q('[data-dice]'), pantalla = q('.registradora__pantalla'), pT = q('[data-pantalla-t]'), pN = q('[data-pantalla-n]'), salida = q('[data-cantidad]');
  const menos = q<HTMLButtonElement>('[data-menos]'), mas = q<HTMLButtonElement>('[data-mas]'), bAnula = q<HTMLButtonElement>('[data-anular]'), bPasa = q('[data-pasa]');
  const ticket = q('[data-ticket]'), lista = q('[data-ticket-lista]'), total = q('[data-ticket-total]'), diaT = q('[data-ticket-dia]');
  const teclas = Object.fromEntries(todos('[data-producto]', raiz).map((e) => [e.dataset.producto!, e])) as Record<Id, HTMLElement>, celdas = todos('[data-mueve-i]', raiz);
  const sec = new Secuencia();
  let id: Id = 'cafe', cant = 3, visto: Id = 'cafe';

  const celda = (d: Demo, i: number): [string, string] => {
    const hoy = ventasDe(d, d.dia), u = hoy.at(-1), p = producto(visto), viene = PRODUCTOS.map((x) => enCamino(d, x.id)).filter((c) => !!c);
    if (i === 0) return [`${hoy.length} hoy`, u ? `la última, ${cuantos(u.id, u.cant)}` : 'todavía ninguna'];
    if (i === 1) return [`${p.nombre} ${d.stock[visto]}`, d.stock[visto] < p.minimo ? `menos que su mínimo de ${p.minimo}` : `su mínimo es ${p.minimo}`];
    if (i === 2) return [viene.length ? `${viene.length} en camino` : 'Nada en camino', viene.length ? viene.slice(0, 2).map((c) => `${producto(c!.id).nombre.toLowerCase()}, el ${nombreDia(c!.llega)}`).join(' y ') : 'todo sobre su mínimo'];
    return [soles(cajaDe(d, d.dia)), hoy.length ? `la suma de ${hoy.length === 1 ? 'esa venta' : `las ${hoy.length} ventas`}` : 'cada día empieza en cero'];
  };
  const pintarCelda = (i: number, delta = '') => {
    const e = celdas[i], [v, t] = celda(estado.demo, i); uno('[data-valor]', e).textContent = v; uno('[data-cambio]', e).textContent = t;
    e.querySelector('em')?.remove();
    if (delta) { const x = document.createElement('em'); x.textContent = delta; x.setAttribute('aria-hidden', 'true'); e.append(x); e.classList.remove('late'); void e.offsetWidth; e.classList.add('late'); }
  };
  const pantallaDe = () => { pT.textContent = cuantos(id, cant); pN.textContent = soles(cant * producto(id).precio); salida.textContent = String(cant); menos.disabled = cant <= 1; mas.disabled = cant >= TOPE_CANT; };
  const surtido = () => {
    const d = estado.demo;
    for (const p of PRODUCTOS) {
      const e = teclas[p.id], n = d.stock[p.id], c = enCamino(d, p.id);
      e.style.setProperty('--n', String(n)); e.style.setProperty('--min', String(p.minimo));
      e.classList.toggle('bajo', n < p.minimo);
      uno('[data-queda]', e).textContent = c ? `${n || 'Nada'}, ${c.cant} vienen el ${nombreDia(c.llega).slice(0, 3)}` : n === 1 ? 'queda 1' : `quedan ${n}`;
    }
  };
  const papel = (nuevo = false) => {
    const d = estado.demo, hoy = ventasDe(d, d.dia), muestra = hoy.slice(-3);
    diaT.textContent = `Ventas del ${nombreDia(d.dia)}`;
    lista.innerHTML = (hoy.length > 3 ? `<li class="ticket__mas"><span>${hoy.length - 3} antes</span><b>${soles(hoy.slice(0, -3).reduce((s, v) => s + v.total, 0))}</b></li>` : '') + (muestra.map((v, i) => `<li${nuevo && i === muestra.length - 1 ? ' class="nueva"' : ''}><span>${cuantos(v.id, v.cant)}</span><b>${soles(v.total)}</b></li>`).join('') || '<li class="ticket__nada"><span>Sin ventas todavía</span></li>');
    total.textContent = soles(cajaDe(d, d.dia));
    bPasa.textContent = `Pasar al ${nombreDia(d.dia + 1)}`;
    // Sigue recibiendo el foco: si no hay qué anular, lo dice.
    bAnula.classList.toggle('apagada', !d.antes);
  };
  const todo = () => { pantallaDe(); surtido(); papel(); for (let i = 0; i < 4; i++) pintarCelda(i); };
  const elegir = (x: Id) => { id = visto = x; estado.elegido = PRODUCTOS.findIndex((p) => p.id === x); q<HTMLInputElement>(`[data-producto="${x}"] input`).checked = true; pantallaDe(); pintarCelda(1); };

  /** Aplica un paso: lo que cambia se enciende en orden, del mostrador a la caja. */
  function aplicar(p: Paso) {
    const { cambio: c } = p; sec.cortar();
    dice.textContent = c.texto;
    if (c.tipo === 'no') {
      pantalla.classList.remove('no'); void pantalla.offsetWidth; pantalla.classList.add('no'); ctx.zip('duda');
      if (c.motivo === 'falta' && c.puede) { cant = c.puede; pantallaDe(); }
      return;
    }
    const antes = estado.demo, e = escena(); estado.demo = p.demo;
    if (c.id) visto = c.id;
    const k = PRODUCTOS.findIndex((x) => x.id === c.id);
    if (e) {
      if (c.tipo === 'venta') e.sale(k, e.hoy, c.cant!);
      if (c.tipo === 'anula') e.vuelve(k, e.hoy, c.cant!);
      if (c.tipo === 'dia') { e.anochece(); c.llegan!.forEach((x) => e.repone(PRODUCTOS.findIndex((y) => y.id === x.id), e.hoy, x.cant, ctx.calma ? 0 : 0.75)); }
      e.ponerDemo();
    }
    if (c.tipo === 'dia' && c.llegan!.length) visto = c.llegan![0].id;
    ctx.apuntar(resumir(p.demo)); alCambiar();
    const deltas = c.tipo === 'venta' ? ['+1', `−${c.cant}`, c.compra ? `+${c.compra.cant} pedidas` : '', `+${soles(c.cant! * producto(c.id!).precio)}`]
      : c.tipo === 'anula' ? ['−1', `+${c.cant}`, c.compra ? 'cancelada' : '', `−${soles(c.cant! * producto(c.id!).precio)}`]
        : ['', c.llegan!.length ? `+${c.llegan!.reduce((s, x) => s + x.cant, 0)}` : '', c.llegan!.length ? 'llegó' : '', cajaDe(antes, antes.dia) ? 'cerró' : ''];
    if (c.tipo === 'dia') { ticket.classList.remove('corta'); void ticket.offsetWidth; if (!ctx.calma) ticket.classList.add('corta'); }
    void sec.correr(async (pausa) => {
      for (let i = 0; i < 4; i++) {
        if (i === 1) surtido();
        if (i === 3 || (i === 0 && c.tipo !== 'dia')) papel(c.tipo === 'venta');
        pintarCelda(i, deltas[i]);
        if (deltas[i] && !(await pausa(170))) return todo();
      }
      if (c.tipo === 'venta' && c.compra) ctx.zip('asiente');
    }, ctx.calma);
  }

  todos<HTMLInputElement>('[name="sis-producto"]', raiz).forEach((r) => r.addEventListener('change', () => elegir(r.value as Id)));
  menos.addEventListener('click', () => { cant = Math.max(1, cant - 1); pantallaDe(); if (cant === 1) mas.focus({ preventScroll: true }); });
  mas.addEventListener('click', () => { cant = Math.min(TOPE_CANT, cant + 1); pantallaDe(); if (cant === TOPE_CANT) menos.focus({ preventScroll: true }); });
  q('[data-vender]').addEventListener('click', () => aplicar(vender(estado.demo, id, cant)));
  bAnula.addEventListener('click', () => aplicar(anular(estado.demo)));
  bPasa.addEventListener('click', () => aplicar(pasarDia(estado.demo)));
  q('[data-reinicia]').addEventListener('click', () => { sec.cortar(); estado.demo = crearDemo(); cant = 3; elegir('cafe'); todo(); dice.textContent = 'Listo, es jueves otra vez y la caja está en cero.'; escena()?.ponerDemo(); alCambiar(); ctx.apuntar(''); });
  todo();
  return { salir: () => sec.cortar() };
}
