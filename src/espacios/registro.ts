import type { DefEspacio } from './tipos';

/** Espacios con escena propia. Cada uno se descarga solo cuando hace falta. */
export const ESPACIOS: Record<string, DefEspacio> = {
  distrito: { titulo: 'El distrito | Yupeed', luz: 0, vista: () => import('./distrito/vista'), escena: () => import('./distrito/escena') },
  conceptos: { luz: 0.72, vista: () => import('./conceptos/vista'), escena: () => import('./conceptos/escena') },
  equipo: { luz: 1, vista: () => import('./equipo/vista'), escena: () => import('./equipo/escena') },
  final: { luz: 0, vista: () => import('./final/vista'), escena: () => import('./final/escena') },
  web: { titulo: 'Desarrollo web | Yupeed', luz: 1, vista: () => import('./web/vista'), escena: () => import('./web/escena') },
  comercio: { titulo: 'Comercio electrónico | Yupeed', luz: 0.72, vista: () => import('./comercio/vista'), escena: () => import('./comercio/escena') },
  sistemas: { titulo: 'Sistemas empresariales | Yupeed', luz: 0, vista: () => import('./sistemas/vista'), escena: () => import('./sistemas/escena') },
  ia: { titulo: 'Inteligencia artificial | Yupeed', luz: 0.3, vista: () => import('./ia/vista'), escena: () => import('./ia/escena') },
  comercial: { titulo: 'Herramientas comerciales | Yupeed', luz: 0.72, vista: () => import('./comercial/vista'), escena: () => import('./comercial/escena') },
  integraciones: { titulo: 'Integraciones | Yupeed', luz: 0, vista: () => import('./integraciones/vista'), escena: () => import('./integraciones/escena') },
  medida: { titulo: 'Soluciones a medida | Yupeed', luz: 0, vista: () => import('./medida/vista'), escena: () => import('./medida/escena') },
};
