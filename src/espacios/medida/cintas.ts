import type { Bloque, Suerte } from './proceso';

/** Cintas que unen cada paso de hoy con lo que pasa con él: las del sistema se juntan en una losa y las que sobran se cierran en punta. */
export function dibujarCintas(caja: HTMLElement, izq: HTMLElement[], der: HTMLElement[], s: Suerte[], b: Bloque[]) {
  const C = caja.getBoundingClientRect(), W = C.width, H = Math.max(1, C.height), r1 = (n: number) => Math.round(n * 10) / 10;
  const donde = new Map<number, [number, number, number]>();
  b.forEach((x, j) => x.de.forEach((i, m) => donde.set(i, [j, m, x.de.length])));
  const partes = s.map((x, i) => {
    const a = izq[i]?.getBoundingClientRect(); if (!a) return '';
    const y0 = r1(a.top - C.top + 5), y1 = r1(a.bottom - C.top - 5), q = donde.get(i);
    if (!q) {
      const px = r1(W * 0.6), py = r1((y0 + y1) / 2), c = r1(W * 0.34);
      return `<g class="medida-cinta medida-cinta--fuera"><path d="M0 ${y0}C${c} ${y0} ${c} ${py} ${px} ${py}C${c} ${py} ${c} ${y1} 0 ${y1}Z"/><path class="medida-cinta__x" d="M${px + 6} ${py - 5}l10 10m0-10l-10 10"/></g>`;
    }
    const d = der[q[0]]?.getBoundingClientRect(); if (!d) return '';
    const alto = (d.height - 10) / q[2], t0 = r1(d.top - C.top + 5 + alto * q[1]), t1 = r1(t0 + alto), c = r1(W / 2);
    return `<path class="medida-cinta medida-cinta--${x.destino}" d="M0 ${y0}C${c} ${y0} ${c} ${t0} ${W} ${t0}V${t1}C${c} ${t1} ${c} ${y1} 0 ${y1}Z"/>`;
  }).join('');
  caja.innerHTML = `<svg viewBox="0 0 ${r1(W)} ${r1(H)}" width="${r1(W)}" height="${r1(H)}">${partes}</svg>`;
}
