# Paso 4: armar las opciones y `lamina.json`

**Leé:** este archivo, la `lamina.json` que dejó `nueva`, el `armar.mjs` que dejó `nueva` y la `estilo.css` de la lámina (el CSS de la base ya viene copiado: no lo releas).
**No cargues:** otras láminas del proyecto (salvo `armar.mjs` y `estilo.css` de la que sirve de armazón), `<base>/lamina.mjs` (el resumen de sus helpers está acá) ni los demás pasos. Del código del proyecto, solo las piezas que van en las opciones; `investigar.md`, solo si hay que buscar afuera.

**Armazón:** si una lámina anterior del mismo producto ya muestra esa pantalla o pieza, después de `nueva` se traen de ella `DATOS`, `cuerpo()` y lo propio de su `estilo.css`, y se cambia solo lo que se decide ahora.

## Las opciones (5; 6 si la sexta también sirve)

- **Todas tienen que servir.** Cada una es una forma real de resolver la decisión, que podría ganar. Van 5,
  al menos 3 con una referencia real capturada, y una sexta solo si también podría ganar. Nunca relleno: si una no
  sirve, se busca otra idea; si no aparece, van menos y se dice. Si el pedido trae otra cantidad (bocetos, modo directo), manda el pedido.
- El mismo contenido real en todas. Cambia solo lo que se está decidiendo.
- Cada `rotulo` es **corto (hasta 70 letras)** y dice qué la distingue de las otras, en lo que se ve
  («Flechas abajo a la izquierda, puntos a la derecha»), sin nombres internos ni de librerías.
- `cambios`: **3 renglones útiles (hasta 90 letras cada uno)** con lo que trae esta opción que las otras no, o hasta 6
  si de verdad hay 6. Nunca uno para completar un número: si hay 2, van 2. Cada renglón se puede elegir suelto (el
  usuario junta partes de varias), así que cada uno tiene que tener sentido solo. Lo que es igual en todas no va. Si se
  aparta de algo ya decidido en el proyecto, un renglón lo dice. **Cada renglón lleva su `marca`** (abajo, en
  `lamina.json`): sin ella `abrir` no muestra la lámina.
- `fundamentos`: **al menos uno por opción**, un principio de diseño probado que la sostenga, leído de verdad y con su
  link: leyes de UX (https://lawsofux.com: proximidad, Hick, Fitts, Jakob, región común, semejanza…), heurísticas de
  Nielsen y artículos de NN/g (https://www.nngroup.com), WCAG, Material, Apple HIG, Baymard.
  `{ "nombre": "Ley de proximidad", "texto": "qué dice aplicado a esta opción, en una línea", "url": "https://…" }`.
  Que el link exista lo comprueba `abrir`; que diga lo que citás, leyéndolo (los de [fuentes.md](../fuentes.md) ya
  están leídos).
- **Ninguna opción inventada, y cada parte dice de dónde sale.** La `fuente` junta los orígenes, cada parte con el
  suyo: `usuario: <lo que trajo>`, `proyecto: <pieza, color o componente que el producto ya tiene>` y el link de cada
  diseño real capturado (`"tipo": "producto"` o `"diseñador"`) del que se copió algo. Una opción armada solo con la idea del usuario y
  piezas del proyecto es válida sin ninguna referencia externa; lo que se agrega desde afuera, no. «propia» ya no va y
  `abrir` la frena. Una referencia se cita solo si su captura muestra **lo que distingue a esa opción**, no un
  detalle suelto (un color, un punto, un tamaño): un detalle así no necesita referencia, va como `proyecto:` o
  `usuario:`. Si el resto del diseño es tuyo, no lo atribuyas a la referencia. Una opción puede juntar piezas de dos
  diseños reales y cita los dos. Si no hay diseño real para algo que viene de afuera, se saca.
  Ejemplo: `"fuente": "usuario: barras de los estados negras; proyecto: el cuadradito de color del ícono, como ya está"`.
- **Íconos, solo donde hacen leer o encontrar más rápido.** Casi ningún ícono se entiende solo: van los que todos
  reconocen (buscar, casa, menú, carrito) o un ícono **al lado** de su rótulo visible, nunca en lugar del rótulo; si
  pensar el ícono lleva más de 5 segundos, va texto ([NN/g](https://www.nngroup.com/articles/icon-usability/)). Para
  agrupar sirven si cada grupo tiene el suyo y se repite igual en todo lo que es de ese grupo
  ([ley de semejanza](https://lawsofux.com/law-of-similarity/)). Todos del mismo juego, tamaño y trazo, con el peso
  de la letra de al lado ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/icons)); cuántos y
  de qué juego, según la línea «Íconos» de la ficha de la estética ([catálogo](../estilos/README.md#íconos)). Nunca
  emojis ni íconos de adorno (repetir el título con un dibujo no ayuda). Un botón que es solo un ícono lleva
  `aria-label` con lo que hace (`foto` lo controla).
- **Una sola** lleva `"recomendada": true`: la que Claude elegiría. Su razón tiene que estar en sus `cambios` y sus
  `fundamentos`.
- La `pregunta` es corta (hasta 220 letras): qué se decide y qué mirar. El detalle de cada opción va en ella.
- **Fotos:** las del proyecto si tiene; si no, `fotos <nombre> "<qué se ve, en inglés>"` baja fotos libres con su
  autor y licencia (`fotos/creditos.json`) y las junta en `fotos/hoja.png`: mirá esa, no las fotos de a una. Las
  mismas fotos en todas las opciones.
- **La base de lámina: no se reescribe, se completa.** `nueva` ya dejó en la carpeta de la lámina un `armar.mjs` con
  el esqueleto, una `estilo.css` que empieza con el CSS genérico de la skill y el de la base del proyecto, y en la
  base del proyecto (`laminas.config.json` → `base`, por defecto `<carpeta>/_base`) el armador `lamina.mjs`. Vos escribís
  **solo lo de esta lámina**:
  1. En `armar.mjs`: `DATOS` (el contenido real, igual en todas), `OPCIONES` (un objeto por id con lo que distingue a
     cada una) y `cuerpo(id, o)` (el HTML de una opción). `node armar.mjs` escribe `A1.html…`; cada `A1.html` es **solo
     el cuerpo** (`sistema.css` y `estilo.css` ya están cargados). Falla si las opciones no coinciden con `lamina.json`.
  2. En `estilo.css`, debajo de la línea «Lo propio de esta lámina»: solo lo que ninguna otra lámina necesita.
  3. Lo que ya está en la base **no se vuelve a escribir**: de `lamina.mjs`, `esc`, `ico(nombre)` (SVG desde
     `<base>/iconos.json`), `copiar("fotos/x.jpg", "menus.js")` (trae al lado de la lámina archivos de la base),
     `plata`, `pct`, `datos(archivo.json)`, `escribir`, `armar`; de la base del proyecto, lo que haya (su `estilo.css`
     ya viene copiado, y sus fotos, íconos y scripts compartidos). Si una pieza se repite en dos láminas, va a la
     base del proyecto, no se copia.
  4. Si falta un ícono, se agrega a `<base>/iconos.json` copiado del set del proyecto (nunca dibujado).
- Escribí `lamina.json` entero de una vez (lo que arma `nueva` es solo un molde). No busques fotos, letras ni
  Playwright a mano: los comandos ya lo hacen.

## Bocetos: después de dos rechazos seguidos

Si la misma decisión se rechazó **dos veces seguidas** («Ninguna me sirve», «Nada me gustó», «No me gusta» o dicho en
el chat), no se arma otra lámina completa: van **3 bocetos de rumbos distintos en una sola lámina** (hasta 6 si hay 6 rumbos buenos), para elegir el
rumbo, y recién después la completa.

- **Un boceto lleva:** la estructura (qué va, dónde, qué manda), los textos y datos principales reales y los colores y
  letras del proyecto. Cada uno es un **rumbo** distinto (otra disposición u otra forma de resolverlo), nunca otra
  terminación del mismo.
- **No lleva:** fotos (un bloque donde va la imagen), íconos, sombras ni detalle fino, estados, hover, `demo()` ni más
  texto que el que hace falta para entender el rumbo. Si lo que se decide es un movimiento, el rumbo se cuenta en el
  `rotulo` y se muestra andando recién en la completa.
- **Cómo se arma:** una lámina común (`nueva <nombre> <letra> <3 a 6>`, sin `--animada`), con el armazón de la anterior
  si sirve; en `lamina.json`, `cambios` de 1 o 2 renglones con su `marca`, un `fundamentos` y la `fuente` de siempre (`proyecto:`,
  `usuario:` o, si el rumbo no está en el producto, su referencia). Lo descartado no vuelve. Tope del armador: 8 pasos. Antes de abrir, el revisor mira solo si los rumbos son distintos y no
  inventados (deja las secciones que pide `revisar.md`, un renglón cada una).
- **Después:** la opción elegida es el rumbo, no el diseño terminado: se arma la lámina completa con variantes de ese
  rumbo. No se pasa al código ni a Figma desde un boceto.

## Si lo que se decide se mueve (arrastrar, abrir y cerrar, transición, hover, teclado)

**Hovers y estados (hover, foco, activo, seleccionado, abierto, cargando): se prenden y se apagan en el lugar, todas
las opciones a la vez, sin cursor dibujado.** La demo usa `prender(destino)`, `pausa`, `apagar()` (o pone y saca una
clase), así en la vista de comparar se ven juntos los estados de todas. El cursor dibujado queda **solo para
arrastrar**, donde lo que se decide es cómo sigue a la mano.
`demo: async ({ prender, apagar, pausa }) => { prender(".boton"); await pausa(1400); apagar(); await pausa(900); }`

Una opción que se mueve **no se muestra quieta**: cada una anda sola, en bucle, y se puede probar a mano. Y no con el
comportamiento nativo del navegador si no es lo que se propone (el arrastre HTML5 muestra «una foto pegada al mouse»:
usá pointer events y dibujá vos lo que sigue al mouse).

1. `nueva <nombre> <letra> <cantidad> --animada` (el flag va al final) deja `armar.mjs` con el esqueleto de la demo,
   `demo.js` (el reproductor) en la base del proyecto y `"animada": true` en `lamina.json`; `abrir` no abre (código 7) si
   una opción de una lámina animada no llama a `demo()`.
2. En `OPCIONES`, cada opción trae su `demo: async ({ … }) => { … }`, y `cuerpo()` la pone con `${L.demo(o.demo, { reiniciar: o.reiniciar })}`.
   La función **se copia a la página como texto**: no puede usar variables de `armar.mjs`; los selectores y los
   números van escritos adentro. Una demo por opción.
3. Lo que recibe la demo: `prender(destino)` / `apagar()` (el hover, sin cursor) y, para arrastrar, `cursor(destino)` (lo pone ahí), `ir(destino, ms = 700)` (lo lleva con curva suave mandando
   `pointermove` en cada cuadro), `apretar()` / `soltar()` (pointerdown, mousedown, pointerup, mouseup y el clic),
   `clic(destino, ms)`, `tecla("Enter" | "Escape" | "Tab" | "ArrowDown" | " ", { shift })` (Tab mueve el foco, Enter activa
   el botón con foco), `escribir("texto")` (en el campo con foco), `pausa(ms)`, `posicion()`. `destino` es un selector, un
   elemento, `{ x, y }` de pantalla o `{ en: ".tarjeta", x: .5, y: .2, dx: 0, dy: 10 }` (fracción del elemento más píxeles de la
   opción; se recalcula en cada cuadro, así sigue a lo que se corre). Ejemplo, arrastrar a otra columna:
   `async ({ cursor, ir, apretar, soltar, pausa }) => { cursor(".tarjeta"); await ir(".tarjeta", 500); await apretar(); await ir({ en: ".columna-2", y: .8 }, 900); await pausa(250); await soltar(); await pausa(900); }`.
4. **Los eventos son de verdad** (PointerEvent y MouseEvent con `clientX` y `clientY`, al elemento que está bajo el
   punto, con burbujeo): el código de la opción es el mismo que recibe la mano del usuario, así que lo que la demo
   muestra es lo que anda. Las coordenadas son de pantalla, y por eso valen aunque la opción se muestre achicada
   (`transform` o `zoom`): para medir, `getBoundingClientRect`, nunca `offsetLeft`. `setPointerCapture` anda. No andan el
   arrastre HTML5 (`draggable`, `dragstart`: no se puede disparar, y es justo lo que no se propone) ni `:hover` de CSS:
   el elemento bajo el cursor lleva `data-demo-hover`, y el CSS suma `.boton:hover, .boton[data-demo-hover]`.
5. Cómo se porta: arranca ~1,5 s después de cargar (`{ espera: 1500 }`; antes queda el cuadro quieto, que es lo que
   captura `foto`), repite con `{ entre: 900 }` de pausa y se frena **para siempre** en el primer pointerdown, toque o
   tecla del usuario, cortando lo que estaba pasando (si tenía algo apretado, manda `pointercancel`). Si la demo cambia
   el estado de la opción (mueve una tarjeta, abre un panel), pasá `reiniciar: () => { … }`: se llama al terminar cada
   vuelta y deja la opción como al principio. Al frenarla quien mira, la opción queda como está, para no sacarle lo que
   toca (solo un arrastre a medio hacer vuelve). Con `prefers-reduced-motion` no arranca sola: aparece un
   botón «Ver» (o «Play») que la corre una vez. En `<html data-demo>` queda cómo está: `quieta`, `esperando`,
   `corriendo`, `parada`, `manual` o `error` (con el motivo en `data-demo-error`; un selector que no existe corta la demo
   en vez de repetir el error). Con `?quieto=1` no arranca (lo usa `foto` al comparar).
6. **Mostrar el movimiento que se decide, no el cursor**: la curva, la duración, cómo se corren los demás elementos
   (FLIP), a dónde cae. Si dos opciones se diferencian solo en cómo se mueve (resorte o lineal, 150 ms o 400 ms), la demo
   de cada una hace **lo mismo** y cambia solo eso. Si la opción sale de una referencia grabada, duración, demora, curva
   y orden salen de su `referencias/<nombre>-animaciones.json` (`pasos/investigar.md`), no a ojo. Sin referencia:
   duraciones de interfaz de 100 a 300 ms para algo chico, hasta 500 para algo grande ([NN/g](https://www.nngroup.com/articles/animation-duration/)); `transform` y `opacity`, no `left` ni `height`.

## `lamina.json`

```json
{
  "titulo": "F · Moverse entre las notas de un grupo",
  "pregunta": "Qué se decide, con qué contenido y qué probar. Termina en la pregunta.",
  "ancho": 840,
  "columnas": 2,
  "referencias": [
    { "nombre": "apple-store", "tipo": "producto", "url": "https://www.apple.com/store", "buscar": "next|siguiente", "muestra": "Una flecha a cada lado, encima de la foto", "toma": "Las flechas a los costados, sobre la foto", "zona": [40, 380, 1360, 300] },
    { "nombre": "dribbble-notas", "tipo": "diseñador", "autor": "Nombre del diseñador o estudio", "url": "https://dribbble.com/shots/…", "selector": "main img", "cuantas": 1 },
    { "nombre": "linear-arrastre", "tipo": "producto", "url": "https://linear.app/", "selector": ".board", "grabar": [{ "arrastrar": { "de": ".card", "a": ".column:nth-child(2)" } }] },
    { "nombre": "stripe-hover", "tipo": "producto", "url": "https://example.com/animacion", "video": "https://example.com/animacion.mp4" },
    { "nombre": "splide", "tipo": "sistema", "url": "https://splidejs.com/", "selector": ".splide", "cuantas": 2 },
    { "nombre": "atlassian-peligro", "tipo": "sistema", "url": "https://atlassian.design/components/modal-dialog/examples", "clic": { "boton": "Open modal", "despues": "^Danger$" }, "capturar": "[role=dialog], [role=alertdialog]" }
  ],
  "opciones": [
    { "id": "F1", "rotulo": "Flechas grandes a los costados", "fuente": "usuario: la página que trajo, https://www.apple.com/store; proyecto: los puntos de abajo que ya tiene la galería",
      "cambios": [{ "texto": "Una flecha a cada lado, encima de las notas", "marca": ".flecha", "de": "apple-store" }, { "texto": "Sin puntos abajo", "marca": ".galeria-pie" }],
      "fundamentos": [{ "nombre": "Ley de Fitts", "texto": "Un blanco grande y cerca se toca más rápido.", "url": "https://lawsofux.com/fittss-law/" }] },
    { "id": "F2", "rotulo": "…", "fuente": "https://www.w3.org/WAI/ARIA/apg/… y https://… (estándar publicado + un sitio que lo usa)", "estandar": true, "recomendada": true,
      "cambios": [{ "texto": "…", "marca": ".clase" }], "fundamentos": [{ "nombre": "Ley de Jakob", "texto": "…", "url": "https://lawsofux.com/jakobs-law/" }] },
    { "id": "F3", "rotulo": "…", "fuente": "la pieza de https://dribbble.com/shots/… llevada al celular, con el arrastre de https://linear.app/", "ancho": 390, "cambios": [{ "texto": "…", "marca": ".clase" }], "fundamentos": [{ "nombre": "…", "texto": "…", "url": "https://…" }] }
  ]
}
```

- `referencias`: cada una con `"muestra"` (qué se ve en su captura, ≤ 140 letras; en el ejemplo está en la primera, va en
  todas) o `"sinCaptura"` (el motivo), y `"toma"` (qué se copió de ahí, ≤ 60 letras: «La flecha a cada lado de la foto»),
  `"zona"` (`[x, y, ancho, alto]` en píxeles de la captura: la parte que muestra lo que dice `toma`; detalle en `investigar.md`),
  y `"piezas"` (lista de 2 a 4 palabras para encontrarla en el banco: `["galería", "flechas"]`).
  Detalle en `investigar.md`.
- `cambios`: cada renglón es un objeto `{ "texto": "Sin puntos abajo", "marca": ".galeria-pie" }`. `marca` es
  obligatoria: un selector CSS de la parte de la muestra a la que se refiere el renglón. Al pasar el mouse por él (o con
  foco, clic o toque, que lo deja fijo hasta elegir otro o tocarlo de nuevo) la página oscurece el resto, rodea todo lo
  que coincide y baja hasta ahí; sirve en una opción y en comparar. **`abrir` no muestra la lámina (código 4)** si un
  renglón no la tiene o su selector no encuentra nada a la vista en la muestra quieta de esa opción, y `foto` lo avisa.
  Señalá lo más chico que se entienda (nunca `body` ni la pantalla entera). Lo que se quitó se señala donde estaba; lo
  que no se puede ver (una duración, una curva) señala el elemento que se mueve; un estado que solo aparece en la demo,
  el elemento que lo dispara. En `eleccion.json`, `cambio` sigue siendo el texto; el largo máximo (90) cuenta el `texto`.
- `de`, en un renglón de `cambios`: el `nombre` de la referencia de la que sale (o una lista; si dos
  opciones toman cosas distintas de la misma, `{ "nombre": "…", "toma": "…", "zona": […] }` con lo que toma esta). Va solo si lo rodeado por su
  `marca` hace lo que se ve en esa captura. **El primer renglón es el que distingue a la opción**, y en una opción de afuera
  tiene que salir de un diseño real. `abrir` no muestra la lámina (código 4) si una opción cita un link y ningún renglón
  sale de ahí, si una referencia la citan todas las opciones (lo que comparten no distingue a ninguna) o si no alcanzan
  los diseños reales que muestran lo que distingue. Si ninguna referencia muestra la idea, se busca otra o la opción dice
  que sale del proyecto: **nunca una cita para llegar al mínimo**.
- `ancho`: el ancho real de la muestra en píxeles (una opción puede tener el suyo, por ejemplo un celular a 390).
  De a una, la vista ajustada (por defecto) la muestra entera y centrada si achicarla hasta un 40 % alcanza; si no,
  llena el ancho y se baja. Una opción de hasta 600 de ancho (celular, video vertical) se ve siempre entera. El botón
  de vistas de la barra (o V) pasa a ancho completo o entera.
  `"ajuste": "alto"` (en la lámina o en una opción) fuerza verla entera en cualquier ancho.
- `columnas`: cuántas opciones por fila en la captura de comparar (`foto` sin `--opcion`).
- `"confirmacion": true`: una lámina con una sola opción para confirmar lo que el usuario ya eligió. No se controla.
- `"directo": true`: la propuesta del modo directo (`nueva … 1 --directo`): una sola opción, sin `recomendada`, que se
  controla como las demás; sus `cambios` son las partes de la propuesta y de qué diseño sale cada una
  (`pasos/directo.md`).

El repo trae un ejemplo completo en `ejemplo/` (las formas de presentar los planes de una página de precios). Para
verlo: `cd ejemplo`, `node ../skills/design-selector/scripts/laminas.mjs investigar precios` y
`node ../skills/design-selector/scripts/laminas.mjs abrir precios`.
