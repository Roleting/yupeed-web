import { todos, uno } from '../../app/dom';
import { EQUIPO } from '../../contenido/equipo';
import type { IniciarVista } from '../tipos';
import { estado } from './estado';

export const iniciar: IniciarVista = (raiz, ctx) => {
  const personas = todos<HTMLButtonElement>('[data-persona]', raiz), dice = uno('[data-equipo-dice]', raiz);
  const LISTO = 'Ahora sí. Entre los tres, Zip camina.';
  const pintar = () => {
    const n = estado.unidas.filter(Boolean).length;
    personas.forEach((b, i) => b.setAttribute('aria-pressed', String(estado.unidas[i])));
    dice.textContent = n === 0 ? 'Toca a cada uno: Zip solo camina cuando están los tres.' : n === 3 ? LISTO : `${EQUIPO.filter((_, i) => estado.unidas[i]).map((p) => p.nombre).join(' y ')} ya ${n === 1 ? 'está' : 'están'}. ${n === 2 ? 'Falta uno.' : 'Faltan dos.'}`;
  };
  const unir = (i: number) => { const todos = estado.unidas.every(Boolean); if (todos) estado.unidas = [false, false, false]; else estado.unidas[i] = !estado.unidas[i]; pintar(); };
  personas.forEach((b, i) => {
    b.addEventListener('click', () => unir(i));
    for (const [e, v] of [['pointerenter', i], ['focus', i], ['pointerleave', -1], ['blur', -1]] as const) b.addEventListener(e, () => (estado.mira = v));
  });
  estado.alUnir = unir;
  pintar();
  return { alDesplazar() { if (ctx.tramo('equipo').dentro > 0.86 && !estado.unidas.every(Boolean)) dice.textContent = LISTO; else if (dice.textContent === LISTO && !estado.unidas.every(Boolean)) pintar(); } };
};
