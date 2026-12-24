import { escapar, limitar, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { LADOS, PASOS } from './contenido';
import { estado } from './estado';
import { FOTOS } from './fotos';
import { SELLOS, tramoDePaso } from './guion';
import { abrirTienda, agregar, CATALOGO, comoSeLee, confirmar, cuenta, datosDe, EJEMPLO, elegirEntrega, elegirPago, enBolsa, escribir, NOMBRE_PAGO, numero, otroCliente, partes, quitar, reponer, sinNada, soles, type Campo, type Datos, type Entrega, type IdProducto, type Pago, type Paso, type Pedido, type Tienda } from './logica';

const foto = (id: string, op?: string) => FOTOS[`${id}/${op}`] ?? FOTOS[Object.keys(FOTOS).find((k) => k.startsWith(id))!];
const lista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '');
/** Personas de muestra para quien no quiere escribir. */
const MUESTRAS: Datos[] = [{ nombre: 'Rosa', celular: '900 111 222', direccion: 'Jr. Las Flores 120' }, { nombre: 'Martín', celular: '900 333 444', direccion: 'Av. Los Jazmines 340' }, { nombre: 'Lucía', celular: '900 555 666', direccion: 'Calle Los Sauces 58' }];

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);
  const con3d = () => document.documentElement.classList.contains('con-3d');
  todos<HTMLImageElement>('[data-foto]', raiz).forEach((i) => { const f = foto(i.dataset.foto!); i.src = f.src; i.width = f.w; i.height = f.h; });

  /* --------------------------------------------------------- Entrada */
  let llevados: IdProducto[] = [];
  const lleva = q('[data-lleva]'), guia0 = lleva.textContent!;
  const contarLleva = () => {
    const n = llevados.length, p = llevados.map((id) => CATALOGO.find((c) => c.id === id)!);
    const distintos = [...new Set(p.map((c) => c.nombre.toLowerCase()))].reverse(), vistos = distintos.slice(0, 3);
    lleva.textContent = n ? `Zip lleva ${n}: ${lista(n > vistos.length && distintos.length > 3 ? [...vistos, 'más'] : vistos)}. Suma ${soles(p.reduce((s, c) => s + c.precio, 0))}.` : con3d() ? guia0 : 'Toca lo que quieras llevar.';
  };
  const llevar = (id: IdProducto | '') => { if (id) llevados.push(id); else llevados = []; contarLleva(); };
  estado.alLlevar = llevar;
  todos<HTMLButtonElement>('[data-corre]', raiz).forEach((b) => b.addEventListener('click', () => (estado.empuje = +b.dataset.corre!)));
  q('[data-elige]').addEventListener('click', () => { if (con3d()) estado.elige = 1; else llevar(CATALOGO[Math.floor(Math.random() * 6)].id); });
  todos<HTMLButtonElement>('[data-plano-id]', raiz).forEach((b) => b.addEventListener('click', () => llevar(b.dataset.planoId as IdProducto)));

  /* ---------------------------------------------------- Guía de envío */
  const guia = q('[data-guia]'), lineas = todos('[data-paso]', raiz), estadoV = q('[data-valor="3"]'), estadoN = q('[data-nota="3"]'), estadoS = q('[data-sello="3"]');
  let paso = -2, sellos = -1;
  const guiar = () => {
    const P = ctx.tramo('pasos'), n = P.entra < 0.55 ? -1 : tramoDePaso(P.dentro), s = n < 0 ? 0 : SELLOS.filter((c) => P.dentro >= c).length;
    if (n !== paso) {
      paso = n;
      lineas.forEach((e, i) => { e.classList.toggle('escrito', n >= i); e.classList.toggle('activo', n === i || (i === 3 && n === 4) || (i === 0 && n < 0)); });
      const fin = n === 4;
      estadoV.textContent = fin ? 'Entregado' : PASOS[3].valor; estadoS.textContent = fin ? 'Recibido' : PASOS[3].sello;
      estadoN.textContent = fin ? 'Llegó a su puerta y el pedido queda cerrado en tu lista.' : PASOS[3].nota;
    }
    if (s !== sellos) {
      const suma = s > sellos && sellos >= 0; sellos = s;
      lineas.forEach((e, i) => e.classList.toggle('sellado', s > i)); guia.classList.toggle('entregada', s > 4);
      if (suma && !ctx.calma) { ctx.golpe(s > 4 ? 0.9 : 0.4); guia.classList.remove('golpe'); void guia.offsetWidth; guia.classList.add('golpe'); }
    }
  };

  /* ---------------------------------------- Por chat o por la tienda */
  const vaiven = q<HTMLInputElement>('[data-vaiven]'), lados = todos<HTMLButtonElement>('[data-lado]', raiz), ej = q('.comercio-ejemplo'), diceEj = q('[data-dice-ej]'), nEj = q('[data-cuenta]'), tEj = q('[data-cuenta-t]');
  let manual = false, lado = 0, vistoN = 10;
  const contarEj = (n: number, uno: boolean) => { const v = uno ? 1 : n; if (v === vistoN && tEj.textContent === (uno ? 'pedido' : v === 1 ? 'mensaje' : 'mensajes')) return; vistoN = v; nEj.textContent = String(v); tEj.textContent = uno ? 'pedido' : v === 1 ? 'mensaje' : 'mensajes'; };
  const voltear = (v: number, mueve = true) => {
    v = limitar(v); estado.meta = v; if (mueve) vaiven.value = String(Math.round(v * 100)); vaiven.style.setProperty('--v', v.toFixed(3));
    const l = v > 0.5 ? 1 : 0;
    vaiven.setAttribute('aria-valuetext', l ? 'Por tu tienda' : 'Por chat');
    if (l !== lado) { lado = l; lados.forEach((b, i) => b.setAttribute('aria-pressed', String(i === l))); ej.classList.toggle('por-tienda', !!l); diceEj.textContent = LADOS[l]; if (!con3d()) contarEj(l ? 1 : 10, !!l); }
  };
  vaiven.addEventListener('input', () => { manual = true; voltear(+vaiven.value / 100, false); });
  lados.forEach((b) => b.addEventListener('click', () => { manual = true; voltear(+b.dataset.lado!); }));
  estado.alVoltear = () => { manual = true; voltear(lado ? 0 : 1); };

  const alDesplazar = () => {
    guiar();
    // Al recorrer el tramo el pedido se pliega solo; si mueves el control, manda el tuyo.
    const E = ctx.tramo('ejemplo');
    if (E.entra < 0.4 || ctx.tramo('demo').entra > 0.95) manual = false;
    if (!manual) voltear(E.entra < 1 ? 0 : (E.dentro - 0.36) / 0.44);
  };

  /* ------------------------------------------------------------ Demo */
  let t: Tienda = abrirTienda(), muestra = 0, otros = 0;
  const estante = q('[data-estante]'), form = q<HTMLFormElement>('[data-pedido]'), ulBolsa = q('[data-lineas]'), globo = q('[data-dice]'), aviso = q('[data-aviso]'), totales = q('[data-totales]'), confirma = q<HTMLButtonElement>('[data-confirma]'), boletas = q('[data-boletas]'), impresora = q('[data-impresora]'), repone = q('[data-repone]');
  const teclas = new Map(todos<HTMLButtonElement>('[data-sku]', raiz).map((b) => [b.dataset.sku!, b]));
  const campos = Object.fromEntries(todos('[data-campo]', form).map((e) => [e.dataset.campo!, e])) as Record<Campo, HTMLElement | undefined>;
  const marcar = (c?: Campo) => { for (const e of Object.values(campos)) e?.classList.remove('falta'); todos<HTMLInputElement>('input', form).forEach((i) => i.removeAttribute('aria-invalid')); const e = c && campos[c]; if (e) { void e.offsetWidth; e.classList.add('falta'); const i = uno<HTMLInputElement>('input', e); i.setAttribute('aria-invalid', 'true'); i.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', behavior: ctx.calma ? 'auto' : 'smooth' }); } };
  const animar = (e: Element | null | undefined, c: string) => { if (!e || ctx.calma) return; e.classList.remove(c); void (e as HTMLElement).offsetWidth; e.classList.add(c); };
  const imagenDe = (sku: string) => teclas.get(sku)?.closest('.articulo')?.querySelector('img') ?? null;

  function pintarEstante(cambio?: string) {
    for (const [sku, b] of teclas) {
      const hay = t.hay[sku], n = enBolsa(t, sku), dice = hay ? `hay ${hay}` : 'no hay';
      uno('[data-hay]', b).textContent = dice;
      if (hay) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
      if (n) b.dataset.lleva = String(n); else delete b.dataset.lleva;
      uno('[data-ya]', b).textContent = n ? `, llevas ${n}` : '';
      if (sku === cambio) animar(b, 'cambia');
    }
    for (const p of CATALOGO) uno(`[data-producto="${p.id}"]`, estante).classList.toggle('agotado', p.opciones.every((o) => !t.hay[`${p.id}/${o.id}`]));
    repone.classList.toggle('urge', sinNada(t));
  }
  function pintarBolsa(nueva?: string) {
    const foco = document.activeElement as HTMLElement | null, era = foco && ulBolsa.contains(foco) ? [foco.closest<HTMLElement>('[data-linea]')?.dataset.linea, foco.dataset.mas !== undefined ? '[data-mas]' : '[data-menos]'] : null;
    ulBolsa.innerHTML = t.bolsa.map(({ sku, n }) => { const [id, op] = sku.split('/'), f = foto(id, op), nom = comoSeLee(sku); return `<li data-linea="${sku}" class="${sku === nueva ? 'nueva' : ''}"><img src="${f.src}" alt="" width="${f.w}" height="${f.h}"><span>${nom[0].toUpperCase()}${nom.slice(1)}</span><div class="bolsa__cuantos"><button type="button" data-menos aria-label="Quitar 1: ${nom}">−</button><output aria-label="Cantidad">${n}</output><button type="button" data-mas aria-label="Agregar 1: ${nom}" ${n >= t.hay[sku] ? 'aria-disabled="true"' : ''}>+</button></div></li>`; }).join('') || '<li class="vacia">Vacía por ahora.</li>';
    if (era) (ulBolsa.querySelector<HTMLElement>(`[data-linea="${era[0]}"] ${era[1]}`) ?? ulBolsa.querySelector<HTMLElement>('button') ?? confirma).focus({ preventScroll: true });
    const c = cuenta(t);
    totales.innerHTML = c.unidades ? `<div><dt>Productos</dt><dd>${soles(c.subtotal)}</dd></div>${t.entrega === 'envio' ? `<div><dt>Envío</dt><dd>${c.envio ? soles(c.envio) : 'Gratis'}</dd></div>` : ''}<div class="total"><dt>Total</dt><dd>${soles(c.total)}</dd></div>` : '';
    totales.hidden = !c.unidades;
    confirma.textContent = c.unidades ? `Confirmar por ${soles(c.total)}` : 'Confirmar pedido';
    estado.unidades = c.unidades;
    todos<HTMLInputElement>('[type="radio"]', form).forEach((i) => { i.checked = (i.name === 'entrega' ? t.entrega : t.pago) === i.value; });
    campos.direccion!.hidden = t.entrega !== 'envio';
    uno('[value="efectivo"]', form).closest('label')!.classList.toggle('no-vale', t.entrega === 'envio');
  }
  const flota = q('[data-flota]'), flotaT = uno('span', flota); let reloj = 0;
  const flotar = () => {
    const c = globo.getBoundingClientRect(), visto = c.top < innerHeight - 24 && c.bottom > 70;
    clearTimeout(reloj); flota.hidden = visto; if (visto) return;
    flotaT.textContent = globo.textContent; reloj = window.setTimeout(() => (flota.hidden = true), 4400);
  };
  uno('button', flota).addEventListener('click', () => { flota.hidden = true; q('.bolsa').scrollIntoView({ block: 'start', behavior: ctx.calma ? 'auto' : 'smooth' }); q('#t-bolsa').focus({ preventScroll: true }); });
  /** Todo cambio pasa por aquí: nuevas reglas, nuevo dibujo y lo que Zip dice. */
  function aplicar(r: Paso, op: { nueva?: string; cambia?: string; gesto?: boolean } = {}) {
    t = r.t; globo.textContent = r.dice; aviso.textContent = '';
    pintarEstante(op.cambia); pintarBolsa(op.nueva);
    if (op.gesto !== false) ctx.zip(r.bien ? 'asiente' : 'duda');
  }
  const meter = (sku: string) => {
    const r = agregar(t, sku); marcar();
    if (r.bien) { const [id, op] = sku.split('/') as [IdProducto, string]; estado.cola.push({ id, color: op }); animar(imagenDe(sku), 'salta'); }
    aplicar(r, { nueva: r.bien && enBolsa(r.t, sku) === 1 ? sku : undefined, gesto: !r.bien || !con3d() }); flotar();
  };
  estante.addEventListener('click', (e) => { const s = (e.target as HTMLElement).closest<HTMLElement>('[data-sku]')?.dataset.sku; if (s) meter(s); });
  ulBolsa.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'), s = b?.closest<HTMLElement>('[data-linea]')?.dataset.linea; if (!b || !s) return; if (b.dataset.mas !== undefined) meter(s); else aplicar(quitar(t, s), { gesto: false }); });
  form.addEventListener('change', (e) => {
    const i = e.target as HTMLInputElement; if (i.type !== 'radio') return;
    const r = i.name === 'entrega' ? elegirEntrega(t, i.value as Entrega) : elegirPago(t, i.value as Pago); aplicar(r, { gesto: !r.bien }); marcar();
    if (!r.bien) { aviso.textContent = r.dice; }
  });
  form.addEventListener('input', (e) => { const i = e.target as HTMLInputElement; if (i.type === 'radio') return; t = escribir(t, i.name as keyof Datos, i.value); i.closest('.falta')?.classList.remove('falta'); i.removeAttribute('aria-invalid'); aviso.textContent = ''; });
  q('[data-otro]').addEventListener('click', () => {
    // La primera vez, si no tienes nada en juego, se lleva algo que se acaba.
    const r = otroCliente(t, t.bolsa.length || otros++ ? Math.random() : 0.06); if (r.sku) animar(imagenDe(r.sku), 'se-va');
    aplicar(r, { cambia: r.sku }); flotar();
  });
  repone.addEventListener('click', () => { aplicar(reponer(t)); flotar(); });
  q('[data-rellena]').addEventListener('click', () => {
    const m = MUESTRAS[muestra++ % MUESTRAS.length]; if (!t.entrega) t = elegirEntrega(t, 'envio').t; if (!t.pago) t = elegirPago(t, 'billetera').t;
    for (const k of ['nombre', 'celular', 'direccion'] as const) { t = escribir(t, k, m[k]); uno<HTMLInputElement>(`[name="${k}"]`, form).value = m[k]; }
    marcar(); aviso.textContent = ''; pintarBolsa(); globo.textContent = t.bolsa.length ? 'Datos listos. Revisa y confirma.' : 'Datos listos. Ahora elige algo del estante.';
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const r = confirmar(t); if (!r.pedido) { aplicar(r); aviso.textContent = r.dice; marcar(r.falta === 'bolsa' ? undefined : r.falta); if (r.falta === 'bolsa') { const s = todos<HTMLButtonElement>('[data-sku]:not([aria-disabled])', estante)[0]; (s ?? repone).focus({ preventScroll: true }); estante.scrollIntoView({ block: 'nearest', behavior: ctx.calma ? 'auto' : 'smooth' }); } return; }
    form.reset(); marcar(); aplicar(r, { gesto: false }); ctx.zip('salta'); imprimir(r.pedido); elegido = t.pedidos.length - 1; hilar();
    ctx.apuntar(`En la tienda de muestra hice ${t.pedidos.length === 1 ? '1 pedido' : `${t.pedidos.length} pedidos`}. El último: ${r.pedido.lineas.map((l) => comoSeLee(l.sku, l.n)).join(' y ')}, con ${r.pedido.entrega === 'envio' ? 'envío' : 'recojo en tienda'} y pago con ${NOMBRE_PAGO[r.pedido.pago].toLowerCase()}.`);
  });
  // Al lado de los papeles queda el lugar del siguiente.
  const otro = document.createElement('li'); otro.className = 'boleta--otro'; otro.innerHTML = '<p>Haz otro pedido y se suma aquí. El estante ya bajó.</p><button type="button" class="tecla tecla--oscura">Hacer otro pedido</button>';
  uno('button', otro).addEventListener('click', () => { estante.scrollIntoView({ block: 'center', behavior: ctx.calma ? 'auto' : 'smooth' }); uno<HTMLElement>('[data-sku]:not([aria-disabled])', estante)?.focus({ preventScroll: true }); });
  /** El pedido sale en papel con lo que hace falta para prepararlo. */
  function imprimir(p: Pedido) {
    const li = document.createElement('li'), envio = p.entrega === 'envio', d = p.datos, cel = d.celular.replace(/(\d{3})(?=\d)/g, '$1 ');
    li.className = 'boleta sale';
    const tareas = [...p.lineas.map((l) => [`Separar ${comoSeLee(l.sku, l.n)}`, p.quedan[l.sku] ? `${p.quedan[l.sku] === 1 ? 'Queda 1' : `Quedan ${p.quedan[l.sku]}`} en el estante` : 'Era lo último: toca reponer']), envio ? ['Empacar y pegar la etiqueta', d.direccion] : ['Dejar en el mostrador', p.pago === 'efectivo' ? `Cobrar ${soles(p.total)} al entregar` : 'Ya está pagado']];
    li.innerHTML = `<div class="boleta__papel"><h4>Pedido ${numero(p.n)}</h4><span class="boleta__estado" data-estado-b>Por preparar</span>
      <dl>${p.lineas.map((l) => `<div><dt>${comoSeLee(l.sku, l.n)}</dt><dd>${soles(partes(l.sku).p.precio * l.n)}</dd></div>`).join('')}${envio ? `<div><dt>Envío</dt><dd>${p.envio ? soles(p.envio) : 'Gratis'}</dd></div>` : ''}<div class="total"><dt>${p.pago === 'efectivo' ? 'Por cobrar' : 'Pagado'}</dt><dd>${soles(p.total)}</dd></div></dl>
      <div class="boleta__quien"><b>${escapar(d.nombre)}, ${cel}</b>${envio ? `Envío a ${escapar(d.direccion)}` : 'Recoge en la tienda'}. ${NOMBRE_PAGO[p.pago]}.</div>
      <div class="boleta__tareas" role="group" aria-label="Para preparar el pedido ${numero(p.n)}"><p>Para prepararlo</p>${tareas.map(([a, b]) => `<label><input type="checkbox"><span>${a}<small>${escapar(b)}</small></span></label>`).join('')}</div></div>`;
    const cajas = todos<HTMLInputElement>('[type="checkbox"]', li), est = uno('[data-estado-b]', li);
    li.addEventListener('change', () => { const n = cajas.filter((c) => c.checked).length, fin = n === cajas.length; li.classList.toggle('lista', fin); est.textContent = fin ? (envio ? 'Listo para enviar' : 'Listo para recoger') : n ? 'Preparando' : 'Por preparar'; if (fin) ctx.zip('asiente'); });
    boletas.prepend(li); if (!otro.isConnected) boletas.append(otro);
    const n = t.pedidos.length; impresora.textContent = n === 1 ? 'Salió el pedido 001. Marca lo que vas preparando.' : `Van ${n} pedidos. El más nuevo está primero.`;
    requestAnimationFrame(() => { q('.impresora').scrollIntoView({ block: matchMedia('(max-width: 700px)').matches ? 'start' : 'center', behavior: ctx.calma ? 'auto' : 'smooth' }); q('#t-equipo').focus({ preventScroll: true }); });
  }

  /* ----------------------------------------------------------- Hilos */
  const hilos = q('[data-hilos]'), ulDatos = q('[data-datos]'), preguntas = q('[data-preguntas]'), svg = q<SVGSVGElement>('[data-svg]'), metro = q('[data-metro]'), lee = q('[data-lee]'), lee0 = lee.textContent!;
  let elegido = 0, sigue = -1;
  function hilar() {
    const propios = t.pedidos.length > 0, P = propios ? t.pedidos : [EJEMPLO], p = P[Math.min(elegido, P.length - 1)], D = datosDe(p), suma = P.reduce((s, x) => s + datosDe(x).length, 0);
    q('[data-suma]').textContent = String(suma);
    q('[data-suma-t]').textContent = !propios ? 'preguntas que nadie hizo' : P.length === 1 ? 'preguntas que nadie hizo en tu pedido' : `preguntas que nadie hizo en tus ${P.length} pedidos`;
    q('[data-muestra]').hidden = propios;
    metro.innerHTML = P.map((x, i) => { const n = datosDe(x).length; return `<button type="button" style="--n:${n}" data-pedido-n="${i}" aria-pressed="${x === p}">${propios ? `Pedido ${numero(x.n)}` : 'De muestra'}<small>${n} preguntas</small></button>`; }).join('');
    medirCinta(suma);
    ulDatos.innerHTML = D.map((d, i) => `<li><button type="button" class="hilos__dato" data-i="${i}" aria-pressed="false"><span>${d.dato}</span><b>${escapar(d.valor)}</b></button></li>`).join('');
    const col = (quien: string, titulo: string) => `<h3>${titulo}</h3><ul>${D.map((d, i) => (d.quien === quien ? `<li><div class="hilos__pregunta ${d.quien}" data-q="${i}">${d.pregunta}</div></li>` : '')).join('')}</ul>`;
    preguntas.innerHTML = col('cliente', 'Tu cliente no tuvo que preguntar') + col('tienda', 'Tú no tuviste que pedir');
    sigue = -1; hilos.classList.remove('sigue'); lee.textContent = lee0;
    trazar();
  }
  /** Un centímetro de cinta por pregunta. Los números van fuera de lo ya medido, cada cinco. */
  let medido = 0;
  function medirCinta(n = medido) {
    medido = n; const w = metro.clientWidth - 2 * parseFloat(getComputedStyle(metro).paddingLeft); if (w <= 0) return;
    const u = Math.max(9, Math.min(58, w / Math.max(24, n + 2)));
    metro.style.setProperty('--u', `${u.toFixed(2)}px`); todos('.metro__n', metro).forEach((e) => e.remove());
    for (let k = Math.ceil((n + 0.5) / 5) * 5; k * u < w && k < 100; k += u < 14 ? 10 : 5) { const e = document.createElement('i'); e.className = 'metro__n'; e.style.setProperty('--k', String(k)); e.style.fontStyle = 'normal'; e.textContent = String(k); e.setAttribute('aria-hidden', 'true'); metro.append(e); }
  }
  /** Los hilos van de cada dato al botón de su pregunta. Se miden en pantalla: sirven en cualquier ancho. */
  function trazar() {
    const c = hilos.getBoundingClientRect(); if (!c.width) return;
    const D = todos('[data-i]', ulDatos), quien = (e: Element) => (e.classList.contains('tienda') ? ' tienda' : ''), chico = c.width < 640;
    svg.setAttribute('viewBox', `0 0 ${c.width} ${c.height}`);
    svg.innerHTML = D.map((d, i) => {
      const p = uno(`[data-q="${i}"]`, preguntas), a = d.getBoundingClientRect(), b = p.getBoundingClientRect(), x1 = a.right - c.left - (chico ? 8 : 16), y1 = a.top - c.top + a.height / 2, x2 = b.left - c.left + (chico ? 14 : 21), y2 = b.top - c.top + b.height / 2, m = (x2 - x1) * 0.52, k = quien(p), r = chico ? 7 : 9.5;
      const l = `M${x1.toFixed(1)} ${y1.toFixed(1)}C${(x1 + m).toFixed(1)} ${y1.toFixed(1)} ${(x2 - m).toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      return `<g style="--i:${i}"><mask id="h-m${i}" maskUnits="userSpaceOnUse" x="0" y="0" width="${c.width}" height="${c.height}"><path class="h-tapa" pathLength="1" d="${l}"/></mask><circle class="h-ojal${k}" cx="${x2}" cy="${y2}" r="${r}"/><circle class="h-agujero" cx="${x2 - r * 0.36}" cy="${y2}" r="${r * 0.2}"/><circle class="h-agujero" cx="${x2 + r * 0.36}" cy="${y2}" r="${r * 0.2}"/><g mask="url(#h-m${i})"><path class="h-hilo${k}" data-h="${i}" d="${l}"/></g><circle class="h-ojal${k}" cx="${x1}" cy="${y1}" r="${r * 0.44}"/></g>`;
    }).join('');
    seguirHilo(sigue);
  }
  function seguirHilo(i: number) {
    hilos.classList.toggle('sigue', i >= 0);
    todos('[data-h]', svg).forEach((e, k) => e.classList.toggle('viva', k === i)); todos('[data-q]', preguntas).forEach((e) => e.classList.toggle('viva', +e.dataset.q! === i));
  }
  ulDatos.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (!b) return;
    const i = +b.dataset.i!; sigue = sigue === i ? -1 : i; todos('[data-i]', ulDatos).forEach((x, k) => x.setAttribute('aria-pressed', String(k === sigue))); seguirHilo(sigue);
    lee.textContent = sigue < 0 ? lee0 : `«${uno('b', b).textContent}» ya venía en el pedido. ${uno(`[data-q="${i}"]`, preguntas).classList.contains('tienda') ? 'No tuviste que escribir' : 'Nadie tuvo que escribirte'}: ${uno(`[data-q="${i}"]`, preguntas).textContent}`;
  });
  ulDatos.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (b && e.pointerType === 'mouse') seguirHilo(+b.dataset.i!); });
  ulDatos.addEventListener('pointerleave', () => seguirHilo(sigue));
  metro.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pedido-n]'); if (!b) return; elegido = +b.dataset.pedidoN!; hilar(); uno<HTMLElement>(`[data-pedido-n="${elegido}"]`, metro).focus({ preventScroll: true }); hilos.classList.remove('cose'); void hilos.offsetWidth; hilos.classList.add('cose'); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { trazar(); medirCinta(); }).observe(hilos);
  if ('IntersectionObserver' in window) new IntersectionObserver((v) => v.forEach((x) => hilos.classList.toggle('cose', x.isIntersecting)), { threshold: 0.12 }).observe(hilos); else hilos.classList.add('cose');

  /* ---------------------------------------------------------- Cierre */
  const cta = q('[data-cta]');
  for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(ev, () => (estado.boton = v));

  pintarEstante(); pintarBolsa(); hilar(); contarLleva(); voltear(0);
  return {
    alDesplazar,
    alEntrar: () => { contarLleva(); alDesplazar(); },
    alSalir: () => { flota.hidden = true; estado.boton = 0; estado.empuje = estado.elige = 0; estado.cola.length = 0; llevar(''); manual = false; voltear(0); },
    cuadro: () => contarEj(estado.mensajes, estado.junto),
  };
};
