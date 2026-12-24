import { escapar } from '../../app/dom';
import { acomodar, camino, diaDe, ESTADOS, FINAL, soles, turnos, venceEl, type Cotizacion, type Estado } from './logica';

const INI = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], N = FINAL + 1, r1 = (n: number) => Math.round(n * 10) / 10;
interface Medidas { chico: boolean; W: number; x0: number; dw: number; T: number; paso: number; arriba: number; abajo: number; techo: number; letra: number }
/** Se dibuja en píxeles reales: el texto mide lo mismo en cualquier ancho. */
const medidas = (ancho: number): Medidas => {
  const chico = ancho < 620, W = Math.max(280, Math.min(1300, Math.round(ancho)));
  return chico ? { chico, W, x0: 2, dw: (W - 4) / N, T: 17, paso: 25, arriba: 27, abajo: 7, techo: 30, letra: 13 } : { chico, W, x0: 146, dw: (W - 150) / N, T: 27, paso: 35, arriba: 10, abajo: 10, techo: 44, letra: 16 };
};

const lapiz = document.createElement('canvas').getContext('2d');
/** Ancho real de un rótulo, en píxeles. */
const anchoDe = (t: string, px: number) => { if (!lapiz) return t.length * px * 0.6; lapiz.font = `700 ${px}px Arial, Helvetica, sans-serif`; return lapiz.measureText(t).width * 0.985; };

/** Cintas de papel que avanzan un día por columna y se doblan, como origami, cuando la cotización cambia de estado. */
export class Cintas {
  private qs: Cotizacion[] = []; private m = medidas(1240);
  private y = new Map<number, number[]>(); private meta = new Map<number, number[]>();
  private carril: { id: Estado; nombre: string; y: number; alto: number }[] = [];
  private h = 0; private hMeta = 0; private bucle = 0; private toca = -1; private elegida = -1; private alto = 0;
  constructor(private caja: HTMLElement, alElegir: (n: number) => void) {
    caja.addEventListener('click', (e) => { const n = (e.target as Element).closest<SVGElement>('[data-n]')?.dataset.n; if (n) alElegir(+n); });
  }
  poner(qs: Cotizacion[], hoy: number, calma: boolean, elegida = -1) {
    const m = (this.m = medidas(this.caja.clientWidth || (innerWidth < 760 ? innerWidth - 40 : 1240))), a = acomodar(qs);
    let y = m.techo;
    this.carril = ESTADOS.map(({ id, nombre }) => { const alto = m.arriba + a.alto[id] * m.paso + m.abajo - (m.paso - m.T), c = { id, nombre, y, alto }; y += alto + 5; return c; });
    this.alto = y; this.qs = qs; this.hMeta = hoy; this.elegida = elegida; this.toca = turnos(qs, hoy)[0]?.q.n ?? -1;
    const en = (e: Estado, f: number) => this.carril.find((c) => c.id === e)!.y + m.arriba + f * m.paso + m.T / 2;
    this.meta = new Map(qs.map((q) => [q.n, camino(q, FINAL).map((p, k) => en(p.estado, a.fila.get(q.n)![k]))]));
    const igual = [...this.meta].every(([n, v]) => this.y.get(n)?.length === v.length);
    for (const [n, v] of this.meta) if (this.y.get(n)?.length !== v.length) this.y.set(n, [...v]);
    for (const n of [...this.y.keys()]) if (!this.meta.has(n)) this.y.delete(n);
    cancelAnimationFrame(this.bucle);
    if (calma || !igual || !this.caja.childElementCount) { this.h = hoy; for (const [n, v] of this.meta) this.y.set(n, [...v]); this.pintar(); return; }
    const h0 = this.h, y0 = new Map([...this.y].map(([n, v]) => [n, [...v]])), dura = 520 + Math.min(3, Math.abs(hoy - h0)) * 160;
    let t0 = 0;
    const paso = (t: number) => {
      t0 ||= t;
      const k = Math.min(1, (t - t0) / dura), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.h = h0 + (hoy - h0) * e;
      for (const [n, v] of this.meta) { const a0 = y0.get(n)!, o = this.y.get(n)!; for (let i = 0; i < v.length; i++) o[i] = a0[i] + (v[i] - a0[i]) * Math.min(1, e * 1.6); }
      this.pintar();
      if (k < 1) this.bucle = requestAnimationFrame(paso);
    };
    this.bucle = requestAnimationFrame(paso);
  }
  private X(d: number) { return this.m.x0 + d * this.m.dw; }

  private pintar() {
    const { m, h } = this, { chico } = m, hoyX = this.X(Math.min(FINAL, h)), T = m.T;
    const fondo = this.carril.map((c) => `<rect x="${chico ? 0 : m.x0 - 8}" y="${r1(c.y)}" width="${chico ? m.W : m.W - m.x0 + 8}" height="${r1(c.alto)}" rx="${chico ? 9 : 14}" class="g-carril"/>`).join(''), nombres = this.carril.map((c) => `<text x="${chico ? m.W - 9 : 0}" y="${r1(chico ? c.y + 17 : c.y + c.alto / 2 + 6)}" class="g-estado">${c.nombre}</text>`).join('');
    const dias = Array.from({ length: N }, (_, d) => `<text x="${r1(this.X(d) + m.dw / 2)}" y="${m.techo - 13}" class="g-dia${d === Math.round(h) ? ' hoy' : ''}">${chico ? INI[d % 7] : `${diaDe(d).slice(0, 3)}`}</text>`).join('');
    const hoy = `<rect x="${r1(hoyX)}" y="${m.techo - (chico ? 28 : 36)}" width="${r1(m.dw)}" height="${r1(this.alto - m.techo + (chico ? 26 : 34))}" rx="${chico ? 8 : 14}" class="g-hoy"/>`;
    let cintas = '', guias = '', tags = '';
    this.qs.forEach((q, k) => {
      if (q.dia > h + 0.01) return;
      const y = this.y.get(q.n)!, c = camino(q, FINAL), cerrada = c.findIndex((p) => p.estado === 'aceptada' || p.estado === 'vencida'), corre = ((k % 3) - 1) * T * (chico ? 0.32 : 0.62), clase = q.ejemplo ? 'ej' : 'tuya';
      // La cinta llega hasta hoy, o hasta el día en que se cerró.
      const tope = Math.min(h, cerrada >= 0 ? q.dia + cerrada : 99), n = Math.floor(tope - q.dia + 1e-6), frac = tope - q.dia - n;
      const xFin = this.X(tope) + m.dw * 0.62;
      let x = this.X(q.dia) + 5, p = '', yy = y[0], borde = `${r1(x)},${r1(yy - T / 2)} ${r1(x)},${r1(yy + T / 2)}`;
      const recta = (x1: number) => { if (x1 > x) p += `<polygon points="${borde} ${r1(x1)},${r1(yy + T / 2)} ${r1(x1)},${r1(yy - T / 2)}" class="g-cinta ${clase}"/>`; };
      for (let i = 1; i <= n + (frac > 0.02 ? 1 : 0) && i < y.length; i++) {
        if (Math.abs(y[i] - yy) < 0.6) continue;
        const xv = this.X(q.dia + i) + corre, av = i <= n ? 1 : Math.min(1, frac * 1.8), baja = y[i] > yy, s = baja ? 1 : -1, y1 = yy + (y[i] - yy) * av;
        recta(xv - T / 2);
        // Doblez: el tramo vertical muestra el reverso, con sus dos cortes a 45 grados.
        if (av > 0.02) p += `<polygon points="${r1(xv - T / 2)},${r1(yy - (s * T) / 2)} ${r1(xv + T / 2)},${r1(yy + (s * T) / 2)} ${r1(xv + T / 2)},${r1(Math.max(0, y1 + (s * T) / 2))} ${r1(xv - T / 2)},${r1(y1 + (s * T) / 2)}" class="g-dorso ${clase}"/>`;
        x = xv - T / 2; yy = y1; borde = av < 1 ? `${r1(x)},${r1(yy - T / 2)} ${r1(x)},${r1(yy + T / 2)}` : `${r1(xv - T / 2)},${r1(yy - (s * T) / 2)} ${r1(xv + T / 2)},${r1(yy + (s * T) / 2)}`;
        // El borde de la siguiente recta empieza en diagonal; se ordena para que el polígono no se cruce.
        if (av >= 1 && s < 0) borde = borde.split(' ').reverse().join(' ');
      }
      recta(xFin);
      const vence = this.X(venceEl(q) + 1), sigue = cerrada < 0 || tope < q.dia + cerrada;
      if (sigue && vence > xFin + 6 && venceEl(q) < FINAL) guias += `<path d="M${r1(xFin)} ${r1(yy)}H${r1(vence)}M${r1(vence)} ${r1(yy - T * 0.42)}v${r1(T * 0.84)}" class="g-vence"/>`;
      const fin = cerrada >= 0 && tope >= q.dia + cerrada - 0.01 ? c[cerrada].estado : null, toca = q.n === this.toca, corto = q.cliente.length > (chico ? 8 : 15) ? `${q.cliente.slice(0, chico ? 7 : 14)}…` : q.cliente;
      const texto = chico ? corto : `${corto}, ${soles(q.total)}`, icono = fin === 'aceptada' ? 'M-5 0l3.5 4L5-4' : fin === 'vencida' ? 'M-4-4l8 8M4-4l-8 8' : toca ? 'M0-5.5v6M0 4.6v.4' : '', w = anchoDe(texto, m.letra) + (icono ? m.letra * 1.4 : 0) + (chico ? 12 : 22);
      const xt = Math.min(xFin - (chico ? 6 : 10), m.W - w - 1), hT = T + (chico ? 3 : 4);
      tags += `<g data-n="${q.n}" class="g-tag ${clase}${toca ? ' toca' : ''}${this.elegida === q.n ? ' elegida' : ''}${fin ? ' fin' : ''}" transform="translate(${r1(xt)} ${r1(yy)})"><rect x="0" y="${-hT / 2}" width="${r1(w)}" height="${hT}" rx="${chico ? 5 : 8}"/>${icono ? `<path d="${icono}" transform="translate(${chico ? 12 : 17} 0)"/>` : ''}<text x="${r1((chico ? 6 : 11) + (icono ? m.letra * 1.4 : 0))}" y="${m.letra * 0.35}">${escapar(texto)}</text></g>`;
      cintas += `<g data-n="${q.n}">${p}</g>`;
    });
    const lee = this.qs.map((q) => { const p = camino(q, Math.round(this.hMeta)).at(-1); return p ? `${q.cliente}: ${ESTADOS.find((e) => e.id === p.estado)!.nombre}` : ''; }).filter(Boolean).join('. ');
    this.caja.innerHTML = `<svg viewBox="0 0 ${m.W} ${r1(this.alto + 4)}" role="img" aria-label="Estado de cada cotización el ${diaDe(this.hMeta)}. ${escapar(lee)}." class="${chico ? 'chico' : ''}">${fondo}${hoy}${dias}${guias}${cintas}${nombres}${tags}</svg>`;
  }
}
/** El camino de una cotización, contado en una frase. */
export function contarCamino(q: Cotizacion, hoy: number): string {
  const c = camino(q, hoy), o: string[] = [];
  if (!c.length) return `${q.cliente}: ese día todavía no le habías cotizado.`;
  let antes: Estado | null = null;
  for (const p of c) {
    const d = diaDe(p.dia);
    if (p.estado !== antes) o.push(p.estado === 'enviada' ? `salió el ${d}` : p.estado === 'vista' ? (antes === 'responder' ? `le respondiste el ${d}` : `la abrió el ${d}`) : p.estado === 'responder' ? `te preguntó algo el ${d}` : p.estado === 'aceptada' ? `la aceptó el ${d}` : `venció el ${d}`);
    if (q.atenciones.includes(p.dia) && p.recordada === p.dia) o.push(`le recordaste el ${d}`);
    antes = p.estado;
  }
  const u = c.at(-1)!, vence = venceEl(q);
  return `${q.cliente}, ${soles(q.total)}: ${o.join(', ')}.${u.estado === 'aceptada' || u.estado === 'vencida' ? '' : ` Vale hasta el ${diaDe(vence)}.`}`;
}
