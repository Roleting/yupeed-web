import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SOLUCIONES } from '../../contenido/soluciones';
import { BORDE, cercana, distancias, enMapa, libre, mover, puerta, ruta, type Celda } from './logica';
import { LUGARES } from './lugares';

test('distrito: cada solución tiene un lugar y ninguno se repite', () => {
  assert.deepEqual(new Set(LUGARES.map((l) => l.id)), new Set(SOLUCIONES.map((s) => s.id)));
  assert.equal(new Set(LUGARES.map((l) => `${l.gx},${l.gz}`)).size, 8);
  assert.ok(!LUGARES.some((l) => l.gx === 0 && l.gz === 0), 'el centro es la plaza');
});
test('distrito: a toda puerta se llega desde cualquier otra, por la calle', () => {
  for (const a of LUGARES) for (const b of LUGARES) {
    const r = ruta(puerta(a.gx, a.gz), puerta(b.gx, b.gz));
    assert.deepEqual(r.at(-1), puerta(b.gx, b.gz));
    for (let i = 1; i < r.length; i++) {
      const [x0, z0] = r[i - 1], [x1, z1] = r[i], n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
      assert.ok(x0 === x1 || z0 === z1, 'solo dobla en ángulo recto');
      for (let k = 0; k <= n; k++) assert.ok(libre(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n), `${a.id} → ${b.id} atraviesa algo`);
    }
  }
});
test('distrito: caminando sin rumbo nunca entra en un edificio ni sale del mapa', () => {
  let s = 7; const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  let p: Celda = [4, 4];
  for (let i = 0; i < 40000; i++) { p = mover(p[0], p[1], azar() * 0.6, azar() * 0.6); assert.ok(libre(...p) && Math.abs(p[0]) < BORDE + 1 && Math.abs(p[1]) < BORDE + 1); }
});
test('distrito: las luces de la calle siempre bajan hacia el mensaje más cercano', () => {
  const D = distancias(LUGARES.map((l) => puerta(l.gx, l.gz)));
  for (let z = -BORDE; z <= BORDE; z++) for (let x = -BORDE; x <= BORDE; x++) {
    const d = enMapa(D, x, z);
    if (d > 0) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => enMapa(D, x + a, z + b) === d - 1));
  }
  assert.deepEqual(cercana(0, 8), cercana(0, 8)); assert.ok(libre(...cercana(8, 8)));
  assert.ok(distancias([]).every((v) => v === -1));
});
