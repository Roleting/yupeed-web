import { limitar, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { iniciarDemo } from './demo';
import type Comercial from './escena';
import { estado } from './estado';
import { Cintas, contarCamino } from './grafico';
import { atender, diaDe, EJEMPLOS, ejemploEn, FINAL, HOY0, leerEjemplo, marcar, PAPELES, soles, sumar, turnos, type Cotizacion } from './logica';

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);
  let activa = false;

  /* --------------------------------------------------------- Entrada */
  let cifras = '';
  const marca = q('[data-marca]'), teclas = todos<HTMLButtonElement>('[data-cifra]', raiz);
  const papel = q('[data-papel]');
  const miles = (c: string) => `S/ ${(c || '0').replace(/\B(?=(\d{3})+$)/g, ',')}`;
  const dice = (a: string, b: string) => { marca.replaceChildren(...[a, b].flatMap((t, i) => { const s = document.createElement('span'); s.textContent = t; return i ? [' ', s] : [s]; })); };
  const borrar = () => { if (!cifras) return; cifras = ''; estado.cinta = [miles('')]; estado.cortes++; papel.textContent = miles(''); dice('Zip cortó el papel.', 'Marca otro monto.'); letrero(); };
  const pulsar = (d: number) => {
    if (d > 9) return borrar();
    const antes = cifras;
    cifras = marcar(cifras, d); estado.cifra = d; estado.marcas++;
    if (cifras === antes) { if (cifras) dice(`${soles(+cifras * 100)}.`, 'Ya no entran más cifras.'); return; }
    estado.cinta = [...estado.cinta.slice(-7), miles(cifras)]; papel.textContent = miles(cifras);
    dice(`${soles(+cifras * 100)}, impreso.`, '¿A quién se lo mandas?'); letrero();
  };
  estado.alPulsar = pulsar;
  // Una sola parada del tabulador; adentro se recorre con las flechas.
  teclas.forEach((b, i) => {
    b.tabIndex = i ? -1 : 0;
    b.addEventListener('keydown', (e) => {
      const n = teclas[i + ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: i > 5 ? 9 - i : 3, ArrowUp: i === 9 ? -2 : -3 }[e.key] ?? 99)];
      if (!n) return;
      e.preventDefault(); teclas.forEach((t) => (t.tabIndex = t === n ? 0 : -1)); n.focus();
    });
    b.addEventListener('click', () => pulsar(+b.dataset.cifra!));
    b.addEventListener('focus', () => (estado.foco = b.matches(':focus-visible') ? +b.dataset.cifra! : -1));
    b.addEventListener('blur', () => (estado.foco = -1));
  });
  q('[data-borra]').addEventListener('click', borrar);
  // El teclado físico también marca, salvo que se esté escribiendo en un campo.
  addEventListener('keydown', (e) => {
    if (!activa || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]') || ctx.tramo('entrada').sale > 0.5 || !document.getElementById('menu')?.hidden) return;
    if (/^[0-9]$/.test(e.key)) pulsar(+e.key); else if (e.key === 'Backspace' && cifras) { e.preventDefault(); borrar(); }
  });

  /* ----------------------------------------------------------- Pasos */
  const pasos = q('.comercial-pasos'), tira = q('[data-tira]'), hoja = q('[data-hoja]'), boca = q('.comercial-boca__hueco'), sello = q('[data-sello]'), lis = todos('.comercial-paso', raiz), T = estado.tira;
  let topeTira = 0, altoTira = 0, ejeTira = 0, trozos: [number, number][] = [];
  const medir = () => {
    if (!tira.offsetWidth) return;
    T.ancho = tira.offsetWidth; T.ranura = boca.offsetTop; T.arriba = tira.offsetTop;
    topeTira = pasos.offsetTop + tira.offsetTop; altoTira = tira.offsetHeight; ejeTira = tira.offsetLeft + T.ancho / 2;
    estado.hoja.alto = hoja.offsetHeight; estado.hoja.y = parseFloat(getComputedStyle(hoja).top) || 0;
    trozos = lis.map((l) => [l.offsetTop, l.offsetTop + l.offsetHeight]);
    let x = 0, y = 0;
    for (let e: HTMLElement | null = sello; e && e !== tira; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
    estado.sello.x = x + sello.offsetWidth / 2 - T.ancho / 2; estado.sello.y = y + sello.offsetHeight / 2;
  };
  if ('ResizeObserver' in window) { const o = new ResizeObserver(medir); [tira, hoja, boca, raiz].forEach((e) => o.observe(e)); }
  addEventListener('resize', medir);

  /** La tira de la página va pegada a la ranura de Zip en cada cuadro, aunque la cámara todavía se esté acercando. */
  const O = { x: 0, y: 0, k: 1 };
  let puesta = '', oculta = false;
  const pegar = () => {
    const arriba = topeTira - scrollY, fuera = arriba + altoTira < -20 || arriba > innerHeight * 2;
    if (fuera !== oculta) { oculta = fuera; tira.style.opacity = fuera ? '0' : ''; }
    if (fuera || !ctx.escena<Comercial>()?.boca(O)) return;
    const x0 = ejeTira, k = O.k / T.ancho, exacta = Math.abs(k - 1) < 0.004 && Math.abs(O.x - x0) < 0.7 && Math.abs(O.y - T.ranura) < 0.7;
    const t = exacta ? '' : `translate(${(O.x - x0).toFixed(2)}px, ${(O.y + k * (arriba - T.ranura) - arriba).toFixed(2)}px) scale(${k.toFixed(4)})`;
    if (t !== puesta) { puesta = t; tira.style.transform = t; }
  };
  /** La hoja que se dobla lleva impreso lo mismo que la de la página. */
  const calcas = todos('[data-calca]', hoja), chapa = q('.comercial-hoja__n b'), filas = todos('.comercial-hoja__f', hoja);
  estado.calcar = (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.textBaseline = 'alphabetic';
    x.fillStyle = getComputedStyle(chapa).backgroundColor; x.beginPath(); x.roundRect(chapa.offsetLeft, chapa.offsetTop, chapa.offsetWidth, chapa.offsetHeight, parseFloat(getComputedStyle(chapa).borderRadius)); x.fill();
    for (const f of filas) { const s = getComputedStyle(f); x.fillStyle = s.borderTopColor; x.fillRect(f.offsetLeft, f.offsetTop, f.offsetWidth, parseFloat(s.borderTopWidth)); }
    for (const e of calcas) {
      const s = getComputedStyle(e), der = s.textAlign === 'right', px = parseFloat(s.paddingLeft) || 0, py = parseFloat(s.paddingTop) || 0;
      x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; x.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing; x.fillStyle = s.color; x.textAlign = der ? 'right' : 'left';
      const m = x.measureText(e.textContent!), asc = m.fontBoundingBoxAscent, alto = asc + m.fontBoundingBoxDescent, lh = parseFloat(s.lineHeight) || alto;
      x.fillText(e.textContent!, e.offsetLeft + (der ? e.offsetWidth : px), e.offsetTop + py + (lh - alto) / 2 + asc);
    }
  };

  /* --------------------------------------------------------- Ejemplo */
  const dia = q<HTMLInputElement>('[data-dia]'), palanca = q<HTMLButtonElement>('[data-seguimiento]'), lee = q('[data-lee]'), esDia = q('[data-es-dia]'), papeles = todos('[data-papeles] li', raiz), fijoEj = q('.comercial-ejemplo__fijo');
  let mando = false, visto = '';
  const ponerEjemplo = (d: number, s: boolean) => {
    if (`${d}${s}` === visto) return;
    visto = `${d}${s}`;
    estado.dia = d; estado.seguimiento = s; estado.papeles = ejemploEn(d, s);
    dia.value = String(d); dia.setAttribute('aria-valuetext', diaDe(d)); palanca.setAttribute('aria-checked', String(s));
    esDia.textContent = `Es ${diaDe(d)}.`; lee.textContent = leerEjemplo(d, s);
    raiz.classList.toggle('con-seguimiento', s);
    papeles.forEach((li, i) => { const e = estado.papeles[i]; li.style.setProperty('--asoma', String(e.alto)); li.className = `${e.cerrada ? 'cerrada' : ''}${e.turno ? ' toca' : ''}`; uno('[data-e]', li).textContent = e.turno ? `${e.turno}. ${e.estado}` : e.estado; });
  };
  dia.addEventListener('input', () => { mando = true; ponerEjemplo(+dia.value, estado.seguimiento); });
  palanca.addEventListener('click', () => { mando = true; ponerEjemplo(estado.dia, !estado.seguimiento); });
  estado.alElegirPapel = (i) => { const p = PAPELES[i], e = estado.papeles[i]; lee.textContent = `${p.cliente}, ${p.que.toLowerCase()}, ${soles(p.total)}. ${e.estado}.${e.turno ? ` Va en el lugar ${e.turno} de tu lista de hoy.` : ''}`; };
  ponerEjemplo(3, false);

  /* --------------------------------------------------------- Gráfico */
  let qs: Cotizacion[] = EJEMPLOS, hoy = HOY0, elegida = -1, cuantas = 0, suma = 0;
  const rango = q<HTMLInputElement>('[data-hoy]'), toca = q('[data-toca]'), tocaT = q('[data-toca-t]'), atiende = q<HTMLButtonElement>('[data-atiende]'), manana = q<HTMLButtonElement>('[data-manana]'), caminos = q('[data-caminos]'), cam = q('[data-camino]');
  const cintas = new Cintas(q('[data-cintas]'), (n) => elegir(n));
  const elegir = (n: number) => { elegida = elegida === n ? -1 : n; grafico(); };
  function grafico(aviso = '') {
    const t = turnos(qs, hoy), [p, ...resto] = t;
    toca.textContent = p ? `A ${p.q.cliente}` : 'A nadie'; toca.style.setProperty('--largo', String(Math.max(7, toca.textContent.length)));
    tocaT.textContent = `${aviso}${p ? `${p.motivo} Son ${soles(p.q.total)}.${resto.length ? ` Después, ${resto.slice(0, 2).map((r) => r.q.cliente).join(' y ')}.` : ''}` : hoy === FINAL ? 'Pasaron dos semanas y no queda nadie esperando.' : 'Nadie espera nada de ti. Pasa un día y mira qué cambia.'}`;
    atiende.hidden = !p; if (p) atiende.textContent = p.tipo === 'responder' ? 'Ya le respondí' : 'Mandarle un recordatorio';
    rango.value = String(hoy); rango.setAttribute('aria-valuetext', diaDe(hoy)); q('[data-hoy-o]').textContent = `${diaDe(hoy)}${hoy >= 7 ? ', segunda semana' : ''}`; manana.disabled = hoy >= FINAL;
    caminos.replaceChildren(...qs.filter((c) => c.dia <= hoy).map((c) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c.cliente; b.className = c.ejemplo ? 'ej' : 'tuya'; b.setAttribute('aria-pressed', String(c.n === elegida)); b.addEventListener('click', () => { elegir(c.n); caminos.querySelectorAll('button').forEach((x) => { if (x.textContent === c.cliente && x.className === b.className) x.focus({ preventScroll: true }); }); }); return b; }));
    const e = qs.find((c) => c.n === elegida) ?? p?.q ?? qs[0];
    cam.textContent = contarCamino(e, hoy);
    cintas.poner(qs, hoy, ctx.calma, elegida);
  }
  const pasarA = (d: number) => { hoy = limitar(d, HOY0, FINAL); grafico(); demo.hoy(hoy); };
  rango.addEventListener('input', () => pasarA(+rango.value));
  manana.addEventListener('click', () => { pasarA(hoy + 1); if (manana.disabled) rango.focus({ preventScroll: true }); });
  atiende.addEventListener('click', () => {
    const [p] = turnos(qs, hoy);
    if (!p) return;
    qs = qs.map((c) => (c.n === p.q.n ? atender(c, hoy) : c));
    grafico(p.tipo === 'responder' ? `Listo: le respondiste a ${p.q.cliente} y ahora le toca decidir. ` : `Recordatorio enviado a ${p.q.cliente}. `);
    if (atiende.hidden) manana.focus({ preventScroll: true });
  });
  q('[data-otra-vez]').addEventListener('click', () => { qs = qs.map((c) => ({ ...c, atenciones: [] })); elegida = -1; pasarA(HOY0); });
  // Cambió el ancho disponible (o la vista se acaba de mostrar): se vuelve a dibujar sin animar.
  let anchoG = 0;
  if ('ResizeObserver' in window) new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w && w !== anchoG) { anchoG = w; cintas.poner(qs, hoy, true, elegida); } }).observe(q('[data-cintas]'));

  /* ------------------------------------------------------------ Demo */
  const demo = iniciarDemo(raiz, ctx, {
    hoy: () => hoy,
    envia: (e) => { qs = sumar(qs, e.cliente, e.total, e.vigencia, hoy); cuantas++; suma += e.total; elegida = -1; grafico(); letrero(); return qs.at(-1)!.n; },
  });

  /* ---------------------------------------------------------- Cierre */
  function letrero() {
    const n = suma ? Math.floor(suma / 100) : +cifras;
    estado.letrero = n ? `S/ ${String(n).replace(/\B(?=(\d{3})+$)/g, ',')}` : 'S/ ?';
    q('[data-monto]').textContent = estado.letrero;
    q('[data-fin]').textContent = suma ? `Aquí armaste ${cuantas === 1 ? 'una cotización' : `${cuantas} cotizaciones`} por ${soles(suma)}. Cuéntale a Zip cuántas se te quedan sin respuesta en tu negocio.` : 'Cuéntale a Zip cómo cotizas hoy y qué se te escapa.';
  }
  const cta = q('[data-cta]');
  for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(ev, () => (estado.boton = v));
  grafico();

  const alDesplazar = () => {
    const y = scrollY + innerHeight * 0.4 - topeTira;
    let p = -1;
    trozos.forEach(([a, b], i) => { if (y >= a) p = i + limitar((y - a) / Math.max(1, b - a)); });
    estado.paso = trozos.length ? Math.min(4.999, p) : -1;
    const J = ctx.tramo('ejemplo');
    if (J.entra < 0.3) mando = false;
    // El titular aparece ya en su sitio: no cruza por encima de los papeles.
    fijoEj.classList.toggle('llego', J.entra > 0.9);
    // Al recorrerlo la semana pasa sola y después se enciende el seguimiento. Si tocas un mando, mandas tú.
    if (!mando && J.entra > 0) ponerEjemplo(J.dentro > 0.74 ? 4 : J.entra > 0.985 ? 3 : J.entra > 0.955 ? 2 : J.entra > 0.925 ? 1 : 0, J.dentro > 0.44);
  };
  return {
    alDesplazar,
    alEntrar: () => { activa = true; medir(); alDesplazar(); },
    alSalir: () => { activa = false; estado.boton = 0; estado.foco = -1; demo.quieta(); },
    cuadro: (dt) => { pegar(); demo.cuadro(dt); hoja.classList.toggle('va', estado.doblando); sello.classList.toggle('puesto', !!ctx.escena<Comercial>()?.sellado); },
  };
};
