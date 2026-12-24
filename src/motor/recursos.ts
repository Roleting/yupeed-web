/** Carga de datos. En la versión de un solo archivo los recursos viajan incrustados. */
declare global {
  interface Window { __YP__?: Record<string, string> }
}
const base = () => document.documentElement.dataset.base ?? '';

export async function binario(ruta: string): Promise<ArrayBuffer> {
  const inc = window.__YP__?.[ruta];
  if (inc) {
    const s = atob(inc);
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b.buffer;
  }
  const r = await fetch(base() + ruta);
  if (!r.ok) throw new Error(`No se pudo cargar ${ruta}`);
  return r.arrayBuffer();
}

export async function json<T>(ruta: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await binario(ruta))) as T;
}
