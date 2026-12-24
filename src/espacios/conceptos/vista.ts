import { limitar, todos, uno } from '../../app/dom';
import type { IniciarVista } from '../tipos';
import { CONCEPTOS } from './contenido';
import { estado } from './estado';

export const iniciar: IniciarVista = (raiz, ctx) => {
  const teclas = todos<HTMLButtonElement>('[data-concepto]', raiz), texto = uno('[data-c-texto]', raiz), nombre = uno('[data-c-nombre]', raiz), probar = uno<HTMLAnchorElement>('[data-c-probar]', raiz);
  const N = CONCEPTOS.length;
  function poner(i: number) {
    estado.actual = i;
    teclas.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    nombre.textContent = CONCEPTOS[i].nombre; texto.textContent = CONCEPTOS[i].texto; probar.href = `#${CONCEPTOS[i].id}/demo`;
  }
  /** Elegir una caja mueve la página hasta su parte del recorrido: tecla y desplazamiento nunca se contradicen. */
  const ir = (i: number) => { const alto = raiz.offsetHeight - innerHeight; if (alto < innerHeight) return poner(i); scrollTo({ top: raiz.getBoundingClientRect().top + scrollY + alto * ((i + 0.5) / N), behavior: ctx.calma ? 'auto' : 'smooth' }); };
  teclas.forEach((b, i) => b.addEventListener('click', () => ir(i)));
  estado.alElegir = ir;
  poner(0);
  return { alDesplazar() { const i = Math.min(N - 1, Math.floor(limitar(ctx.tramo('conceptos').dentro, 0, 0.9999) * N)); if (i !== estado.actual) poner(i); } };
};
