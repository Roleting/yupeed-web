import { limitar, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { escribir, TIEMPOS } from './contenido';
import { iniciarCopias } from './copias';
import { iniciarDemo } from './demo';
import { estado } from './estado';
import { Iman } from './iman';

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);

  /* --------------------------------------------- Entrada: el imán */
  const iman = new Iman(1), juntar = q<HTMLButtonElement>('[data-juntar]'), dice = q('[data-dice-iman]'), ladoDer = q('[data-lado-der]'), fijo = q('[data-iman]'), entrada = q('.int-entrada');
  let lado = 1, tocada = false, cuadro3d = 0;
  function mover(dt: number) {
    const ev = iman.paso(dt, ctx.calma);
    estado.abre = iman.g; entrada.style.setProperty('--abre', iman.g.toFixed(4));
    if (!ev) return;
    if (ev === 'une') estado.encajes++;
    entrada.classList.toggle('unida', iman.unida);
    juntar.textContent = iman.unida ? 'Separarlas otra vez' : 'Juntar las mitades'; ladoDer.textContent = iman.unida ? 'ya lo tiene.' : 'lo espera.';
    if (tocada) dice.textContent = iman.unida ? 'Encajaron. El pedido 1042 pasó solo a la hoja de cálculo.' : 'Se separaron. Otra vez hay que copiar el pedido a mano.';
  }
  /** Sin 3D no hay cuadros: el imán se mueve por su cuenta hasta quedar quieto. */
  let suelto = 0;
  function despertar() {
    if (suelto || (ctx.escena() && performance.now() - cuadro3d < 400)) return;
    let antes = performance.now();
    const paso = (t: number) => { suelto = 0; mover(limitar((t - antes) / 1000, 0.001, 0.05)); antes = t; if (!iman.quieto && !ctx.escena()) suelto = requestAnimationFrame(paso); };
    suelto = requestAnimationFrame(paso);
  }
  const tirar = (dx: number, fase: 0 | 1 | 2, x: number) => {
    if (fase === 0) lado = x < innerWidth / 2 ? -1 : 1;
    if (dx) { tocada = true; iman.lleva((dx * lado) / (innerWidth * (innerWidth < innerHeight ? 0.36 : 0.24))); }
    if (fase === 2 && tocada) iman.suelta();
    despertar();
  };
  estado.alTirar = (dx, dy, fase, x, _y, tramo) => { if (tramo === 'entrada') tirar(dx, fase, x); else cremallera(dy, fase); };
  juntar.addEventListener('click', () => { tocada = true; iman.ve(iman.unida ? 1 : 0); despertar(); });
  entrada.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return;
    // Izquierda junta, derecha separa: una pulsación por paso.
    e.preventDefault(); tocada = true; iman.lleva(d * 0.2); despertar();
  });
  // Arrastre sin 3D: la escena no está para avisar.
  let mano: { id: number; x: number } | null = null;
  fijo.addEventListener('pointerdown', (e) => { if (ctx.escena() || e.button || (e.target as HTMLElement).closest('button')) return; mano = { id: e.pointerId, x: e.clientX }; tirar(0, 0, e.clientX); });
  addEventListener('pointermove', (e) => { if (!mano || e.pointerId !== mano.id) return; tirar(e.clientX - mano.x, 1, e.clientX); mano.x = e.clientX; }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel'] as const) addEventListener(ev, (e) => { if (mano && e.pointerId === mano.id) { mano = null; tirar(0, 2, e.clientX); } });

  /* ------------------------------------------------- Paso a paso */
  const pasos = todos('[data-paso]', raiz), polos = todos<HTMLButtonElement>('[data-polos]', raiz);
  let paso = -2;
  polos.forEach((b) => b.addEventListener('click', () => {
    estado.polos = +b.dataset.polos!; polos.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    todos('[data-dice]', raiz).forEach((e) => (e.textContent = escribir(e.dataset.dice!, estado.polos))); ctx.golpe(0.4);
  }));

  /* ------------------------------------------------------ Ejemplo */
  const ej = q('[data-ejemplo]'), lis = todos('[data-historia] li', raiz), veces = q('[data-veces-escrito]'), botones = todos<HTMLButtonElement>('[data-version]', raiz), cuatro = todos('[data-cuatro] b', raiz);
  let momento = -1, turno = -1, corte = 0;
  function version(v: 0 | 1) {
    estado.version = v; estado.historia = 0; momento = -1; ej.dataset.ejemplo = String(v);
    veces.textContent = v ? 'una vez' : 'cuatro veces'; botones.forEach((b, i) => b.setAttribute('aria-pressed', String(i === v)));
    for (const e of [...lis, ...cuatro]) e.textContent = (v ? e.dataset.conectado : e.dataset.hoy)!;
    contar();
  }
  function contar() {
    const T = TIEMPOS[estado.version], m = ctx.calma || !ctx.escena() ? 2 : T.filter((x) => estado.historia >= x).length - 1;
    if (m === momento) return; momento = m; lis.forEach((li, i) => { li.classList.toggle('activo', i === Math.max(0, m)); li.classList.toggle('dicho', i < m); });
  }
  botones.forEach((b, i) => b.addEventListener('click', () => version(i as 0 | 1)));
  estado.alVoltear = () => version(estado.version ? 0 : 1);

  /* ---------------------------------------------- Demo y gráfico */
  let usada = false;
  const alUsar = () => { usada = true; queueMicrotask(apuntar); };
  const demo = iniciarDemo(q('.int-demo'), ctx, alUsar), copias = iniciarCopias(q('.int-copias'), ctx, alUsar);
  function apuntar() { if (usada) ctx.apuntar([demo.resumen(), copias.resumen()].filter(Boolean).join(' ')); }

  /* ------------------------------------------------------- Cierre */
  let llevada = 0;
  /** Arrastra a Zip para abrir y cerrar; un toque la cierra o la abre de una vez. */
  function cremallera(dy: number, fase: 0 | 1 | 2) {
    const t = ctx.tramo('cierre'), ahora = estado.cremallera >= 0 ? estado.cremallera : t.dentro;
    if (fase === 0) llevada = 0;
    if (dy) { llevada += Math.abs(dy); estado.cremallera = limitar(ahora + dy / (innerHeight * 0.5)); }
    if (fase === 0 && matchMedia('(pointer: coarse)').matches) estado.cremallera = ahora > 0.5 ? 0 : 1;
  }
  const cta = q('[data-cta]');
  for (const [ev, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(ev, () => { estado.boton = v; if (v) estado.cremallera = -1; });

  let antesC = 0;
  const alDesplazar = () => {
    const E0 = ctx.tramo('entrada'), P = ctx.tramo('pasos'), E = ctx.tramo('ejemplo'), G = ctx.tramo('grafico'), C = ctx.tramo('cierre');
    // Al bajar, las mitades se juntan solas: nadie se va sin verlas encajar.
    if (E0.dentro > 0.22 && !iman.unida) { iman.ve(0); despertar(); }
    entrada.classList.toggle('va', P.entra > 0.05);
    document.body.toggleAttribute('data-mitades', G.y < -44 || C.y > -44);
    const u = Math.min(4.99, 0.38 + P.dentro * 4.62), n = P.entra < 0.72 ? -1 : u > 1 && u % 1 < 0.2 ? -1 : Math.min(4, Math.floor(u));
    if (n !== paso) { paso = n; pasos.forEach((e, i) => e.classList.toggle('activo', i === n)); }
    const t = E.entra < 0.85 ? -1 : E.dentro > 0.52 ? 1 : 0;
    if (t !== turno) { const primera = turno < 0; turno = t; if (t >= 0 && (t !== estado.version || primera)) version(t as 0 | 1); }
    if (estado.cremallera >= 0 && Math.abs(C.dentro - antesC) > 0.02) estado.cremallera = -1; antesC = C.dentro;
  };
  version(0); mover(0);
  return {
    alDesplazar, alEntrar: () => { alDesplazar(); demo.medir(); },
    alSalir: () => { document.body.removeAttribute('data-mitades'); demo.salir(); estado.boton = 0; estado.cremallera = -1; tocada = false; dice.textContent = ''; },
    alCambiarCalma: contar,
    cuadro: (dt) => {
      cuadro3d = performance.now(); if (!iman.quieto) mover(dt);
      if (turno >= 0) { estado.historia += dt; contar(); if (Math.abs(estado.costura - corte) > 0.6) { corte = estado.costura; ej.style.setProperty('--corte', `${corte.toFixed(1)}px`); } }
    },
  };
};
