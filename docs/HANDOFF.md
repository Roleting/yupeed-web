# Web Yupeed V3: cómo está hecha y cómo llevarla a `W:\Yupeed\Web corporativa`

Rama `rediseno-v3-completo`. La etiqueta `piloto-aprobado` guarda el piloto que aprobaste. Nada publicado, nada subido.

## Qué contiene
| Carpeta | Qué hace |
|---|---|
| `src/motor` | 3D compartido. `zip.ts` (96 piezas, transformación, Zip separado en partes), `herramientas.ts` (las ocho formas), `suelo.ts` (el teclado vivo), `mundo.ts` (cámara, luz, cambio de escenas), `espacio.ts` (lo que toda escena cumple), `encuadre.ts` (mete a Zip en el hueco libre de cualquier pantalla), `edificios.ts`, `letras.ts`, `taller.ts`, `linea.ts` (Automatizaciones) |
| `src/espacios` | Una carpeta por solución, más `distrito`, `conceptos`, `equipo` y `final`. Cada una trae su página, su escena, sus reglas y sus pruebas, y se descarga solo cuando hace falta |
| `src/app` | `principal.ts` (rutas, menú, desplazamiento), `espacios.ts` (carga cada espacio), `cotizador.ts`, demo y horas de Automatizaciones, `dom.ts` |
| `src/contenido` | Textos comunes: `soluciones.ts`, `equipo.ts`, `rubros.ts`, `cotizador.ts`. Los de cada espacio están en su `contenido.ts` |
| `public/datos` | Zip y edificios convertidos desde los modelos originales |
| `tools` | `zip_piezas.py` y `edificios.py` regeneran esos datos; `un-archivo.mjs` arma el HTML único; `revisar.sh` revisa tipos y compila; `documento.py` arma el documento de referencias |
| `pruebas` | `*.test.ts` (reglas), `recorrido.cjs` (navegación, cotizador, distrito), `espacio.cjs` (lo que toda solución debe cumplir) y `ancho.cjs` (nada ensancha la página en un teléfono). Necesitan Playwright: `npm install -D playwright` y `npx playwright install chromium` |
| `banco` | Fotos, accesibilidad, costo por cuadro y grabación de video |

## Cambios frecuentes
- **Textos de una solución:** `src/espacios/<id>/contenido.ts` y `<Id>.astro`.
- **Equipo:** `src/contenido/equipo.ts`. Nombres, ciudades y funciones salen del contexto maestro; falta que los tres confirmen.
- **Conceptos:** `src/espacios/conceptos/contenido.ts`. Para mostrar un proyecto de cliente hace falta su permiso.
- **Apagar un espacio mientras se cambia:** agrega su id a `EN_OBRA` en `src/contenido/soluciones.ts`.

## Integrarla sin tocar la web actual
1. Rama nueva desde `feature/web-corporativa`. Antes, confirma que `docs/HIGGSFIELD-CREDITS.md` está guardado: tenía cambios sin commit.
2. Copia `src/motor`, `src/espacios`, `src/app`, `src/contenido`, `src/componentes`, `src/estilos`, `public/datos`, `public/img` y `recursos/01-marca`.
3. Crea `src/pages/v3.astro` a partir de `src/pages/index.astro`. Así conviven `localhost:4321` y `localhost:4321/v3` para comparar.
4. Corre `npm test`, `node pruebas/recorrido.cjs` y `node pruebas/espacio.cjs <id>` contra ese servidor.
5. Solo cuando la apruebes, `v3.astro` reemplaza a `index.astro`.

## Decisiones que conviene conocer
- **Una sola escena 3D para todo.** Los espacios cambian de relieve, luz y cámara sobre el mismo teclado; por eso no hay cortes ni cargas a mitad de camino.
- **La página manda y el 3D acompaña.** Todo se lee, se navega y se cotiza sin 3D.
- **El hueco lo pone el diseño.** Un elemento vacío con `data-hueco` reserva sitio y la cámara encuadra ahí, en cualquier pantalla.
- **La cotización no se envía.** Se arma, se edita y se copia. Cuando haya un canal oficial, el punto único para conectarlo es `copiar()` en `src/app/cotizador.ts`.
- **Lo que se arma en una demo** viaja al cotizador solo si la persona usó la demo, y se puede quitar.

## Pendiente
- Canal oficial (WhatsApp o correo) y rangos de presupuesto.
- Los clips de cine de Higgsfield: no se gastó nada en este rediseño. Tope 80 créditos; confirmar precio y anotar el saldo antes y después en `docs/HIGGSFIELD-CREDITS.md`.
- `Yupeed-Rediseño-V2.zip`, `Yupeed-Zip.zip` y el enlace de SSH Interactive nunca llegaron a este entorno.
- Medir en equipos reales: fluidez con tarjeta gráfica, Safari, Firefox, teléfonos físicos y lector de pantalla.
- Quitar `noindex` de `src/pages/index.astro` el día que se publique.
