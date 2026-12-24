import assert from 'node:assert/strict';
import { test } from 'node:test';
import { celda, costura, ESTACIONES, lugar, punto, rumbo } from './camino';
import { ENGANCHE, Iman } from './iman';
import { alcance, cable, CASOS, clave, copias, entrega, HERR, impide, INICIAL, mandar, ORDEN, PEDIDOS_MAX, vuelta, type Cable, type Id } from './logica';

const PARES: [Id, Id][] = ORDEN.flatMap((a) => ORDEN.filter((b) => !impide(a, b)).map((b): [Id, Id] => [a, b]));
let s = 7; const azar = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const enredar = (k: Cable): Cable => ({ ...k, une: Object.fromEntries(HERR[k.a].entra.map((x) => { const o = entrega(k.de), i = Math.floor(azar() * (o.length + 1)); return [x.id, i === o.length ? null : o[i].id]; })) });
/** Revisa que un resultado se entienda y que seguir los consejos siempre termine bien. */
function revisar(cs: Cable[]) {
  let k = cs, n = 0;
  for (;;) {
    const r = mandar(k), txt = JSON.stringify(k);
    assert.ok(r.llegadas.length < 40, `demasiadas llegadas: ${txt}`);
    r.llegadas.forEach((l, i) => { assert.ok(!i || l.turno >= r.llegadas[i - 1].turno || r.frenado); assert.equal(Object.keys(l.puesto).length, HERR[l.a].entra.length); });
    assert.equal(r.frenado, !!vuelta(k));
    if (r.bien) { assert.ok(r.reciben.length > 0, txt); for (const l of r.llegadas) for (const p of Object.values(l.puesto)) assert.equal(p.estado, 'bien', txt); assert.ok(Object.values(r.veces).every((v) => v === 1), txt); return; }
    for (const h of r.hallazgos) {
      assert.ok(h.que.length > 12 && h.como.length > 8 && h.boton.length > 4 && !/undefined|null|«»/.test(h.que + h.como + h.boton), `${h.que} ${h.como} ${txt}`);
      assert.notEqual(JSON.stringify(h.arreglo), txt, h.que);
      assert.equal(new Set(h.arreglo.map(clave)).size, h.arreglo.length, 'cables repetidos');
      for (const x of h.arreglo) assert.equal(impide(x.de, x.a), null);
    }
    k = r.hallazgos[0].arreglo; assert.ok(++n < 40, `no termina: ${JSON.stringify(cs)}`);
  }
}
test('integraciones: la demo arranca con un campo sin unir y se arregla en un paso', () => {
  const r = mandar(INICIAL()); assert.equal(r.hallazgos.length, 1); assert.equal(r.hallazgos[0].tipo, 'suelta'); assert.ok(mandar(r.hallazgos[0].arreglo).bien);
});
test('integraciones: cada enredo de ejemplo muestra lo que promete', () => {
  assert.deepEqual(CASOS.map((c) => mandar(c.arma()).hallazgos[0].tipo), ['doble', 'vuelta', 'no-calza', 'sin-pedido']);
  const v = mandar(CASOS[1].arma()); assert.ok(v.frenado); assert.equal(Math.max(...v.llegadas.map((l) => l.vuelta)), 3);
  assert.equal(mandar(CASOS[0].arma()).veces.hoja, 2);
  for (const c of CASOS) revisar(c.arma());
});
test('integraciones: lo repetido se repite aguas abajo y lo vacío se hereda', () => {
  const r = mandar([...CASOS[0].arma(), cable('hoja', 'facturacion', true)]); assert.equal(r.veces.facturacion, 2);
  const h = mandar([...INICIAL(), cable('hoja', 'facturacion', true)]); assert.equal(h.llegadas.at(-1)!.puesto.importe.estado, 'sin-dato'); assert.equal(h.hallazgos.length, 1);
  assert.ok(mandar(h.hallazgos[0].arreglo).bien);
});
test('integraciones: puertos que no se pueden unir explican por qué', () => {
  assert.match(impide('facturacion', 'hoja')!, /solo recibe/); assert.match(impide('hoja', 'formulario')!, /solo envía/); assert.match(impide('hoja', 'hoja')!, /ya tiene/); assert.match(impide('formulario', 'hoja', INICIAL())!, /ya está/);
  assert.equal(PARES.length, 21);
});
test('integraciones: todas las redes de hasta tres cables y miles al azar terminan bien siguiendo los consejos', () => {
  revisar([]);
  for (let a = 0; a < PARES.length; a++) { revisar([cable(...PARES[a])]); revisar([cable(...PARES[a], true)]); for (let i = 0; i < 6; i++) revisar([enredar(cable(...PARES[a]))]); for (let b = a + 1; b < PARES.length; b++) { revisar([cable(...PARES[a]), cable(...PARES[b], true)]); for (let c = b + 1; c < PARES.length; c++) revisar([PARES[a], PARES[b], PARES[c]].map((p) => enredar(cable(...p)))); } }
  for (let n = 0; n < 6000; n++) { const p = 0.1 + azar() * 0.8; revisar(PARES.filter(() => azar() < p).map((x) => enredar(cable(...x)))); }
  revisar(PARES.map((p) => cable(...p)));
});
test('integraciones: alcance y vueltas', () => {
  assert.equal(vuelta(INICIAL()), null); assert.deepEqual(vuelta(CASOS[1].arma()), ['hoja', 'calendario']);
  assert.deepEqual([...alcance(CASOS[1].arma()).keys()], ['formulario', 'hoja', 'calendario']);
});
test('integraciones: el gráfico cuenta una copia por herramienta y pedido', () => {
  for (let m = 0; m < 256; m++) { const u = Array.from({ length: 8 }, (_, i) => !!(m & (1 << i))), n = u.filter(Boolean).length, r = copias(u, 12); assert.equal(r.total, Math.max(0, n - 1) * 12); assert.ok(r.saltos.every((x) => u[x.a] && x.de === r.origen && x.a > x.de)); }
  assert.equal(copias(Array(8).fill(true), PEDIDOS_MAX).total, 280);
});
test('integraciones: los imanes se resisten, encajan una vez y nunca se cruzan', () => {
  for (const dt of [0.008, 0.016, 0.033, 0.1]) {
    const m = new Iman(1); let une = 0; m.ve(0);
    for (let t = 0; t < 6; t += dt) { if (m.paso(dt) === 'une') une++; assert.ok(m.g >= 0 && m.g < 1.2, `g ${m.g}`); }
    assert.equal(une, 1); assert.ok(m.unida && m.g < 0.01 && m.quieto, `dt ${dt} g ${m.g}`);
    m.lleva(0.2); for (let t = 0; t < 1; t += dt) m.paso(dt); assert.ok(m.unida && m.g > 0.005 && m.g < 0.1, 'se estira sin soltarse');
    m.lleva(0.5); let sale = 0; for (let t = 0; t < 1; t += dt) if (m.paso(dt) === 'suelta') sale++; assert.equal(sale, 1); assert.ok(m.g > 0.5);
    m.suelta(); for (let t = 0; t < 4; t += dt) m.paso(dt); assert.ok(Math.abs(m.g - 1) < 0.02 && !m.unida);
  }
  const c = new Iman(1); c.ve(0); assert.equal(c.paso(0.016, true), 'une'); assert.equal(c.g, 0); assert.ok(ENGANCHE > 0);
});
test('integraciones: el cable es continuo, dobla en las esquinas y es la costura del mundo', () => {
  const o = { x: 0, z: 0 }; let ax = 0, az = 6;
  for (let i = 0; i <= 120; i++) { punto(i, o); if (i) assert.equal(Math.abs(o.x - ax) + Math.abs(o.z - az), 1); ax = o.x; az = o.z; if (o.z > -83) assert.equal(lugar(o.x, o.z), i); assert.ok(celda(o.x, o.z) >= 0); assert.ok(costura(o.z) <= o.x); }
  assert.deepEqual(ESTACIONES.map((e) => Math.round(rumbo(e))), [0, 1, 0, 1, 0]);
});
