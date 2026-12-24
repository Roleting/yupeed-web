import assert from 'node:assert/strict';
import { test } from 'node:test';
import { abrirTienda, agregar, CATALOGO, celularValido, comoSeLee, confirmar, cuenta, datosDe, EJEMPLO, elegirEntrega, elegirPago, enBolsa, ENVIO, escribir, faltan, GRATIS_DESDE, libres, otroCliente, partes, quitar, reponer, sinNada, TODOS, type Tienda } from './logica';

const total0 = Object.values(abrirTienda().hay).reduce((a, b) => a + b, 0);
/** Lo que siempre tiene que ser cierto, pase lo que pase. */
function sana(t: Tienda, que: string) {
  for (const s of TODOS) { assert.ok(t.hay[s] >= 0, `${que}: existencias negativas en ${s}`); assert.ok(enBolsa(t, s) <= t.hay[s], `${que}: la bolsa tiene más ${s} de lo que hay`); assert.ok(libres(t, s) >= 0); }
  assert.equal(new Set(t.bolsa.map((l) => l.sku)).size, t.bolsa.length, `${que}: líneas repetidas`);
  assert.ok(t.bolsa.every((l) => l.n > 0 && Number.isInteger(l.n)), `${que}: cantidades enteras`);
  assert.ok(!(t.pago === 'efectivo' && t.entrega === 'envio'), `${que}: efectivo con envío`);
  t.pedidos.forEach((p, i) => {
    assert.equal(p.n, i + 1); assert.ok(p.lineas.length && !(p.pago === 'efectivo' && p.entrega === 'envio')); assert.equal(p.total, p.subtotal + p.envio);
    assert.equal(p.subtotal, p.lineas.reduce((s, l) => s + partes(l.sku).p.precio * l.n, 0)); assert.equal(!!p.datos.direccion, p.entrega === 'envio'); assert.ok(celularValido(p.datos.celular) && p.datos.nombre);
  });
}
/** Completa lo que falta, como lo haría una persona que lee los avisos. */
function completar(t0: Tienda): Tienda {
  let t = t0;
  for (let i = 0; i < 12; i++) {
    const f = faltan(t)[0]; if (!f) break;
    if (f.campo === 'bolsa') { const s = TODOS.find((x) => libres(t, x) > 0); t = s ? agregar(t, s).t : reponer(t).t; }
    else if (f.campo === 'entrega') t = elegirEntrega(t, i % 2 ? 'envio' : 'recojo').t;
    else if (f.campo === 'pago') t = elegirPago(t, 'tarjeta').t;
    else t = escribir(t, f.campo, f.campo === 'celular' ? '987 654 321' : f.campo === 'nombre' ? 'Rosa' : 'Jr. Las Flores 120');
  }
  return t;
}

test('comercio: un pedido completo baja las existencias y vacía la bolsa', () => {
  let t = abrirTienda();
  t = agregar(t, 'polo/M').t; t = agregar(t, 'taza/blanco').t; t = agregar(t, 'taza/blanco').t;
  t = elegirEntrega(t, 'envio').t; t = elegirPago(t, 'billetera').t;
  t = escribir(escribir(escribir(t, 'nombre', ' Rosa '), 'celular', '987-654-321'), 'direccion', 'Jr. Las Flores 120');
  assert.deepEqual(cuenta(t), { subtotal: 95, envio: ENVIO, total: 105, unidades: 3 });
  const r = confirmar(t);
  assert.ok(r.bien && r.pedido); assert.equal(r.t.hay['polo/M'], 0); assert.equal(r.t.hay['taza/blanco'], 2); assert.equal(r.t.bolsa.length, 0); assert.equal(r.pedido!.datos.nombre, 'Rosa'); assert.equal(r.pedido!.quedan['polo/M'], 0);
  sana(r.t, 'pedido'); assert.equal(confirmar(completar(r.t)).pedido!.n, 2);
});
test('comercio: se acaba una talla y lo dice con alternativas', () => {
  let t = abrirTienda();
  assert.equal(agregar(t, 'zapatilla/39').bien, false); assert.match(agregar(t, 'zapatilla/39').dice, /Queda en 37, 38 y 40/);
  t = agregar(t, 'polo/M').t; const r = agregar(t, 'polo/M'); assert.equal(r.bien, false); assert.match(r.dice, /Solo quedaba 1/); assert.equal(r.t, t);
});
test('comercio: otro cliente se lleva justo lo último que tenías en la bolsa', () => {
  let t = agregar(abrirTienda(), 'polo/M').t; t = agregar(t, 'taza/blanco').t;
  const r = otroCliente(t, 0.99);
  assert.equal(r.sku, 'polo/M'); assert.equal(enBolsa(r.t, 'polo/M'), 0); assert.equal(enBolsa(r.t, 'taza/blanco'), 1); assert.match(r.dice, /último polo, talla M\. Salió de tu bolsa\. Queda en S y L\./); sana(r.t, 'otro');
  let v = r.t; for (let i = 0; i < total0 + 3; i++) { v = otroCliente(v, (i * 0.37) % 1).t; sana(v, 'vender todo'); }
  assert.ok(sinNada(v)); assert.equal(otroCliente(v, 0).bien, false); assert.equal(v.bolsa.length, 0); assert.ok(!sinNada(reponer(v).t));
});
test('comercio: el efectivo no vale con envío, en ningún orden', () => {
  const a = elegirPago(elegirEntrega(abrirTienda(), 'envio').t, 'efectivo'); assert.equal(a.bien, false); assert.equal(a.t.pago, null);
  const b = elegirEntrega(elegirPago(abrirTienda(), 'efectivo').t, 'envio'); assert.equal(b.t.pago, null); assert.equal(b.falta, 'pago');
  assert.equal(elegirPago(elegirEntrega(a.t, 'recojo').t, 'efectivo').t.pago, 'efectivo');
});
test('comercio: avisa cada dato que falta y no confirma antes de tiempo', () => {
  let t = abrirTienda(); assert.deepEqual(faltan(t).map((f) => f.campo), ['bolsa', 'entrega', 'pago', 'nombre', 'celular']);
  t = elegirEntrega(agregar(t, 'gorra/grafito').t, 'envio').t; assert.ok(faltan(t).some((f) => f.campo === 'direccion')); assert.equal(confirmar(t).bien, false); assert.equal(confirmar(t).t, t);
  for (const c of ['', '12345', '887654321', '98765432a', '9876543210']) assert.equal(celularValido(c), false, c); assert.ok(celularValido('987 654 321'));
});
test('comercio: envío gratis desde el monto que dice la regla', () => {
  let t = elegirEntrega(agregar(abrirTienda(), 'mochila/lavanda').t, 'envio').t; assert.equal(cuenta(t).envio, ENVIO); t = agregar(t, 'gorra/grafito').t; assert.ok(cuenta(t).subtotal >= GRATIS_DESDE); assert.equal(cuenta(t).envio, 0);
});
test('comercio: 4000 recorridos al azar nunca se contradicen ni se traban', () => {
  let s = 7; const az = () => ((s = (s * 48271) % 2147483647) / 2147483647), uno = <T,>(l: T[]) => l[Math.floor(az() * l.length)]; let pedidos = 0;
  for (let v = 0; v < 4000; v++) {
    let t = abrirTienda();
    for (let i = 0; i < 26; i++) {
      const q = az(), antes = Object.values(t.hay).reduce((a, b) => a + b, 0), ped = t.pedidos.length;
      const r = q < 0.36 ? agregar(t, uno(TODOS)) : q < 0.44 ? quitar(t, uno(TODOS), az() > 0.5) : q < 0.54 ? elegirEntrega(t, uno(['envio', 'recojo'] as const)) : q < 0.66 ? elegirPago(t, uno(['billetera', 'tarjeta', 'efectivo'] as const)) : q < 0.76 ? otroCliente(t, az()) : q < 0.78 ? reponer(t) : q < 0.9 ? { t: escribir(t, uno(['nombre', 'celular', 'direccion'] as const), uno(['', 'Rosa', '987654321', 'Jr. Las Flores 120'])), dice: 'x', bien: true } : confirmar(t);
      assert.ok(r.dice.length); t = r.t; sana(t, `paso ${i}`);
      if (q < 0.36) assert.equal(Object.values(t.hay).reduce((a, b) => a + b, 0), antes);
      if (t.pedidos.length > ped) { pedidos++; assert.equal(antes - Object.values(t.hay).reduce((a, b) => a + b, 0), t.pedidos.at(-1)!.lineas.reduce((a, l) => a + l.n, 0)); }
    }
    // Desde cualquier punto, siguiendo los avisos, siempre se llega a un pedido.
    const fin = confirmar(completar(t)); assert.ok(fin.bien, `trabado: ${fin.dice}`); sana(fin.t, 'final'); pedidos++;
  }
  assert.ok(pedidos > 4000);
});
test('comercio: cada dato del pedido tiene una sola pregunta', () => {
  for (const e of ['envio', 'recojo'] as const) for (const g of ['billetera', 'tarjeta', 'efectivo'] as const) for (const k of [1, 2, 3]) {
    if (e === 'envio' && g === 'efectivo') continue;
    let t = abrirTienda(); for (const s of ['polo/S', 'gorra/grafito', 'taza/blanco'].slice(0, k)) t = agregar(agregar(t, s).t, s).t;
    t = elegirPago(elegirEntrega(t, e).t, g).t; const p = confirmar(completar(t)).pedido!, d = datosDe(p);
    assert.equal(p.entrega, e); assert.equal(p.pago, g); assert.equal(new Set(d.map((x) => x.pregunta)).size, d.length); assert.equal(new Set(d.map((x) => x.id)).size, d.length);
    assert.equal(d.length, k + 6 + (e === 'envio' ? 2 : 0) + (g === 'efectivo' ? 0 : 1)); assert.ok(d.every((x) => x.valor && /^¿.+\?$/.test(x.pregunta)));
  }
  assert.equal(datosDe(EJEMPLO).length, 10); assert.equal(comoSeLee('gorra/grafito', 2), '2 gorras negras'); assert.equal(comoSeLee('zapatilla/38', 1), '1 par de zapatillas, talla 38');
  for (const p of CATALOGO) assert.ok(p.opciones.some((o) => o.hay > 0));
});
