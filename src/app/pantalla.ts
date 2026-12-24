/**
 * Una sola regla decide la composición: vertical (teléfono o tableta de pie) o apaisada.
 * El CSS (src/estilos/web.css) y el 3D usan la misma condición.
 */
export const VERTICAL = '(max-width: 480px), (max-aspect-ratio: 17/20)';
export const vertical = () => matchMedia(VERTICAL).matches;
