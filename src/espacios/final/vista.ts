import { uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { estado } from './estado';

export const iniciar: IniciarVista = (raiz, ctx) => {
  const cta = uno('[data-cta]', raiz);
  for (const [e, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) cta.addEventListener(e, () => (estado.pisa = v));
  estado.alPisar = () => { setTimeout(() => ctx.irA('#cotizar'), ctx.calma ? 0 : 260); };
};
