/** Gráfico «antes y después»: qué pasa con cada paso de hoy cuando la persona marca lo que quiere que cambie. */
export type Clase = 'mano' | 'copia' | 'espera' | 'aprueba';
export interface Paso { id: number; clase: Clase; cambia: boolean }
export const CLASES: Record<Clase, { nombre: string; corto: string }> = {
  mano: { nombre: 'Alguien lo hace a mano', corto: 'A mano' },
  copia: { nombre: 'Se copia a otro lado', corto: 'Se copia' },
  espera: { nombre: 'Alguien espera', corto: 'Se espera' },
  aprueba: { nombre: 'Alguien aprueba', corto: 'Se aprueba' },
};
export const MAXIMO = 9;
/** Un pedido de ejemplo: se anota, se copia, se arma la boleta, espera el visto bueno y se despacha. */
export const EJEMPLO = (): Paso[] => (['mano', 'copia', 'mano', 'espera', 'aprueba', 'espera', 'mano'] as Clase[]).map((clase, id) => ({ id, clase, cambia: id < 4 }));

export type Destino = 'persona' | 'sistema' | 'espera' | 'fuera';
export interface Suerte { paso: Paso; destino: Destino; dice: string }
export function despues(p: Paso[]): Suerte[] {
  const primero = p.map((paso): Suerte => {
    const { clase, cambia } = paso;
    if (clase === 'espera') return { paso, destino: 'espera', dice: 'Sigue igual: nadie avisa.' };
    if (!cambia) return { paso, destino: 'persona', dice: clase === 'aprueba' ? 'Lo sigue decidiendo una persona.' : clase === 'copia' ? 'Alguien lo sigue copiando.' : 'Lo sigue haciendo una persona.' };
    if (clase === 'copia') return { paso, destino: 'fuera', dice: 'Desaparece: el dato se escribe una sola vez.' };
    if (clase === 'aprueba') return { paso, destino: 'persona', dice: 'Decidir sigue siendo de una persona. Le llega todo listo.' };
    return { paso, destino: 'sistema', dice: 'Lo hace el sistema.' };
  });
  // Una espera marcada se va cuando lo que sigue ya no depende de que alguien se acuerde.
  return primero.map((s, i) => {
    if (s.paso.clase !== 'espera' || !s.paso.cambia) return s;
    const sigue = primero.slice(i + 1).find((x) => x.destino !== 'fuera' && x.paso.clase !== 'espera');
    if (!sigue || sigue.destino === 'sistema') return { ...s, destino: 'fuera', dice: 'Desaparece: lo que sigue sale solo.' };
    if (sigue.paso.cambia) return { ...s, destino: 'fuera', dice: 'Desaparece: el aviso llega en el momento.' };
    return { ...s, dice: 'Se queda: lo que sigue depende de una persona sin avisos.' };
  });
}
/** Bloques del mapa nuevo: los pasos seguidos del sistema se juntan en una sola losa. */
export interface Bloque { destino: Exclude<Destino, 'fuera'>; de: number[] }
export function bloques(s: Suerte[]): Bloque[] {
  const o: Bloque[] = [];
  s.forEach((x, i) => {
    if (x.destino === 'fuera') return;
    const u = o.at(-1);
    if (u && u.destino === 'sistema' && x.destino === 'sistema') u.de.push(i); else o.push({ destino: x.destino, de: [i] });
  });
  return o;
}
export interface Cuenta { pasos: number; esperas: number; persona: number; sistema: number; quedan: number; fuera: number }
export function contar(p: Paso[]): Cuenta {
  const s = despues(p), n = (d: Destino) => s.filter((x) => x.destino === d).length;
  return { pasos: p.filter((x) => x.clase !== 'espera').length, esperas: p.filter((x) => x.clase === 'espera').length, persona: n('persona'), sistema: n('sistema'), quedan: n('espera'), fuera: n('fuera') };
}
const pl = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export function leer(p: Paso[]): string {
  if (!p.length) return 'Todavía no hay pasos. Agrega el primero.';
  const c = contar(p), hoy = `Hoy: ${pl(c.pasos, 'paso', 'pasos')} y ${pl(c.esperas, 'espera', 'esperas')}.`;
  if (!p.some((x) => x.cambia)) return `${hoy} Marca lo que te gustaría que cambie.`;
  const q = [c.fuera ? `${c.fuera === 1 ? 'desaparece' : 'desaparecen'} ${c.fuera}` : '', c.sistema ? `${pl(c.sistema, 'lo hace', 'los hace')} el sistema` : '', c.persona ? `${c.persona === 1 ? 'queda' : 'quedan'} ${c.persona} en manos de personas` : '', c.quedan ? `${pl(c.quedan, 'espera sigue ahí', 'esperas siguen ahí')}` : ''].filter(Boolean);
  const t = q.length > 1 ? `${q.slice(0, -1).join(', ')} y ${q.at(-1)}` : q[0];
  return `${hoy} Después: ${t}.`;
}
/** El siguiente cambio que más ayuda, explicado. null si ya no hay nada que mover. */
export function sugerir(p: Paso[]): { i: number; texto: string } | null {
  const s = despues(p);
  const copia = p.findIndex((x) => x.clase === 'copia' && !x.cambia);
  if (copia >= 0) return { i: copia, texto: `El paso ${copia + 1} es copiar. Eso casi nunca hace falta.` };
  const atascada = s.findIndex((x) => x.paso.clase === 'espera' && x.paso.cambia && x.destino === 'espera');
  if (atascada >= 0) { const j = p.findIndex((x, k) => k > atascada && x.clase !== 'espera' && !x.cambia); if (j >= 0) return { i: j, texto: `La espera del paso ${atascada + 1} no se va porque el paso ${j + 1} depende de que alguien se acuerde.` }; }
  const espera = p.findIndex((x) => x.clase === 'espera' && !x.cambia);
  if (espera >= 0) return { i: espera, texto: `En el paso ${espera + 1} alguien espera. ¿Y si le llega un aviso?` };
  return null;
}
