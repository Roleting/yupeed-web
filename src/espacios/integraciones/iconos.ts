/** Dibujos de cada herramienta, a un solo trazo. Sin marcas: se reconocen por la forma. */
const D: Record<string, string> = {
  formulario: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 8.5h18M7 12.5h10M7 16h5"/>',
  hoja: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9.3h18M3 14.6h18M9.5 4v16"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2.8v4M16 2.8v4M8 14.2h3M8 17.5h7"/>',
  correo: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7l8 6.4L20 7"/>',
  chat: '<path d="M6 4h12a3 3 0 0 1 3 3v6.5a3 3 0 0 1-3 3h-6.5L6.5 20.500v-4H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path d="M8 10.300h8"/>',
  facturacion: '<path d="M5.500 3h13v18l-2.600-1.800-2.600 1.800-2.600-1.800-2.600 1.800-2.600-1.800z"/><path d="M9 8h6M9 12h6"/>',
  cuaderno: '<rect x="5" y="3" width="15" height="18" rx="2.500"/><path d="M3 7.500h4M3 12h4M3 16.500h4M11 8.500h5.500M11 12.500h5.500"/>',
  almacen: '<path d="M3.500 8.500L12 4l8.500 4.500v8L12 21l-8.500-4.500z"/><path d="M3.500 8.500L12 13l8.500-4.500M12 13v8"/>',
  caja: '<path d="M4 13h16v7.500H4zM6.500 13V8.500h11V13M9 8.500V4h7v4.500M10 17h4"/>',
};
export const icono = (id: string) => `<svg class="int-icono" viewBox="0 0 24 24" aria-hidden="true">${D[id] ?? ''}</svg>`;
/** Icono de cada lugar del gráfico, en su orden. */
export const DE_COPIA = ['chat', 'cuaderno', 'hoja', 'almacen', 'caja', 'facturacion', 'calendario', 'correo'];
