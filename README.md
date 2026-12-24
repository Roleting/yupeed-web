# Yupeed, rediseño V3

Web completa de Yupeed: portada, distrito recorrible, ocho soluciones con su propio mundo y su demo, conceptos, equipo y cotizador. Astro 7, TypeScript y Three.js, sin otras librerías en la página.

```bash
npm install
npm run dev        # http://localhost:4321
npm run build
npm test           # reglas de todas las demos
npm run un-archivo # una sola página HTML que se abre con doble clic
```

- Cómo está hecho y cómo integrarlo: `docs/HANDOFF.md`
- Cómo se construye o se cambia una solución: `docs/ESPACIOS.md`
- Parámetros: `?fps` muestra la fluidez en vivo; `?sin3d` fuerza la versión sin 3D

Nada está publicado y la página lleva `noindex`.

Versión para GitHub Pages: `npm run pages` deja el sitio en `dist/pages`. Esa carpeta se sube a la rama `gh-pages`.
