import { escapar, todos, uno } from '../../app/dom';
import type { Contexto } from '../tipos';
import { estado } from './estado';
import { calcular, cantidad, cuantos, diaDe, falta, firma, IGV, LIMITE, monto, pideVisto, plural, porConcepto, soles, vacio, type Borrador, type ModoIgv } from './logica';

export interface Envio { cliente: string; total: number; vigencia: number }
export interface Demo { cuadro(dt: number): void; hoy(d: number): void; quieta(): void }

/** El mostrador: teclas de concepto, pantalla con la cuenta y Zip que imprime la boleta. */
export function iniciarDemo(raiz: HTMLElement, ctx: Contexto, op: { hoy(): number; envia(e: Envio): number }): Demo {
  const q = <T extends Element = HTMLElement>(s: string) => uno<T>(s, raiz);
  let b: Borrador = vacio(), ultima = '', hechas = 0;
  const cliente = q<HTMLInputElement>('[data-cliente]'), nota = q<HTMLInputElement>('[data-nota]'), desc = q<HTMLInputElement>('[data-desc]'), lista = q('[data-lista]'), lineas = q('[data-lineas]'), cuenta = q('[data-cuenta]'), nada = q('[data-nada]');
  const globo = q('[data-globo-c]'), visto = q('[data-visto]'), imprime = q<HTMLButtonElement>('[data-imprime]'), rollo = q('[data-rollo]'), boleta = q('[data-boleta]');
  const aviso = q('[data-aviso]');
  /** Zip lo dice; si algo impide enviar, se repite junto al botón, que es donde está la mirada. */
  const di = (t: string, falla = false) => { globo.textContent = t; aviso.hidden = !falla; if (falla) aviso.textContent = t; };
  const mayus = (t: string) => t[0].toUpperCase() + t.slice(1);
  const cifra = (n: number) => (n === 1 ? 'un concepto' : `${n} conceptos`);

  function pintar(foco?: { id: string; que: string }) {
    const c = calcular(b);
    todos<HTMLButtonElement>('[data-concepto]', lista).forEach((t) => { const n = cuantos(b, t.dataset.concepto!); t.classList.toggle('puesto', n > 0); const c0 = porConcepto(t.dataset.concepto!)!; t.setAttribute('aria-label', `${c0.nombre} ${monto(c0.precio)}. Agregar uno${n ? `, ya lleva ${n}` : ''}`); });
    lineas.innerHTML = c.lineas.map((l) => `<li data-linea="${l.id}"><span>${l.nombre}</span><div><button type="button" data-menos aria-label="Quitar uno: ${l.nombre}">−</button><b>${l.n}</b><button type="button" data-mas aria-label="Agregar uno: ${l.nombre}">+</button></div><strong>${monto(l.importe)}</strong></li>`).join('');
    nada.hidden = c.lineas.length > 0;
    const f = (t: string, v: string, k = '') => `<div class="${k}"><dt>${t}</dt><dd>${v}</dd></div>`;
    cuenta.innerHTML = c.lineas.length ? `${b.descuento ? f('Suma', monto(c.subtotal)) + f(`Descuento ${b.descuento} %`, `-${monto(c.descuento)}`) : ''}${f('Antes de IGV', monto(c.base))}${f(`IGV ${IGV} %`, monto(c.igv))}${f('Total', soles(c.total), 'total')}` : f('Total', soles(0), 'total');
    q('[data-desc-o]').textContent = `${b.descuento} %`;
    const ahorro = c.subtotal ? `Son ${soles(c.descuento)} menos. ` : '';
    q('[data-desc-t]').textContent = b.descuento === 0 ? `Puedes dar hasta ${LIMITE} % sin preguntar.` : b.descuento <= LIMITE ? `${ahorro}Está dentro de tu límite.` : c.lineas.length && !pideVisto(b) ? `${ahorro}El dueño ya lo aprobó.` : `${ahorro}Pasa de ${LIMITE} %: lo aprueba el dueño.`;
    desc.classList.toggle('pasa', b.descuento > LIMITE);
    if (!pideVisto(b)) visto.hidden = true;
    if (foco) { const li = lineas.querySelector(`[data-linea="${foco.id}"]`); (li?.querySelector<HTMLButtonElement>(foco.que) ?? lista.querySelector<HTMLButtonElement>(`[data-concepto="${foco.id}"]`))?.focus({ preventScroll: true }); }
  }
  const cambia = (n: Borrador, foco?: { id: string; que: string }) => { b = n; visto.hidden = aviso.hidden = true; pintar(foco); };

  lista.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-concepto]')?.dataset.concepto;
    if (!id) return;
    cambia(cantidad(b, id, cuantos(b, id) + 1));
    estado.renglon++; ctx.golpe(0.35);
    di(`${porConcepto(id)!.nombre}, ${plural(cuantos(b, id), 'unidad', 'unidades')}. Vas en ${soles(calcular(b).total)}.`);
  });
  lineas.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest('button'), id = t?.closest<HTMLElement>('[data-linea]')?.dataset.linea;
    if (!t || !id) return;
    const mas = t.dataset.mas !== undefined;
    cambia(cantidad(b, id, cuantos(b, id) + (mas ? 1 : -1)), { id, que: mas ? '[data-mas]' : '[data-menos]' });
    ctx.golpe(0.2);
  });
  cliente.addEventListener('input', () => { b = { ...b, cliente: cliente.value }; cliente.removeAttribute('aria-invalid'); aviso.hidden = true; });
  nota.addEventListener('input', () => { b = { ...b, nota: nota.value }; });
  desc.addEventListener('input', () => cambia({ ...b, descuento: +desc.value }));
  todos<HTMLInputElement>('[name="comercial-igv"]', raiz).forEach((r) => r.addEventListener('change', () => { cambia({ ...b, igv: r.value as ModoIgv }); di(r.value === 'aparte' ? `Los precios de lista no incluyen IGV: le sumo el ${IGV} %.` : 'Los precios de lista ya incluyen IGV: solo lo separo.'); }));
  todos<HTMLInputElement>('[name="comercial-vigencia"]', raiz).forEach((r) => r.addEventListener('change', () => { b = { ...b, vigencia: +r.value }; di(`Si sale hoy, vale hasta el ${diaDe(op.hoy() + b.vigencia)}. Después se marca como vencida.`); }));

  /* ------------------------------------------------------- Impresión */
  // Zip saca la boleta renglón por renglón. La escena usa el mismo número para el rizo de la punta.
  let alto = 0, reloj = 0, sacando = false, bucle = 0;
  const poner = () => { boleta.style.transform = `translateY(calc(100% - ${estado.salio.toFixed(1)}px))`; };
  const cuadro = (dt: number) => {
    if (!sacando) return;
    poner();
    if (estado.salio >= alto - 0.5) { estado.salio = alto; poner(); sacando = false; boleta.classList.add('lista'); ctx.zip('asiente'); return; }
    reloj += dt;
    const meta = Math.min(alto, Math.floor(reloj / 0.07) * 27);
    estado.salio += (meta - estado.salio) * (1 - Math.exp(-34 * dt));
    if (alto - estado.salio < 1 && meta === alto) estado.salio = alto;
  };
  const sacar = () => {
    boleta.classList.remove('lista'); rollo.classList.add('usado');
    alto = boleta.offsetHeight; rollo.style.setProperty('--boleta', `${alto}px`); estado.boletaAncho = boleta.offsetWidth; ctx.medir();
    reloj = 0; estado.salio = ctx.calma ? alto : 0; sacando = true; poner();
    if (ctx.calma) { sacando = false; boleta.classList.add('lista'); return; }
    // Sin escena 3D nadie llama a cuadro(): la boleta se mueve sola.
    cancelAnimationFrame(bucle);
    let antes = 0;
    const paso = (t: number) => { if (ctx.escena()) return; cuadro(antes ? Math.min(0.05, (t - antes) / 1000) : 0.016); antes = t; if (sacando) bucle = requestAnimationFrame(paso); };
    if (!ctx.escena()) bucle = requestAnimationFrame(paso);
  };
  function enviar() {
    const c = calcular(b), hoy = op.hoy(), n = op.envia({ cliente: b.cliente, total: c.total, vigencia: b.vigencia }), conVisto = b.descuento > LIMITE;
    const f = (t: string, v: string, k = '') => `<div class="${k}"><dt>${t}</dt><dd>${v}</dd></div>`;
    boleta.innerHTML = `<p class="comercial-boleta__de"><b>Tu taller</b><span>N.º ${n}</span></p><p class="comercial-boleta__para">Para ${escapar(b.cliente.trim())}<span>${mayus(diaDe(hoy))}. Vale ${b.vigencia} días, hasta el ${diaDe(hoy + b.vigencia)}</span></p>
      <dl>${c.lineas.map((l) => f(`${l.n} × ${l.nombre}`, monto(l.importe))).join('')}</dl>
      <dl>${b.descuento ? f('Suma', monto(c.subtotal)) + f(`Descuento ${b.descuento} %`, `-${monto(c.descuento)}`) : ''}${f('Antes de IGV', monto(c.base))}${f(`IGV ${IGV} %`, monto(c.igv))}${f('Total', soles(c.total), 'total')}</dl>
      ${b.nota.trim() ? `<p class="comercial-boleta__nota">${escapar(b.nota.trim())}</p>` : ''}<p class="comercial-boleta__sello"><span>Enviada</span>${conVisto ? '<i>Descuento aprobado por el dueño</i>' : ''}</p>`;
    hechas++; ultima = b.cliente.trim();
    ctx.apuntar(`En la demo de cotizaciones armé ${hechas === 1 ? 'una' : hechas}. La última: ${cifra(c.lineas.length)}, ${b.descuento ? `${b.descuento} % de descuento${conVisto ? ' con visto bueno del dueño' : ''}, ` : ''}IGV ${b.igv === 'incluido' ? 'incluido' : 'aparte'}, total ${soles(c.total).replace('\u00a0', ' ')} y ${b.vigencia} días de vigencia.`);
    di(`Impresa y enviada a ${ultima}. Vale hasta el ${diaDe(hoy + b.vigencia)}. Ya está en tu lista.`);
    q('[data-enviadas]').innerHTML = `${hechas === 1 ? 'Llevas una enviada' : `Llevas ${hechas} enviadas`}. <a href="#comercial/grafico">Mira por dónde van</a>.`;
    b = { ...vacio(), igv: b.igv, vigencia: b.vigencia }; cliente.value = nota.value = ''; desc.value = '0';
    pintar(); sacar();
    if (matchMedia('(max-width: 1023px), (max-aspect-ratio: 17/20)').matches) rollo.scrollIntoView({ block: 'center', behavior: ctx.calma ? 'auto' : 'smooth' });
  }
  const intentar = () => {
    if (sacando) return;
    const f = falta(b);
    if (f === 'vacia') { di('Está vacía. Toca al menos un concepto.', true); ctx.zip('duda'); return; }
    if (f === 'nombre') { di('Falta el nombre. ¿A quién se la mando?', true); ctx.zip('duda'); cliente.setAttribute('aria-invalid', 'true'); cliente.focus(); return; }
    if (f === 'visto') {
      const c = calcular(b);
      q('[data-visto-t]').textContent = `Por un momento eres el dueño: ${b.descuento} % son ${soles(c.descuento)} menos y el cliente pagaría ${soles(c.total)}. ¿Lo apruebas?`;
      visto.hidden = false; di(`Con ${b.descuento} % necesito el visto bueno del dueño.`); ctx.zip('duda'); q('[data-aprueba]').focus({ preventScroll: true }); visto.scrollIntoView({ block: 'nearest', behavior: ctx.calma ? 'auto' : 'smooth' }); return;
    }
    enviar();
  };
  imprime.addEventListener('click', intentar);
  q('[data-aprueba]').addEventListener('click', () => { b = { ...b, visto: firma(b) }; visto.hidden = true; pintar(); imprime.focus({ preventScroll: true }); intentar(); });
  q('[data-rebaja]').addEventListener('click', () => { desc.value = String(LIMITE); cambia({ ...b, descuento: LIMITE }); di(`Quedó en ${LIMITE} %. Así puedes enviarla sin permiso.`); imprime.focus({ preventScroll: true }); });
  q('[data-limpia]').addEventListener('click', () => { b = vacio(); cliente.value = nota.value = ''; desc.value = '0'; cliente.removeAttribute('aria-invalid'); todos<HTMLInputElement>('[name="comercial-igv"], [name="comercial-vigencia"]', raiz).forEach((r) => (r.checked = r.value === 'incluido' || r.value === '7')); cambia(b); di('Lista en blanco. ¿Qué te pidieron?'); });
  pintar();
  return { cuadro, hoy: () => pintar(), quieta: () => { if (sacando) { sacando = false; estado.salio = alto; poner(); boleta.classList.add('lista'); } } };
}
