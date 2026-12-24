/** Letras de 5 filas para escribir con teclas: cada tecla del suelo es un píxel. */
const G: Record<string, string> = {
  A: '111|101|111|101|101', B: '110|101|110|101|110', C: '111|100|100|100|111', D: '110|101|101|101|110', E: '111|100|110|100|111', F: '111|100|110|100|100',
  G: '111|100|101|101|111', H: '101|101|111|101|101', I: '1|1|1|1|1', J: '001|001|001|101|111', K: '101|101|110|101|101', L: '100|100|100|100|111',
  M: '10001|11011|10101|10001|10001', N: '1001|1101|1011|1001|1001', Ñ: '1111|0000|1101|1011|1001', O: '111|101|101|101|111', P: '111|101|111|100|100',
  Q: '111|101|101|111|001', R: '111|101|110|101|101', S: '111|100|111|001|111', T: '111|010|010|010|010', U: '101|101|101|101|111', V: '101|101|101|101|010',
  W: '10001|10001|10101|11011|10001', X: '101|101|010|101|101', Y: '101|101|010|010|010', Z: '111|001|010|100|111',
  0: '111|101|101|101|111', 1: '010|110|010|010|111', 2: '111|001|111|100|111', 3: '111|001|111|001|111', 4: '101|101|111|001|001', 5: '111|100|111|001|111',
  6: '111|100|111|101|111', 7: '111|001|001|001|001', 8: '111|101|111|101|111', 9: '111|101|111|001|111',
  ' ': '00|00|00|00|00', '.': '0|0|0|0|1', ',': '0|0|0|1|1', '-': '000|000|111|000|000', '/': '001|001|010|100|100', '+': '000|010|111|010|000', '!': '1|1|1|0|1', '?': '111|001|011|000|010',
  "'": '1|1|0|0|0', ':': '0|1|0|1|0', '%': '101|001|010|100|101', '&': '010|101|010|101|011', '=': '000|111|000|111|000', '×': '000|101|010|101|000',
};
export interface Letrero {
  /** Columnas que ocupa. Siempre son 5 filas. */
  ancho: number;
  /** ¿Hay tinta en esa columna y fila? */
  en(col: number, fila: number): boolean;
}
/** Reparte un texto en páginas de hasta `lineas` renglones que caben en `cabe` columnas. Las palabras muy largas se parten. */
export function paginas(texto: string, cabe: number, lineas: number): Letrero[][] {
  const r: string[] = [];
  let l = '';
  for (let p of texto.trim().split(/\s+/)) {
    if (letrero(l ? `${l} ${p}` : p).ancho <= cabe) { l = l ? `${l} ${p}` : p; continue; }
    if (l) { r.push(l); l = ''; }
    while (letrero(p).ancho > cabe) { let n = p.length - 1; while (n > 1 && letrero(p.slice(0, n)).ancho > cabe) n--; r.push(p.slice(0, n)); p = p.slice(n); }
    l = p;
  }
  if (l) r.push(l);
  const L = r.map(letrero).filter((x) => x.ancho > 0), o: Letrero[][] = [];
  for (let i = 0; i < L.length; i += lineas) o.push(L.slice(i, i + lineas));
  return o;
}
/** Convierte un texto en píxeles. Las tildes se quitan (la Ñ se respeta) y lo desconocido se omite. */
export function letrero(texto: string): Letrero {
  const limpio = texto.toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'Ñ').trim();
  const filas = ['', '', '', '', ''];
  for (const c of limpio) {
    const g = G[c]?.split('|');
    if (!g) continue;
    for (let f = 0; f < 5; f++) filas[f] += (filas[f] ? '0' : '') + g[f];
  }
  const ancho = filas[0].length;
  return { ancho, en: (c, f) => c >= 0 && c < ancho && f >= 0 && f < 5 && filas[f][c] === '1' };
}
