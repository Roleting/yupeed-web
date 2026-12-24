import { escapar, Secuencia, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { CASOS, CORTES } from './contenido';
import type Ia from './escena';
import { estado } from './estado';
import { Grafico, lineas } from './grafico';
import { contestar, DATOS, docDe, DOCS, entender, escribir, lineasDe, MAX_MENSAJES, mover, MUESTRA, negocioInicial, nombrar, piezas, porque, SUGERIDAS, valorDe, type IdDato, type IdDoc, type Mensaje, type Momento, type Parte } from './logica';

const MENOS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg>', MAS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M8 3v10"/></svg>', EQUIS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
const PERSONA = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="9" y="4" width="14" height="13" rx="5"/><path d="M4 29c0-7 4-10 12-10s12 3 12 10z"/></svg>';
const HOJA = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 3h12l7 7v19H7z"/><path d="M11 16h11M11 21h8"/></svg>';

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);
  const escena = () => ctx.escena<Ia>();

  /* --------------------------------------------------------- Entrada */
  const juego = q('[data-juego]');
  let sueltas = 0, cruzo = false;
  q('[data-soltar]').addEventListener('click', () => { escena()?.soltar(); });
  estado.alSoltar = () => { if (++sueltas === 1 && !cruzo) juego.textContent = 'Suelta otra cerca y mira dónde se cruzan.'; };
  estado.alCruzar = () => { cruzo = true; juego.textContent = 'Eso. Varias preguntas a la vez y ninguna se pierde.'; };

  /* ----------------------------------------------------------- Pasos */
  const pasos = todos('[data-paso]', raiz);
  let paso = -1, turno = -1;
  const alDesplazar = () => {
    const t = ctx.tramo('pasos'), n = t.entra < 0.62 ? -1 : CORTES.filter((x) => t.dentro >= x).length;
    // Al cambiar de plano, la cámara llega primero: el texto espera a que lo anterior termine de salir.
    const llega = ctx.calma || !(n === 1 && t.dentro < 0.172 || n === 3 && t.dentro < 0.662), clave = n + (llega ? 0 : 0.5);
    if (clave !== paso) { paso = clave; pasos.forEach((e, i) => { e.classList.toggle('activo', i === n && llega); e.classList.toggle('hecho', i < n); }); }
    // En el ejemplo las conversaciones se presentan solas; si eliges una, manda la tuya hasta que sigas bajando.
    const E = ctx.tramo('ejemplo');
    if (document.documentElement.classList.contains('sin-3d')) { if (E.entra > 0.45 && turno < 0) { turno = 0; elegir(0); } return; }
    const k = E.entra < 0.985 || ctx.tramo('demo').entra > 0.5 ? -1 : Math.min(CASOS.length - 1, Math.floor(E.dentro * (CASOS.length + 0.35)));
    if (k !== turno) { turno = k; elegir(k); }
  };

  /* --------------------------------------------------------- Ejemplo */
  const charla = q('[data-charla]'), timbres = todos<HTMLButtonElement>('[data-caso]', raiz), vidrios = todos('[data-vidrio]', raiz), habla = new Secuencia();
  const elegir = (i: number) => {
    if (i === estado.ventana) return;
    estado.ventana = i;
    timbres.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    vidrios.forEach((v, k) => v.classList.toggle('es', i >= 0 && k === CASOS[i].ventana[1] * 3 + CASOS[i].ventana[0]));
    if (i < 0) { habla.cortar(); charla.replaceChildren(); return; }
    const c = CASOS[i];
    const pie = c.doc ? `<p class="ia-origen">${HOJA}<span>De «${c.doc}», línea ${c.usa + 1}</span></p>` : `<p class="ia-origen ia-origen--persona">${PERSONA}<span>${c.porque}</span></p>`;
    charla.innerHTML = `<p class="ia-globo ia-globo--cliente"><span class="oculto">Pregunta: </span>${c.pregunta}</p><div class="ia-globo ia-globo--zip escribe"><span class="escribiendo" aria-hidden="true"><i></i><i></i><i></i></span></div>`;
    void habla.correr(async (pausa) => {
      if (!(await pausa(620))) return;
      const z = charla.lastElementChild as HTMLElement;
      z.classList.remove('escribe'); z.innerHTML = `<p><span class="oculto">Zip: </span>${c.respuesta}</p>`;
      charla.insertAdjacentHTML('beforeend', pie);
    }, ctx.calma);
  };
  timbres.forEach((b, i) => b.addEventListener('click', () => elegir(estado.ventana === i ? -1 : i)));
  estado.alElegir = (i) => elegir(i);

  /* ------------------------------------------------------------ Demo */
  let N = negocioInicial(), mensajes: Mensaje[] = [], sig = 1, pendiente = 0, resaltada = 0, hizo = false;
  const mesa = q('[data-mesa]'), docs = q('[data-docs]'), rollo = q('[data-rollo]'), lista = q('[data-mensajes]'), sugeridas = q('[data-sugeridas]'), campo = q<HTMLFormElement>('[data-campo]'), entrada = uno<HTMLInputElement>('input', campo), aviso = q('[data-aviso]');
  const viaje = new Secuencia();
  const ahora = (): Momento => { const d = new Date(); return { dia: d.getDay(), hora: d.getHours() + d.getMinutes() / 60 }; };

  /* Documentos: se arman una vez y después solo cambian sus datos, así el foco nunca se pierde. */
  docs.innerHTML = DOCS.map((d) => `<article class="ia-hoja" data-doc="${d.id}">
      <header><h3 id="ia-doc-${d.id}">${d.nombre}</h3><button type="button" class="ia-llave" role="switch" aria-checked="true" aria-labelledby="ia-doc-${d.id}" data-llave="${d.id}"><i></i></button></header>
      <p class="ia-hoja__estado">Apagado: Zip no lo lee.</p>
      <ol>${d.lineas.map((l) => `<li data-linea="${l.id}"><span class="ia-rotulo">${l.rotulo}</span><b data-valor></b>${l.dato ? `<span class="ia-mueve"><button type="button" data-mueve="${l.dato}" data-s="-1" aria-label="Bajar ${DATOS[l.dato].nombre}">${MENOS}</button><button type="button" data-mueve="${l.dato}" data-s="1" aria-label="Subir ${DATOS[l.dato].nombre}">${MAS}</button></span>` : ''}</li>`).join('')}</ol>
    </article>`).join('');
  const hojas = Object.fromEntries(todos('[data-doc]', docs).map((e) => [e.dataset.doc!, e])) as Record<IdDoc, HTMLElement>;
  const tarde = matchMedia('(max-width: 700px), (max-aspect-ratio: 17/20)');

  const partesDe = (id: number): Parte[] => { const m = mensajes.find((x) => x.id === id); return m ? contestar(m, N).partes : []; };
  function pintarDocs() {
    const usa = new Set(pendiente === resaltada && pendiente ? [] : partesDe(resaltada).flatMap((p) => (p.responde ? p.lineas.map((l) => `${p.doc}:${l}`) : [])));
    for (const d of DOCS) {
      const e = hojas[d.id], on = N.prendido[d.id], ol = uno('ol', e), ls = lineasDe(d, N);
      e.classList.toggle('apagada', !on);
      uno('[data-llave]', e).setAttribute('aria-checked', String(on));
      // Líneas escritas por la persona desde el gráfico
      todos('[data-escrita]', ol).forEach((li) => { if (!ls.some((l) => l.id === li.dataset.linea)) li.remove(); });
      for (const l of ls) {
        let li = todos('[data-linea]', ol).find((x) => x.dataset.linea === l.id);
        if (!li) {
          li = document.createElement('li'); li.dataset.linea = l.id; li.dataset.escrita = '';
          li.innerHTML = `<span class="ia-rotulo">${escapar(l.rotulo)}</span><b data-valor></b><span class="ia-mueve"><button type="button" data-borra="${escapar(l.id.slice(1))}" aria-label="Quitar la línea ${escapar(l.rotulo)}">${EQUIS}</button></span>`;
          ol.append(li);
        }
        const v = uno('[data-valor]', li), t = valorDe(l, N);
        if (v.textContent !== t) { v.textContent = t; if (!ctx.calma && hizo) v.animate?.([{ transform: 'translateY(-5px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 190 }); }
        li.classList.toggle('usada', usa.has(`${d.id}:${l.id}`));
        if (l.dato) todos<HTMLButtonElement>('[data-mueve]', li).forEach((b) => { const s = +b.dataset.s! as 1 | -1, tope = mover(l.dato!, N.datos[l.dato!], s) === N.datos[l.dato!]; if (tope) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); b.disabled = !on; });
      }
    }
    const k = DOCS.filter((d) => N.prendido[d.id]).length;
    q('[data-lee]').textContent = k ? `Lee ${k} ${k === 1 ? 'documento' : 'documentos'} de 5` : 'No tiene ningún documento';
  }

  /* Conversación: cada mensaje conserva su nodo; si un documento cambia, solo se reescribe la respuesta que lo usa. */
  const nodos = new Map<number, { li: HTMLElement; firma: string }>();
  const parte = (p: Parte, m: Mensaje) => {
    if (p.responde) {
      const d = docDe(p.doc!), n = p.lineas.map((l) => lineasDe(d, N).findIndex((x) => x.id === l) + 1);
      return `<div class="ia-globo ia-globo--zip"><p>${escapar(p.texto)}</p><button type="button" class="ia-fuente" data-fuente="${m.id}" data-ir="${d.id}">${HOJA}<span>${d.nombre}, ${lineas(n)}</span></button></div>`;
    }
    return `<div class="ia-globo ia-globo--persona">${PERSONA}<p>${escapar(p.texto)}</p><p class="ia-porque">${porque(p)}${p.apagado ? ` <button type="button" class="ia-prende" data-prende="${p.apagado}">Encenderlo</button>` : ''}</p></div>`;
  };
  function pintarChat() {
    let nuevo = false;
    nodos.forEach((x, id) => { if (!mensajes.some((m) => m.id === id)) { x.li.remove(); nodos.delete(id); } });
    if (!mensajes.length) { if (!lista.querySelector('.ia-vacia')) lista.innerHTML = '<li class="ia-vacia">Elige una pregunta o escribe la tuya. Dos de las sugeridas no están en ningún documento.</li>'; }
    else lista.querySelector('.ia-vacia')?.remove();
    for (const m of mensajes) {
      const r = contestar(m, N), espera = pendiente === m.id;
      const cuerpo = espera ? '<div class="ia-globo ia-globo--zip escribe"><span class="escribiendo" aria-hidden="true"><i></i><i></i><i></i></span></div>' : r.charla ? `<div class="ia-globo ia-globo--zip"><p>${r.charla}</p></div>` : r.partes.map((p) => parte(p, m)).join('');
      let x = nodos.get(m.id);
      if (x && x.firma === cuerpo) continue;
      const habia = !!x && !x.firma.includes('escribiendo');
      if (!x) {
        const li = document.createElement('li');
        li.innerHTML = `<p class="ia-globo ia-globo--cliente"><span class="oculto">Tú: </span>${escapar(m.texto)}</p><div class="ia-resp"></div>`;
        lista.append(li); x = { li, firma: '' }; nodos.set(m.id, x); nuevo = true;
      }
      if (x.firma.includes('escribiendo')) nuevo = true;
      x.firma = cuerpo;
      const caja = uno('.ia-resp', x.li), foco = caja.contains(document.activeElement);
      caja.innerHTML = cuerpo;
      if (habia) { caja.insertAdjacentHTML('beforeend', '<p class="ia-cambio">Cambió con el documento</p>'); if (!ctx.calma) caja.animate?.([{ transform: 'rotateX(70deg)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); }
      if (foco) rollo.focus({ preventScroll: true });
    }
    if (nuevo) rollo.scrollTo({ top: rollo.scrollHeight, behavior: ctx.calma ? 'auto' : 'smooth' });
    // Sugeridas: las que todavía no hiciste.
    const hechas = new Set(mensajes.map((m) => m.texto)), libres = SUGERIDAS.filter((s) => !hechas.has(s)).slice(0, tarde.matches ? 4 : 3), firma = libres.join();
    if (sugeridas.dataset.firma !== firma) {
      sugeridas.dataset.firma = firma;
      sugeridas.replaceChildren(...(libres.length ? libres.map((s) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s; b.dataset.sugerida = s; return b; }) : [Object.assign(document.createElement('p'), { textContent: 'Ya hiciste todas las sugeridas. Escribe la tuya.' })]));
    }
  }
  const grafico = new Grafico(q('.ia-grafico'), {
    accion: (a, texto) => {
      N = a.tipo === 'encender' ? { ...N, prendido: { ...N.prendido, [a.doc]: true } } : escribir(N, { clave: a.clave, rotulo: a.rotulo, texto: texto ?? '' });
      cambio();
    },
  });
  function pintarGrafico() {
    const muestra = !mensajes.some((m) => contestar(m, N).partes.length > 0);
    grafico.pintar(piezas(muestra ? MUESTRA.map((texto, i) => ({ id: -1 - i, texto, momento: { dia: 4, hora: 16 } })) : mensajes, N), N, muestra);
  }
  function anotar() {
    const ps = piezas(mensajes, N); if (!ps.length) return;
    const van = [...new Set(ps.filter((p) => !p.responde).map(nombrar))];
    ctx.apuntar(`Probé el asistente con ${ps.length} ${ps.length === 1 ? 'pregunta' : 'preguntas'}: ${ps.filter((p) => p.responde).length} salieron de los documentos.${van.length ? ` Pasó a una persona: ${van.slice(0, 4).join(', ')}.` : ''}`);
  }
  /** Todo se vuelve a deducir de los documentos y las preguntas. */
  function pintar() { pintarDocs(); pintarChat(); pintarGrafico(); estado.negocio = N; estado.version++; }
  function cambio() { hizo = true; pintar(); anotar(); }

  /** La onda sale de la pregunta, pasa por los documentos y vuelve con la respuesta. */
  function ondear(desde: Element): number {
    const a = desde.getBoundingClientRect(), b = mesa.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2;
    escena()?.preguntar(x, y);
    const aro = document.createElement('i');
    aro.className = 'ia-aro'; aro.style.left = `${x - b.left}px`; aro.style.top = `${y - b.top}px`;
    mesa.append(aro); setTimeout(() => aro.remove(), 1500);
    let ultimo = 0;
    for (const d of DOCS) {
      const e = hojas[d.id], c = e.getBoundingClientRect(), ms = Math.min(900, Math.hypot(c.left + c.width / 2 - x, c.top + c.height / 2 - y) * 0.82);
      e.classList.remove('mece'); void e.offsetWidth;
      e.style.setProperty('--ola', `${Math.round(ms)}ms`); e.classList.add('mece');
      ultimo = Math.max(ultimo, ms);
    }
    return ultimo;
  }
  function traer(doc: IdDoc) {
    const e = hojas[doc];
    if (docs.scrollWidth > docs.clientWidth + 4) docs.scrollTo({ left: e.offsetLeft - (docs.clientWidth - e.offsetWidth) / 2, behavior: ctx.calma ? 'auto' : 'smooth' });
  }
  function preguntar(texto: string, desde: Element) {
    const t = texto.trim().replace(/\s+/g, ' '), momento = ahora(), e = entender(t, momento);
    if (!t || (!e.temas.length && !e.charla)) { aviso.textContent = 'Escribe una pregunta con palabras.'; entrada.focus(); return; }
    aviso.textContent = '';
    const m: Mensaje = { id: sig++, texto: t, momento };
    mensajes = [...mensajes, m].slice(-MAX_MENSAJES);
    pendiente = resaltada = m.id;
    hizo = true;
    pintarChat(); pintarDocs();
    void viaje.correr(async (pausa) => {
      const partes = contestar(m, N).partes, fin = ctx.calma || e.charla ? 0 : ondear(desde), primera = partes.find((p) => p.responde);
      if (primera && tarde.matches) traer(primera.doc!);
      if (!(await pausa(e.charla ? 380 : Math.max(620, fin * 0.9) + 260))) return;
      pendiente = 0;
      cambio();
      if (partes.length) ctx.zip(partes.every((p) => p.responde) ? 'asiente' : 'duda');
    }, ctx.calma);
  }
  sugeridas.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-sugerida]'); if (!b) return;
    const i = [...sugeridas.children].indexOf(b), teclado = e.detail === 0;
    preguntar(b.dataset.sugerida!, b);
    if (teclado) ((sugeridas.children[i] ?? sugeridas.lastElementChild) as HTMLElement | null)?.focus?.({ preventScroll: true });
  });
  campo.addEventListener('submit', (e) => { e.preventDefault(); const t = entrada.value; entrada.value = ''; preguntar(t, entrada); });
  docs.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t || t.getAttribute('aria-disabled')) return;
    if (t.dataset.llave) { const d = t.dataset.llave as IdDoc; N = { ...N, prendido: { ...N.prendido, [d]: !N.prendido[d] } }; cambio(); }
    else if (t.dataset.mueve) { const d = t.dataset.mueve as IdDato; N = { ...N, datos: { ...N.datos, [d]: mover(d, N.datos[d], +t.dataset.s! as 1 | -1) } }; cambio(); }
    else if (t.dataset.borra) { N = { ...N, agregadas: N.agregadas.filter((a) => a.clave !== t.dataset.borra) }; cambio(); uno<HTMLElement>('[data-llave]', hojas.frecuentes).focus({ preventScroll: true }); }
  });
  lista.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return;
    if (t.dataset.fuente) {
      resaltada = +t.dataset.fuente; pintarDocs();
      const d = t.dataset.ir as IdDoc; traer(d);
      const h = hojas[d], r = h.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight) h.scrollIntoView({ block: 'center', inline: 'nearest', behavior: ctx.calma ? 'auto' : 'smooth' });
      h.classList.remove('mece'); void h.offsetWidth; h.style.setProperty('--ola', '0ms'); h.classList.add('mece');
    } else if (t.dataset.prende) { N = { ...N, prendido: { ...N.prendido, [t.dataset.prende as IdDoc]: true } }; resaltada = mensajes.find((m) => contestar(m, N).partes.some((p) => p.doc === t.dataset.prende))?.id ?? resaltada; cambio(); }
  });
  q('[data-reinicia]').addEventListener('click', () => { viaje.cortar(); N = negocioInicial(); mensajes = []; pendiente = resaltada = 0; aviso.textContent = ''; pintar(); });
  tarde.addEventListener('change', () => pintarChat());

  /* ---------------------------------------------------------- Cierre */
  const cta = q('[data-cta]');
  for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(ev, () => (estado.boton = v));

  pintar();
  return {
    alDesplazar, alEntrar: alDesplazar,
    alSalir: () => { viaje.cortar(); if (pendiente) { pendiente = 0; pintar(); } habla.cortar(); elegir(-1); turno = -1; estado.boton = 0; },
  };
};
