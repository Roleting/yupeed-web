import { todos, uno } from '../../app/dom';
import { SOLUCIONES } from '../../contenido/soluciones';
import type { IniciarVista } from '../tipos';
import { estado } from './estado';
import { LUGARES } from './lugares';

const GUARDA = 'yupeed-distrito';
const TECLAS: Record<string, [number, number]> = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

export const iniciar: IniciarVista = (raiz, ctx) => {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);
  const tarjeta = q('[data-tarjeta]'), cuenta = q('[data-cuenta]'), dice = q('[data-dice]'), voz = q('[data-voz]'), luces = todos('[data-luz-de]', raiz), panel = q('[data-panel]'), abre = q<HTMLButtonElement>('[data-abre-lista]'), mapa = q<HTMLButtonElement>('[data-mapa]'), ayuda = q('[data-ayuda]'), fin = q('[data-fin]');
  const nombre = (id: string) => SOLUCIONES.find((s) => s.id === id)!.nombre;
  let aqui: string | null = null, abierto = false;

  try { (JSON.parse(localStorage.getItem(GUARDA) ?? '[]') as string[]).forEach((id) => LUGARES.some((l) => l.id === id) && estado.hechos.add(id)); } catch { /* sin memoria se empieza de cero */ }
  const guardar = () => { try { localStorage.setItem(GUARDA, JSON.stringify([...estado.hechos])); } catch { /* navegación privada */ } };

  function pintar() {
    const n = LUGARES.length - estado.hechos.size;
    cuenta.textContent = String(n);
    dice.textContent = n === 0 ? 'mensajes pendientes. Amaneció.' : n === 1 ? 'mensaje sin responder' : 'mensajes sin responder';
    luces.forEach((e) => { const hecho = estado.hechos.has(e.dataset.luzDe!); e.classList.toggle('hecha', hecho); uno('[data-estado]', e).textContent = hecho ? 'Respondido' : 'Sin responder'; });
    fin.hidden = n > 0 || !!aqui;
  }
  estado.alLlegar = (id) => {
    aqui = id;
    const l = LUGARES.find((x) => x.id === id);
    tarjeta.classList.toggle('sale', !l);
    tarjeta.inert = !l;
    if (l) {
      q('[data-t-negocio]').textContent = l.negocio;
      q('[data-t-nombre]').textContent = nombre(l.id);
      q('[data-t-texto]').textContent = l.texto;
      const entra = q<HTMLAnchorElement>('[data-t-entrar]'); entra.href = `#${l.id}`; entra.textContent = `Entrar a ${nombre(l.id).toLowerCase()}`;
      q<HTMLAnchorElement>('[data-t-demo]').href = `#${l.id}/demo`;
      const n = LUGARES.length - estado.hechos.size;
      voz.textContent = `${l.negocio}. «${l.mensaje}» Respuesta: ${l.respuesta}. ${n ? `Quedan ${n}.` : 'Respondiste todos.'}`;
    }
    guardar(); pintar();
  };
  estado.alElegir = (id) => ctx.irA(`#distrito/${id}`);
  estado.alMover = () => { ayuda.classList.add('guardada'); raiz.classList.add('jugando'); if (abierto && matchMedia('(max-width: 900px)').matches) lista(false); if (raiz.classList.contains('viendo')) verMapa(false); };

  /* ---- Lista normal: el mismo distrito sin tener que correr */
  function lista(v: boolean, foco = false) { abierto = v; panel.hidden = !v; abre.setAttribute('aria-expanded', String(v)); abre.textContent = v ? 'Cerrar lista' : 'Ver lista'; if (foco) (v ? panel.querySelector<HTMLElement>('button, a') : abre)?.focus(); }
  abre.addEventListener('click', () => lista(!abierto));
  panel.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-ir]')?.dataset.ir;
    if (id) { estado.ir = id; verMapa(false); if (matchMedia('(max-width: 900px)').matches) lista(false); q('[data-mundo]').focus({ preventScroll: true }); }
  });
  const verMapa = (v: boolean) => { estado.mapa = v; mapa.setAttribute('aria-pressed', String(v)); raiz.classList.toggle('viendo', v); };
  mapa.addEventListener('click', () => verMapa(!estado.mapa));
  q('[data-apagar]').addEventListener('click', () => { estado.hechos.clear(); if (aqui) estado.hechos.add(aqui); guardar(); pintar(); });

  /* ---- Entrar: la cámara se acerca a la puerta y recién ahí cambia de espacio */
  tarjeta.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a || ctx.calma || !ctx.escena() || e.ctrlKey || e.metaKey || e.shiftKey || !aqui) return;
    e.preventDefault(); e.stopPropagation();
    if (estado.entra) return;
    estado.entra = aqui;
    const h = a.getAttribute('href')!;
    setTimeout(() => { ctx.irA(h); }, 620);
  });

  /* ---- Teclado: flechas o WASD mueven a Zip mientras no escribas en otro lado */
  const abajo = new Set<string>();
  const rumbo = () => { let x = 0, z = 0; abajo.forEach((k) => { x += TECLAS[k][0]; z += TECLAS[k][1]; }); estado.dir[0] = Math.sign(x); estado.dir[1] = Math.sign(z); };
  const vivo = () => !raiz.hidden && !document.querySelector('#menu:not([hidden])');
  addEventListener('keydown', (e) => {
    if (!vivo() || e.ctrlKey || e.metaKey || e.altKey) return;
    const f = document.activeElement as HTMLElement | null;
    if (f?.closest('input, textarea, select')) return;
    if (TECLAS[e.code]) { if (!ctx.escena()) return; abajo.add(e.code); rumbo(); e.preventDefault(); return; }
    if (e.key === 'Escape') { if (abierto) lista(false, true); else if (estado.mapa) mapa.click(); }
    if (e.key === 'Enter' && aqui && (!f || f === document.body || f.matches('[data-mundo], h1'))) { e.preventDefault(); q<HTMLAnchorElement>('[data-t-entrar]').click(); }
  });
  addEventListener('keyup', (e) => { if (TECLAS[e.code]) { abajo.delete(e.code); rumbo(); } });
  const soltar = () => { abajo.clear(); rumbo(); };
  addEventListener('blur', soltar);

  tarjeta.inert = true;
  pintar();
  return {
    alEntrar(ancla) { estado.entra = null; if (LUGARES.some((l) => l.id === ancla)) { estado.ir = ancla; ayuda.classList.add('guardada'); } pintar(); },
    alSalir() { soltar(); raiz.classList.remove('jugando'); verMapa(false); lista(false); aqui = null; tarjeta.classList.add('sale'); tarjeta.inert = true; },
  };
};
