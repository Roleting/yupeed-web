/** Horas que hoy se van en una tarea repetida, con los números de cada negocio. */
export const FILAS = 8, COLUMNAS = 25;
export function calcular(mensajes: number, minutos: number, dias: number) {
  const total = mensajes * minutos * dias, h = Math.floor(total / 60), m = total % 60;
  return { total, horas: total / 60, texto: h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min` };
}
export function iniciarTiempo(raiz: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => raiz.querySelector<T>(s)!;
  const muro = q('[data-muro]'), celdas: HTMLElement[] = [];
  for (let i = 0; i < FILAS * COLUMNAS; i++) { const c = document.createElement('i'); c.className = 'hora'; c.style.gridRow = String(FILAS - (i % FILAS)); c.style.gridColumn = String(Math.floor(i / FILAS) + 1); celdas.push(c); }
  muro.replaceChildren(...celdas);
  const entradas = [...raiz.querySelectorAll<HTMLInputElement>('input[type="range"]')];
  let antes = 0;
  const pinta = () => {
    const [a, b, c] = entradas.map((e) => +e.value), r = calcular(a, b, c), n = Math.ceil(r.horas - 1e-9), j = r.horas / 8;
    entradas.forEach((e) => (q(`[data-o="${e.name}"]`).textContent = e.value));
    q('[data-horas]').textContent = r.texto;
    const jt = (Math.round(j * 10) / 10).toLocaleString('es-PE');
    const ent = Math.round(j), casi = ent > 0 && Math.abs(j - ent) < 0.08 && Math.abs(j - ent) > 0.001, jor = (n: number | string) => `${n} ${String(n) === '1' ? 'jornada' : 'jornadas'} de trabajo`;
    q('[data-jornadas]').textContent = 'al mes: ' + (casi ? (j < ent ? `casi ${jor(ent)}.` : `un poco más de ${jor(ent)}.`) : j < 0.95 ? 'menos de una jornada de trabajo.' : `${jor(jt)}.`);
    q('[data-cuenta]').textContent = `${a} ${a === 1 ? 'mensaje' : 'mensajes'} × ${b} min × ${c} días.`;
    celdas.forEach((x, i) => {
      const on = i < n;
      x.style.setProperty('--d', String(on ? Math.max(0, i - antes) : Math.max(0, antes - i)));
      x.style.setProperty('--l', String(on ? Math.min(1, r.horas - i) : 1));
      x.classList.toggle('llena', on);
    });
    antes = n;
    muro.setAttribute('aria-label', `${r.texto} al mes, ${j < 0.95 ? 'menos de una jornada' : jt === '1' ? 'una jornada' : `${jt} jornadas`} de 8 horas.`);
  };
  entradas.forEach((e) => e.addEventListener('input', pinta));
  pinta();
}
