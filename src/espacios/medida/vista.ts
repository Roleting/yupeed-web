import { limitar, ordenable, Secuencia, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { dibujarCintas } from './cintas';
import { DICE_LOSA, DICE_LUZ, ESCALAS, INVITA, PARADA, TALLAS } from './contenido';
import type Medida from './escena';
import { estado, type Rect } from './estado';
import { arreglar, CAPAS, casosDe, clave, frase, opinar, probarTodos, TIPOS, TOTAL, type Regla, type Tipo } from './logica';
import { bloques, CLASES, contar, despues, EJEMPLO, leer, MAXIMO, sugerir, type Clase, type Paso } from './proceso';
import { AJENO, CUANTOS, GRADOS, LITROS, onda, PROVEEDORES, recibir, resumen, TOPE, type Entrega, type Fila } from './quesera';

const suave = (a: number, b: number, v: number) => { const t = limitar((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod4 = (n: number) => ((n % 4) + 4) % 4;
const pl = (n: number, u: string, v: string) => `${n} ${n === 1 ? u : v}`;

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz), qs = <T extends Element = HTMLElement>(s: string) => todos<T>(s, raiz);
  const escena = () => ctx.escena<Medida>();
  /** Lo que la persona tocó de verdad: solo eso viaja a la cotización. */
  const toco = { regla: false, mapa: false, talla: false };
  const apuntar = () => {
    const t: string[] = [];
    if (toco.talla) t.push(`Lo mío es ${TALLAS[estado.talla].apunte}`);
    if (toco.regla) t.push(`Regla que armé: ${frase(regla()).replace(/\.$/, '').toLowerCase()}`);
    if (toco.mapa && pasos.length) { const c = pasos.filter((p) => p.cambia); t.push(`Mi proceso de hoy: ${pasos.map((p) => CLASES[p.clase].corto.toLowerCase()).join(', ')}${c.length ? `. Me gustaría que cambie: ${pasos.map((p, i) => (p.cambia ? `el paso ${i + 1} (${CLASES[p.clase].corto.toLowerCase()})` : '')).filter(Boolean).join(', ')}` : ''}`); }
    if (t.length) ctx.apuntar(`${t.join('. ')}.`);
  };

  /* ------------------------------------------------- Cubo de juguete */
  const entrada = q('.medida-entrada'), dice = q('[data-dice]');
  const metas = [0, 0, 0]; let luz0 = 0;
  const alEncajar = (e: { losa: number; luz: number }) => {
    entrada.dataset.losa = String(e.losa); entrada.dataset.mundo = String(e.luz);
    dice.textContent = e.losa ? `${DICE_LOSA[e.losa]} ${DICE_LUZ[e.luz]}` : DICE_LOSA[0];
  };
  estado.alEncajar = alEncajar;
  const girar = (capa: number, n: number) => {
    if (escena()) { estado.pide.push([capa, n]); return; }
    // Sin 3D el mismo juguete cambia las losas dibujadas en el fondo.
    metas[capa] += n;
    const armado = metas.every((v) => v % 4 === 0); luz0 = armado ? 0 : mod4(luz0 + n);
    alEncajar({ losa: armado ? 0 : capa + 1, luz: luz0 });
    entrada.dataset.luz = ['oscuro', 'oscuro', 'lavanda', 'claro'][luz0]; ctx.medir();
  };
  const mandos = q('.medida-mandos');
  mandos.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cuarto]'); if (b) girar(+b.dataset.capa!, +b.dataset.cuarto!); });
  mandos.addEventListener('keydown', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cuarto]'), k = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key);
    if (!b || k < 0) return;
    e.preventDefault();
    if (k < 2) girar(+b.dataset.capa!, k ? 1 : -1);
    else uno<HTMLElement>(`[data-capa="${limitar(+b.dataset.capa! + (k === 2 ? -1 : 1), 0, 2)}"][data-cuarto="${b.dataset.cuarto}"]`, mandos).focus();
  });

  /* ---------------------------------------------- Potencias de diez */
  const zoom = q('.medida-zoom'), textos = qs('.medida-escala'), giro = q('[data-giro]'), marcos = todos('[data-marcos] i', raiz), botones = qs<HTMLButtonElement>('[data-escala]'), reglaT = q('[data-regla-t]');
  const lugar = { x: 0, y: 0, k: 1, marcos: [0, 1, 2, 3].map((): Rect => ({ x: 0, y: 0, w: 0, h: 0 })) };
  let activa = -1, puesto = false;
  /** Cuánto se achica todo entre una parada y la siguiente. Los textos usan la misma medida que la escena. */
  const SALTO = [2.3, 1.7, 1.45, 1.5];
  const log = (n: number) => { let v = 0; for (let i = 0; i < 4; i++) v -= SALTO[i] * limitar(n - i); return v; };
  const verZoom = () => {
    const e = escena(), t = ctx.tramo('zoom'), ver = !!e && t.entra > 0.8 && ctx.tramo('quesos').entra < 1;
    if (!ver) { if (puesto) { puesto = false; [...textos, ...marcos].forEach((x) => { x.style.opacity = ''; x.style.transform = ''; }); } return; }
    puesto = true;
    e!.mide(lugar);
    const n = estado.nivel, aqui = log(n), entra = suave(0.88, 0.97, t.entra), queda = 1 - suave(0, 0.1, ctx.tramo('quesos').entra);
    for (let i = 0; i < 4; i++) {
      const d = aqui - log(i), s = ctx.calma ? 1 : Math.exp(d), o = ctx.calma ? +(Math.round(n) === i) : 1 - suave(0.22, 0.85, Math.abs(d));
      textos[i].style.opacity = String((o * entra).toFixed(3)); textos[i].style.transformOrigin = `${lugar.x.toFixed(1)}px ${lugar.y.toFixed(1)}px`; textos[i].style.transform = `scale(${s.toFixed(4)})`;
    }
    giro.classList.toggle('llego', n >= 4 && t.dentro > 0.925);
    marcos.forEach((m, i) => {
      const r = lugar.marcos[i], o = suave(i + 0.3, i + 0.55, n) * suave(13, 30, r.w) * (i === 3 ? 1 : 1 - suave(3.9, 3.99, n)) * queda;
      m.style.opacity = String(o.toFixed(3)); if (o <= 0) return;
      m.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px)`; m.style.width = `${r.w.toFixed(1)}px`; m.style.height = `${r.h.toFixed(1)}px`; m.classList.toggle('chico', r.w < 64 || r.h < 26);
    });
    const a = Math.min(3, Math.round(n));
    if (a !== activa) { activa = a; reglaT.textContent = ESCALAS[a].regla; botones.forEach((b, i) => (i === a ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); }
  };
  botones.forEach((b, i) => b.addEventListener('click', () => scrollTo({ top: zoom.getBoundingClientRect().top + scrollY + PARADA[i] * (zoom.offsetHeight - innerHeight), behavior: ctx.calma ? 'auto' : 'smooth' })));

  /* --------------------------------------------------------- Quesera */
  const lista = qs('[data-cuaderno] li'), cuaderno = q('[data-cuaderno]'), ajeno = q('[data-ajeno]'), pasa = q('[data-pasa]'), suma = q('[data-suma]'), audio = q('[data-audio]'), cajaOnda = q('[data-onda]'), llega = q<HTMLButtonElement>('[data-llega]'), modos = qs<HTMLButtonElement>('[data-modo]');
  const REGLA_PLANTA = pasa.textContent!;
  let filas: Fila[] = [], prox: Entrega = { ...PROVEEDORES[0] }, meta = 0, relojes: number[] = [], corre = 0, usado = false;
  cajaOnda.append(...onda(prox, 30).map(() => document.createElement('i')));
  const barras = [...cajaOnda.children] as HTMLElement[];
  const verProximo = () => {
    q('[data-quien]').textContent = prox.nombre; q('[data-litros]').textContent = pl(prox.litros, 'litro', 'litros'); q('[data-grados]').textContent = pl(prox.grados, 'grado', 'grados');
    onda(prox, barras.length).forEach((v, i) => barras[i].style.setProperty('--v', String(v)));
    llega.textContent = filas.length >= CUANTOS ? 'Otra mañana' : `Que llegue ${prox.nombre}`;
    audio.classList.toggle('lleno', filas.length >= CUANTOS);
  };
  const verSuma = () => {
    if (!estado.aMedida) { suma.textContent = estado.intentos ? `${pl(estado.intentos, 'intento', 'intentos')}, ninguno guardado.` : 'Nada guardado todavía.'; return; }
    const r = resumen(filas); suma.textContent = filas.length ? `${pl(r.recibidos, 'porongo recibido', 'porongos recibidos')}, ${r.litros} litros${r.apartados ? ` y ${pl(r.apartados, 'apartado', 'apartados')}` : ''}.` : 'El cuaderno de hoy está vacío.';
  };
  const anotar = (i: number, f: Fila) => {
    const li = lista[i]; li.className = f.aparte ? 'aparte' : 'listo'; uno('span', li).textContent = `${f.litros} L, ${f.grados} °C${f.aparte ? '. Aparte' : ''}`;
    pasa.textContent = f.aparte ? `${f.nombre}: ${f.grados} grados. Pasa de ${TOPE}, así que su porongo se aparta y el encargado recibe un aviso.` : `${f.nombre}: ${f.litros} litros a ${f.grados} grados. Anotado solo.`;
    pasa.dataset.tono = f.aparte ? 'aparte' : 'bien';
    verSuma();
  };
  const limpiarManana = () => {
    relojes.forEach(clearTimeout); relojes = []; clearTimeout(corre); corre = 0; filas = []; estado.llegadas = []; prox = { ...PROVEEDORES[0] };
    lista.forEach((li) => { li.className = ''; uno('span', li).textContent = ''; }); pasa.textContent = REGLA_PLANTA; delete pasa.dataset.tono; verProximo(); verSuma();
  };
  const suena = () => { audio.classList.remove('suena'); void audio.offsetWidth; audio.classList.add('suena'); };
  const llegar = () => {
    suena();
    if (!estado.aMedida) {
      const a = AJENO[estado.intentos % AJENO.length]; estado.intentos++;
      todos('div', ajeno).forEach((d, i) => { d.classList.toggle('falla', AJENO[i] === a); if (AJENO[i] === a) uno('dd', d).textContent = 'No calza'; });
      pasa.textContent = `${a.dice(prox)} No deja guardar.`; pasa.dataset.tono = 'mal'; verSuma();
      return;
    }
    if (filas.length >= CUANTOS) { limpiarManana(); usado = true; meta = 0; return; }
    const i = filas.length, f = recibir(prox), li = lista[i], c = li.getBoundingClientRect();
    filas = [...filas, f]; estado.destino = { x: c.left + c.width / 2, y: c.top + c.height / 2 }; estado.llegadas = filas;
    li.className = 'viene';
    if (ctx.calma || !escena()) anotar(i, f); else relojes.push(window.setTimeout(() => anotar(i, f), 1750));
    if (filas.length < CUANTOS) prox = { ...PROVEEDORES[filas.length] };
    verProximo();
  };
  llega.addEventListener('click', llegar);
  q('.medida-audio__dice').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cuanto]'); if (!b || filas.length >= CUANTOS) return;
    const k = b.dataset.cuanto as 'litros' | 'grados', [a, z] = k === 'litros' ? LITROS : GRADOS;
    prox[k] = limitar(prox[k] + +b.dataset.mas!, a, z); verProximo();
  });
  const modo = (m: boolean) => {
    estado.aMedida = m; modos.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.modo === '1') === m))); cuaderno.hidden = !m; ajeno.hidden = m;
    estado.intentos = 0; todos('div', ajeno).forEach((d) => { d.classList.remove('falla'); uno('dd', d).textContent = ''; });
    pasa.textContent = m ? REGLA_PLANTA : 'Este sabe vender: pide cliente, producto y precio. Prueba que llegue alguien.'; delete pasa.dataset.tono; verSuma(); ctx.golpe(0.3);
  };
  modos.forEach((b) => b.addEventListener('click', () => { clearTimeout(corre); corre = 0; modo(b.dataset.modo === '1'); }));
  /** Al recorrer el tramo la mañana avanza sola: cada tanto llega otro proveedor. */
  const seguirManana = () => { corre = 0; if (estado.aMedida && !usado && filas.length < Math.min(meta, CUANTOS)) { llegar(); corre = window.setTimeout(seguirManana, 620); } };

  /* ---------------------------------------------------------- Reglas */
  const ruedas = qs('[data-rueda]'), opina = q('[data-opina]'), arregla = q<HTMLButtonElement>('[data-arregla]'), prueba = q<HTMLButtonElement>('[data-prueba]'), casos = q('[data-casos]'), hallT = q('[data-hallazgos-t]');
  const sec = new Secuencia(), hallados = new Set<Tipo>(), vistas = new Set<string>();
  const regla = () => estado.vueltas.map(mod4) as Regla;
  const verCasos = () => {
    casos.replaceChildren(...casosDe(regla()).map((c) => { const li = document.createElement('li'); li.innerHTML = `<div class="medida-caso__que"><b>${c.que}</b><span>${c.cuerpo}, ${c.reloj}</span></div><div class="medida-caso__pasa" aria-hidden="true"><i></i><i></i><i></i></div><p class="medida-caso__sale"></p>`; return li; }));
  };
  const soltarCasos = () => { sec.cortar(); estado.fichas = []; prueba.removeAttribute('aria-disabled'); prueba.textContent = 'Probarla con tres casos'; verCasos(); };
  const verRegla = () => {
    const r = regla(), o = opinar(r), a = arreglar(r);
    ruedas.forEach((e, k) => { uno('[data-texto]', e).textContent = CAPAS[k].caras[r[k]].texto; });
    q('[data-frase]').textContent = frase(r); opina.dataset.tipo = o.tipo; q('[data-tipo-t]').textContent = `${TIPOS[o.tipo]}.`; q('[data-opina-t]').textContent = o.texto;
    arregla.hidden = !a; if (a) arregla.textContent = `Girar «${CAPAS[a.capa].nombre}» a «${CAPAS[a.capa].caras[a.cara].texto}»`;
    estado.tipo = o.tipo;
    if (toco.regla) { hallados.add(o.tipo); vistas.add(clave(r)); }
    hallT.textContent = hallados.size === 4 ? `Encontraste las cuatro clases y viste ${vistas.size} de ${TOTAL} reglas.` : hallados.size ? `Hay reglas de cuatro clases. Encontraste ${hallados.size}: ¿dónde están las otras?` : 'Hay reglas de cuatro clases. ¿Las encuentras?';
    qs('[data-hallazgos] li').forEach((li) => li.classList.toggle('hallada', hallados.has(li.dataset.tipo as Tipo)));
  };
  const girarRegla = (k: number, n: number) => { toco.regla = true; estado.vueltas[k] += n; soltarCasos(); verRegla(); apuntar(); };
  estado.alGirar = girarRegla;
  ruedas.forEach((e, k) => {
    e.addEventListener('click', (ev) => { const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-cara]'); if (b) girarRegla(k, +b.dataset.cara!); });
    e.addEventListener('keydown', (ev) => { const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (d) { ev.preventDefault(); girarRegla(k, d); } });
  });
  arregla.addEventListener('click', () => { const r = regla(), a = arreglar(r); if (!a) return; const d = mod4(a.cara - r[a.capa]); girarRegla(a.capa, d === 3 ? -1 : d); if (arregla.hidden) prueba.focus({ preventScroll: true }); });
  prueba.addEventListener('click', () => {
    if (prueba.getAttribute('aria-disabled')) return;
    soltarCasos(); toco.regla = true;
    const r = regla(), S = probarTodos(r), li = [...casos.children] as HTMLElement[], calma = ctx.calma, tipo = opinar(r).tipo;
    prueba.setAttribute('aria-disabled', 'true'); prueba.textContent = 'Cayendo por las capas';
    const F = S.map(() => ({ capa: -1, fin: '' as const })) as typeof estado.fichas; estado.fichas = F;
    if (matchMedia('(max-width: 700px)').matches) casos.scrollIntoView({ block: 'center', behavior: calma ? 'auto' : 'smooth' });
    void sec.correr(async (pausa) => {
      await Promise.all(S.map(async (s, i) => {
        const seg = todos('.medida-caso__pasa i', li[i]);
        if (!(await pausa(260 + i * 480))) return;
        li[i].classList.add('cae');
        for (let c = 0; c < s.capas; c++) { F[i].capa = c; const no = s.fin === 'frena' && c === 1; if (!(await pausa(430))) return; seg[c].className = no ? 'no' : 'si'; }
        F[i].fin = s.fin; li[i].classList.remove('cae'); li[i].classList.add(s.fin); uno('.medida-caso__sale', li[i]).textContent = s.texto;
        if (s.fin === 'bien') ctx.golpe(0.5);
      }));
      if (!(await pausa(260))) return;
      prueba.removeAttribute('aria-disabled'); prueba.textContent = 'Probarla otra vez';
      if (tipo !== 'nunca') ctx.zip(tipo === 'sirve' ? 'salta' : 'duda');
      vistas.add(clave(r)); hallados.add(tipo); verRegla(); apuntar();
    }, calma);
  });

  /* ------------------------------------------------------------ Mapa */
  const olHoy = q('[data-pasos-hoy]'), olDes = q('[data-bloques-despues]'), cintas = q('[data-cintas]'), elegido = q('[data-elegido]'), consejo = q('[data-consejo]');
  let pasos: Paso[] = EJEMPLO(), sel = 0, serie = 20;
  const NOMBRE_B = { persona: 'Lo hace una persona', sistema: 'Lo hace el sistema', espera: 'Alguien espera' };
  const cintar = () => { const s = despues(pasos); dibujarCintas(cintas, [...olHoy.querySelectorAll<HTMLElement>('li[data-p]')], [...olDes.querySelectorAll<HTMLElement>('li[data-b]')], s, bloques(s)); };
  const verMapa = (foco?: string) => {
    const s = despues(pasos), b = bloques(s), c = contar(pasos), antes = new Map([...olDes.querySelectorAll<HTMLElement>('li[data-b]')].map((e) => [e.dataset.b, e.getBoundingClientRect().top]));
    sel = limitar(sel, 0, Math.max(0, pasos.length - 1));
    olHoy.replaceChildren(...s.map((x, i) => {
      const li = document.createElement('li'); li.dataset.p = String(x.paso.id); li.className = `medida-paso${x.paso.cambia ? ' cambia' : ''}${i === sel ? ' elegido' : ''}`;
      li.innerHTML = `<span class="medida-paso__asa" title="Arrastra para mover"><i class="medida-clase medida-clase--${x.paso.clase}" aria-hidden="true"></i></span><button type="button" aria-pressed="${x.paso.cambia}" data-toca="${i}"><b>${CLASES[x.paso.clase].nombre}</b><small>${x.paso.cambia ? x.dice : 'Toca si quieres que cambie'}</small></button>`;
      return li;
    }));
    if (!pasos.length) { const li = document.createElement('li'); li.className = 'medida-mapa__vacio'; li.textContent = 'Agrega el primer paso.'; olHoy.append(li); }
    olDes.replaceChildren(...b.map((x) => {
      const li = document.createElement('li'); li.dataset.b = x.de.map((i) => pasos[i].id).join('-'); li.className = `medida-losa medida-losa--${x.destino}`; li.style.setProperty('--n', String(x.de.length));
      li.innerHTML = `<i class="medida-quien medida-quien--${x.destino}" aria-hidden="true"></i><span><b>${x.destino === 'persona' && pasos[x.de[0]].clase === 'aprueba' ? 'Decide una persona' : NOMBRE_B[x.destino]}</b><small>${x.de.length > 1 ? `${x.de.length} pasos en una sola losa` : x.destino === 'espera' ? 'Nadie le avisa' : CLASES[pasos[x.de[0]].clase].corto}</small></span>${x.destino === 'sistema' ? `<span class="medida-losa__junta" aria-hidden="true">${x.de.map((i) => `<i class="medida-clase medida-clase--${pasos[i].clase}"></i>`).join('')}</span>` : ''}`;
      return li;
    }));
    if (pasos.length && !b.length) { const li = document.createElement('li'); li.className = 'medida-mapa__vacio'; li.textContent = 'No queda nada por hacer a mano.'; olDes.append(li); }
    // Lo que sigue en pie se desliza a su nuevo lugar; lo nuevo aparece creciendo.
    if (!ctx.calma) olDes.querySelectorAll<HTMLElement>('li[data-b]').forEach((e) => { const y = antes.get(e.dataset.b), z = e.getBoundingClientRect().top; if (y === undefined) e.animate([{ transform: 'scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.22,1.4,.36,1)' }); else if (Math.abs(y - z) > 1) e.animate([{ transform: `translateY(${y - z}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }); });
    q('[data-cuenta-hoy]').textContent = `${pl(c.pasos, 'paso', 'pasos')}, ${pl(c.esperas, 'espera', 'esperas')}`;
    q('[data-cuenta-despues]').textContent = `${pl(c.persona, 'paso tuyo', 'pasos tuyos')}, ${pl(c.quedan, 'espera', 'esperas')}`;
    q('[data-lee]').textContent = leer(pasos);
    elegido.textContent = pasos.length ? `Paso ${sel + 1}: ${CLASES[pasos[sel].clase].corto.toLowerCase()}` : 'Sin pasos';
    qs<HTMLButtonElement>('[data-mueve]').forEach((x) => (x.disabled = !pasos.length || (x.dataset.mueve === '-1' ? sel === 0 : sel === pasos.length - 1))); q<HTMLButtonElement>('[data-quita]').disabled = !pasos.length;
    qs<HTMLButtonElement>('[data-agrega]').forEach((x) => (x.disabled = pasos.length >= MAXIMO));
    const g = sugerir(pasos); consejo.classList.toggle('listo', !g);
    uno('[data-consejo-t]', consejo).textContent = g ? g.texto : pasos.length ? 'Lo que queda es lo que de verdad necesita a una persona.' : 'Cuando agregues pasos, aquí te digo por dónde empezar.';
    const cb = uno<HTMLButtonElement>('[data-consejo-b]', consejo); cb.hidden = !g; if (g) cb.textContent = `Cambiar el paso ${g.i + 1}`;
    cintar(); requestAnimationFrame(cintar);
    if (foco) (raiz.querySelector<HTMLButtonElement>(`${foco}:not(:disabled)`) ?? olHoy.querySelector('button') ?? q('[data-agrega]')).focus({ preventScroll: true });
  };
  const cambiarMapa = (p: Paso[], foco?: string) => { pasos = p; toco.mapa = true; verMapa(foco); apuntar(); };
  olHoy.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-toca]'); if (!b) return; sel = +b.dataset.toca!; cambiarMapa(pasos.map((p, i) => (i === sel ? { ...p, cambia: !p.cambia } : p)), `[data-toca="${sel}"]`); });
  olHoy.addEventListener('focusin', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-toca]'); if (!b || +b.dataset.toca! === sel) return; sel = +b.dataset.toca!; [...olHoy.children].forEach((x, i) => x.classList.toggle('elegido', i === sel)); elegido.textContent = `Paso ${sel + 1}: ${CLASES[pasos[sel].clase].corto.toLowerCase()}`; qs<HTMLButtonElement>('[data-mueve]').forEach((x) => (x.disabled = x.dataset.mueve === '-1' ? sel === 0 : sel === pasos.length - 1)); });
  qs<HTMLButtonElement>('[data-mueve]').forEach((b) => b.addEventListener('click', () => { const d = +b.dataset.mueve!, p = [...pasos], j = sel + d; if (!p[j]) return; [p[sel], p[j]] = [p[j], p[sel]]; sel = j; cambiarMapa(p, `[data-mueve="${d}"]`); }));
  q('[data-quita]').addEventListener('click', () => { if (pasos.length) cambiarMapa(pasos.filter((_, i) => i !== sel), '[data-quita]'); });
  qs('[data-agrega]').forEach((b) => b.addEventListener('click', () => { if (pasos.length >= MAXIMO) return; const p = [...pasos]; const en = pasos.length ? sel + 1 : 0; p.splice(en, 0, { id: serie++, clase: b.dataset.agrega as Clase, cambia: false }); sel = en; cambiarMapa(p, `[data-agrega="${b.dataset.agrega}"]`); }));
  q('[data-de-cero]').addEventListener('click', () => { sel = 0; cambiarMapa([], '[data-agrega]'); });
  uno<HTMLButtonElement>('[data-consejo-b]', consejo).addEventListener('click', () => { const g = sugerir(pasos); if (!g) return; sel = g.i; cambiarMapa(pasos.map((p, i) => (i === g.i ? { ...p, cambia: true } : p)), '[data-consejo-b]'); });
  ordenable(olHoy, { asa: '.medida-paso__asa', activo: () => pasos.length > 1, mueve: (de, a) => { const p = [...pasos]; p.splice(a, 0, ...p.splice(de, 1)); sel = a; cambiarMapa(p); } });
  if ('ResizeObserver' in window) new ResizeObserver(() => cintar()).observe(q('.medida-mapa__tabla'));

  /* ---------------------------------------------------------- Cierre */
  const cta = q('[data-cta]'), tallaT = q('[data-talla-t]'), tallas = qs<HTMLButtonElement>('[data-talla]');
  tallas.forEach((b, i) => b.addEventListener('click', () => { estado.talla = i; toco.talla = true; tallas.forEach((x, k) => x.setAttribute('aria-pressed', String(k === i))); tallaT.textContent = TALLAS[i].d; cta.textContent = TALLAS[i].cta; ctx.golpe(0.8); apuntar(); }));
  for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(ev, () => (estado.boton = v));

  verProximo(); verSuma(); verCasos(); verRegla(); verMapa();
  const alDesplazar = () => {
    const t = ctx.tramo('quesos'); meta = t.entra < 0.98 ? 0 : Math.floor(t.dentro * 1.22 * CUANTOS);
    if (!corre && meta > filas.length) seguirManana();
  };
  return {
    alDesplazar, cuadro: verZoom,
    alEntrar: () => { entrada.dataset.losa = '0'; entrada.dataset.mundo = '0'; alDesplazar(); cintar(); },
    alSalir: () => { soltarCasos(); modo(true); limpiarManana(); usado = false; estado.boton = 0; dice.textContent = INVITA; },
  };
};
