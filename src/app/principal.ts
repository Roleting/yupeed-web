import { RUBROS } from '../contenido/rubros';
import { porId, SOLUCIONES } from '../contenido/soluciones';
import { ESPACIOS } from '../espacios/registro';
import type { Hueco, Mundo, Vista } from '../motor/mundo';
import type { Tramo } from '../motor/espacio';
import { Cotizador } from './cotizador';
import { Demo } from './demo';
import { Espacios } from './espacios';
import { vertical } from './pantalla';
import { iniciarTiempo } from './tiempo';

const $ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)!;
const $$ = <T extends HTMLElement = HTMLElement>(q: string, r: ParentNode = document) => [...r.querySelectorAll<T>(q)];
const raiz = document.documentElement, cuerpo = document.body;
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
/** Preferencias que se recuerdan en este equipo. Sin almacenamiento, la página funciona igual. */
const memoria = { lee: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, pon: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegación privada */ } } };
const MOVIMIENTO = 'yupeed-animaciones';
let calma = memoria.lee(MOVIMIENTO) === null ? reducido.matches : memoria.lee(MOVIMIENTO) === 'no';
let mundo: Mundo | null = null;
let vista: Vista = 'inicio';
let rubro = RUBROS[0];
/** En la versión de un solo archivo las imágenes también viajan incrustadas. */
const rutaImagen = (n: string) => { const d = window.__YP__?.[`/img/${n}`]; return d ? `data:image/webp;base64,${d}` : `/img/${n}`; };
const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ------------------------------------------------------------ Movimiento */
const interruptor = $('[data-movimiento]');
function ponerCalma(c: boolean) {
  calma = c;
  raiz.classList.toggle('calma', c);
  interruptor.setAttribute('aria-pressed', String(!c));
  $('span', interruptor).textContent = c ? 'Animaciones apagadas' : 'Animaciones encendidas';
  if (mundo) mundo.calma = c;
  demo.rapido = c;
  espacios.calma(c);
}
const raizDe = (v: string) => $(`[data-vista="${v}"]`);
/** Los tramos de la portada con escena propia viven dentro de la vista de inicio. */
const raizEspacio = (id: string) => document.querySelector<HTMLElement>(`[data-vista="${id}"]`) ?? document.querySelector<HTMLElement>(`[data-sub="${id}"]`);
/** Lo que cada demo dejó armado. El cotizador lo ofrece como adjunto. */
const apuntes = new Map<string, string>();
const espacios = new Espacios({ mundo: () => mundo, calma: () => calma, irA: (h) => irA(h), apuntar: (id, t) => apuntes.set(id, t), medir: () => { medir(); alDesplazar(); }, raiz: raizEspacio, tramo: avance });

/* ----------------------------------------------------------------- Demo */
let moduloActivo: HTMLElement | null = null;
const demo = new Demo(rubro, {
  modulo: (e) => { moduloActivo = e; if (e) mundo?.marcarPaso(); },
  fin: (estado) => { apuntes.set('automatizaciones', demo.resumen); if (!mundo || calma) return; const g = mundo.zip.grupo.position; mundo.suelo.golpe(g.x, 0.4, estado === 'bien' ? 1.2 : 0.4); if (estado === 'bien') mundo.zip.estallar(0.35); },
});
iniciarTiempo($('#tu-tiempo'));
let respuestas = 0;
const cotizador = new Cotizador((g) => mundo?.reaccionar(g), (n) => { respuestas = n; if (mundo) mundo.respuestas = n; });
interruptor.addEventListener('click', () => { ponerCalma(!calma); memoria.pon(MOVIMIENTO, calma ? 'no' : 'si'); });
reducido.addEventListener('change', (e) => { if (memoria.lee(MOVIMIENTO) === null) ponerCalma(e.matches); });

/* ---------------------------------------------------------------- Rubro */
let momento = 2;
function ponerRubro(id: string) {
  rubro = RUBROS.find((r) => r.id === id) ?? RUBROS[0];
  mundo?.linea.ponerRubro(rubro);
  demo.ponerRubro(rubro);
  $('[data-negocio]').textContent = rubro.negocio;
  rubro.momentos.forEach((m, i) => ($(`[data-momento-hora="${i}"]`).textContent = m.hora));
  const datos = [`«${rubro.mensaje}»`, rubro.datos.join(', '), `Libre: ${rubro.aviso[0]}`, '', ''];
  $$('[data-paso-dato]').forEach((e, i) => { e.textContent = datos[i]; e.hidden = !datos[i]; });
  ponerMomento(momento);
}
function ponerMomento(i: number) {
  momento = i;
  $('[data-momento-titulo]').textContent = rubro.momentos[i].titulo;
  $('[data-momento-texto]').textContent = rubro.momentos[i].texto;
  if (mundo) mundo.dia = [1, 0.62, 0][i];
}
$$<HTMLInputElement>('[name="rubro"]').forEach((e) => e.addEventListener('change', () => { ponerRubro(e.value); if (mundo && !calma) { mundo.suelo.golpe(mundo.linea.baseX + 1, 0, 0.8); mundo.zip.estallar(0.25); } }));
$$<HTMLInputElement>('[name="momento"]').forEach((e) => e.addEventListener('change', () => ponerMomento(+e.value)));

/* ------------------------------------------------- Zip como navegación */
const ficha = { nombre: $('[data-ficha-nombre]'), linea: $('[data-ficha-linea]'), acc: $('[data-ficha-acciones]'), nota: $('[data-ficha-nota]'), entrar: $<HTMLAnchorElement>('[data-entrar]'), cot: $<HTMLAnchorElement>('[data-ficha-cotizar]'), demo: $<HTMLAnchorElement>('[data-ficha-demo]') };
const teclas = $$<HTMLButtonElement>('[data-teclado] button');
let elegida = '';
function elegir(id: string) {
  if (id === elegida) return;
  elegida = id;
  const s = porId(id);
  teclas.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.solucion === id)));
  mundo?.elegir(id || 'gato');
  const img = $<HTMLImageElement>('[data-respaldo-zip]');
  img.src = rutaImagen(s ? `s-${id}.webp` : 'zip.webp');
  ficha.nombre.textContent = s?.nombre ?? 'Cada tecla es una solución';
  ficha.linea.textContent = s?.linea ?? 'Elige una y mira en qué se convierte Zip.';
  ficha.acc.hidden = !s;
  ficha.entrar.hidden = ficha.demo.hidden = !s?.listo;
  ficha.cot.hidden = !!s?.listo;
  ficha.nota.hidden = !s || !!s.listo;
  if (s) { ficha.entrar.href = `#${id}`; ficha.demo.href = `#${id}/demo`; ficha.cot.href = `#cotizar/${id}`; if (s.listo) espacios.traer(id); }
}
function entrar(id: string) {
  if (porId(id)?.listo) irA(`#${id}`);
  else { mundo?.reaccionar('duda'); ficha.nota.animate?.([{ transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], { duration: calma ? 1 : 260 }); }
}
let intento = 0, tipoPuntero = 'mouse';
teclas.forEach((b, i) => {
  const id = b.dataset.solucion!;
  b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; if (mundo) mundo.tarjetas.sobre = i; clearTimeout(intento); intento = window.setTimeout(() => elegir(id), 130); });
  b.addEventListener('pointerleave', () => { clearTimeout(intento); if (mundo) mundo.tarjetas.sobre = -1; });
  b.addEventListener('pointerdown', (e) => { tipoPuntero = e.pointerType; mundo?.tarjetas.pulsar(i); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) elegir(id); });
  b.addEventListener('click', (e) => {
    const teclado = e.detail === 0;
    if (teclado) mundo?.tarjetas.pulsar(i);
    // Con ratón o teclado la opción ya está elegida: entra directo. Al tacto, el primer toque transforma.
    if (elegida === id || (!teclado && tipoPuntero === 'mouse')) { elegir(id); entrar(id); } else elegir(id);
  });
  b.addEventListener('keydown', (e) => {
    const cols = getComputedStyle($('[data-teclado]')).gridTemplateColumns.split(' ').length;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (d === undefined) return;
    const n = teclas[i + d];
    if (n) { e.preventDefault(); n.focus(); }
  });
});
// En el menú normal, pasar por una opción hace que Zip la asome; solo elegirla la deja puesta.
$$<HTMLAnchorElement>('.menu a[data-solucion]').forEach((a) => {
  const id = a.dataset.solucion!;
  const ve = () => { if (mundo) mundo.vistazo = id; };
  a.addEventListener('pointerenter', ve); a.addEventListener('focus', ve);
  a.addEventListener('click', () => elegir(id));
});

/* ----------------------------------------------------------------- Menú */
const menu = $('#menu'), abre = $<HTMLButtonElement>('[data-abre-menu]');
let abreMenu = false, menuY = 0;
const detras = [$('#contenido'), $('[data-vuelve]')];
function cerrarMenu(foco = false) { menu.hidden = true; abreMenu = false; if (mundo) mundo.vistazo = null; detras.forEach((e) => (e.inert = false)); abre.setAttribute('aria-expanded', 'false'); temaCabecera(); if (foco) abre.focus(); }
abre.addEventListener('click', () => { if (!menu.hidden) return cerrarMenu(); menu.hidden = false; abreMenu = true; menuY = scrollY; detras.forEach((e) => (e.inert = true)); abre.setAttribute('aria-expanded', 'true'); temaCabecera(); });
$('[data-cierra-menu]').addEventListener('click', () => cerrarMenu(true));
menu.addEventListener('click', (e) => { if (e.target === menu) cerrarMenu(true); else if ((e.target as HTMLElement).closest('a')) cerrarMenu(); });
// Si la página se desplaza, el menú se guarda: no queda flotando sobre otro tramo.
addEventListener('scroll', () => { if (abreMenu && Math.abs(scrollY - menuY) > 60) cerrarMenu(); }, { passive: true });
// «Ir al contenido» lleva el foco al título del espacio abierto, sin cambiar de ruta.
$('.saltar').addEventListener('click', (e) => { e.preventDefault(); $('h1', $(`[data-vista="${vista}"]`)).focus(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) cerrarMenu(true); });

/* ---------------------------------------------------- Rutas y espacios */
const TITULOS: Record<string, string> = { inicio: 'Yupeed | Del caos al control', automatizaciones: 'Automatizaciones | Yupeed', cotizar: 'Cotizar un proyecto | Yupeed' };
let cambio = 0, origen = '';
/** Espacio al que se va: cambia al instante. `vista` cambia cuando ese espacio ya está en pantalla. */
let destino: Vista = 'inicio', llegada: { ancla: string; lugar: Lugar | null } = { ancla: '', lugar: null };
function ruta(): { v: Vista; ancla: string; de: string; elige?: string } {
  let h = location.hash.slice(1);
  try { h = decodeURIComponent(h); } catch { h = ''; }
  const [a, b = ''] = h.split('/');
  if (a === 'cotizar') return { v: 'cotizar', ancla: '', de: b };
  if (porId(a) && !porId(a)!.listo) return { v: 'inicio', ancla: 'soluciones', de: '', elige: a };
  if (a === 'automatizaciones') return { v: 'automatizaciones', ancla: b, de: '' };
  if (['como-funciona', 'ejemplo', 'demo', 'tu-tiempo'].includes(a)) return { v: 'automatizaciones', ancla: a, de: '' };
  if (ESPACIOS[a]?.vista && document.querySelector(`[data-vista="${a}"]`)) return { v: a, ancla: b, de: '' };
  return { v: 'inicio', ancla: a && a !== 'inicio' && buscar('inicio', a) ? a : '', de: '' };
}
/** Punto de una vista: por data-ancla (los espacios) o por id (portada y Automatizaciones). */
function buscar(v: string, ancla: string): HTMLElement | null {
  if (!ancla) return null;
  const r = raizDe(v), c = CSS.escape(ancla);
  return r.querySelector<HTMLElement>(`[data-ancla="${c}"], #${c}`);
}
function saltarA(ancla: string, suave: boolean) {
  const e = buscar(vista, ancla);
  const y = e ? e.getBoundingClientRect().top + scrollY : 0;
  scrollTo({ top: y, behavior: suave && !calma ? 'smooth' : 'auto' });
}
function mostrar(v: Vista, directo: boolean) {
  const turno = ++cambio, trae = ESPACIOS[v] ? espacios.traer(v) : null;
  destino = v;
  const arrancar = () => {
    if (turno !== cambio) return;
    const sale = raizDe(vista), llega = raizDe(v);
    const poner = () => {
      if (turno !== cambio) return;
      const { ancla, lugar } = llegada;
      if (vista !== v) espacios.salir(vista);
      $$('[data-vista]').forEach((e) => { e.hidden = e !== llega; e.classList.remove('sale'); });
      vista = v;
      cuerpo.dataset.vistaActual = v;
      document.title = TITULOS[v] ?? ESPACIOS[v]?.titulo ?? 'Yupeed';
      // Quien entró desde el distrito vuelve al distrito.
      if (!porId(v)) origen = v === 'distrito' ? 'distrito' : '';
      $('[data-vuelve]').hidden = !porId(v);
      $('span', $('[data-vuelve]')).textContent = origen ? 'Volver al distrito' : 'Otra solución';
      vigilar(llega);
      medir(); if (lugar) volverAlLugar(lugar); else saltarA(ancla, false); alDesplazar();
      if ((v === 'automatizaciones' && (ancla || lugar)) || (ESPACIOS[v] && (ancla || lugar)) || mundo?.subActual) mundo?.llegar();
      if (!directo && !calma) { llega.classList.add('sale'); requestAnimationFrame(() => requestAnimationFrame(() => llega.classList.remove('sale'))); }
      if (!directo) (buscar(v, ancla)?.querySelector<HTMLElement>('h2[tabindex]') ?? $('h1', llega)).focus({ preventScroll: true });
      trae?.then(() => { if (turno === cambio) espacios.entrar(v, ancla); });
    };
    // Hacia el teclado se llega con todo en su sitio; hacia la portada, las teclas se sueltan a la vista.
    if (v === 'inicio' && mundo && (llegada.lugar ? llegada.lugar.i > 0 : !!llegada.ancla)) mundo.asentar(1);
    mundo?.irA(v, directo, ESPACIOS[v]?.luz ?? 0);
    if (v === 'inicio') mundo?.elegir(elegida || 'gato');
    if (porId(v)) elegir(v);
    if (v === 'automatizaciones') mundo?.linea.asentar(0);
    if (directo || calma) poner(); else { sale.classList.add('sale'); setTimeout(poner, 300); }
  };
  // Un instante para que el espacio llegue completo; si la red es lenta se entra igual y la escena se suma al terminar.
  if (directo || !trae || espacios.listo(v)) arrancar(); else Promise.race([trae, new Promise((r) => setTimeout(r, 900))]).then(arrancar);
}
let atendida = '';
/** Lleva la pantalla a lo que dice la dirección. lugar: punto guardado, al volver con Atrás o recargar. */
function navegar(directo = false, lugar: Lugar | null = null) {
  const { v, ancla, de, elige } = ruta();
  if (elige) elegir(elige);
  atendida = location.hash;
  if (!menu.hidden) cerrarMenu();
  llegada = { ancla, lugar };
  if (v !== destino || directo) mostrar(v, directo);
  else if (v === vista) {
    if (lugar) volverAlLugar(lugar); else saltarA(ancla, true);
    // El foco acompaña a la vista: quien usa teclado o lector de pantalla llega al mismo título.
    if (!lugar && ancla) buscar(v, ancla)?.querySelector<HTMLElement>('h2[tabindex]')?.focus({ preventScroll: true });
  }
  // El servicio se marca una sola vez: si lo quitas, no vuelve al recargar.
  if (v === 'cotizar' && de) { cotizador.venirDe(de, apuntes.get(de)); atendida = '#cotizar'; try { history.replaceState(history.state, '', '#cotizar'); } catch { /* algunos visores no lo permiten */ } }
}
// Se guarda el tramo y la fracción, no los píxeles: sirve aunque la página cambie de alto.
const anotar = () => { if (vista !== destino) return; try { history.replaceState({ lugar: aqui }, ''); } catch { /* sin historial */ } };
const guardado = (s: unknown) => (s as { lugar?: Lugar } | null)?.lugar ?? null;
function irA(h: string) {
  if (h !== location.hash) { anotar(); try { history.pushState(null, '', h); } catch { location.hash = h; return; } }
  navegar();
}
addEventListener('popstate', (e) => navegar(false, guardado(e.state)));
addEventListener('hashchange', () => { if (location.hash !== atendida) navegar(); });
cuerpo.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
  if (a) { e.preventDefault(); irA(a.getAttribute('href')!); }
});
$('[data-vuelve]').addEventListener('click', () => irA(origen ? '#distrito' : '#soluciones'));
// Con el tabulador también se llega a las teclas desde la portada.
$('[data-fija]').addEventListener('focusin', () => { if (scrollY < m.eleccion - 40) saltarA('soluciones', false); });

/* ------------------------------------------------------- Desplazamiento */
let m = { cierre: 0, eleccion: 0, eleccionAlto: 0, pasos: 0, pasoAlto: 1, negocio: 0, negocioAlto: 1, demo: 0, tiempo: 0, vh: 1, fin: 0 };
/** Tramos de la página abierta: sirven para volver al mismo punto si cambia su alto (giro del teléfono, 3D apagado). */
interface Lugar { i: number; k: number }
let tramos: { y: number; alto: number; luz: string }[] = [], aqui: Lugar = { i: 0, k: 0 }, congelado: Lugar | null = null;
/** Lo que cada vista declara en su HTML: data-tapa (tramo opaco: el 3D descansa), data-sub (tramo de la portada con escena) y data-guarda-vuelve. */
interface Zona { y: number; alto: number; v: string; luz: number }
let tapas: Zona[] = [], subs: Zona[] = [], guardas: Zona[] = [];
let marcas = new Map<string, { y: number; alto: number }>();
function avance(n: string): Tramo {
  const t = marcas.get(n), y = scrollY, vh = m.vh;
  if (!t) return { entra: 0, dentro: 0, sale: 0, fuera: 0, y: -1e6 };
  return { entra: limitar((y + vh - t.y) / vh), dentro: limitar((y - t.y) / Math.max(1, t.alto - vh)), sale: limitar((y + vh - t.y - t.alto) / vh), fuera: Math.max(0, y + vh - t.y - t.alto), y: y - t.y };
}
const TINTAS: Record<string, string> = { lavanda: '#BFA4FA', blanco: '#F7F5FC', grafito: '#151318' };
function volverAlLugar(l: Lugar) { const t = tramos[l.i]; if (t) scrollTo(0, t.y + l.k * t.alto); }
function posiciones() {
  const raizV = raizDe(vista), caja = (e: HTMLElement) => ({ y: e.getBoundingClientRect().top + scrollY, alto: e.offsetHeight || 1 });
  const zonas = (q: string, k: string): Zona[] => $$(`[${q}]`, raizV).map((e) => ({ ...caja(e), v: e.dataset[k] ?? '', luz: +(e.dataset.luzEscena ?? 0) }));
  tramos = $$(':scope > section', raizV).map((e) => ({ ...caja(e), luz: e.dataset.luz ?? raizV.dataset.luz ?? 'oscuro' }));
  tapas = zonas('data-tapa', 'tapa'); subs = zonas('data-sub', 'sub'); guardas = zonas('data-guarda-vuelve', 'guardaVuelve');
  marcas = new Map($$('[data-tramo]', raizV).map((e) => [e.dataset.tramo!, caja(e)]));
  if (mundo) mundo.tramosP = marcas;
  const y = scrollY, arriba = (q: string) => { const e = $(q); return e.offsetParent === null && e.closest('[hidden]') ? 0 : e.getBoundingClientRect().top + y; };
  m = { cierre: arriba('#cierre'), eleccion: arriba('#soluciones'), eleccionAlto: $('#soluciones').offsetHeight, pasos: arriba('#como-funciona'), pasoAlto: $('.paso').offsetHeight || 1, negocio: arriba('#ejemplo'), negocioAlto: $('#ejemplo').offsetHeight || 1, demo: arriba('#demo'), tiempo: arriba('#tu-tiempo'), vh: innerHeight, fin: 0 };
}
function medir() {
  posiciones();
  if (mundo) { medirHuecos(); mundo.medir(); mundo.resolucion(dpr); rectsTeclas(); }
}
/** Mide dónde hay sitio libre en cada momento. La cámara deja a Zip dentro: así cabe en cualquier pantalla. */
function medirHuecos() {
  if (!mundo) return;
  const H = mundo.huecos, pie = vertical(), vw = innerWidth, vh = $('#escena').clientHeight || innerHeight, y = scrollY;
  const r = (q: string) => $(q).getBoundingClientRect();
  const texto = (q: string) => { const g = document.createRange(); g.selectNodeContents($(q)); return g.getBoundingClientRect(); };
  const letra = (q: string) => parseFloat(getComputedStyle($(q)).fontSize);
  const pon = (n: Hueco, x0: number, y0: number, x1: number, y1: number) => { H[n] = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
  if (vista === 'inicio') {
    const f = r('[data-fija]').top, h2 = texto('#t-eleccion'), fi = r('[data-ficha]'), te = r('[data-teclado]');
    if (pie) {
      pon('menu', 6, h2.bottom - f + 2, vw - 6, fi.top - f - 7);
      pon('portada', 0, r('[data-pendientes-t]').bottom + y + 6, vw, r('.portada__texto .entradilla').top + y - 8);
    } else {
      pon('menu', h2.right + 12, cabecera.offsetHeight - 6, fi.left - 12, te.top - f - 8);
      H.portada = undefined;
    }
  } else if (vista === 'automatizaciones') {
    const h1 = texto('#t-auto'), fs = letra('#t-auto'), en = r('.ap-entrada__texto .entradilla');
    // Las orejas asoman sobre la base de las letras; el nombre se lee entero.
    if (pie) pon('entrada', 0, h1.bottom + y - fs * 0.36, vw, en.top + y - 10);
    else pon('entrada', en.right + 10, h1.bottom + y - fs * 0.44, vw - 8, vh - 12);
    const caja = r('.ap-negocio__caja'), h2 = texto('#t-negocio');
    if (pie) {
      H.linea = undefined;
      pon('negocio', 0, 22, vw, h2.top - caja.top - 12);
    } else {
      pon('linea', r('.paso__caja').left + Math.min(330, vw * 0.24), 14, vw - 14, vh - 14);
      pon('negocio', Math.max(h2.right, r('[data-momentos]').right, texto('[data-momento-texto]').right) + 4, 16, vw - 8, vh - 16);
    }
    const de = r('#demo').top, dh = texto('#t-demo'), gl = r('[data-reto]'), ba = r('[data-banco]').top - de;
    if (pie) pon('demo', Math.max(dh.right, gl.right) + 6, 60, vw - 6, ba + 12);
    else pon('demo', dh.right + 12, 62, gl.left - 12, ba + 22);
    const ci = r('#cierre').top, bo = $$('#cierre .tecla').at(-1)!.getBoundingClientRect();
    if (pie) pon('fin', 6, bo.bottom - ci + 6, vw - 6, vh - 10);
    else pon('fin', texto('#cierre h2').right + 10, 30, vw - 14, vh - 16);
  } else if (vista === 'cotizar') {
    const gl = r('[data-globo]'), pr = r('.preguntas');
    if (pie) pon('cotizar', 0, cabecera.offsetHeight - 12, vw, gl.top + y - 2);
    else pon('cotizar', Math.min(30, vw * 0.02), gl.bottom + y + 8, pr.left - 26, vh - 18);
  }
  // En los espacios el hueco lo pone el propio diseño: un elemento vacío con data-hueco dentro de su tramo.
  for (const e of $$('[data-hueco]', raizDe(vista))) {
    const base = (e.closest('[data-fijo]') ?? e.closest('section') ?? e).getBoundingClientRect(), c = e.getBoundingClientRect();
    H[e.dataset.hueco!] = { x: c.left, y: c.top - base.top, w: c.width, h: c.height };
  }
}
function rectsTeclas() {
  if (!mundo || vista !== 'inicio') return;
  const f = $('[data-fija]').getBoundingClientRect();
  baseTeclas = teclas.map((b) => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top - f.top, w: r.width, h: r.height }; });
}
let baseTeclas: { x: number; y: number; w: number; h: number }[] = [];
let cubierto = false, ultimoY = 0, nota = 0;
const cabecera = $('[data-cabecera]');
function alDesplazar() {
  const y = scrollY, { vh } = m;
  // En el apartado la cabecera se guarda al bajar y vuelve al subir: el nombre gigante nunca choca con el logo.
  enSub = vista === 'inicio' && subs.length > 0 && y + 45 > subs[0].y;
  cabecera.classList.toggle('fuera', y > ultimoY && y > 24 && !abreMenu && (!!porId(vista) || enSub));
  if (Math.abs(y - ultimoY) > 6) ultimoY = y;
  clearTimeout(nota); nota = window.setTimeout(anotar, 400);
  if (!congelado) { let i = 0; tramos.forEach((t, k) => { if (t.y <= y + vh * 0.3) i = k; }); if (tramos[i]) aqui = { i, k: (y - tramos[i].y) / tramos[i].alto }; }
  if (mundo) { mundo.scroll = y; mundo.altoP = vh; }
  const tapado = tapas.some((t) => y >= t.y + 8 && y + vh <= t.y + t.alto - 8);
  if (vista === 'inicio') {
    const p = limitar(y / Math.max(1, m.eleccion));
    if (mundo) {
      mundo.p = p;
      const sube = Math.min(0, m.eleccion + m.eleccionAlto - vh - y);
      mundo.rects = baseTeclas.map((r) => ({ ...r, y: r.y + sube }));
    }
    $('#soluciones').classList.toggle('lista', p > 0.93 && !(subs.length && y + vh * 0.55 >= subs[0].y));
    // El texto de la portada se despide antes de tocar la cabecera.
    $('.portada').style.setProperty('--queda', String(limitar(1.15 - y / (vh * 0.3))));
    // Cada tramo que sigue al teclado abre su propia escena cuando ocupa el centro de la pantalla.
    for (const s of subs) if (s.y - y < vh * 2.2) espacios.traer(s.v);
    const s = subs.find((s) => y + vh * 0.55 >= s.y && y + vh * 0.55 < s.y + s.alto);
    if (mundo) mundo.ponerSub(s?.v ?? (subs.length && y + vh * 0.55 >= subs[0].y ? mundo.subActual : null), s?.luz ?? 0);
    cubierto = tapado;
  } else if (vista === 'automatizaciones') {
    const centro = y + vh / 2, primero = m.pasos + m.pasoAlto / 2;
    if (mundo) {
      const T = mundo.tramo;
      T.linea = limitar((y - vh * 0.12) / Math.max(1, primero - vh / 2 - vh * 0.12));
      T.s = limitar((centro - primero) / m.pasoAlto, 0, 4);
      T.negocio = limitar((y - (m.negocio - vh * 0.62)) / (vh * 0.62));
      T.demo = limitar((y - (m.demo - vh * 0.72)) / (vh * 0.6));
      mundo.corrida = Math.max(0, y - m.demo);
    }
    if (mundo) { mundo.tramo.fin = y > m.cierre - vh ? 1 : 0; if (mundo.tramo.fin) mundo.corrida = Math.min(0, y - m.cierre); }
    cubierto = y > m.tiempo + 10 && y < m.cierre - vh - 10;
    $('[data-vuelve]').classList.toggle('guardado', y > m.demo - vh * 0.75 || y < vh * 0.4);
  } else if (ESPACIOS[vista]) {
    cubierto = tapado;
    $('[data-vuelve]').classList.toggle('guardado', y < vh * 0.4 || guardas.some((g) => y + vh > g.y + 70 && y < g.y + g.alto - 70));
  } else cubierto = false;
  if (ESPACIOS[vista]) espacios.desplazar(vista);
  for (const s of subs) if (s.y < y + vh && s.y + s.alto > y) espacios.desplazar(s.v);
  tema();
}
let enSub = false;
function tema() {
  let claro = false;
  if (mundo) claro = mundo.luz > 0.56;
  else if (vista === 'automatizaciones') claro = scrollY > m.demo - 45 && scrollY < m.tiempo - 45;
  else if (vista === 'cotizar') claro = true;
  else if (vista === 'inicio' && !enSub) claro = scrollY > m.eleccion - 40;
  else claro = ['claro', 'lavanda'].includes(tramos.find((t) => scrollY + 45 >= t.y && scrollY + 45 < t.y + t.alto)?.luz ?? '');
  const t = claro ? 'claro' : 'oscuro';
  if (cuerpo.dataset.tema !== t) cuerpo.dataset.tema = t;
  temaCabecera();
}
function temaCabecera() {
  const y = scrollY;
  let c = cuerpo.dataset.tema === 'claro' ? '#151318' : '#F7F5FC';
  let cinta = 'var(--fondo)';
  if (vista === 'automatizaciones' && y > m.tiempo - 45) { const fin = y > m.cierre - 45; c = fin ? '#F7F5FC' : '#151318'; cinta = fin ? '#151318' : '#BFA4FA'; }
  const t = tapas.find((t) => y + 45 >= t.y && y + 45 < t.y + t.alto);
  if (t) { cinta = TINTAS[t.v] ?? cinta; c = t.v === 'grafito' ? '#F7F5FC' : '#151318'; }
  cabecera.style.setProperty('--cinta', cinta);
  // Fuera de la portada, en cuanto bajas la cabecera toma el color del fondo: nada se encima con el logo.
  cabecera.classList.toggle('solida', ((vista !== 'inicio' || enSub) && y > 24 && !abreMenu) || (vista === 'distrito' && !abreMenu));
  if (abreMenu) c = '#F7F5FC';
  cabecera.style.color = c;
}
addEventListener('scroll', alDesplazar, { passive: true });
// Los textos que cambian de alto (ficha, globos) también mueven el hueco libre.
if ('ResizeObserver' in window) { const ojo = new ResizeObserver(() => medirHuecos()); ['[data-ficha]', '.ap-demo__cabeza', '[data-globo]'].forEach((q) => ojo.observe($(q)));
  // Cuando el resultado de la demo aparece, la página crece: las posiciones se vuelven a tomar.
  const alto = new ResizeObserver(() => { posiciones(); alDesplazar(); }); ['.ap-demo__caja', '.ap-tiempo', '.preguntas'].forEach((q) => alto.observe($(q))); }
/** Mientras un espacio está abierto, cualquier cambio de alto o de hueco se vuelve a medir solo. */
const vigia = 'ResizeObserver' in window ? new ResizeObserver(() => { posiciones(); medirHuecos(); alDesplazar(); }) : null;
function vigilar(raiz: HTMLElement) { vigia?.disconnect(); if (raiz.dataset.vista === 'inicio' || ESPACIOS[raiz.dataset.vista!]) { vigia?.observe(raiz); $$('[data-hueco]', raiz).forEach((e) => vigia?.observe(e)); } }
let espera = 0;
addEventListener('resize', () => { congelado ??= aqui; clearTimeout(espera); espera = window.setTimeout(() => {
  const l = congelado; congelado = null;
  // La barra del navegador móvil cambia el alto al desplazarse: no vale la pena recalcular por eso.
  if (mundo?.movil && innerWidth === anchoPrevio && Math.abs(innerHeight - m.vh) < 130) return;
  anchoPrevio = innerWidth; medir(); if (l) volverAlLugar(l); alDesplazar(); mundo?.pintar();
}, 120); });
let anchoPrevio = innerWidth;

/* ------------------------------------------------------ Puntero y juego */
const pendientes = $('[data-pendientes]');
let ultX = 0, ultY = 0;
function resolver(i: number) {
  if (!mundo || mundo.tarjetas.resueltas.has(i)) return;
  mundo.tarjetas.resueltas.add(i);
  const n = 8 - mundo.tarjetas.resueltas.size;
  $('[data-pendientes-n]').textContent = String(n);
  $('[data-pendientes-t]').textContent = n === 0 ? 'Todo respondido. Así se siente.' : n === 1 ? 'mensaje sin responder.' : 'mensajes sin responder.';
  if (n === 0) { mundo.zip.estallar(0.9); mundo.zip.animo = 'feliz'; setTimeout(() => mundo && (mundo.zip.animo = 'normal'), 2600); }
}
addEventListener('pointermove', (e) => {
  if (!mundo) return;
  mundo.entrada = { x: e.clientX, y: e.clientY, dentro: true, tactil: e.pointerType !== 'mouse' };
  if (cubierto) return;
  const v = Math.hypot(e.clientX - ultX, e.clientY - ultY); ultX = e.clientX; ultY = e.clientY;
  const libre = !(e.target as HTMLElement).closest?.(CONTROLES);
  let mano = false;
  if (mundo.enEspacio) mano = libre && !!mundo.actual?.alPasar?.(e.clientX, e.clientY);
  else if (vista === 'inicio' && mundo.p < 0.3) {
    const i = libre ? mundo.tocaTarjeta(e.clientX, e.clientY) : -1;
    mundo.tarjetas.sobre = i;
    if (i >= 0) { mano = true; if (e.pointerType === 'mouse') resolver(i); }
  }
  if (libre && !mano && v > 2 && !calma) {
    const q = mundo.tocaZip(e.clientX, e.clientY);
    if (q) { mano = true; mundo.zip.tocar(q, limitar(v / 40, 0.05, 0.32), 0.5); }
  }
  cuerpo.style.cursor = mano ? 'pointer' : '';
}, { passive: true });
document.addEventListener('pointerleave', () => { if (mundo) mundo.entrada.dentro = false; });
addEventListener('pointerup', (e) => { if (mundo && e.pointerType !== 'mouse') setTimeout(() => mundo && (mundo.entrada.dentro = false), 900); });
addEventListener('click', (e) => {
  if (!mundo || cubierto || arrastrado || (e.target as HTMLElement).closest(CONTROLES + ',form')) { arrastrado = false; return; }
  if (mundo.enEspacio && mundo.actual?.alTocar?.(e.clientX, e.clientY)) return;
  if (vista === 'inicio' && mundo.p < 0.3) { const i = mundo.tocaTarjeta(e.clientX, e.clientY); if (i >= 0) return resolver(i); }
  const q = mundo.tocaZip(e.clientX, e.clientY);
  if (q) {
    if (vista === 'inicio' && !mundo.enEspacio && mundo.p > 0.9 && elegida) return elegir('');
    if (!calma) mundo.zip.estallar(0.75);
    if (vista !== 'automatizaciones') mundo.reaccionar('salta');
  }
});

/** Lo que nunca se interpreta como un toque a la escena. */
const CONTROLES = 'a,button,input,label,textarea,summary,select,output,[data-ui]';
/* Arrastre sobre zonas con data-arrastra: la escena recibe el movimiento y el clic final no cuenta como toque. */
let tira: { id: number; x: number; y: number; x0: number; y0: number } | null = null, arrastrado = false;
addEventListener('pointerdown', (e) => {
  arrastrado = false;
  const t = e.target as HTMLElement;
  if (e.button || !mundo?.actual?.alArrastrar || !t.closest?.('[data-arrastra]') || t.closest(CONTROLES)) return;
  tira = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
  mundo.actual.alArrastrar(0, 0, 0, e.clientX, e.clientY);
});
addEventListener('pointermove', (e) => {
  if (!tira || e.pointerId !== tira.id) return;
  mundo?.actual?.alArrastrar?.(e.clientX - tira.x, e.clientY - tira.y, 1, e.clientX, e.clientY);
  tira.x = e.clientX; tira.y = e.clientY;
  if (Math.hypot(e.clientX - tira.x0, e.clientY - tira.y0) > 7) arrastrado = true;
}, { passive: true });
const suelta = (e: PointerEvent) => { if (tira && e.pointerId === tira.id) { mundo?.actual?.alArrastrar?.(0, 0, 2, e.clientX, e.clientY); tira = null; } };
addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);

/* ------------------------------------------------------------------- 3D */
let dpr = 1, dprNuevo = 0, bajo = 0, ultimo = 0, cuadros = 0, suma = 0;
function cuadro(t: number) {
  requestAnimationFrame(cuadro);
  if (!mundo || document.hidden) { ultimo = t; return; }
  if (dprNuevo) { dpr = dprNuevo; dprNuevo = 0; mundo.resolucion(dpr); }
  const dt = Math.min(0.1, (t - ultimo) / 1000 || 0.016);
  ultimo = t;
  if (cubierto) return;
  mundo.apuntaA = null;
  if (vista === 'automatizaciones' && mundo.tramo.demo > 0.4) {
    const e = moduloActivo ?? $('[data-correr]');
    const r = e.getBoundingClientRect();
    if (r.top < m.vh && r.bottom > 0 && !mundo.tramo.fin) mundo.apuntaA = { x: r.left + r.width / 2, y: r.top - 6 };
  }
  mundo.atiende = demo.corriendo;
  mundo.actualizar(dt);
  espacios.cuadro(mundo.subActual ?? vista, dt);
  mundo.pintar();
  tema();
  // Ajuste de nitidez según el equipo: primero la fluidez.
  suma += dt; cuadros++;
  if (cuadros === 50) {
    const ms = (suma / cuadros) * 1000, tope = Math.min(devicePixelRatio || 1, mundo.movil ? 2 : 1.75);
    if (ms > 21 && dpr > 0.8) { dprNuevo = Math.max(0.8, dpr * 0.84); bajo++; }
    else if (ms < 17.4 && dpr < tope && bajo < 3) dprNuevo = Math.min(tope, dpr * 1.08);
    raiz.dataset.fps = String(Math.round(1000 / ms)); raiz.dataset.dpr = dpr.toFixed(2);
    if (medidor) medidor.textContent = `${raiz.dataset.fps} fps · nitidez ${raiz.dataset.dpr} · ${mundo.r.info.render.calls} dibujos · ${(mundo.r.info.render.triangles / 1000).toFixed(0)} mil triángulos`;
    suma = 0; cuadros = 0;
  }
}
let medidor: HTMLElement | null = null;
if (/[?&]fps/.test(location.search)) { medidor = document.createElement('p'); medidor.style.cssText = 'position:fixed;z-index:60;left:50%;translate:-50% 0;bottom:6px;background:#151318;color:#F7F5FC;font:14px Arial;padding:6px 12px;border-radius:8px;pointer-events:none'; cuerpo.append(medidor); }

async function encender3D() {
  const lienzo = $<HTMLCanvasElement & HTMLElement>('#escena');
  try {
    if (/[?&]sin3d/.test(location.search)) throw new Error('3D desactivado');
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('Sin WebGL 2');
    // Con mala red no se espera para siempre: pasado el límite queda la versión con ilustraciones.
    const limite = new Promise<never>((_, no) => setTimeout(() => no(new Error('El 3D tardó demasiado')), 20000));
    const { Mundo } = await Promise.race([import('../motor/mundo'), limite]);
    const w = new Mundo(lienzo);
    lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); apagar3D(); });
    await Promise.race([w.iniciar(), limite]);
    w.calma = calma;
    w.respuestas = respuestas;
    w.linea.ponerRubro(rubro);
    w.alColor = (c) => { const h = `#${c.getHexString()}`; if (h !== colorPrevio) { colorPrevio = h; raiz.style.setProperty('--fondo', h); } };
    mundo = w;
    ponerMomento(momento);
    dpr = Math.min(devicePixelRatio || 1, w.movil ? 1.6 : 1.4);
    raiz.classList.add('con-3d');
    raiz.classList.remove('sin-3d');
    pendientes.hidden = false; // antes de medir: ocupa sitio en la portada
    medir(); alDesplazar();
    w.asentar(w.p); w.aparece = w.p > 0.1 || calma ? 1 : 0;
    // irA empieza el apartado desde cero; el desplazamiento actual dice en qué tramo estás de verdad.
    if (vista !== 'inicio') { w.irA(vista, true, ESPACIOS[vista]?.luz ?? 0); alDesplazar(); if (vista === 'automatizaciones') w.llegar(); }
    const propio = w.subActual ?? vista;
    if (ESPACIOS[propio]) await Promise.race([espacios.traer(propio), new Promise((r) => setTimeout(r, 6000))]).then(() => { medir(); alDesplazar(); w.llegar(); });
    if (elegida) { const id = elegida; elegida = ''; elegir(id); }
    requestAnimationFrame(cuadro);
    // Prepara las ocho herramientas en ratos libres.
    const g = w.zip.precargar();
    const sigue = () => { if (!g.next().done) ('requestIdleCallback' in window ? requestIdleCallback : setTimeout)(sigue); };
    sigue();
    (window as unknown as { yupeed: object }).yupeed = { mundo: w, m: () => m, espacios };
  } catch (e) { console.info('Yupeed: se muestra la versión sin 3D.', e); apagar3D(); }
}
function apagar3D() {
  const l = aqui;
  mundo = null;
  raiz.classList.remove('con-3d'); raiz.classList.add('sin-3d');
  pendientes.hidden = true;
  raiz.style.removeProperty('--fondo');
  medir(); volverAlLugar(l); alDesplazar();
}
let colorPrevio = '';

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
ponerRubro(rubro.id);
ponerCalma(calma);
medir();
navegar(true, guardado(history.state));
alDesplazar();
(document.fonts?.ready ?? Promise.resolve()).then(() => { medir(); alDesplazar(); });
encender3D();
export { SOLUCIONES };
