import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acomodar, atender, calcular, camino, cantidad, contar, cuantos, EJEMPLOS, ejemploEn, estadoEn, ESTADOS, falta, FINAL, firma, HOY0, IGV, leerEjemplo, LIMITE, LISTA, marcar, MAXIMO, monto, PAPELES, pideVisto, soles, sumar, TOPE, turnos, TUYAS, vacio, venceEl, VIGENCIAS, type Borrador, type Cotizacion, type Estado } from './logica';

const lleno = (o: Partial<Borrador> = {}): Borrador => ({ ...vacio(), cliente: 'Rosa', lineas: [{ id: 'pastillas', n: 1 }, { id: 'mano', n: 2 }], ...o });

test('comercial: los montos se escriben como en Perú', () => {
  assert.equal(soles(125050), 'S/\u00a01,250.50'); assert.equal(soles(5), 'S/\u00a00.05'); assert.equal(soles(0), 'S/\u00a00.00');
  assert.equal(soles(99999900), 'S/\u00a0999,999.00'); assert.equal(monto(38990), '389.90'); assert.equal(soles(-4470), '-S/\u00a044.70');
});
test('comercial: el teclado de la entrada nunca se pasa ni empieza en cero', () => {
  let t = '';
  for (const d of [0, 0, 7, 5, 0]) t = marcar(t, d);
  assert.equal(t, '750');
  for (let i = 0; i < 20; i++) t = marcar(t, 9);
  assert.equal(t.length, 6); assert.equal(marcar('12', 10), '12'); assert.equal(marcar('12', NaN), '12');
});
test('comercial: las sumas cuadran al céntimo en miles de combinaciones', () => {
  let n = 0;
  for (let mascara = 1; mascara < 256; mascara++) for (const k of [1, 2, 3, 7, 99]) for (const descuento of [0, 1, 5, 7, 10, 12, 15, 23, 30]) for (const igv of ['incluido', 'aparte'] as const) {
    const lineas = LISTA.filter((_, i) => mascara & (1 << i)).map((c, i) => ({ id: c.id, n: ((k + i * 3) % MAXIMO) + 1 })), c = calcular({ lineas, descuento, igv });
    assert.equal(c.lineas.reduce((s, l) => s + l.n * l.precio, 0), c.subtotal);
    assert.equal(c.base + c.igv, c.total);
    assert.equal(c.subtotal - c.descuento, igv === 'aparte' ? c.base : c.total);
    for (const v of [c.subtotal, c.descuento, c.base, c.igv, c.total]) assert.ok(Number.isInteger(v) && v >= 0);
    // El IGV es el 18 % de la base, con medio céntimo de redondeo como máximo.
    assert.ok(Math.abs(c.base * IGV - c.igv * 100) <= 59, `${c.base} ${c.igv}`);
    n++;
  }
  assert.ok(n > 20000);
});
test('comercial: casos escritos a mano', () => {
  const a = calcular({ lineas: [{ id: 'pastillas', n: 1 }, { id: 'mano', n: 2 }, { id: 'foco', n: 1 }], descuento: 0, igv: 'incluido' });
  assert.deepEqual([a.subtotal, a.base, a.igv, a.total], [29790, 25246, 4544, 29790]);
  const b = calcular({ lineas: [{ id: 'filtro', n: 3 }], descuento: 15, igv: 'aparte' });
  assert.deepEqual([b.subtotal, b.descuento, b.base, b.igv, b.total], [10650, 1598, 9052, 1629, 10681]);
});
test('comercial: no sale vacía, ni sin nombre, ni con descuento sin permiso', () => {
  assert.equal(falta(vacio()), 'vacia');
  assert.equal(falta({ ...vacio(), cliente: 'Rosa' }), 'vacia');
  assert.equal(falta(lleno({ cliente: '   ' })), 'nombre');
  assert.equal(falta(lleno()), null);
  for (let d = 0; d <= TOPE; d++) assert.equal(falta(lleno({ descuento: d })), d > LIMITE ? 'visto' : null);
});
test('comercial: el visto bueno vale solo para lo que el dueño vio', () => {
  let b = lleno({ descuento: 15 });
  b = { ...b, visto: firma(b) };
  assert.equal(falta(b), null);
  assert.ok(pideVisto(cantidad(b, 'bateria', 1)));
  assert.ok(pideVisto({ ...b, descuento: 20 }));
  assert.ok(pideVisto({ ...b, igv: 'aparte' }));
  assert.ok(!pideVisto({ ...b, nota: 'Incluye revisión', cliente: 'Luis', vigencia: 3 }));
  assert.ok(!pideVisto({ ...b, descuento: 10 }));
  assert.ok(!pideVisto(cantidad(cantidad(b, 'bateria', 1), 'bateria', 0)));
});
test('comercial: las cantidades se quedan entre cero y el máximo', () => {
  let b = vacio();
  b = cantidad(b, 'foco', 1); b = cantidad(b, 'foco', 500); assert.equal(cuantos(b, 'foco'), MAXIMO);
  b = cantidad(b, 'foco', -3); assert.equal(b.lineas.length, 0);
  assert.equal(cantidad(b, 'no-existe', 2).lineas.length, 0); assert.equal(cuantos(cantidad(b, 'foco', NaN), 'foco'), 0);
});

/** Todas las formas de atender durante la vigencia, para cada cliente posible. */
function* variantes(): Generator<Cotizacion> {
  for (const vigencia of VIGENCIAS) for (const vista of [null, 1, 2]) for (const pregunta of [null, 2, 3]) for (const decide of [null, 1, 2, 4]) for (const alRecordar of [undefined, 'abre', 'pregunta'] as const)
    for (const atenciones of [[], [1], [2], [3], [2, 3], [2, 4], [3, 4, 5], [4, 6, 9]]) yield { n: 1, cliente: 'X', total: 100, dia: 0, vigencia, ejemplo: false, guion: { vista, pregunta, decide, alRecordar }, atenciones };
}
test('comercial: ningún camino se contradice ni retrocede de un final', () => {
  let n = 0; const vistos = new Set<Estado>();
  for (const q of variantes()) {
    const c = camino(q, FINAL);
    assert.equal(c.length, FINAL + 1); assert.equal(c[0].estado, 'enviada');
    c.forEach((p, i) => {
      vistos.add(p.estado);
      const a = c[i - 1];
      if (a && (a.estado === 'aceptada' || a.estado === 'vencida')) assert.equal(p.estado, a.estado);
      if (a && a.estado !== 'enviada') assert.notEqual(p.estado, 'enviada');
      if (p.estado === 'vencida') assert.ok(p.dia > venceEl(q)); else if (p.estado !== 'aceptada') assert.ok(p.dia <= venceEl(q));
      if (p.estado === 'aceptada') assert.ok(p.desde <= venceEl(q));
      assert.ok(p.desde <= p.dia);
    });
    // Nadie acepta mientras espera una respuesta tuya.
    const pregunto = c.findIndex((p) => p.estado === 'responder');
    if (pregunto >= 0 && !q.atenciones.some((d) => d >= pregunto)) assert.ok(c.every((p) => p.estado !== 'aceptada'));
    n++;
  }
  assert.ok(n > 2000); assert.equal(vistos.size, ESTADOS.length);
});
test('comercial: el turno de hoy apunta a quien de verdad espera', () => {
  assert.deepEqual(ESTADOS.map((e) => contar(EJEMPLOS, HOY0)[e.id]), [1, 1, 1, 1, 0]);
  const t = turnos(EJEMPLOS, HOY0);
  assert.equal(t[0].q.cliente, 'Rosa'); assert.equal(t[0].tipo, 'responder');
  const qs = EJEMPLOS.map((q) => (q.cliente === 'Rosa' ? atender(q, HOY0) : q));
  assert.equal(estadoEn(qs[0], HOY0)!.estado, 'vista'); assert.notEqual(turnos(qs, HOY0)[0]?.q.cliente, 'Rosa');
  assert.equal(estadoEn(qs[0], HOY0 + 2)!.estado, 'aceptada'); assert.equal(estadoEn(EJEMPLOS[0], FINAL)!.estado, 'vencida');
  for (const q of variantes()) for (let d = 0; d <= FINAL; d++) {
    const [x] = turnos([q], d), e = estadoEn(q, d)!.estado;
    if (x) assert.ok(e !== 'aceptada' && e !== 'vencida' && x.motivo.length > 10);
    if (e === 'responder') assert.equal(x?.tipo, 'responder');
    // Atender siempre saca a esa cotización del turno de hoy.
    if (x) assert.equal(turnos([atender(q, d)], d).length, 0);
  }
});
test('comercial: tu lista crece sin repetir número y guarda las últimas', () => {
  let qs = EJEMPLOS;
  for (let i = 0; i < 12; i++) {
    qs = sumar(qs, `  Cliente ${i} `, 1000 + i, VIGENCIAS[i % 3], HOY0 + (i % 6));
    assert.equal(new Set(qs.map((q) => q.n)).size, qs.length);
    assert.equal(qs.filter((q) => q.ejemplo).length, EJEMPLOS.length); assert.ok(qs.length <= EJEMPLOS.length + TUYAS);
    assert.equal(qs.at(-1)!.cliente, `Cliente ${i}`);
    const { alto, fila } = acomodar(qs), sitios = new Set<string>();
    for (const q of qs) camino(q, FINAL).forEach((p, k) => {
      const f = fila.get(q.n)![k], s = `${p.estado}-${f}-${p.dia}`;
      assert.ok(f < alto[p.estado]); assert.ok(!sitios.has(s), s); sitios.add(s);
    });
  }
});
test('comercial: en el ejemplo, recordar deja ver a todos y sin recordar se hunden', () => {
  for (let d = 0; d < 6; d++) {
    const sin = ejemploEn(d, false), con = ejemploEn(d, true);
    assert.equal(sin.length, PAPELES.length); assert.ok(leerEjemplo(d, true).length > 20 && leerEjemplo(d, false).length > 20);
    con.forEach((e, i) => { assert.ok(e.alto >= sin[i].alto && e.alto <= 1 && sin[i].alto > 0); assert.ok(!(e.cerrada && e.turno)); });
    if (d) ejemploEn(d - 1, false).forEach((e, i) => assert.ok(sin[i].alto <= e.alto || sin[i].cerrada));
    const orden = con.map((e) => e.turno).filter((x) => x !== null).sort(); assert.deepEqual(orden, orden.map((_, i) => i + 1));
  }
  assert.ok(ejemploEn(3, true).some((e) => e.estado === 'Dijo que no'), 'el seguimiento no promete ventas');
});
