import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arreglar, CASOS, casosDe, CUANDO, frase, INICIAL, opinar, probar, probarTodos, tipoDe, todas, TOTAL, type Regla, type Tipo } from './logica';
import { DOS, MEDIO, MEZCLA, rellenar, TRES, UNO, type Losa } from './losas';
import { bloques, CLASES, contar, despues, EJEMPLO, leer, sugerir, type Clase, type Paso } from './proceso';
import { AJENO, CUANTOS, dictado, onda, PROVEEDORES, recibir, resumen, TOPE } from './quesera';

test('medida: hay 64 reglas, todas se leen distinto y como una frase', () => {
  const t = todas(), f = new Set(t.map(frase));
  assert.equal(t.length, 64); assert.equal(TOTAL, 64); assert.equal(f.size, 64);
  for (const x of f) { assert.match(x, /^Cuando [^.]+, [^.]+\.?.*, [^.]+\.$/); assert.ok(!/undefined|  /.test(x), x); }
});
test('medida: cada regla tiene opinión, tres salidas explicadas y nunca se contradice con sus casos', () => {
  const n: Record<Tipo, number> = { sirve: 0, molesta: 0, contradice: 0, nunca: 0 };
  for (const r of todas()) {
    const o = opinar(r), S = probarTodos(r), pasan = S.filter((x) => x.fin !== 'frena');
    n[o.tipo]++;
    assert.ok(o.texto && o.texto.length > 12, `sin opinión: ${frase(r)}`);
    S.forEach((x) => { assert.ok(x.texto.length > 8 && !/undefined|NaN/.test(x.texto), `${frase(r)} ${x.texto}`); assert.equal(x.capas, x.fin === 'frena' ? 2 : 3); });
    if (o.tipo === 'nunca') assert.equal(pasan.length, 0); else assert.ok(pasan.length > 0, `ningún caso la prueba: ${frase(r)}`);
    if (o.tipo === 'contradice') assert.ok(pasan.every((x) => x.fin === 'atasca'));
    if (o.tipo === 'molesta') assert.ok(pasan.some((x) => x.fin === 'molesta') && pasan.every((x) => x.fin !== 'atasca'));
    if (o.tipo === 'sirve') assert.ok(pasan.every((x) => x.fin === 'bien'));
  }
  assert.deepEqual(n, { sirve: 28, molesta: 12, contradice: 8, nunca: 16 });
});
test('medida: toda regla que falla se arregla girando una sola capa', () => {
  for (const r of todas()) {
    const a = arreglar(r);
    if (tipoDe(r) === 'sirve') { assert.equal(a, null); continue; }
    assert.ok(a, `sin arreglo: ${frase(r)}`);
    assert.equal(tipoDe(a.regla), 'sirve'); assert.equal(a.regla.filter((v, i) => v !== r[i]).length, 1); assert.equal(a.regla[a.capa], a.cara);
  }
  assert.notEqual(tipoDe(INICIAL), 'sirve', 'la primera regla deja algo por descubrir');
});
test('medida: los tres casos de una regla no salen todos iguales', () => {
  // Con «sea cual sea» cambian las explicaciones; con una condición, unos pasan y otros no.
  for (const r of todas()) { const S = probarTodos(r); assert.ok(tipoDe(r) === 'nunca' || new Set(S.map((x) => x.texto)).size > 1, frase(r)); if (r[1] && tipoDe(r) !== 'nunca') assert.ok(S.some((x) => x.fin === 'frena') && S.some((x) => x.fin !== 'frena'), frase(r)); }
  assert.equal(casosDe([2, 0, 0]), CASOS.stock); assert.equal(CUANDO.length, 4);
  assert.equal(probar([0, 3, 0] as Regla, CASOS.pedido[1]).fin, 'molesta');
});
test('medida: las losas llenan el suelo sin huecos ni encimarse', () => {
  const L: Losa = { x: 0, z: 0, n: 0, l: false };
  for (const m of [UNO, DOS, TRES, MEZCLA]) {
    const area = new Map<string, number>(), lider = new Map<string, number>();
    for (let z = -37; z <= 37; z++) for (let x = -37; x <= 37; x++) {
      m(x, z, L); const k = `${L.x},${L.z},${L.n}`;
      assert.ok(Math.abs(L.x - x) <= (L.n - 1) / 2 + 1e-9 && Math.abs(L.z - z) <= (L.n - 1) / 2 + 1e-9);
      area.set(k, (area.get(k) ?? 0) + 1); if (L.l) lider.set(k, (lider.get(k) ?? 0) + 1);
    }
    for (const [k, a] of area) { const [x, z, n] = k.split(',').map(Number); if (Math.abs(x) < 34 && Math.abs(z) < 34) { assert.equal(a, n * n, k); assert.equal(lider.get(k), 1, k); } }
  }
  // El bloque central (la tapa del cubo gigante) nunca corta una losa.
  for (const m of [TRES, MEZCLA]) for (let x = -MEDIO; x <= MEDIO; x++) for (let z = -MEDIO; z <= MEDIO; z++) { m(x, z, L); assert.ok(Math.abs(L.x) + (L.n - 1) / 2 <= MEDIO && Math.abs(L.z) + (L.n - 1) / 2 <= MEDIO); }
  const t = rellenar(23); assert.deepEqual([1, 2, 3].map((n) => t.some((c) => c.n === n)), [true, true, true]);
});
test('quesera: catorce proveedores, uno fuera de temperatura y todo suma', () => {
  assert.equal(CUANTOS, 14); assert.equal(new Set(PROVEEDORES.map((p) => p.nombre)).size, 14);
  const F = PROVEEDORES.map(recibir), r = resumen(F);
  assert.equal(r.apartados, 1); assert.equal(r.recibidos, 13); assert.equal(r.litros, F.reduce((s, f) => s + (f.aparte ? 0 : f.litros), 0));
  assert.equal(recibir({ nombre: 'A', litros: 9999, grados: -40 }).litros, 60); assert.equal(recibir({ nombre: 'A', litros: 0, grados: 99 }).grados, 30);
  for (let g = 0; g < 40; g++) assert.equal(recibir({ nombre: 'A', litros: 20, grados: g }).aparte, Math.min(30, Math.max(4, g)) > TOPE);
  for (const p of PROVEEDORES) { assert.ok(dictado(p).includes(p.nombre)); assert.ok(onda(p).every((v) => v > 0 && v <= 1)); for (const a of AJENO) assert.ok(a.dice(p).length > 20); }
  assert.notDeepEqual(onda(PROVEEDORES[0]), onda(PROVEEDORES[1]));
});
test('proceso: ningún camino pierde pasos ni inventa otros', () => {
  const C = Object.keys(CLASES) as Clase[]; let n = 0;
  const ver = (p: Paso[]) => {
    const s = despues(p), b = bloques(s), c = contar(p); n++;
    assert.equal(s.length, p.length); assert.equal(c.persona + c.sistema + c.quedan + c.fuera, p.length); assert.equal(c.pasos + c.esperas, p.length);
    assert.equal(b.reduce((q, x) => q + x.de.length, 0), p.length - c.fuera);
    for (let i = 1; i < b.length; i++) assert.ok(!(b[i].destino === 'sistema' && b[i - 1].destino === 'sistema'), 'los pasos seguidos del sistema se juntan');
    s.forEach((x) => { if (x.destino === 'fuera' || x.destino === 'sistema') assert.ok(x.paso.cambia, 'nada cambia si no se marcó'); if (x.paso.clase === 'aprueba') assert.equal(x.destino, 'persona', 'decidir siempre queda en una persona'); });
    assert.ok(leer(p).length > 10 && !/undefined/.test(leer(p)));
    const g = sugerir(p); if (g) assert.equal(p[g.i].cambia, false);
  };
  const arma = (p: Paso[]) => { ver(p); if (p.length < 4) for (const clase of C) for (const cambia of [false, true]) arma([...p, { id: p.length, clase, cambia }]); };
  arma([]); assert.ok(n > 4000);
  ver(EJEMPLO());
});
test('proceso: seguir las sugerencias siempre termina', () => {
  for (const mover of [0, 1, 2, 3]) {
    let p = EJEMPLO().map((x) => ({ ...x, cambia: false })); if (mover) p = [...p.slice(mover), ...p.slice(0, mover)];
    let k = 0; for (let g = sugerir(p); g; g = sugerir(p)) { p = p.map((x, i) => (i === g!.i ? { ...x, cambia: true } : x)); assert.ok(++k < 12); }
    assert.equal(contar(p).quedan, 0, 'al final no quedan esperas sin explicación');
  }
});
