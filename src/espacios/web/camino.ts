import { alturas, BLOQUES, comas, largo, PACIENCIA, VISITAS, type Bloque, type Recorrido } from './logica';

/** Dibuja el recorrido de cada visita sobre la página armada: baja por su carril, marca dónde encontró la respuesta y termina en el botón o se sale. */
export function dibujarCamino(caja: HTMLElement, p: Bloque[], rs: Recorrido[], angosto: boolean) {
  const E = angosto ? 74 : 86, W = angosto ? 350 : 640, X = angosto ? 128 : 236, alto = Math.max(largo(p), PACIENCIA + 0.35) * E, H = alto + 74, y0 = 52;
  const carril = (i: number) => X + (W - X - (angosto ? 34 : 92)) * ((i + 0.5) / 3) + (angosto ? 2 : 6);
  const Y = (n: number) => y0 + n * E;
  const y = alturas(p);
  const bandas = p.map((b, i) => {
    const h = BLOQUES[b].alto * E - 5, c = b === 'contacto';
    return `<g><rect x="0" y="${Y(y[i])}" width="${W}" height="${h}" rx="10" fill="${c ? '#BFA4FA' : '#2c2539'}" fill-opacity="${c ? 0.26 : 1}"/><text x="14" y="${Y(y[i]) + Math.min(24, h / 2 + 5)}" class="c-bloque">${angosto ? corto(b) : BLOQUES[b].nombre}</text><text x="14" y="${Y(y[i]) + 43}" class="c-alto" ${h < 48 ? 'visibility="hidden"' : ''}>${comas(BLOQUES[b].alto)} ${BLOQUES[b].alto === 1 ? 'pantalla' : 'pant.'}</text></g>`;
  }).join('');
  const lim = `<line x1="0" x2="${W}" y1="${Y(p[0] === 'portada' ? PACIENCIA : PACIENCIA - 1)}" y2="${Y(p[0] === 'portada' ? PACIENCIA : PACIENCIA - 1)}" class="c-limite"/>`;
  const rutas = rs.map((r, i) => {
    const cx = carril(i), fin = Y(r.hasta) + (r.fin === 'se-va' ? 0 : 14), va = r.fin === 'se-va';
    const d = va ? `M${cx} ${y0 - 12}V${fin - 16}q0 16 16 16h${W - cx - 16 + 4}` : `M${cx} ${y0 - 12}V${fin}`;
    const hallado = r.halla === null ? '' : `<rect x="${cx - 11}" y="${Y(r.halla) + 9}" width="22" height="22" rx="7" fill="#F7F5FC"/><path d="M${cx - 5} ${Y(r.halla) + 20}l4 4 7-8" class="c-si"/>`;
    const meta = va ? `<path d="M${W - 8} ${fin - 7}l8 7-8 7" class="c-flecha"/>` : `<rect x="${cx - 13}" y="${fin - 6}" width="26" height="22" rx="8" fill="#BFA4FA"/><path d="M${cx - 6} ${fin + 2}h12M${cx - 6} ${fin + 7}h7" class="c-msj"/>`;
    return `<g class="c-ruta c-ruta--${r.fin}" style="--i:${i}"><text x="${cx}" y="20" class="c-nombre">${angosto ? ['Precio', 'Ir hoy', 'Nueva'][i] : VISITAS[i].corto}</text><path d="${d}" pathLength="1" class="c-linea"/><g class="c-marcas">${hallado}${meta}</g></g>`;
  }).join('');
  const lee = rs.map((r, i) => `${VISITAS[i].nombre}: ${r.motivo}`).join(' ');
  caja.innerHTML = `<svg viewBox="0 0 ${W + 6} ${H}" role="img" aria-label="${lee.replace(/"/g, '')}">${bandas}${lim}<text x="${W}" y="${Y(p[0] === 'portada' ? PACIENCIA : PACIENCIA - 1) - 9}" class="c-limite-t">aquí se cansan</text>${rutas}</svg>`;
}
const corto = (b: Bloque) => ({ portada: 'Portada', servicios: 'Lo que haces', precios: 'Precios', fotos: 'Fotos', horario: 'Horario', opiniones: 'Opiniones', preguntas: 'Preguntas', contacto: 'Tu botón' })[b];
