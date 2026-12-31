# Pasos 2 y 3: investigar antes de dibujar

**Leé:** este archivo y `fuentes.md` (por dónde empezar); en la cadena completa, también el inventario del agente Explore.
**No cargues:** láminas anteriores enteras (solo su `eleccion.json` si importa lo ya elegido), capturas de página entera ni los demás pasos. El chat principal no lee el código del proyecto.

Nunca se inventan opciones sin mirar cómo se resuelve hoy.

**Primero el banco:** `node S banco <palabras de la pieza>` dice qué referencias ya están capturadas (con su nombre,
fuente y lo que muestran), de este proyecto y de los demás; las que sirven se traen con `banco usar <lámina> <nombres>`.
Si no aparece, probá con un sinónimo antes de salir a la web. `investigar` también lo mira: la misma página pedida de la
misma forma sale del banco, sin capturar (`--de-nuevo` la captura igual).
Afuera se busca solo en los casos de `pasos/rapido.md` y **en 3 minutos como mucho**: si no sale, se cambia la opción.
Las capturas nuevas puede sacarlas un agente `haiku` (mecánico: sin elegir ni escribir `muestra`/`toma`);
mirarlas y escribirlas lo hace el armador. Cada referencia nueva lleva `"piezas"`: las 2 a 4 palabras con que otro la
buscaría (`["tabla", "filtros"]`). Al abrir la lámina, `abrir` la guarda sola en el banco.

## 2a. Lo que el proyecto ya tiene: lo mira un agente, no el chat principal

En el modo rápido lo mira el armador (las piezas que van en las opciones). En la cadena completa, para saber qué hay en el código del proyecto (pantallas, componentes, textos, estados reales, scripts de QA, láminas
anteriores, reglas de diseño) **no leas archivos desde el chat principal** (`sed`, `Read`, `grep` de a uno: en una
lámina real llegaron a ~55k tokens en 40 llamadas, y cada paso relee todo el chat). Lanzá **un solo** agente `Explore`
con `model: "sonnet"` y un pedido con este molde (completá lo que va entre `<>`):

> Inventario para armar una lámina de opciones sobre `<qué se decide>` en este proyecto. Buscá (solo lectura, sin
> editar ni correr nada): las pantallas y componentes donde aparece o aparecería `<lo que se decide>`; los archivos de
> estilos, tokens y reglas de diseño que lo afectan; los textos reales (rótulos, mensajes, datos de ejemplo) y los
> estados que tiene (vacío, cargando, error, lleno, deshabilitado); láminas anteriores sobre lo mismo y lo que se
> eligió; scripts de prueba o de capturas que ya lo muestran. Respondé **como mucho 2.000 tokens (~1.500 palabras)**:
> una lista con `archivo:línea` — qué muestra o hace — y los textos y estados reales entre comillas. Sin copiar
> archivos enteros ni explicar de más. Al final, qué NO encontraste.

- El chat principal trabaja con ese inventario. Solo abre un archivo puntual si el inventario no alcanza, **por rango**
  (`Read` con `offset` y `limit`, o `sed -n 40,80p`), nunca entero.
- Un solo agente por lámina; si el inventario queda corto, se lo continúa con `SendMessage` en vez de lanzar otro.
- Si el usuario ya trajo todo lo necesario (una captura, el texto, el archivo exacto), no hace falta el agente.

## 2b. Cómo lo resuelven afuera: diseños reales con nombre

**Lo que el producto no tiene sale de un diseño real**: la página o app de una marca conocida por su diseño (`"tipo": "producto"`) o
la pieza de un diseñador o estudio con nombre (`"tipo": "diseñador"`, con `"autor"`), capturada. Nunca de la
documentación de una librería o un sistema de diseño (`"sistema"`) ni de una guía (`"guia"`): esas sostienen el
comportamiento y los `fundamentos`, no la forma. **Nada inventado**: si para una opción no hay un diseño real del que
salga, esa opción no va (van menos opciones). Una opción puede juntar piezas de dos diseños reales, y cita los dos.
Con opciones de afuera, hasta 3 diseños reales distintos (uno por cada una, si son menos de 3). Dónde buscarlos (galerías de diseñadores, productos por rubro) y cuáles
bloquean: [fuentes.md](../fuentes.md).

- **Primero por pieza, después por rubro.** Partí lo que se decide en sus piezas (un reproductor en vertical, un aviso,
  un gráfico de actividad, una hoja de abajo) y buscá referencias **de cada pieza** en las apps que mejor la resuelven,
  sean del rubro que sean: un reproductor se mira en apps de video, música o podcasts; un gráfico de actividad, en apps
  de salud o de tiempo de pantalla. Recién después, cómo lo hacen las apps del mismo rubro (sirven, pero no alcanzan:
  una app de clima entera no enseña a diagramar su reproductor). Cada pieza tiene que tener al menos una referencia
  capturada que la muestre.
- **Si se diseña una app, las referencias son de apps** (o de la versión de celular de un sitio, a 390 de ancho), no
  de sitios de escritorio.
- Buscar **diseños reales**: productos conocidos que lo resuelven bien y piezas de diseñadores en galerías con
  curaduría (Dribbble, Behance, Mobbin, Godly, Siteinspire…; lo destacado o premiado antes que lo primero de una
  búsqueda). De la galería se entra a la pieza o al sitio y se captura eso. Aparte, para el comportamiento y la
  accesibilidad, las guías que apliquen (WAI-ARIA APG, Material, Apple HIG) y, si hace falta, cómo lo hace una
  librería. Por dónde empezar según lo que se decide y qué sitios bloquean a Playwright: [fuentes.md](../fuentes.md).
- Anotarlas en `"referencias"` de `lamina.json`, **cada una con su `"tipo"`** (`producto`, `diseñador` con su
  `"autor"`, `sistema` o `guia`), y correr `investigar`. Mirar `referencias/hoja.png` (una sola
  imagen con todas las capturas, cada una recortada a lo de arriba; la captura entera de cada una está al lado). Con
  `"selector"` se captura el componente; con `"buscar"`, una expresión regular que lleva a la vista el primer botón o
  link que coincide (si agarra otra cosa, afinala). Para lo que está detrás de un botón (diálogo, menú, popover),
  `"clic": "Open modal"` (texto, regex o lista de pasos) y `"capturar": "[role=dialog]"` (lo que aparece): aprieta,
  espera y captura eso abierto. Aprieta el **primer** botón que coincide: en páginas de ejemplos que repiten el mismo
  botón en cada sección, `"clic": { "boton": "Open modal", "despues": "^Danger$" }` aprieta el primero que viene después
  del título «Danger». **Mirá la captura**: que sea el diálogo del tema (borrar), no el del primer ejemplo
  (duplicar). Si no encuentra nada, la salida lista los botones y las clases que
  sí hay: corregí con eso y volvé a correr solo esa (`investigar <nombre> <ref>`).
- **Si lo que se decide se mueve** (arrastrar, abrir y cerrar, una transición, un hover), la referencia no es una captura
  quieta: es **un video corto**. Dos formas en `"referencias"`:
  `"grabar": [ { "pasar": ".tarjeta" }, { "esperar": 600 }, { "clic": "text=Abrir" }, { "arrastrar": { "de": ".a", "a": ".columna-2" } } ]`
  graba la página con Playwright haciendo esos pasos (selector CSS o de Playwright; `"grabar": true` graba 3 s sin tocar
  nada, para algo que se mueve solo) y deja `referencias/<nombre>.webm` de **hasta 6 s**, con un cursor dibujado y
  recortado al `"selector"` si lo hay; `"video": "https://…/animacion.mp4"` baja un video que la página ya publica
  (hasta 30 MB; si pesa más o es una lista .m3u8, `grabar`). Con ffmpeg instalado también deja
  `referencias/<nombre>-tira.png`, **6 cuadros en una fila con su segundo**: esa tira es la que mirás (y la que usa
  `hoja.png`), no el video. Sin ffmpeg el video queda entero y sin tira, y la salida lo dice: avisale al usuario, no
  lo des por visto. Mirá la tira: que muestre el movimiento del tema y no el del primer ejemplo. Si la página
  bloquea o un paso no encuentra su selector, la salida lo dice (como con las capturas) y se le avisa al usuario. En la
  página de la lámina, esa referencia se ve como un video chico que se repite, sin sonido.
  `grabar` también deja `referencias/<nombre>-animaciones.json`: cada animación CSS o Web Animations que corrió
  (`document.getAnimations()`), con su segundo en el video, duración, demora, curva, repeticiones, keyframes y caja.
  **La demo sale de esos números, no de estimarlos mirando la tira**; la tira sirve para ver qué elemento es cada una y
  el orden. Lo que se mueve con JS cuadro a cuadro o en un canvas no aparece (la salida lo dice si no hay ninguna).
  El video arranca después de la espera (`"espera"`, 2,5 s) y de sacar los carteles: **la entrada de la página queda
  afuera**. Si la salida dice que hubo animaciones antes de que arranque, o lo que se decide es cómo aparece algo al
  cargar, sumá `"desde": "carga"`: graba desde que se pide la página.
- **La captura tiene que mostrar el patrón que se está decidiendo**: la pantalla o el componente, no el texto de un
  artículo ni un cartel de cookies. `investigar` acepta las cookies y saca los carteles (país, descuentos, chat) antes
  de capturar; si justo se estudia un cartel, `"carteles": false` en esa referencia. En notas de ayuda y artículos,
  capturá la imagen de la interfaz con `"selector": "img[alt^='…']"`. Si ninguna imagen de la página lo muestra, esa
  página no es referencia de nada.
- **Cada captura se mira y se dice qué muestra.** Abrí la captura (no solo `hoja.png`, que recorta lo de abajo: un
  reproductor o una barra al pie no se ve ahí) y anotá en la referencia `"muestra"`: lo que se ve **en esa imagen** del
  patrón, en ≤ 140 letras («El reproductor en una tarjeta oscura, con aire a los costados»). Si no lo podés escribir
  mirándola, no es referencia: ajustá `"alto"`, `"selector"` o `"clic"` hasta que se vea, o cambiala. La página lo
  muestra al lado de la captura, así el usuario sabe de dónde sale cada opción.
- **Cada referencia dice qué se toma: `"toma"`** (≤ 60 letras, obligatorio): lo que la opción copió de ahí («Las flechas
  a los costados, sobre la foto»). Tiene que ser lo que **distingue a la opción** (su idea principal) y verse en la
  captura. Si lo único que coincide es un detalle suelto (un color, un punto, un tamaño), no se busca ni se cita
  referencia: el detalle es del proyecto (`proyecto: …`) o del usuario (`usuario: …`). Buscar referencias es para lo que
  viene de afuera; una opción hecha de lo del usuario y lo que el producto ya tiene no la necesita.
- **Y en qué parte de la captura se ve: `"zona": [x, y, ancho, alto]`**, al lado de `toma`, en píxeles del archivo (si al
  mirarla la ves achicada, pasalos a su tamaño real). La página acerca la captura hasta ahí y la rodea, con el mismo número
  que aparece sobre la opción al pasar el mouse. Rodeá la pieza entera, con su título y su botón si «Se toma» habla de
  ellos, sin cortar renglones por la mitad. Obligatoria si la captura mide más de 900 px de lado (código 4); una
  referencia en video va entera. Se controla mirando `foto <nombre> --pares`.
- **Y qué renglón de la opción sale de ahí: `"de": "<nombre>"`** en ese renglón de `cambios` (`armar.md`). La prueba es
  poner la captura al lado de la opción (`foto <nombre> --pares`): si no hacen lo mismo, la cita no va, aunque la
  referencia sea buena y su `toma` sea cierta.
- **Cada link de una `fuente` tiene su referencia con captura**, y cada referencia la usa alguna opción: `abrir` no abre
  si falta (código 4), ni si una opción de afuera no cita ningún diseño real capturado, ni con menos diseños reales que
  opciones de afuera (con tope 3; sin ninguna de afuera, no se pide ninguno). Si la
  página no se deja capturar, `"sinCaptura": "<motivo>"`: se muestra «Sin captura» con el motivo, y no cuenta como
  diseño real ni para el mínimo.
- Si una página no se puede leer (bloqueo, login, 403, captura vacía), **decírselo al usuario** con el motivo y
  proponer otra fuente. No seguir como si nada.

## 3. «Estándar» solo si lo hay de verdad

Casi nunca existe un estándar de la industria: lo normal es que haya opciones que usan sitios conocidos, y eso no es
un estándar. `"estandar": true` va únicamente cuando un estándar publicado o una guía de plataforma lo fija
(WAI-ARIA APG, Material, Apple HIG, WCAG) y su `fuente` lo nombra con el link, más al menos otro sitio que lo use. Si
no, ninguna opción lo lleva. Que varias páginas coincidan no lo convierte en estándar. Lo que trajo el usuario va como
**su propia opción** (`fuente: "usuario: …"`); lo que ya existe en el producto va como `proyecto: …`.
