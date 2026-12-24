import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correr, ORDEN, type Caso, type Paso } from '../src/app/flujo';
import { esContacto, redactar, type Datos } from '../src/app/cotizador';
import { calcular } from '../src/app/tiempo';
import { RUBROS } from '../src/contenido/rubros';
import { SOLUCIONES } from '../src/contenido/soluciones';
import { HERRAMIENTAS } from '../src/motor/herramientas';
import { VERTS } from '../src/motor/formas';

const r = RUBROS[0];
test('el flujo inicial deja al cliente esperando y señala la agenda', () => {
  const s = correr(['leer', 'responder'], 'normal', r);
  assert.equal(s.estado, 'casi'); assert.equal(s.pista, 'agenda');
});
test('con todos los pasos en orden queda cerrado en todos los rubros', () => {
  for (const x of RUBROS) for (const c of ['normal', 'incompleto'] as Caso[]) {
    const s = correr(ORDEN, c, x);
    assert.equal(s.estado, 'bien', `${x.id} ${c}`); assert.ok(s.eventos.every((e) => !e.mal));
  }
});
test('el orden importa: agenda después de responder no confirma', () => {
  const s = correr(['leer', 'responder', 'agenda', 'avisar'], 'normal', r);
  assert.equal(s.estado, 'casi'); assert.match(s.texto, /orden/);
});
test('distingue un paso que falta de uno mal ubicado', () => {
  const c = (f: Paso[]) => correr(f, 'normal', r);
  assert.match(c(['agenda', 'leer', 'responder']).texto, /Mueve «Sacar los datos» antes/);
  assert.match(c(['leer', 'responder', 'agenda']).texto, /mueve «Responder al cliente» después/);
  assert.match(c(['leer', 'avisar', 'agenda', 'responder']).texto, /Mueve «Avisar al equipo» después/);
  assert.match(c(['leer', 'agenda', 'recordar', 'responder', 'avisar']).texto, /Mueve «Programar recordatorio» al final/);
  // Nunca pide agregar un paso que ya está puesto, ni mover uno que no está.
  const prueba = (f: Paso[]) => {
    const t = c(f).texto, nombres: Record<string, Paso> = { 'Sacar los datos': 'leer', 'Revisar la agenda': 'agenda', 'Responder al cliente': 'responder', 'Avisar al equipo': 'avisar', 'Programar recordatorio': 'recordar' };
    for (const [n, p] of Object.entries(nombres)) {
      if (t.includes(`Agrega «${n}»`)) assert.ok(!f.includes(p), `${f} pide agregar ${n}`);
      if (new RegExp(`[Mm]ueve «${n}»`).test(t)) assert.ok(f.includes(p), `${f} pide mover ${n}`);
    }
    for (const p of ORDEN) if (!f.includes(p)) prueba([...f, p]);
  };
  prueba([]);
});
test('un caso raro llega a una persona y nunca se inventa respuesta', () => {
  const s = correr(ORDEN, 'raro', r);
  assert.equal(s.estado, 'bien'); assert.ok(s.eventos.some((e) => e.quien === 'equipo'));
  assert.ok(!s.eventos.some((e) => e.chat === r.respuesta));
  assert.equal(correr(['responder'], 'raro', r).estado, 'mal');
});
test('un mensaje incompleto se pregunta antes de seguir', () => {
  const s = correr(['leer', 'agenda', 'responder', 'avisar'], 'incompleto', r);
  assert.equal(s.eventos.filter((e) => e.quien === 'cliente').length, 2);
});
test('ninguna combinación de pasos rompe el motor', () => {
  let n = 0;
  const prueba = (f: Paso[]) => {
    for (const c of ['normal', 'incompleto', 'raro'] as Caso[]) { const s = correr(f, c, r); assert.ok(s.titulo && s.texto && s.eventos.length); n++; }
    for (const p of ORDEN) if (!f.includes(p)) prueba([...f, p]);
  };
  prueba([]);
  assert.equal(n, 326 * 3);
});
test('horas: el ejemplo del manual de marca da 13 h 12 min', () => {
  assert.equal(calcular(12, 3, 22).texto, '13 h 12 min'); assert.equal(calcular(1, 1, 8).texto, '8 min'); assert.equal(calcular(10, 6, 30).texto, '30 h');
});
test('contacto: celular peruano, con prefijo o correo', () => {
  for (const v of ['987654321', '987 654 321', '+51 987 654 321', 'ana@tienda.pe']) assert.ok(esContacto(v), v);
  for (const v of ['', '12345', 'ana@tienda', 'hola', '98765432', '000000000']) assert.ok(!esContacto(v), v);
});
test('la consulta incluye todos los campos, también los opcionales', () => {
  const d: Datos = { objetivo: ['Gestionar reservas', 'Responder más rápido'], servicio: ['automatizaciones'], negocio: 'Otro', otro: 'Florería', hoy: 'En un cuaderno', presupuesto: 'S/ 900', plazo: 'febrero', nombre: 'Andrea', contacto: 'a@b.pe', empresa: 'Flor y Tallo', detalle: 'Atiendo por Instagram.' };
  const t = redactar(d);
  for (const x of ['Andrea', 'Flor y Tallo', 'Florería', 'gestionar reservas y responder más rápido', 'Automatizaciones', 'En un cuaderno', 'S/ 900', 'febrero', 'Atiendo por Instagram', 'a@b.pe']) assert.ok(t.includes(x), x);
  assert.ok(!t.includes('S/ S/')); assert.ok(!/\.\./.test(t));
  assert.match(redactar({ ...d, objetivo: ['Necesito orientación'], servicio: ['automatizaciones', 'ia'], plazo: 'para fin de mes.' }), /Necesito orientación para saber por dónde empezar\.[^]*Automatizaciones e Inteligencia artificial\.[^]*Plazo: para fin de mes\.\n/);
});
test('las ocho herramientas se arman con las 96 piezas de Zip y normales sanas', () => {
  assert.equal(Object.keys(HERRAMIENTAS).length, 8);
  for (const s of SOLUCIONES) assert.ok(HERRAMIENTAS[s.id], s.id);
  for (const [id, f] of Object.entries(HERRAMIENTAS)) {
    const h = f(); assert.ok(h.partes.length <= 96, `${id}: ${h.partes.length}`);
    for (const p of h.partes) if (p.f) for (let k = 0; k < VERTS; k++) { const n = Math.hypot(p.f.n[k * 3], p.f.n[k * 3 + 1], p.f.n[k * 3 + 2]); assert.ok(Math.abs(n - 1) < 1e-2 && Number.isFinite(p.f.p[k * 3]), `${id} vértice ${k}`); }
  }
});
