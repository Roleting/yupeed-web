import assert from 'node:assert/strict';
import { test } from 'node:test';
import { azar } from '../../motor/util';
import { ALMACEN, anular, cajaDe, contestar, crearDemo, enCamino, jornadas, leerDia, PEDIDO, pasarDia, PRODUCTOS, producto, reponerDia, responder, resumir, SEMANA, TOPE, vender, venderDia, ventasDe, type Demo } from './logica';

const limpio = (t: string) => { assert.ok(t.length > 8 && !/undefined|NaN|null|\s{2}|\.\.| \.|—|·|→/.test(t), `texto raro: «${t}»`); };
/** Todo lo que debe ser verdad siempre, pase lo que pase. */
function cuadra(d: Demo) {
  for (const p of PRODUCTOS) {
    const s = d.stock[p.id], suyas = d.ventas.filter((v) => v.id === p.id).reduce((a, v) => a + v.cant, 0), entra = d.compras.filter((c) => c.id === p.id && c.recibida).reduce((a, c) => a + c.cant, 0);
    assert.ok(Number.isInteger(s) && s >= 0 && s <= 18, `${p.id}: ${s}`);
    assert.equal(s, p.inicio + entra - suyas, `${p.id}: el stock sale de lo que entró menos lo que se vendió`);
    const espera = d.compras.filter((c) => c.id === p.id && !c.recibida);
    assert.ok(espera.length <= 1, `${p.id}: una sola compra a la vez`);
    if (s < p.minimo) assert.equal(espera.length, 1, `${p.id}: bajo el mínimo siempre hay una compra en camino`);
    for (const c of espera) assert.ok(c.llega > d.dia && c.llega === c.pedida + p.demora);
    const J = jornadas(d, p.id);
    assert.equal(J.length, d.dia); assert.equal(J.at(-1)!.cierra, s);
    J.forEach((j, i) => { assert.equal(j.abre + j.llega - j.vende, j.cierra); if (i) assert.equal(j.abre, J[i - 1].cierra); assert.ok(j.niveles.every((n) => n >= 0)); limpio(leerDia(d, p.id, j.dia)); });
  }
  for (let k = 1; k <= d.dia; k++) assert.equal(cajaDe(d, k), ventasDe(d, k).reduce((a, v) => a + v.cant * producto(v.id).precio, 0));
  limpio(resumir(d));
}

test('sistemas: la semana de la entrada nunca baja de cero, no pasa del tope y siempre se repone', () => {
  for (let semilla = 1; semilla <= 40; semilla++) {
    const r = azar(semilla); let s = SEMANA;
    for (let i = 0; i < 400; i++) {
      const p = Math.floor(r() * 4), d = Math.floor(r() * 7), a = venderDia(s, p, d);
      assert.ok(a.ok, 'sin ceros pendientes siempre se puede vender');
      a.semana[p].forEach((v, j) => assert.equal(v, s[p][j] - (j >= d ? 1 : 0)));
      s = a.semana;
      if (a.cero !== null) {
        const otra = venderDia(s, p, Math.min(d, a.cero)); assert.ok(!otra.ok && otra.cero === a.cero, 'con un cero a la vista no se vende más');
        const b = reponerDia(s, p, a.cero); assert.ok(b.llegan >= 1); s = b.semana;
      }
      assert.ok(s.every((f) => f.every((v) => v >= 1 && v <= TOPE)), JSON.stringify(s));
    }
  }
});

test('sistemas: el pedido se contesta siempre y nunca promete lo que no hay', () => {
  const tipos = new Set<string>();
  for (let n = PEDIDO.min; n <= PEDIDO.max; n++) {
    const r = responder(n), t = contestar(n); tipos.add(r.tipo);
    assert.equal(r.manana + r.resto, n); assert.ok(r.manana <= ALMACEN.hay && r.quedan >= 0);
    assert.equal(r.tipo === 'no', n > ALMACEN.hay); assert.equal(r.tipo === 'alcanza', ALMACEN.hay - n >= ALMACEN.minimo);
    // Lo que se pide cubre lo que falta y deja otra vez el mínimo, sin pasarse de una decena.
    if (r.tipo === 'alcanza') assert.equal(r.pide, 0);
    else { const luego = r.quedan + r.pide - r.resto; assert.ok(luego >= ALMACEN.minimo && luego < ALMACEN.minimo + ALMACEN.deA && r.pide % ALMACEN.deA === 0); }
    limpio(t.corta); limpio(t.larga); assert.equal(/más que tu mínimo/.test(t.larga), r.quedan > ALMACEN.minimo, t.larga);
  }
  assert.equal(tipos.size, 3); assert.equal(responder(PEDIDO.inicial).tipo, 'justo');
});

test('sistemas: la demo empieza en jueves con datos de muestra que cuadran', () => {
  const d = crearDemo(); cuadra(d);
  assert.equal(d.dia, 4); assert.equal(d.tuyo, 4); assert.equal(ventasDe(d, 4).length, 0);
  assert.equal(d.stock.leche, 16, 'la leche se pidió sola el miércoles y ya llegó');
  assert.deepEqual(anular(d).demo, d);
});

test('sistemas: no se vende lo que no hay y el pedido automático no se duplica', () => {
  let d = crearDemo();
  const no = vender(d, 'cafe', 10); assert.equal(no.cambio.motivo, 'falta'); assert.equal(no.demo, d); assert.equal(no.cambio.puede, 9); limpio(no.cambio.texto);
  for (const n of [0, -2, 1.5, NaN]) assert.equal(vender(d, 'cafe', n).cambio.motivo, 'cantidad');
  let a = vender(d, 'cafe', 5); assert.ok(a.cambio.compra, 'al bajar del mínimo se pide'); d = a.demo;
  a = vender(d, 'cafe', 2); assert.ok(!a.cambio.compra, 'no se pide dos veces'); d = a.demo;
  a = vender(d, 'cafe', 2); d = a.demo; assert.equal(d.stock.cafe, 0); assert.equal(vender(d, 'cafe', 1).cambio.motivo, 'agotado'); limpio(vender(d, 'cafe', 1).cambio.texto);
  assert.equal(enCamino(d, 'cafe')!.llega, 6);
  d = pasarDia(d).demo; assert.equal(d.stock.cafe, 0); const s = pasarDia(d); assert.equal(s.demo.stock.cafe, 12); assert.equal(s.cambio.llegan!.length, 1); cuadra(s.demo);
});

test('sistemas: anular devuelve todo a como estaba, también la compra que nació de esa venta', () => {
  const d0 = crearDemo(), a = vender(d0, 'arroz', 3), b = vender(a.demo, 'arroz', 1), u = anular(b.demo), w = anular(u.demo);
  assert.ok(a.cambio.compra); assert.ok(!u.cambio.compra); assert.ok(w.cambio.compra);
  assert.deepEqual(u.demo, a.demo); assert.deepEqual(w.demo, d0); assert.ok(!enCamino(w.demo, 'arroz')); limpio(w.cambio.texto);
  const m = pasarDia(b.demo).demo, no = anular(m); assert.equal(no.cambio.motivo, 'nada-que-anular'); assert.equal(no.demo, m); limpio(no.cambio.texto);
});

test('sistemas: ninguna combinación de botones la traba ni la contradice', () => {
  let pasos = 0;
  for (let semilla = 1; semilla <= 120; semilla++) {
    const r = azar(semilla * 7); let d = crearDemo();
    for (let i = 0; i < 70; i++) {
      const q = r(), p = PRODUCTOS[Math.floor(r() * 4)];
      const x = q < 0.62 ? vender(d, p.id, 1 + Math.floor(r() * 9)) : q < 0.78 ? anular(d) : pasarDia(d);
      limpio(x.cambio.texto); if (x.cambio.tipo === 'no') assert.equal(x.demo, d);
      d = x.demo; if (i % 5 === 0) cuadra(d); pasos++;
    }
    cuadra(d);
    // Esperando lo suficiente, todo vuelve a tener stock: nunca queda sin salida.
    for (let i = 0; i < 4; i++) d = pasarDia(d).demo;
    assert.ok(PRODUCTOS.every((p2) => d.stock[p2.id] >= p2.minimo)); cuadra(d);
  }
  assert.ok(pasos > 8000);
});

test('sistemas: todas las secuencias cortas de botones, una por una', () => {
  let n = 0;
  const va = (d: Demo, h: number) => {
    n++; if (!h) return cuadra(d);
    for (const p of PRODUCTOS) for (const c of [1, 6]) va(vender(d, p.id, c).demo, h - 1);
    va(anular(d).demo, h - 1); va(pasarDia(d).demo, h - 1);
  };
  va(crearDemo(), 4); assert.ok(n > 10000);
});
