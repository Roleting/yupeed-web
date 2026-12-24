import assert from 'node:assert/strict';
import { test } from 'node:test';
import { letrero, paginas } from '../../motor/letras';
import { aconsejar, alturas, BLOQUES, INICIAL, ORDEN, visitar, visitarTodas, VISITAS, type Bloque } from './logica';

const [precio, hoy, nueva] = VISITAS;
test('web: la página inicial no recibe mensajes y pide el botón primero', () => {
  assert.equal(visitarTodas(INICIAL).filter((r) => r.fin === 'escribe').length, 0);
  assert.equal(aconsejar(INICIAL)!.boton, 'Agregar el botón');
});
test('web: seguir los consejos siempre termina con las tres visitas escribiendo', () => {
  const inicio: Bloque[][] = [INICIAL, [], ['contacto'], ['preguntas', 'opiniones', 'servicios', 'fotos', 'precios', 'horario', 'contacto', 'portada'], ['fotos', 'contacto', 'precios']];
  for (const p0 of inicio) {
    let p = p0, n = 0;
    for (let c = aconsejar(p); c; c = aconsejar(p)) { assert.notEqual(c.pagina.join(), p.join()); p = c.pagina; assert.ok(++n < 9, `${p0} no converge`); }
    assert.ok(visitarTodas(p).every((r) => r.fin === 'escribe'), `${p0} → ${p}`);
  }
});
test('web: el orden y la distancia deciden', () => {
  assert.equal(visitar(['portada', 'precios', 'contacto'], precio).fin, 'escribe');
  assert.equal(visitar(['portada', 'servicios', 'fotos', 'preguntas', 'precios', 'contacto'], precio).fin, 'se-va');
  assert.equal(visitar(['portada', 'contacto'], hoy).fin, 'pregunta');
  assert.equal(visitar(['portada', 'fotos', 'servicios', 'preguntas', 'horario', 'contacto'], nueva).fin, 'se-va');
  assert.equal(visitar(['portada', 'precios'], precio).fin, 'se-va');
});
test('web: ninguna combinación rompe la simulación ni repite bloques', () => {
  let n = 0;
  const prueba = (p: Bloque[]) => {
    for (const r of visitarTodas(p)) { assert.ok(r.motivo.length > 5 && r.hasta >= 0); if (r.halla !== null) assert.ok(r.halla <= r.hasta + 1e-9); }
    const c = aconsejar(p); if (c) assert.equal(new Set(c.pagina).size, c.pagina.length);
    n++;
    if (p.length < 4) for (const b of ORDEN) if (!p.includes(b)) prueba([...p, b]);
  };
  prueba([]);
  assert.ok(n > 2000);
  assert.deepEqual(alturas(['portada', 'precios', 'contacto']), [0, BLOQUES.portada.alto, 1.7]);
});
test('letras: todo nombre cabe y ninguna palabra se pierde', () => {
  for (const t of ['Café Ñusta', 'Peluquería', 'Distribuidora San Martín 24/7', 'A', 'Supercalifragilístico']) for (const cabe of [19, 31]) {
    const P = paginas(t, cabe, 2);
    assert.ok(P.length && P.every((h) => h.length <= 2 && h.every((l) => l.ancho <= cabe)), t);
  }
  assert.equal(paginas('   ', 31, 2).length, 0); assert.equal(paginas('漢字', 31, 2).length, 0);
  assert.ok(letrero('Ñ').ancho > 0); assert.equal(letrero('é').ancho, letrero('E').ancho);
});
