---
name: design-selector
description: 'Arma las opciones de una decisión de diseño (un componente, un patrón, una pantalla, un texto) como láminas en HTML que el usuario mira en su navegador; elige una opción entera o marca cambios sueltos de varias, con lo que le cambiaría a cada uno. Claude lee la elección y solo lo elegido pasa a Figma o al código. Obliga a investigar antes de dibujar (cada opción con su fuente leída, sus fundamentos de diseño con link y el estándar sacado de contar referencias capturadas con Playwright). En un proyecto sin sistema de diseño, primero arma la estética: 1 o 2 preguntas y una lámina con 4 a 6 estilos de su catálogo (cada uno medido en sitios reales) aplicados a la primera pantalla; la elegida pasa a todas las láminas. Usar cuando hay que decidir entre variantes de diseño y la decisión es del usuario ("mostrame opciones", "dame alternativas", "¿cómo podría ser…?", "comparemos", "armá variantes"), antes de dibujar opciones en Figma, cuando el usuario pide elegir algo visual y cuando pide que algo se vea más lindo o con otro estilo ("¿cómo se tendría que ver?", "cambiale el estilo"). También en inglés: "show me options", "give me alternatives", "what could this look like", "let me pick", "compare designs", "design variants", "pick a style", "make it look better".'
---

# design-selector: láminas de opciones en HTML

Una **lámina** es una página local con las opciones de **una** decisión de diseño, lado a lado o de a una a tamaño
real. El usuario elige una opción entera, marca cambios sueltos de varias (cada uno con lo que le cambiaría) o toca
«Ninguna me sirve» o «Iterar» (otra vuelta partiendo de lo que marcó), y la elección queda en un archivo que Claude lee. A Figma o al código pasa solo la elegida.

## Comandos

`S` = `<carpeta de esta skill>/scripts/laminas.mjs` (la carpeta es la que Claude Code muestra como «Base directory»
al cargar la skill). Siempre se corre **desde la raíz del proyecto del usuario**, porque las láminas viven ahí.

```
node S nueva <nombre> <letra> <cantidad> [--ancho 960] [--idioma en]   # carpeta laminas/<nombre>/ con lamina.json, A1.html… y estilo.css
node S investigar <nombre> [ref…]                       # captura las "referencias" de lamina.json → referencias/hoja.png
node S fotos <nombre> "<búsqueda>" [--cantidad 4] [--forma horizontal|vertical]   # fotos libres de Wikimedia → fotos/
node S foto <nombre> [--opcion A1] [--ancho 1920]        # captura de la lámina (o de una opción) para revisarla
node S abrir <nombre>                                    # revisa, levanta el servidor y la abre en el navegador; imprime el link
node S preparar                                          # instala Playwright y Chromium, una sola vez por máquina
node S esperar <nombre> --tope 900                       # termina cuando elige, o al toque si ya eligió y no se leyó (2: tope)
node S leer <nombre>                                     # la elección guardada
node S estetica <nombre> [opcion]                        # la estética elegida pasa a todas las láminas (ver «Estética»)
node S parar                                             # apaga el servidor (después de cambiar laminas.config.json)
```

- **Rápido:** cada paso relee todo el chat, así que cada paso de más se nota en tiempo y en gasto. Todo lo que hacen y
  aceptan los comandos está en este archivo: no leas los scripts. No busques fotos, letras ni Playwright a mano, ni
  compruebes links o el servidor con curl: los comandos ya lo hacen. Escribí `lamina.json` entero de una vez (lo que
  arma `nueva` es solo un molde).
- Requisitos: Node 18 o más nuevo. `investigar`, `foto` y `abrir` usan Playwright; si falta, lo dicen: pedile permiso
  al usuario y corré `preparar` (lo instala en `~/.design-selector` para todos los proyectos y no toca nada más).
- Cada proyecto tiene su servidor en `127.0.0.1` desde el puerto 4747; si está ocupado usa el siguiente. La lista de
  láminas está en la raíz del servidor (`abrir` sin nombre).
- Si Claude cambia un archivo de la lámina, la página se recarga sola, sin perder lo que el usuario escribió o marcó.
- **Idioma:** la página (botones, pastillas, panel) va en castellano o en inglés según `"idioma"` de `lamina.json` (o
  de `laminas.config.json`): lo que empieza con `es` va en castellano y el resto, en inglés. Poné el idioma en que
  escribe el usuario (`nueva … --idioma en`) y escribí la pregunta, los rótulos y los cambios en ese mismo idioma.

## Configuración del proyecto (opcional): `laminas.config.json` en la raíz

```json
{ "carpeta": "laminas", "tokens": "src/styles/tokens.css", "letras": "src/fonts", "fondo": "#ffffff", "idioma": "es-AR", "puerto": 4747, "anchoPorDefecto": 960 }
```

- `tokens`: uno o varios archivos, que cada opción recibe en `sistema.css`. Puede ser un **`.css`** del proyecto (sus
  variables y clases; se incluye tal cual, y sus `url()` relativas siguen andando) o un **`.txt` de Figma**: se pega
  `scripts/leer-figma.js` en `use_figma` (solo lectura) sobre el archivo del sistema de diseño y se guarda lo que
  devuelve. De ahí salen las variables con su nombre de código y una clase por estilo de texto
  (`Texto/Meta fuerte` → `.texto-meta-fuerte`).
- `letras`: la carpeta con los woff2 del proyecto, para que la letra se vea real también en la captura.
- Sin `tokens`, las láminas no tienen de dónde sacar cómo se ven: si el proyecto tiene valores reales (colores,
  medidas, letra) en otro lado, copialos al `estilo.css`; si no tiene ninguno, antes de la primera lámina va la de
  estética. Nunca uses colores inventados.

## Estética

Sin una estética elegida, las láminas heredan la de cualquiera (la de la página que se copió, la de Claude) y no se
ven lindas, aunque la estructura esté bien. Por eso, la primera decisión de un proyecto sin sistema de diseño es cómo
se tiene que ver.

- **Cuándo:** el proyecto no tiene `tokens` ni un sistema de diseño en código o en Figma (`nueva` lo avisa), o el
  usuario quiere cambiar cómo se ve. Si ya tiene sistema de diseño, no va.
- **Preguntas (1 o 2, con AskUserQuestion):** qué es y para quién, solo si no sale del proyecto; y **cómo se tiene que
  sentir**, con 3 o 4 opciones sacadas de la tabla de [estilos/README.md](estilos/README.md) para ese rubro, en
  palabras del usuario («de toda la vida», «moderno y prolijo»), no nombres de estilos. Nada más.
- **La lámina de estética:** 4 a 6 estilos del [catálogo](estilos/README.md) que sirvan para ese rubro y esa
  sensación (nunca uno de su columna «No va para»), aplicados a **la primera pantalla real del proyecto**: su
  contenido, sus datos y sus fotos, iguales en todas; cambia solo la estética. Cada opción lleva:
  - `<id>.tokens.css`: la plantilla del estilo copiada y **adaptada al proyecto** (el acento con el color de la marca si
    tiene uno). Sus variables son las de `estilos/README.md`; el `estilo.css` de la lámina empieza con
    `estilos/base.css`, que las usa.
  - `<id>.html` con la composición de su ficha (dónde va la foto, cómo se arma el título): el mismo contenido puede
    acomodarse distinto, porque la composición es parte de la estética.
  - `fuente`: la ficha y los sitios que nombra; `referencias` de `lamina.json`, esos mismos sitios (con `investigar`).
    `fundamentos`: el efecto estética-usabilidad (https://lawsofux.com/aesthetic-usability-effect/) y la fuente de la
    ficha.
  - Rótulo: cómo se siente y qué se ve («De toda la vida: crema, bordó y letra de cartel»).
- **Al elegir:** `node S estetica <nombre>` copia los tokens de la elegida (y sus letras) a `<carpeta>/_estetica/`, los
  pone en `tokens` de `laminas.config.json` en lugar de la estética anterior y apaga el servidor. Desde ahí, **todas
  las láminas** reciben esas variables en `sistema.css`: sus `estilo.css` se escriben con ellas (`var(--accent)`,
  `var(--font-display)`), nunca con colores sueltos. Si eligió partes de varias, armá `mezcla.tokens.css` en la lámina
  con lo elegido y corré `estetica <nombre> mezcla`.
- **Cambiarla:** otra lámina de estética (reemplaza a la anterior) o editar `_estetica/tokens.css`.

## Camino de una decisión

1. **¿Hace falta una lámina?** Si una regla del proyecto, una guía de diseño o algo ya decidido resuelve la duda,
   no se pregunta. **Una lámina = una pregunta**: si hay tres dudas, son tres láminas (tres carpetas).
2. **Investigar antes de dibujar.** Nunca se inventan opciones sin mirar cómo se resuelve hoy:
   - Leer (WebFetch o WebSearch) las **librerías más usadas** del componente (3 o más), las guías que apliquen
     (WAI-ARIA APG, Material, Apple HIG) y **sitios reales conocidos** que lo usen (2 o más). Para saber por dónde
     empezar según lo que se decide (componentes, dashboards, formularios, landing pages, pantallas de app), y qué
     sitios bloquean a Playwright, leé [fuentes.md](fuentes.md).
   - Anotarlas en `"referencias"` de `lamina.json` y correr `investigar`. Mirar `referencias/hoja.png` (una sola
     imagen con todas las capturas). Con `"selector"` se captura el componente; con `"buscar"`, una expresión regular
     que lleva a la vista el primer botón o link que coincide (si agarra otra cosa, afinala). Si no encuentra nada,
     la salida lista los botones y las clases que sí hay: corregí con eso y volvé a correr solo esa
     (`investigar <nombre> <ref>`).
   - **La captura tiene que mostrar el patrón que se está decidiendo**: la pantalla o el componente, no el texto de
     un artículo ni un cartel de cookies. `investigar` acepta las cookies y saca los carteles (país, descuentos, chat)
     antes de capturar; si justo se estudia un cartel, `"carteles": false` en esa referencia. En notas de ayuda y artículos, capturá la imagen de la interfaz con
     `"selector": "img[alt^='…']"`. Si ninguna imagen de la página lo muestra, esa página no es referencia de nada.
   - Si una página no se puede leer (bloqueo, login, 403, captura vacía), **decírselo al usuario** con el motivo y
     proponer otra fuente. No seguir como si nada.
3. **«Estándar» solo si lo hay de verdad.** Casi nunca existe un estándar de la industria: lo normal es que haya
   opciones que usan sitios conocidos, y eso es «Con referencias». `"estandar": true` va únicamente cuando un estándar
   publicado o una guía de plataforma lo fija (WAI-ARIA APG, Material, Apple HIG, WCAG) y su `fuente` lo nombra con
   el link, más al menos otro sitio que lo use. Si no, ninguna opción lo lleva. Que varias páginas coincidan no lo
   convierte en estándar. Lo que trajo el usuario va como **su propia opción** (`fuente: "usuario: …"`).
4. **Las opciones** (apuntar a 6, mínimo 2):
   - **Todas tienen que servir.** Cada una es una forma real de resolver la decisión, que podría ganar. Si para llegar a
     6 hay que inventar algo inútil o distinto solo por ser distinto, van menos: nunca relleno.
   - El mismo contenido real en todas. Cambia solo lo que se está decidiendo.
   - Cada `rotulo` es **corto (hasta 70 letras)** y dice qué la distingue de las otras, en lo que se ve
     («Flechas abajo a la izquierda, puntos a la derecha»), sin nombres internos ni de librerías.
   - `cambios`: **de 2 a 6 renglones (hasta 90 letras cada uno)** con lo que trae esta opción que las otras no. Cada
     renglón se puede elegir suelto (el usuario junta partes de varias), así que cada uno tiene que tener sentido solo.
     Lo que es igual en todas no va. Si se aparta de algo ya decidido en el proyecto, un renglón lo dice.
   - `fundamentos`: **al menos uno por opción**, un principio de diseño probado que la sostenga, leído de verdad y
     con su link: leyes de UX (https://lawsofux.com: proximidad, Hick, Fitts, Jakob, región común, semejanza…),
     heurísticas de Nielsen y artículos de NN/g (https://www.nngroup.com), WCAG, Material, Apple HIG, Baymard.
     `{ "nombre": "Ley de proximidad", "texto": "qué dice aplicado a esta opción, en una línea", "url": "https://…" }`.
     Que el link exista lo comprueba `abrir`; que diga lo que citás, leyéndolo (los de [fuentes.md](fuentes.md) ya
     están leídos).
   - **Como mucho dos** opciones que no salen de copiar, con `fuente: "propia: <la razón del proyecto>"` (la página
     las muestra como «Sin referencias»; las que tienen links, como «Con referencias»). Solo si tienen una razón del
     proyecto que las haga útiles; si no, no van. Si está instalada la skill `antialgorithm`, usala para estas: que
     salgan de una idea y no de la primera respuesta promedio. Si no está, partí de lo que el proyecto tiene de
     distinto (su público, su contenido, una regla ya decidida), nunca de «algo distinto» a secas.
   - **Íconos, solo donde hacen leer o encontrar más rápido.** Casi ningún ícono se entiende solo: van los que todos
     reconocen (buscar, casa, menú, carrito) o un ícono **al lado** de su rótulo visible, nunca en lugar del rótulo; si
     pensar el ícono lleva más de 5 segundos, va texto ([NN/g](https://www.nngroup.com/articles/icon-usability/)). Para
     agrupar sirven si cada grupo tiene el suyo y se repite igual en todo lo que es de ese grupo
     ([ley de semejanza](https://lawsofux.com/law-of-similarity/)). Todos del mismo juego, tamaño y
     trazo, con el peso de la letra de al lado ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/icons));
     cuántos y de qué juego, según la línea «Íconos» de la ficha de la estética ([catálogo](estilos/README.md#íconos)).
     Nunca emojis ni íconos de adorno (repetir el título con un dibujo no ayuda). Un botón que es solo un ícono
     lleva `aria-label` con lo que hace (`foto` lo controla).
   - **Al menos la mitad** de las opciones con links leídos en su `fuente`. Si no llegás, faltó investigar.
   - **Una sola** lleva `"recomendada": true`: la que Claude elegiría. Su razón tiene
     que estar en sus `cambios` y sus `fundamentos`.
   - La `pregunta` es corta (hasta 220 letras): qué se decide y qué mirar. El detalle de cada opción va en ella.
   - **Fotos:** las del proyecto si tiene; si no, `fotos <nombre> "<qué se ve, en inglés>"` baja fotos libres con su
     autor y licencia (`fotos/creditos.json`) y las junta en `fotos/hoja.png`: mirá esa, no las fotos de a una. Las
     mismas fotos en todas las opciones.
   - `nueva` arma la carpeta; cada `A1.html` lleva **solo el cuerpo** (`sistema.css` y `estilo.css` ya están cargados;
     imágenes y scripts, al lado, con rutas relativas). Si las opciones comparten mucho, un script que las genere
     (como `armar.mjs` del ejemplo) evita que se desparejen.
5. **Revisar antes de mostrar.** La skill trae su propia revisión; si el usuario ya tiene una de diseño, se usa
   también (ver el último punto).
   - **Una** `foto <nombre>`: saca la captura de todas las opciones y **revisa sola cada una** a su ancho real: lo que
     se sale del ancho, el texto cortado, el contraste del texto, las áreas de toque, los botones de solo ícono sin
     nombre, las imágenes y las letras que no cargan. Cada problema se arregla antes de mostrar. Un «aviso» (texto
     sobre una foto, botón de menos de 44 en celular, una negrita que el navegador inventa porque falta ese peso de la
     letra) se arregla salvo que haya una razón; si se deja, se le dice al usuario por qué.
   - `foto --opcion A1` (a tamaño real) solo para la opción que tiene un aviso o que en la captura de todas no se lee
     bien. No hace falta otra `foto` para confirmar los arreglos: `abrir` corre la misma revisión y no abre si queda un
     problema. Cada captura que se mira suma un paso entero al gasto de la lámina.
   - **Mirar la captura** una vez con esta lista (lo que la revisión ya midió lleva «auto»):
     1. Contraste: texto 4,5:1, grande 3:1 ([WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), auto); bordes de campos, íconos y gráficos 3:1 ([1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).
     2. Nada dicho solo con color: un estado o un error lleva también texto, ícono o forma ([1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)).
     3. Áreas de toque de 24 × 24 o más ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), auto); 44 × 44 en celular ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility), auto).
     4. Foco visible en lo que se toca con el teclado: no sacar el `outline` sin poner otro ([2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)).
     5. Nada se sale ni se corta al ancho de la opción ([1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), auto).
     6. Jerarquía: se entiende qué es lo primero que hay que mirar; una sola cosa manda por tamaño, peso o color ([NN/g](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)).
     7. Lo que va junto está junto, y lo que no, separado ([ley de proximidad](https://lawsofux.com/law-of-proximity/)).
     8. Nada de relleno: cada cosa en pantalla tiene un trabajo; si no, se saca (sombras, degradés, íconos o tarjetas de adorno) ([heurística 8](https://www.nngroup.com/articles/aesthetic-minimalist-design/)).
     9. Textos reales en las palabras del usuario, sin lorem ni jerga; cada botón dice lo que hace ([heurística 2](https://www.nngroup.com/articles/match-system-real-world/)).
     10. Entre opciones, solo cambia lo que se decide: el mismo contenido, las mismas fotos y la misma estética.
   - **La revisión del usuario, si tiene una:** mirar en la lista de skills si hay una de revisión de diseño (dice
     «revisión de diseño», «design review» o parecido). Si la hay, se corre sobre la lámina después de `foto`; si su
     lista ya incluye estos 10 puntos, se mira la captura con la suya y no dos veces. `foto` y `abrir` revisan igual.
     Otras skills de diseño sueltas (`impeccable`, `hallmark`, `emil-design-eng`…) suman una segunda mirada, pero no
     reemplazan esta lista. Nunca se le pide que instale nada.
6. **Mostrar y esperar.** `abrir <nombre>`. `abrir` **se niega (código 4)** si la lámina no está investigada: menos
   de 2 referencias con captura en `referencias/` (correr `investigar`), más de 2 opciones «propia», menos de la mitad
   con links, un link de `fuente` o `fundamentos` que no existe (404 o dominio que no resuelve), o si falta la
   recomendada, una fuente, el rótulo, los cambios o los fundamentos, o si el rótulo, un cambio o la pregunta son
   largos: completar y volver a abrir. Los links se comprueban solos (quedan en `referencias/enlaces.json` una
   semana); los que no se pudieron comprobar (403, bloqueo, sin respuesta) no frenan, pero `abrir` los lista y hay que
   avisarle al usuario. Después **revisa cada opción** como `foto` y **se niega (código 5)** si queda un problema:
   arreglarlo y volver a abrir (`--igual` solo si es a propósito, y se le dice al usuario). Si sale bien, la lámina
   ya responde: no hace falta comprobarla. Después, `esperar <nombre> --tope 900` en segundo plano (Bash con `run_in_background`). En el chat
   van el link y una línea de qué se decide. Cuando el usuario elige, el aviso llega solo: aplicar sus notas. Si eligió
   antes de que arranque `esperar`, sale al toque con esa elección; «sin elección nueva» al vencer el tope quiere decir
   que la última ya se leyó, no que nunca eligió.
7. **Solo lo elegido sigue**: a Figma (si el usuario trabaja ahí) o al código, con los componentes y estilos reales
   del proyecto. Si marcó cambios sueltos, se arma la mezcla: la base es la opción de la que marcó más, con los
   cambios de las otras encima, y cada nota se aplica a su cambio y los «cambios generales» (`general`) van sobre todo el resultado. Si la mezcla choca (dos cambios que no pueden ir
   juntos), se pregunta antes. La lámina queda como registro (`eleccion.json` y `historial.jsonl`).
   **Si `leer`/`esperar` dicen «ITERAR (no eligió)»** (`iterar: true`), el usuario no eligió: pidió otra vuelta. No se
   pasa nada a Figma ni al código: se arma la **lámina siguiente** (pasos 1 a 6, con otro nombre) partiendo de las
   opciones de `desde`, con sus cambios marcados y notas (`notas`, la `nota` de cada cambio y los `general`) como lo que
   hay que cambiar. Las nuevas opciones salen de esas, con variaciones sobre lo que pidió, y se investiga solo lo que falta.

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
    { "nombre": "apple-store", "url": "https://www.apple.com/store", "buscar": "next|siguiente" }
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
- La página muestra una opción por vez, entera y estirada al ancho que queda. A la derecha, siempre a la vista, un
  panel con la pregunta, el rótulo y las pastillas (Recomendada, Estándar, La tuya, Con referencias o Sin
  referencias), «Características» con una casilla por cambio, «Por qué funciona» (los fundamentos), «De dónde sale» con la
  captura de cada referencia, la lista de opciones y, fijos al pie, «Elegir C1» (o «Elegir lo marcado»), «Ninguna me
  sirve» y, cuando hay algo marcado, «Iterar sobre lo marcado». Cuando hay algo marcado, arriba de los botones aparece el campo «Cambios generales» (para lo que va para todas). Abajo, siempre, una barra para pasar de una a otra (‹ C1 de 4 ›) con un campo para escribir cambios a esa opción, el mismo botón de elegir, por si
  el panel queda lejos, y «Iterar sobre C1» (otra vuelta sobre esa opción, con lo escrito en el campo). Comparar pone todas juntas (si en una pantalla quedarían de menos de 360 px, van en menos columnas y se baja), cada una con sus cambios al lado para marcarlos ahí, y el panel lista
  lo marcado. El botón de arriba a la izquierda pone pantalla completa (esconde todo); Escape lo vuelve.
  Teclas: flechas o 1 a 9 cambian de opción, V cambia la vista, G compara, F pantalla completa. Enter en el campo de
  la barra elige esa opción con lo escrito.
- `columnas`: cuántas opciones por fila en la captura de comparar (`foto` sin `--opcion`).
- `"confirmacion": true`: una lámina con una sola opción para confirmar lo que el usuario ya eligió. No se controla.
- La elección queda en `eleccion.json`: `{ opcion, rotulo, cambios: [{ opcion, cambio, nota }], notas: { C1: "…" }, nota, general, hora }`.
  Opción entera: `opcion` es su id y `cambios` va vacío. Cambios sueltos: `opcion: null` y `cambios` con cada uno.
  Ninguna: `opcion: null` y `cambios` vacío. **Iterar**: `iterar: true`, `opcion: null` y `desde: ["C1", "C3"]` (las
  opciones de partida: las de los cambios marcados o, sin marcas, la que se veía); `cambios`, `notas` y `general` como
  en una elección, y `leer` lo imprime como «ITERAR (no eligió): quiere otra vuelta sobre C1 y C3 (con estos cambios
  marcados): …». `historial.jsonl` lo registra igual. `notas` es lo que escribió en la barra para cada opción. `general` (solo si lo escribió) son los «Cambios
  generales»: van para todas las opciones, no para una; al armar la mezcla se aplican sobre el resultado entero. `leer` lo
  imprime armado, con «cambios generales: …» arriba de todo. Al elegir, la página se cierra (o queda «Listo» si el navegador no deja cerrarla) y olvida lo
  marcado y escrito: una versión nueva de la lámina se abre de cero.

El repo trae un ejemplo completo en `ejemplo/` (las formas de presentar los planes de una página de precios). Para
verlo: `cd ejemplo`, `node ../skills/design-selector/scripts/laminas.mjs investigar precios` y
`node ../skills/design-selector/scripts/laminas.mjs abrir precios`.
