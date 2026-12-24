import { Secuencia, todos, uno } from '../../app/dom';
import type { Contexto } from '../tipos';
import { estado } from './estado';
import { icono } from './iconos';
import { alcance, cable, CAMPOS, CASOS, clave, entrega, HERR, impide, INICIAL, mandar, ORDEN, type Cable, type Campo, type Hallazgo, type Id, type Llegada, type Puesto, type Resultado } from './logica';
import { Regleta } from './regleta';

const EQUIS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
const PIDE = { texto: 'un texto', celular: 'un celular', fecha: 'una fecha', monto: 'un monto' };
const lista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);

/** El banco de cables: primero herramienta con herramienta, después campo con campo. */
export function iniciarDemo(raiz: HTMLElement, ctx: Contexto, alUsar: () => void) {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);
  let cables = INICIAL(), elegido: string | null = clave(cables[0]), resultado: Resultado | null = null;
  const sec = new Secuencia(), red = q('[data-red]'), campos = q('[data-campos]'), globo = q('[data-globo]'), manda = q<HTMLButtonElement>('[data-manda]');
  const que = q('[data-que]'), como = q('[data-como]'), arregla = q<HTMLButtonElement>('[data-arregla]'), panel = q('[data-resultado]'), lis = q('[data-cables]'), vuelta = q('[data-vuelta-n]');
  const der = (id: Id) => q(`[data-zona-der="${id}"]`), di = (t: string) => { globo.textContent = t; };
  const HIJO: Record<Puesto['estado'], (v: Puesto) => string> = { bien: (p) => p.valor!.texto, cruzada: (p) => p.valor!.texto, suelta: () => 'Vacío', 'sin-dato': () => 'No llegó', 'no-calza': (p) => p.trajo ?? 'No calza' };

  /* ------------------------------------------------ Herramientas */
  const rh = new Regleta(red, {
    calma: () => ctx.calma,
    toma(lado, id) {
      if (!lado) { di('Cable suelto. Toma un puerto cuando quieras.'); return; }
      const h = HERR[id as Id];
      if (lado === 'izq' && !h.sale) { const t = impide(id as Id, 'hoja')!; di(t); ctx.zip('duda'); return t; }
      di(lado === 'izq' ? `Tienes el cable de ${h.nombre}. ¿A dónde llega?` : `Llega a ${h.nombre}. ¿De dónde sale?`);
    },
    une(de, a, teclado) {
      const no = impide(de as Id, a as Id, cables);
      if (no) { di(no); ctx.zip('duda'); if (cables.some((k) => k.de === de && k.a === a)) elegir(`${de}>${a}`); return; }
      const k = cable(de as Id, a as Id); cambiar([...cables, k], clave(k));
      di(`Enchufado: ${HERR[de as Id].nombre} con ${HERR[a as Id].nombre}. Abajo eliges qué campo va con cuál.`);
      estado.toques++; if (teclado) q(`[data-izq="${de}"]`).focus({ preventScroll: true });
    },
    elige: (de, a) => elegir(`${de}>${a}`),
  });
  const actual = () => cables.find((k) => clave(k) === elegido) ?? null;
  function elegir(k: string | null) { elegido = k; pintar(); }
  function cambiar(c: Cable[], foco: string | null = elegido) {
    alUsar(); limpiar(); cables = c; elegido = c.some((k) => clave(k) === foco) ? foco : c.length ? clave(c.at(-1)!) : null; pintar();
  }
  function limpiar() {
    sec.cortar(); resultado = null; manda.removeAttribute('aria-disabled'); manda.textContent = 'Mandar pedido'; vuelta.hidden = true;
    todos('[data-casilla]', red).forEach((e) => { e.className = ''; uno('b', e).textContent = ''; }); todos('[data-zona-der]', red).forEach((e) => { e.classList.remove('llego', 'doble', 'pasa'); uno('[data-veces]', e).textContent = ''; }); todos('[data-izq]', red).forEach((e) => e.classList.remove('pasa'));
    panel.dataset.estado = 'espera'; que.textContent = 'Manda el pedido y mira por dónde pasa.'; como.textContent = 'Aquí te decimos qué revisar.'; arregla.hidden = true;
  }

  /* ------------------------------------------------------ Campos */
  const rc = new Regleta(campos, {
    calma: () => ctx.calma,
    toma(lado, id) { const k = actual(); if (!k || !lado) return; const x = (lado === 'izq' ? entrega(k.de) : HERR[k.a].entra).find((y) => y.id === id)!; di(lado === 'izq' ? `Llevas «${x.nombre}». ¿En qué casilla va?` : `«${x.nombre}» espera ${PIDE[x.tipo]}. ¿Qué campo le das?`); },
    une(de, a, teclado) {
      const k = actual(); if (!k) return;
      const x = HERR[k.a].entra.find((y) => y.id === a)!, o = entrega(k.de).find((y) => y.id === de)!;
      cambiar(cables.map((y) => (y === k ? { ...y, une: { ...y.une, [a]: de } } : y)));
      di(`«${o.nombre}» va a «${x.nombre}» de ${HERR[k.a].nombre}.`); estado.toques++;
      if (teclado) campos.querySelector<HTMLElement>(`[data-izq="${de}"]`)?.focus({ preventScroll: true });
    },
  });
  campos.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-suelta]'), k = actual(); if (!b || !k) return; e.stopPropagation(); const a = b.dataset.suelta!; cambiar(cables.map((y) => (y === k ? { ...y, une: { ...y.une, [a]: null } } : y))); di('Campo suelto.'); campos.querySelector<HTMLElement>(`[data-der="${a}"]`)?.focus({ preventScroll: true }); }, true);

  function pintar() {
    const k = actual();
    rh.poner(cables.map((x) => ({ de: x.de, a: x.a, activo: clave(x) === elegido, tono: ORDEN.indexOf(x.de) % 3 })));
    lis.replaceChildren(...cables.map((x) => {
      const li = document.createElement('li'), t = `${HERR[x.de].nombre} a ${HERR[x.a].nombre}`, n = Object.values(x.une).filter((v) => !v).length;
      li.innerHTML = `<button type="button" data-ver="${clave(x)}" aria-pressed="${clave(x) === elegido}">${t}${n ? `<small>${n} sin unir</small>` : ''}</button><button type="button" data-quita="${clave(x)}" aria-label="Quitar el cable ${t}">${EQUIS}</button>`;
      return li;
    }));
    if (!cables.length) { const li = document.createElement('li'); li.className = 'int-mesa__vacia'; li.textContent = 'No hay cables puestos.'; lis.append(li); }
    campos.closest<HTMLElement>('[data-union]')!.hidden = !k;
    if (k) {
      const E = entrega(k.de), H = HERR[k.a].entra, nombres = `${k.de}|${k.a}`;
      if (campos.dataset.par !== nombres) {
        campos.dataset.par = nombres;
        q('[data-campo-de]').textContent = HERR[k.de].nombre; q('[data-campo-a]').textContent = HERR[k.a].nombre;
        q('[data-izquierda]').innerHTML = E.map((x) => `<button type="button" class="int-campo int-campo--izq" data-izq="${x.id}" aria-pressed="false"><span>${x.nombre}</span>${k.de === 'formulario' ? `<small>${CAMPOS[x.id as Campo].muestra}</small>` : ''}<i class="int-puerto" data-puerto></i></button>`).join('');
        q('[data-derecha]').innerHTML = H.map((x) => `<div class="int-campo int-campo--der" data-zona-der><button type="button" data-der="${x.id}" aria-pressed="false"><i class="int-puerto" data-puerto></i><span>${x.nombre}</span> <small>Pide ${PIDE[x.tipo]}</small></button><button type="button" class="int-campo__suelta" data-suelta="${x.id}" aria-label="Soltar ${x.nombre}">${EQUIS}</button></div>`).join('');
      }
      H.forEach((x) => { const b = campos.querySelector<HTMLElement>(`[data-der="${x.id}"]`)!, o = E.find((y) => y.id === k.une[x.id]); b.setAttribute('aria-label', `${x.nombre} Pide ${PIDE[x.tipo]}. ${o ? `Unido con ${o.nombre}.` : 'Sin unir.'}`); b.parentElement!.classList.toggle('unido', !!o); uno<HTMLElement>('[data-suelta]', b.parentElement!).hidden = !o; });
      rc.poner(H.filter((x) => k.une[x.id]).map((x) => ({ de: k.une[x.id]!, a: x.id, tono: E.findIndex((y) => y.id === k.une[x.id]) % 3 })));
    }
    estado.uniones = (alcance(cables).size - 1) / 5;
  }
  lis.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
    if (b.dataset.ver) { const k = b.dataset.ver; elegir(k); lis.querySelector<HTMLElement>(`[data-ver="${k}"]`)?.focus({ preventScroll: true }); return; }
    const i = cables.findIndex((k) => clave(k) === b.dataset.quita); cambiar(cables.filter((_, n) => n !== i)); di('Cable fuera.');
    (todos<HTMLElement>('[data-quita]', lis)[Math.min(i, cables.length - 1)] ?? red.querySelector<HTMLElement>('[data-izq]'))?.focus({ preventScroll: true });
  });

  /* ------------------------------------------------------- Pedido */
  const llenar = (l: Llegada, veces: number) => {
    const z = der(l.a); z.classList.add('llego'); void z.offsetWidth; z.classList.remove('pasa'); void z.offsetWidth; z.classList.add('pasa'); z.classList.toggle('doble', veces > 1);
    uno('[data-veces]', z).textContent = l.vuelta > 1 ? `Vuelta ${l.vuelta}` : veces > 1 ? `${veces} veces` : '';
    // Si llega otra vez, queda lo que ya estaba: el aviso dice cuántas.
    if (veces === 1 || l.vuelta) for (const [id, p] of Object.entries(l.puesto)) { const e = uno(`[data-casilla="${id}"]`, z); e.className = `e-${p.estado}`; uno('b', e).textContent = HIJO[p.estado](p); }
    estado.toques++;
  };
  function mostrar(r: Resultado) {
    const h: Hallazgo | undefined = r.hallazgos[0], n = r.hallazgos.length - 1, con = r.reciben.map((x) => HERR[x].nombre);
    panel.dataset.estado = r.bien ? 'bien' : 'mal';
    if (h) { que.textContent = h.que; como.textContent = `${h.como}${n > 0 ? ` Después queda${n > 1 ? 'n' : ''} ${n} ${n > 1 ? 'cosas' : 'cosa'} por revisar.` : ''}`; arregla.textContent = h.boton; arregla.hidden = false; di(h.tipo === 'vuelta' ? 'Uf, casi no para. Lo frené.' : 'Algo no llegó como debía. Mira abajo.'); ctx.zip('duda'); }
    else { const faltan = ORDEN.filter((x) => x !== 'formulario' && !r.reciben.includes(x)); que.textContent = `Llegó completo a ${lista(con)}. Se escribió una sola vez, en el formulario.`; como.textContent = faltan.length ? `Si también usas ${lista(faltan.map((x) => HERR[x].nombre.toLowerCase()))}, lleva un cable hasta ahí.` : 'Las cinco reciben el pedido. No queda nada por copiar.'; arregla.hidden = true; di(con.length > 1 ? `Llegó a ${con.length} herramientas y nadie copió nada.` : 'Llegó completo. Prueba con otra herramienta.'); ctx.zip('salta'); }
  }
  async function enviar() {
    if (manda.getAttribute('aria-disabled')) return;
    limpiar(); resultado = mandar(cables);
    const r = resultado, turnos = [...new Set(r.llegadas.map((l) => l.turno))], veces: Partial<Record<Id, number>> = {}, ms = r.frenado ? 430 : 720;
    manda.setAttribute('aria-disabled', 'true'); manda.textContent = 'Va en camino'; di('Ahí va el pedido 1042.');
    if (matchMedia('(max-width: 700px)').matches && red.getBoundingClientRect().top > innerHeight * 0.4) red.scrollIntoView({ block: 'start', behavior: ctx.calma ? 'auto' : 'smooth' });
    await sec.correr(async (pausa) => {
      if (!(await pausa(160))) return;
      for (const t of turnos) {
        const L = r.llegadas.filter((l) => l.turno === t), uni = [...new Map(L.map((l) => [l.cable, l])).values()];
        uni.forEach((l) => { rh.correr(l.de, l.a, ms); q(`[data-izq="${l.de}"]`).classList.add('pasa'); });
        if (!(await pausa(ms * 0.86))) return;
        L.forEach((l) => { veces[l.a] = (veces[l.a] ?? 0) + 1; llenar(l, veces[l.a]!); });
        if (L[0].vuelta) { vuelta.hidden = false; vuelta.textContent = `Vuelta ${L[0].vuelta}`; }
        if (!(await pausa(r.frenado ? 90 : 260))) return;
      }
      if (!(await pausa(180))) return;
      manda.removeAttribute('aria-disabled'); manda.textContent = 'Mandar otra vez'; mostrar(r);
    }, ctx.calma);
  }
  manda.addEventListener('click', () => { alUsar(); void enviar(); });
  arregla.addEventListener('click', () => { const h = resultado?.hallazgos[0]; if (!h) return; cambiar(h.arreglo, h.cable); void enviar(); manda.focus({ preventScroll: true }); });
  todos('[data-caso]', raiz).forEach((b) => b.addEventListener('click', () => { const x = CASOS.find((y) => y.id === b.dataset.caso)!; cambiar(x.arma(), null); void enviar(); }));
  q('[data-limpia]').addEventListener('click', () => { cambiar(INICIAL(), null); di('Como al principio: un cable puesto y un campo sin unir.'); });

  limpiar(); pintar();
  return {
    /** Resumen para la cotización. */
    resumen: () => (cables.length ? `Conexiones que probé: ${cables.map((k) => `${HERR[k.de].nombre} a ${HERR[k.a].nombre}`).join('; ')}.` : ''),
    medir: () => { rh.dibujar(); rc.dibujar(); },
    salir: () => { limpiar(); rh.soltar(false); rc.soltar(false); },
  };
}
/** Para el HTML: módulos de los dos lados. */
export const modulos = { sale: ORDEN, llega: ORDEN.filter((h) => HERR[h].entra.length), icono };
