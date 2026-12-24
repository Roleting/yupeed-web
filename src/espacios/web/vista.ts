import { escapar, limitar, ordenable, Secuencia, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { dibujarCamino } from './camino';
import { MUESTRA, PREGUNTAS } from './contenido';
import { estado } from './estado';
import { aconsejar, alturas, BLOQUES, INICIAL, largo, ORDEN, visitarTodas, VISITAS, type Bloque, type Recorrido } from './logica';

const FLECHA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4"/></svg>', EQUIS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
const FIN: Record<Recorrido['fin'], string> = { escribe: 'Te escribe', pregunta: 'Te pregunta', 'se-va': 'Se va' };

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);

  /* ---------------------------------------------------------- Nombre */
  const nombre = q<HTMLInputElement>('[data-nombre]');
  const elNombre = () => nombre.value.trim() || 'Tu negocio';
  const url = q('[data-url]');
  nombre.addEventListener('input', () => {
    estado.nombre = nombre.value;
    const s = elNombre().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    url.textContent = `${s || 'tu-negocio'}.pe`;
    todos('[data-n]', raiz).forEach((e) => (e.textContent = elNombre()));
    ctx.golpe(0.22);
  });

  /* ----------------------------------------------------------- Pasos */
  const pasos = todos('[data-paso]', raiz);
  let paso = -1, turno = -1;
  const alDesplazar = () => {
    // Al recorrer el ejemplo las preguntas llegan solas, una tras otra; si eliges una, manda la tuya.
    const E = ctx.tramo('ejemplo'), k = E.entra < 0.97 || ctx.tramo('demo').entra > 0.5 ? -1 : Math.min(2, Math.floor(E.dentro * 3.02));
    if (k !== turno) { turno = k; preguntar(k); }
    const t = ctx.tramo('pasos'), n = t.entra < 0.6 ? -1 : Math.min(3, Math.floor(t.dentro * 4.02));
    if (n === paso) return;
    paso = n;
    pasos.forEach((e, i) => { e.classList.toggle('activo', i === Math.max(0, n)); e.classList.toggle('hecho', i < n); });
  };

  /* --------------------------------------------------------- Ejemplo */
  const respuesta = q('[data-respuesta]'), preguntas = todos<HTMLButtonElement>('[data-pregunta]', raiz);
  const preguntar = (i: number) => {
    estado.pregunta = i;
    preguntas.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    respuesta.textContent = i < 0 ? '' : PREGUNTAS[i].lee;
    if (i >= 0) ctx.golpe(0.4);
  };
  preguntas.forEach((b, i) => b.addEventListener('click', () => preguntar(estado.pregunta === i ? -1 : i)));
  estado.alPreguntar = preguntar;

  /* ------------------------------------------------------------ Demo */
  let pagina: Bloque[] = [...INICIAL];
  const ol = q('[data-pagina]'), bandeja = q('[data-bloques]'), globo = q('[data-globo-web]'), fichas = q('[data-fichas]'), entran = q<HTMLButtonElement>('[data-entran]');
  const visitas = Object.fromEntries(todos('[data-visita]', raiz).map((e) => [e.dataset.visita!, e]));
  const sec = new Secuencia();
  let nuevo: Bloque | null = null;

  const limpiarVisitas = () => {
    sec.cortar();
    fichas.replaceChildren();
    entran.removeAttribute('aria-disabled');
    entran.textContent = 'Que entren';
    Object.values(visitas).forEach((e) => { e.className = ''; uno('[data-estado-visita]', e).textContent = 'Esperando'; });
  };
  const contar = (rs: Recorrido[]) => rs.filter((r) => r.fin === 'escribe').length;
  const frase = (n: number) => n === 0 ? 'Nadie te escribe todavía.' : n === 3 ? 'Las tres te escriben.' : n === 1 ? 'Una de tres te escribe.' : 'Dos de tres te escriben.';

  function pintar(foco?: { b: Bloque; que: string }) {
    const n = pagina.length;
    ol.replaceChildren(...pagina.map((b, i) => {
      const li = document.createElement('li'), nom = BLOQUES[b].nombre;
      li.className = `bloque bloque--${b}${b === nuevo ? ' entra' : ''}`;
      li.dataset.bloque = b;
      li.style.setProperty('--alto', String(BLOQUES[b].alto));
      li.innerHTML = `<div class="bloque__asa" title="Arrastra para mover"><span class="bloque__nombre">${nom}</span><div class="bloque__muestra" aria-hidden="true">${MUESTRA[b].replace('{n}', `<span data-n>${escapar(elNombre())}</span>`)}</div></div>
        <div class="bloque__botones"><button type="button" data-sube aria-label="Subir ${nom}" ${i ? '' : 'disabled'}>${FLECHA}</button><button type="button" data-baja aria-label="Bajar ${nom}" ${i < n - 1 ? '' : 'disabled'}>${FLECHA}</button><button type="button" data-quita aria-label="Quitar ${nom}">${EQUIS}</button></div>`;
      return li;
    }));
    if (!n) { const li = document.createElement('li'); li.className = 'pagina__vacia'; li.textContent = 'Hoja en blanco. Agrega un bloque.'; ol.append(li); }
    const libres = ORDEN.filter((b) => !pagina.includes(b));
    bandeja.replaceChildren(...libres.map((b) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'ficha-paso'; x.dataset.agrega = b; x.textContent = BLOQUES[b].nombre; return x; }));
    if (!libres.length) { const p = document.createElement('p'); p.className = 'bandeja__vacia'; p.textContent = 'Ya usaste todos.'; bandeja.append(p); }
    nuevo = null;
    if (foco) {
      const li = ol.querySelector(`[data-bloque="${foco.b}"]`);
      (li?.querySelector<HTMLButtonElement>(`${foco.que}:not(:disabled)`) ?? li?.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? bandeja.querySelector<HTMLButtonElement>('button'))?.focus({ preventScroll: true });
    }
    grafico();
  }
  function cambiar(p: Bloque[], foco?: { b: Bloque; que: string }) { limpiarVisitas(); pagina = p; pintar(foco); if (p.length) ctx.apuntar(`Página que armé en la demo: ${p.map((b) => BLOQUES[b].nombre).join(', ')}.`); globo.textContent = p.length ? 'Pruébala: que entren las visitas.' : 'Sin bloques no hay página.'; }
  bandeja.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-agrega]')?.dataset.agrega as Bloque | undefined;
    if (!b) return;
    const i = todos<HTMLButtonElement>('button', bandeja).findIndex((x) => x.dataset.agrega === b), teclado = (e as MouseEvent).detail === 0;
    nuevo = b;
    // La portada siempre abre; el resto cae al final y desde ahí se mueve.
    cambiar(b === 'portada' ? [b, ...pagina] : [...pagina, b]);
    ctx.golpe(0.4);
    if (teclado) (todos<HTMLButtonElement>('button', bandeja)[i] ?? todos<HTMLButtonElement>('button', bandeja).at(-1) ?? entran).focus({ preventScroll: true });
  });
  ol.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('button'), b = t?.closest<HTMLElement>('[data-bloque]')?.dataset.bloque as Bloque | undefined;
    if (!t || !b) return;
    const i = pagina.indexOf(b), p = [...pagina];
    if (t.dataset.quita !== undefined) { p.splice(i, 1); cambiar(p); (todos<HTMLButtonElement>('[data-quita]', ol)[Math.min(i, p.length - 1)] ?? bandeja.querySelector('button'))?.focus({ preventScroll: true }); return; }
    const j = t.dataset.sube !== undefined ? i - 1 : i + 1;
    [p[i], p[j]] = [p[j], p[i]];
    cambiar(p, { b, que: t.dataset.sube !== undefined ? '[data-sube]' : '[data-baja]' });
  });
  ordenable(ol, { asa: '.bloque__asa', activo: () => pagina.length > 1, mueve: (de, a) => { const p = [...pagina]; p.splice(a, 0, ...p.splice(de, 1)); cambiar(p); ctx.golpe(0.3); } });
  q('[data-limpia]').addEventListener('click', () => cambiar([...INICIAL]));

  /** Lleva una pantalla de la página a píxeles dentro del navegador. */
  const aPx = (pantalla: number) => {
    const lis = [...ol.children] as HTMLElement[], y = alturas(pagina);
    let i = 0;
    y.forEach((v, k) => { if (v <= pantalla + 1e-6) i = k; });
    const li = lis[i];
    return li ? li.offsetTop + limitar((pantalla - y[i]) / BLOQUES[pagina[i]].alto) * li.offsetHeight : 0;
  };
  entran.addEventListener('click', () => {
    if (!pagina.length || entran.getAttribute('aria-disabled')) return;
    limpiarVisitas();
    const rs = visitarTodas(pagina), calma = ctx.calma;
    entran.setAttribute('aria-disabled', 'true'); entran.textContent = 'Mirando tu página';
    globo.textContent = 'A ver qué hacen.';
    if (matchMedia('(max-width: 700px)').matches) q('[data-navegador]').scrollIntoView({ block: 'start', behavior: calma ? 'auto' : 'smooth' });
    void sec.correr(async (pausa) => {
      await Promise.all(rs.map(async (r, i) => {
        const f = document.createElement('i'), v = visitas[r.id], est = uno('[data-estado-visita]', v);
        f.className = `v-icono v-icono--${r.id} ficha-visita`; f.style.setProperty('--carril', String(i));
        fichas.append(f);
        if (!(await pausa(120 + i * 260))) return;
        v.className = 'mira'; est.textContent = 'Mirando';
        const va = async (y: number, desde: number) => { const ms = calma ? 1 : 260 + Math.abs(y - desde) * 520; f.style.transitionDuration = `${ms}ms`; f.style.transform = `translateY(${aPx(y) + 8}px)`; return pausa(ms + 60); };
        let en = 0;
        if (r.halla !== null) { if (!(await va(r.halla, 0))) return; en = r.halla; f.classList.add('hallo'); est.textContent = 'Encontró lo que buscaba'; if (!(await pausa(420))) return; }
        if (r.hasta !== en && !(await va(r.hasta, en))) return;
        f.classList.add(r.fin); v.className = r.fin; est.textContent = `${FIN[r.fin]}. ${r.motivo}`;
        if (r.fin === 'escribe') ctx.golpe(0.7); 
      }));
      if (!(await pausa(200))) return;
      const n = contar(rs), c = aconsejar(pagina);
      entran.removeAttribute('aria-disabled'); entran.textContent = 'Que entren otra vez';
      globo.textContent = n === 3 ? 'Las tres te escriben. Esa es la idea.' : `${frase(n)} ${c?.texto ?? ''}`;
      ctx.zip(n === 3 ? 'salta' : n ? 'asiente' : 'duda');
    }, calma);
  });

  /* --------------------------------------------------------- Gráfico */
  const mapa = q('[data-mapa]'), lista = q('[data-lista]'), consejo = q('[data-consejo]'), aplicar = q<HTMLButtonElement>('[data-aplicar]'), angosto = matchMedia('(max-width: 700px)');
  function grafico() {
    const rs = visitarTodas(pagina), n = contar(rs), c = aconsejar(pagina);
    dibujarCamino(mapa, pagina, rs, angosto.matches);
    q('[data-cuenta-n]').textContent = `${n} de 3`;
    q('[data-cuenta-t]').textContent = n === 1 ? 'visita te escribe' : 'visitas te escriben';
    lista.innerHTML = rs.map((r, i) => `<li class="${r.fin}"><b>${VISITAS[i].nombre}</b> ${r.motivo}</li>`).join('');
    consejo.classList.toggle('listo', !c);
    uno('[data-consejo-t]', consejo).textContent = c ? `${c.texto} ¿Lo cambiamos?` : `Con este orden, tu página ocupa ${largo(pagina).toLocaleString('es-PE')} pantallas y nadie se pierde.`;
    aplicar.hidden = !c;
    if (c) aplicar.textContent = c.boton;
  }
  aplicar.addEventListener('click', () => { const c = aconsejar(pagina); if (!c) return; cambiar(c.pagina); mapa.classList.remove('dibuja'); void mapa.offsetWidth; mapa.classList.add('dibuja'); if (aplicar.hidden) q('#t-web-camino').focus({ preventScroll: true }); });
  angosto.addEventListener('change', grafico);
  if ('IntersectionObserver' in window) new IntersectionObserver((v) => v.forEach((x) => mapa.classList.toggle('dibuja', x.isIntersecting)), { threshold: 0.25 }).observe(mapa);
  else mapa.classList.add('dibuja');

  /* ---------------------------------------------------------- Cierre */
  const cta = q('[data-cta]');
  for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(ev, () => (estado.boton = v));

  pintar();
  return { alDesplazar, alEntrar: alDesplazar, alSalir: () => { limpiarVisitas(); preguntar(-1); estado.boton = 0; } };
};
