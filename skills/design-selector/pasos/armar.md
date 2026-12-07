# Paso 4: armar las opciones y `lamina.json`

**Leé:** este archivo, la `lamina.json` que dejó `nueva`, el `armar.mjs` que dejó `nueva` y la `estilo.css` de la lámina (el CSS de la base ya viene copiado: no lo releas).
**No cargues:** otras láminas del proyecto, el código del proyecto, `<base>/lamina.mjs` (el resumen de sus helpers está acá), `investigar.md` y los demás pasos.

## Las opciones (apuntar a 6, mínimo 2)

- **Todas tienen que servir.** Cada una es una forma real de resolver la decisión, que podría ganar. Si para llegar a
  6 hay que inventar algo inútil o distinto solo por ser distinto, van menos: nunca relleno.
- El mismo contenido real en todas. Cambia solo lo que se está decidiendo.
- Cada `rotulo` es **corto (hasta 70 letras)** y dice qué la distingue de las otras, en lo que se ve
  («Flechas abajo a la izquierda, puntos a la derecha»), sin nombres internos ni de librerías.
- `cambios`: **de 2 a 6 renglones (hasta 90 letras cada uno)** con lo que trae esta opción que las otras no. Cada
  renglón se puede elegir suelto (el usuario junta partes de varias), así que cada uno tiene que tener sentido solo.
  Lo que es igual en todas no va. Si se aparta de algo ya decidido en el proyecto, un renglón lo dice.
- `fundamentos`: **al menos uno por opción**, un principio de diseño probado que la sostenga, leído de verdad y con su
  link: leyes de UX (https://lawsofux.com: proximidad, Hick, Fitts, Jakob, región común, semejanza…), heurísticas de
  Nielsen y artículos de NN/g (https://www.nngroup.com), WCAG, Material, Apple HIG, Baymard.
  `{ "nombre": "Ley de proximidad", "texto": "qué dice aplicado a esta opción, en una línea", "url": "https://…" }`.
  Que el link exista lo comprueba `abrir`; que diga lo que citás, leyéndolo (los de [fuentes.md](../fuentes.md) ya
  están leídos).
- **Como mucho dos** opciones que no salen de copiar, con `fuente: "propia: <la razón del proyecto>"` (la página las
  muestra como «Sin referencias»; las que tienen links, como «Con referencias»). Solo si tienen una razón del proyecto
  que las haga útiles; si no, no van. Si está instalada la skill `antialgorithm`, usala para estas: que salgan de una
  idea y no de la primera respuesta promedio. Si no está, partí de lo que el proyecto tiene de distinto (su público,
  su contenido, una regla ya decidida), nunca de «algo distinto» a secas.
- **Íconos, solo donde hacen leer o encontrar más rápido.** Casi ningún ícono se entiende solo: van los que todos
  reconocen (buscar, casa, menú, carrito) o un ícono **al lado** de su rótulo visible, nunca en lugar del rótulo; si
  pensar el ícono lleva más de 5 segundos, va texto ([NN/g](https://www.nngroup.com/articles/icon-usability/)). Para
  agrupar sirven si cada grupo tiene el suyo y se repite igual en todo lo que es de ese grupo
  ([ley de semejanza](https://lawsofux.com/law-of-similarity/)). Todos del mismo juego, tamaño y trazo, con el peso
  de la letra de al lado ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/icons)); cuántos y
  de qué juego, según la línea «Íconos» de la ficha de la estética ([catálogo](../estilos/README.md#íconos)). Nunca
  emojis ni íconos de adorno (repetir el título con un dibujo no ayuda). Un botón que es solo un ícono lleva
  `aria-label` con lo que hace (`foto` lo controla).
- **Al menos la mitad** de las opciones con links leídos en su `fuente`. Si no llegás, faltó investigar.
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

## `lamina.json`

```json
{
  "titulo": "F · Moverse entre las notas de un grupo",
  "pregunta": "Qué se decide, con qué contenido y qué probar. Termina en la pregunta.",
  "ancho": 840,
  "columnas": 2,
  "referencias": [
    { "nombre": "swiper-flechas", "url": "https://swiperjs.com/demos/020-navigation/core.html", "ancho": 1100, "alto": 560 },
    { "nombre": "splide", "url": "https://splidejs.com/", "selector": ".splide", "cuantas": 2 },
    { "nombre": "apple-store", "url": "https://www.apple.com/store", "buscar": "next|siguiente" },
    { "nombre": "atlassian-peligro", "url": "https://atlassian.design/components/modal-dialog/examples", "clic": { "boton": "Open modal", "despues": "^Danger$" }, "capturar": "[role=dialog], [role=alertdialog]" }
  ],
  "opciones": [
    { "id": "F1", "rotulo": "Flechas grandes a los costados", "fuente": "usuario: la página que trajo, https://…",
      "cambios": ["Una flecha a cada lado, encima de las notas", "Sin puntos abajo"],
      "fundamentos": [{ "nombre": "Ley de Fitts", "texto": "Un blanco grande y cerca se toca más rápido.", "url": "https://lawsofux.com/fittss-law/" }] },
    { "id": "F2", "rotulo": "…", "fuente": "https://www.w3.org/WAI/ARIA/apg/… y https://… (estándar publicado + un sitio que lo usa)", "estandar": true, "recomendada": true,
      "cambios": ["…", "…"], "fundamentos": [{ "nombre": "Ley de Jakob", "texto": "…", "url": "https://lawsofux.com/jakobs-law/" }] },
    { "id": "F3", "rotulo": "…", "fuente": "propia: la razón del proyecto", "ancho": 390, "cambios": ["…", "…"], "fundamentos": [{ "nombre": "…", "texto": "…", "url": "https://…" }] }
  ]
}
```

- `cambios`: cada renglón es un texto (`"Sin puntos abajo"`) o un objeto `{ "texto": "Sin puntos abajo", "marca": ".dots" }`.
  `marca` es un selector CSS que se busca dentro del HTML de la opción: al pasar el mouse por el renglón (o tener el foco
  por teclado, apretarlo o escribir su nota) la página oscurece el resto de la muestra y rodea con un contorno con halo
  todo lo que coincide (y baja hasta el primero si no está a la vista); después de un clic o un toque queda ~2 s. Sirve
  en una opción y en comparar. Sin `marca` (o si el selector no encuentra nada) no se resalta nada y no hay error; con
  `prefers-reduced-motion` el halo no late. Usá selectores que existan en el HTML de la opción (clases propias del
  HTML de la muestra). En `eleccion.json`, `cambio` sigue siendo el texto; el largo máximo (90) cuenta el `texto`.
- `ancho`: el ancho real de la muestra en píxeles (una opción puede tener el suyo, por ejemplo un celular a 390).
  De a una, la vista ajustada (por defecto) la muestra entera y centrada si achicarla hasta un 40 % alcanza; si no,
  llena el ancho y se baja. Una opción de hasta 600 de ancho (celular, video vertical) se ve siempre entera. El botón
  de vistas de la barra (o V) pasa a ancho completo o entera.
  `"ajuste": "alto"` (en la lámina o en una opción) fuerza verla entera en cualquier ancho.
- `columnas`: cuántas opciones por fila en la captura de comparar (`foto` sin `--opcion`).
- `"confirmacion": true`: una lámina con una sola opción para confirmar lo que el usuario ya eligió. No se controla.

El repo trae un ejemplo completo en `ejemplo/` (las formas de presentar los planes de una página de precios). Para
verlo: `cd ejemplo`, `node ../skills/design-selector/scripts/laminas.mjs investigar precios` y
`node ../skills/design-selector/scripts/laminas.mjs abrir precios`.
