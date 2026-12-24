import { limitar, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { PEDIDOS } from './contenido';
import { iniciarDemo } from './demo';
import type Sistemas from './escena';
import type { Punto } from './escena';
import { estado } from './estado';
import { ABRE, JUNTA, pisoEn } from './guion';
import { iniciarLamina } from './lamina';
import { ALMACEN, contestar, nombreDia, PRODUCTOS, reponerDia, responder, SEMANA, venderDia } from './logica';

const suave = (a: number, b: number, v: number) => { const t = limitar((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz), escena = () => ctx.escena<Sistemas>();
  const tras = (ms: number, f: () => void) => window.setTimeout(f, ctx.calma ? 0 : ms);

  /* ------------------------------------------------ Rótulos que siguen a un objeto */
  const rotulos = Object.fromEntries(todos('[data-rotulo]', raiz).map((e) => [e.dataset.rotulo!, e]));
  const visto = new Map<HTMLElement, string>();
  /** Cuelga un elemento de un punto de la escena. Con null se guarda. */
  const colgar = (e: HTMLElement, p: { x: number; y: number; z: number } | null, ver = 1) => {
    // Si no cabe hacia un lado, se cuelga hacia el otro.
    if (p && e.classList.contains('rotulo') && !e.classList.contains('abajo')) e.classList.toggle('izq', p.x > innerWidth - e.lastElementChild!.clientWidth - 70);
    const o = p && p.z < 1 ? ver : 0, suelta = e.classList.contains('duda'), x = !p ? 0 : suelta ? Math.max(16, Math.min(p.x, innerWidth - e.offsetWidth - 14)) : p.x, y = !p ? 0 : suelta ? Math.max(92, p.y) : p.y, t = o > 0.01 ? `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` : '', k = `${t}|${o.toFixed(2)}`;
    if (visto.get(e) === k) return;
    visto.set(e, k);
    if (t) e.style.transform = t;
    e.style.opacity = o.toFixed(2);
  };

  /* --------------------------------------------------- Entrada: vender en el tablero */
  const lee = q('[data-lee]'), mini = q('[data-mini]'), barraT = q('[data-barra-t]'), barraN = q('[data-barra-n]'), zipT = q('[data-zip-t]');
  let ventas = 0, paseo = 0, espera = 0, tocada: { p: number; d: number } | null = null;
  const pintaMini = () => { mini.innerHTML = estado.semana.map((f, p) => `<div style="--p:${p}">${f.map((v, d) => `<i style="--v:${v}"${estado.alerta?.p === p && estado.alerta.d === d ? ' class="cero"' : ''}></i>`).join('')}</div>`).join(''); };
  const repone = () => {
    const a = estado.alerta; clearTimeout(espera); if (!a) return;
    estado.alerta = null;
    const r = reponerDia(estado.semana, a.p, a.d);
    escena()?.repone(a.p, a.d, r.llegan); estado.semana = r.semana; pintaMini();
    lee.textContent = `Llegaron ${r.llegan} de ${PRODUCTOS[a.p].nombre.toLowerCase()}: el ${nombreDia(a.d + 1)} ya hay ${r.semana[a.p][a.d]}.`;
  };
  const venderAqui = (p: number, d: number) => {
    if (estado.alerta) repone();
    const r = venderDia(estado.semana, p, d), nombre = PRODUCTOS[p].nombre; if (!r.ok) return;
    estado.barra = tocada = { p, d };
    escena()?.sale(p, d); estado.semana = r.semana; ventas++;
    const queda = r.semana[p][d];
    if (r.cero === null) lee.textContent = `${nombre}, ${nombreDia(d + 1)}: ${queda === 1 ? 'queda 1' : `quedan ${queda}`}.${d < 6 ? ' Los días que siguen también tienen uno menos.' : ''}`;
    else {
      estado.alerta = { p, d: r.cero }; estado.barra = tocada = { p, d: r.cero };
      lee.textContent = `El ${nombreDia(r.cero + 1)} te quedas sin ${nombre.toLowerCase()}. Ya se está pidiendo más.`;
      espera = tras(1700, repone);
    }
    pintaMini();
  };
  estado.alTocarBarra = venderAqui;
  q('[data-vende]').addEventListener('click', () => {
    // El botón recorre el tablero: cada clic vende en otra barra, o en la que tienes señalada.
    const dias = escena() ? (matchMedia('(max-width: 480px), (max-aspect-ratio: 17/20)').matches ? 5 : 7) : 7, b = [[0, 3], [2, 4], [1, 1], [3, 2], [2, 4], [0, 1], [1, 3]][paseo++ % 7];
    venderAqui(b[0], Math.min(b[1], dias - 1));
  });
  lee.textContent = 'También puedes tocar cualquier barra.';
  // Sin 3D las barras son estas, y también se tocan.
  mini.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('i'); if (b) venderAqui([...mini.children].indexOf(b.parentElement!), [...b.parentElement!.children].indexOf(b)); });
  pintaMini();

  /* ---------------------------------------------------- Título de pie sobre el tablero */
  const titulo = q('[data-titulo]'), intro = q('.sistemas-entrada__texto'), M = [1, 0, 0, 1, 0, 0]; let alzado = 0, deCara = true, tituloK = '';
  const pararTitulo = (e: Sistemas, dt: number) => {
    // El texto se despide antes de cruzarse con el título.
    const entra = ctx.tramo('capas').entra, cae = suave(0.05, 0.36, entra), va = (1 - suave(0, 0.14, entra)).toFixed(2);
    if (intro.style.opacity !== va) intro.style.opacity = va;
    alzado = ctx.calma ? 1 : Math.min(1, alzado + dt / 1.5);
    const w = titulo.offsetWidth, h = titulo.offsetHeight, k = suave(0.12, 1, alzado), base = titulo.parentElement!.getBoundingClientRect();
    if (cae >= 1) { if (deCara) { titulo.style.opacity = '0'; deCara = false; } return; }
    deCara = true;
    e.letrero(w, h, M);
    const de = [1, 0, 0, 1, 0, 0], m = M.map((v, i) => { const a = i === 4 ? v - base.left - titulo.offsetLeft : i === 5 ? v - base.top - titulo.offsetTop : v; return de[i] + (a - de[i]) * k; });
    const t = `matrix(${m.map((v) => v.toFixed(4)).join(',')})`, o = (1 - cae).toFixed(2);
    if (t + o !== tituloK) { tituloK = t + o; titulo.style.transform = t; titulo.style.opacity = o; }
  };

  /* ------------------------------------------------------------ Corte por capas */
  const pisos = todos('[data-piso]', raiz), dudas = todos('[data-duda]', raiz);
  let piso = -2;

  /* ------------------------------------------------------------- El pedido grande */
  const control = q<HTMLInputElement>('[data-pedido]'), cifra = q('[data-pedido-n]'), respuesta = q('[data-respuesta]'), quien = todos<HTMLButtonElement>('[data-sistema]', raiz);
  let manda = false, turno = 0;
  const texto = (n: string, t: string) => { uno('p', rotulos[n]).textContent = t; };
  const pintarPedido = () => {
    const n = estado.pedido, r = responder(n), t = contestar(n);
    cifra.textContent = String(n); control.value = String(n); control.setAttribute('aria-valuetext', `${n} cajas`);
    raiz.dataset.pedido = estado.sistema ? r.tipo : 'nadie';
    respuesta.innerHTML = estado.sistema ? `<b>${t.corta}</b> ${t.larga}` : '<b>«Déjame revisar y te aviso.»</b> Y mientras revisas, tu cliente ya le escribió a otro.';
    texto('pedido', `${r.manana} para mañana`); texto('pila', r.quedan ? `${r.quedan === 1 ? 'Queda' : 'Quedan'} ${r.quedan}` : 'No queda nada'); texto('falta', `${r.resto === 1 ? 'Falta' : 'Faltan'} ${r.resto}`); texto('camion', `${r.pide} ${ALMACEN.llega}`);
  };
  const pedir = (n: number) => { if (n === estado.pedido) return; const antes = responder(estado.pedido).tipo; estado.pedido = n; pintarPedido(); const ahora = responder(n).tipo; if (ahora !== antes && estado.sistema) ctx.zip(ahora === 'no' ? 'duda' : 'asiente'); };
  control.addEventListener('input', () => { manda = true; pedir(+control.value); });
  quien.forEach((b) => b.addEventListener('click', () => { estado.sistema = b.dataset.sistema === '1'; quien.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintarPedido(); }));
  pintarPedido();

  /* ------------------------------------------------------------- Demo y su lámina */
  const lamina = iniciarLamina(raiz, ctx), demo = iniciarDemo(raiz, ctx, () => lamina.pintar());

  /* -------------------------------------------------------------------- Cierre */
  const cta = q('[data-cta]'); let vuelve = 0;
  for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(ev, () => (estado.boton = v));
  q('[data-otro-lado]').addEventListener('click', () => { clearTimeout(vuelve); estado.giro = estado.giro > 0.2 ? -0.85 : 0.85; vuelve = window.setTimeout(() => (estado.giro = 0), 1900); });

  const alDesplazar = () => {
    const C = ctx.tramo('capas'), n = C.entra < 0.7 ? -1 : pisoEn(C.dentro);
    if (n !== piso) { piso = n; raiz.dataset.piso = String(n); pisos.forEach((e, i) => { e.classList.toggle('activo', i === n || (n < 0 && i === 0)); e.classList.toggle('hecho', n > i); }); }
    if (manda) return;
    const E = ctx.tramo('ejemplo'), k = E.entra < 0.9 || ctx.tramo('demo').entra > 0.6 ? 0 : Math.min(2, Math.floor(E.dentro * 3.05));
    if (k !== turno) { turno = k; pedir(PEDIDOS[k]); }
  };

  const NOMBRES: Punto[] = ['pedido', 'pila', 'falta', 'camion'];
  return {
    alDesplazar,
    alEntrar() { alzado = 0; alDesplazar(); },
    alSalir() {
      clearTimeout(espera); clearTimeout(vuelve); estado.alerta = null; estado.barra = tocada = null; estado.semana = SEMANA; estado.boton = estado.giro = 0; ventas = 0; paseo = 0;
      manda = false; turno = 0; estado.pedido = PEDIDOS[0]; estado.sistema = true; quien.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sistema === '1'))); pintarPedido(); pintaMini(); demo.salir();
    },
    cuadro(dt) {
      const e = escena(); if (!e) return;
      const C = ctx.tramo('capas'), E = ctx.tramo('ejemplo'), D = ctx.tramo('demo');
      pararTitulo(e, dt);
      // Barra señalada: con el cursor o la última que vendiste
      if (!estado.barra && tocada && C.entra < 0.1) estado.barra = tocada;
      const b = estado.barra, enTablero = 1 - suave(0.05, 0.25, C.entra);
      if (b && enTablero > 0) {
        const v = estado.semana[b.p][b.d], cero = estado.alerta?.p === b.p && estado.alerta.d === b.d, t1 = `${PRODUCTOS[b.p].nombre}, ${nombreDia(b.d + 1)}`, t2 = cero ? 'Pidiendo más' : v === 1 ? 'Queda 1' : `Quedan ${v}`;
        if (barraT.textContent !== t1) barraT.textContent = t1; if (barraN.textContent !== t2) barraN.textContent = t2;
        rotulos.barra.classList.toggle('alerta', cero);
      }
      colgar(rotulos.barra, b ? e.donde('barra') : null, enTablero);
      if (ventas) { const t = ventas === 1 ? '1 venta registrada' : `${ventas} ventas registradas`; if (zipT.textContent !== t) zipT.textContent = t; }
      colgar(rotulos.zip, ventas ? e.donde('zip') : null, enTablero);
      // Papeles y pisos
      const dudan = suave(0.75, 1, C.entra) * (1 - suave(JUNTA[0], JUNTA[0] + 0.05, C.dentro));
      dudas.forEach((x, i) => colgar(x, dudan > 0 ? e.donde(`papel${i}` as Punto) : null, dudan));
      const abre = C.entra > 0.5 && E.entra < 0.3 ? e.abierto * suave(ABRE[1] - 0.02, ABRE[1] + 0.01, C.dentro) : 0;
      pisos.forEach((x, i) => colgar(x, abre > 0.02 ? e.donde(`piso${i}` as Punto) : null, abre));
      // Patio
      const patio = suave(0.86, 1, E.entra) * (1 - suave(0.05, 0.25, D.entra)), r = responder(estado.pedido);
      for (const n of NOMBRES) colgar(rotulos[n], patio > 0 && estado.sistema && (n === 'falta' ? r.resto > 0 : n === 'camion' ? r.pide > 0 : true) ? e.donde(n) : null, patio);
    },
  };
};
