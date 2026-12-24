# Cómo se construye un espacio

Cada solución vive en `src/espacios/<id>/` y no toca nada fuera de su carpeta. **`src/espacios/web/` es el ejemplo completo: léelo entero antes de empezar.**

| Archivo | Qué es |
|---|---|
| `<Id>.astro` | Los tramos (HTML). Funciona aunque el 3D no cargue |
| `estilo.css` | Composición propia. Todas las clases empiezan con el id (`.comercio-…`). La base común está en `src/estilos/espacios.css` y `src/estilos/web.css` |
| `estado.ts` | Objeto que comparten página y escena: la página escribe, la escena lee en cada cuadro |
| `vista.ts` | Lógica de la página: `export const iniciar: IniciarVista = (raiz, ctx) => {…}` (ver `src/espacios/tipos.ts`) |
| `escena.ts` | Escena 3D: `export default class X extends Espacio` (ver `src/motor/espacio.ts`) |
| `logica.ts` | Reglas de la demo, puras y sin DOM |
| `<id>.test.ts` | Pruebas de esas reglas (`npm test`) |
| `contenido.ts` | Textos y ejemplos |

## La página
- Raíz: `<div class="vista esp <id>" data-vista="<id>" data-luz="claro|oscuro|lavanda" hidden>`; dentro, solo `<section>` como hijos directos.
- Cada sección lleva `data-tramo="nombre"` (la escena pregunta por su avance), `data-ancla` (enlaces `#id/ancla`) y `data-luz` (su fondo cuando no hay 3D).
- Anclas obligatorias: la entrada con `data-ancla="<id>"`, y `como-funciona`, `ejemplo`, `demo`, `grafico`, `cierre`. El `h1` y los `h2` de cada ancla llevan `tabindex="-1"`.
- `data-hueco="nombre"`: elemento vacío que reserva sitio al 3D. El CSS lo coloca (distinto en vertical y apaisado) y la cámara mete ahí el volumen que le digas. Puede traer dentro `<img class="respaldo">` para la versión sin 3D (`/img/s-<id>.webp` ya existe).
- `class="esp-fijo" data-fijo`: contenedor que se queda quieto mientras el tramo se recorre.
- `data-tapa="lavanda|blanco|grafito"`: tramo opaco; el 3D descansa debajo. `data-guarda-vuelve`: ahí se esconde el botón «Otra solución». `data-arrastra` (o `="todo"`): zona donde la escena recibe `alArrastrar`.
- Texto sobre el 3D: clase `capa` (z 2). Lo que deba quedar detrás de Zip, sin ella (z 0).
- Cierre: `class="esp-fin"`, enlace `#cotizar/<id>` con `data-cta` y otro a `#soluciones`.
- `ctx.apuntar(texto)`: resumen corto de lo que la persona armó en la demo; el cotizador lo ofrece como adjunto.
- Ayudas en `src/app/dom.ts`: `uno`, `todos`, `escapar`, `Secuencia` (animaciones que se pueden cortar), `ordenable` (lista que se arrastra).

## La escena
En `actualizar(c)`, cada cuadro, di: dónde está Zip (`m.actor`), desde dónde mira la cámara (`m.camara(toma, toma…)`, cada toma se mezcla sobre la anterior con `k`) y qué luz hay (`m.ambiente`: 0 grafito, 0.4 morado, 0.72 lavanda, 1 blanco). El mundo lo suaviza, encadena las transiciones y voltea las teclas solo.
- Avance: `c.tramo('nombre')` → `entra`, `dentro`, `sale` (0 a 1, suavizados) e `y` (píxeles, sin suavizar). Casi todo se resuelve con `suave(a, b, valor)` y `entraSale`.
- Encuadre: `hueco: 'nombre', volumen: [x0,x1,y0,y1,z0,z1] | m.volumenDe(forma,x,z,escala), como: {max, ax, ay}`. Es lo que hace que quepa en cualquier pantalla: úsalo en todas las tomas.
- `fov` pequeño con la cámara lejos da vista isométrica; `arriba: [0,0,-1]` mira desde el techo; `niebla: [desde, hasta]` se ajusta a la distancia de la cámara.
- El teclado: `m.suelo.ponerPatron(fn)` en `entrar()`; `fn(cx, cz, t)` devuelve `[altura, tinte lavanda 0..1, cara?]`; con `cara` (0 blanca, 1 grafito) dibujas con teclas como píxeles. Una tecla mide `PASO` = 0.66. Hay 35 x 25 (de pie, 21 x 31) alrededor de `m.anclar(x, z)`. `m.suelo.golpe(x, z, fuerza)` lanza una onda. `m.suelo.relieve` vale 0.5 en teléfono: multiplica por él la altura de lo que apoyes sobre teclas levantadas.
- La escena pegada a la página (demo, cierre): `m.corrida = Math.max(0, tramo.y)`.
- Zip: `m.zip.extra.<mando>` mueve sus partes (lista en `src/motor/zip.ts`); `m.reaccionar('asiente'|'saluda'|'salta'|'duda')`; `m.atencion = punto` hace que lo mire.
- Objetos: con las mismas piezas de Zip. `unirTrozos([{f: caja(...), p, r, c: 'lavanda', luz}])` + `materialPiezas()` (`src/motor/taller.ts`, `formas.ts`), `Lamina` para texto dibujado, `edificio('tienda')` + `materialEdificio()` (`edificios.ts`), `letrero`/`paginas` para escribir con teclas (`letras.ts`).
- Toques: `alTocar(x, y)`, `alPasar(x, y)`, `alArrastrar(dx, dy, fase, x, y)`; `m.puntoEn(x, y, eje, valor)` y `m.rayoEn(x, y)` para saber qué hay debajo.
- `c.calma`: sin vaivenes y directo al estado final. `c.movil`: composición vertical.

## Reglas
1. **Nada de repetir título, texto y tarjetas.** Cada tramo entra de otra forma, con otra composición y una sorpresa que tenga que ver con lo que explica.
2. Identidad: grafito `#151318`, lavanda `#BFA4FA`, blanco frío `#F7F5FC` y sus apoyos (`--sombra #2c2539`, `--violeta #5f3dbb`, `--lila #e4dafd`). Arial. Todo botón es una tecla que se hunde. Sin degradados decorativos, vidrio, brillos genéricos ni sombras grises.
3. Español claro de Perú, de tú. Frases cortas. Sin rayas largas, puntos medios, flechas en enlaces, mayúsculas sostenidas ni palabras vacías («potencia», «impulsa», «soluciones innovadoras»).
4. **Nunca inventes clientes, testimonios, cifras de resultados ni promesas.** Los negocios son «de ejemplo», los datos son de muestra y la demo dice que es una simulación. Si un número aparece, sale de lo que la persona hizo o de una regla que se lee en pantalla.
5. La demo es un juguete de verdad: varias respuestas posibles, se puede equivocar, explica qué pasó y no se rompe con ningún orden de clics. Reglas en `logica.ts`, probadas.
6. El gráfico es propio de ese tema, se calcula con lo que hizo la persona, se entiende sin color y tiene su lectura en texto.
7. Teclado, foco visible, `aria-live` donde algo cambia, contraste AA, botones de 44 px en teléfono, movimiento reducido y versión sin 3D completa.
8. Fluidez: nada de crear objetos en cada cuadro; mallas repetidas con `InstancedMesh`; `Lamina` se redibuja solo cuando cambia; menos de 45 dibujos y 320 mil triángulos; textos en canvas de hasta 1024 px.

## Cómo se comprueba
```bash
bash tools/revisar.sh dist2            # tipos y compilación
node banco/servidor.mjs dist2 4600     # servidor (en segundo plano)
node banco/ver.cjs <prefijo> <id>                      # fotos de todos los tramos en escritorio
node banco/ver.cjs <prefijo> <id> 390 844 movil        # teléfono
node banco/ver.cjs <prefijo> <id> 1440 900 --guion "await va('web/demo'); await clic('[data-entran]'); await tick(60); await foto('x');"
python3 banco/mosaico.py salida.png 420 1400 a.png b.png   # une fotos para verlas juntas
npm test
node pruebas/espacio.cjs <id> 4600 rutas      # y anchos, sin3d, calma, costo, teclado, fugas (por grupos, en paralelo)
```
Mira siempre las fotos: que compile no dice nada de cómo se ve. Tamaños que hay que revisar: 1440x900, 390x844, 360x640, 820x1180, 844x390, 1366x625 y 1920x1080, además de `--query '?sin3d'` y `--calma 1`.
