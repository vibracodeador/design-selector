# Paso 5: revisar (antes de abrirla)

**Leé:** este archivo y la salida de `foto <nombre>` (la revisión agrupada y UNA captura, la parte visible).
**No cargues:** capturas de página entera (`--entera` solo si el recorte no alcanza), `foto` repetido para confirmar arreglos (`abrir` ya revisa), `armar.md` y los demás pasos.

Esta es **la única revisión** de la lámina: lo que se mide por script (`foto`, y los detectores de la skill de revisión
de diseño del usuario si la tiene) más **un agente revisor** (abajo). El que armó la lámina no ve sus propios errores (un
play grande suelto sobre el mapa, mirado solo con la captura, pasó derecho), por eso revisa otro agente, nunca el
armador ni el chat principal. No se suma otra revisión de otra skill
sobre la misma lámina (la de `/revision-diseno` en particular: sus detectores por script los corre el armador y su
revisor de agente no se vuelve a lanzar).

Orden: `foto` y detectores → el armador arregla lo que marcan → el agente revisor, **con la lámina sin abrir**, juzga
todas las opciones, escribe `revision.md` y corrige lo que marcó → recién entonces `abrir`. Solo lo de estructura (una
opción inventada, dos iguales, un armado para rehacer) va a un armador nuevo; nunca se despierta al anterior (`rapido.md`).

- **Una** `foto <nombre>`: saca la captura de todas las opciones juntas y **revisa sola cada una** a su ancho real: lo
  que se sale del ancho, el texto cortado, el contraste del texto, las áreas de toque, los botones de solo ícono sin
  nombre, las imágenes y las letras que no cargan. Cada problema se arregla antes de mostrar. Un «aviso» (texto sobre
  una foto, botón de menos de 44 en celular, una negrita que el navegador inventa porque falta ese peso de la letra)
  se arregla salvo que haya una razón; si se deja, se le dice al usuario por qué.
- **La captura es la parte visible** (ventana de 1440 × 900 por defecto; `--ancho` y `--alto` la cambian), no la página
  entera: una lámina de 6 opciones entera mide ~1440 × 4000 y cada lectura cuesta ~3k tokens. Se mira ese recorte.
  `--entera` saca la página entera, solo si el recorte no alcanza (y se mira por tramos, no de una vez). La revisión
  automática mide siempre todo, se vea o no en la captura.
- `foto --opcion A1` (a tamaño real de esa opción, también recortada a la ventana) solo para la opción que tiene un
  aviso o que en la captura de todas no se lee bien. Antes de mostrar no hace falta otra `foto` para confirmar los
  arreglos: `abrir` corre la misma revisión y no abre si queda un problema. Cada captura que se mira suma un paso entero
  al gasto de la lámina.
- **Cómo se lee la revisión:** un problema que sale igual en varias opciones (mismo elemento y mismo texto) se imprime
  **una vez** con la lista de opciones («Y1–Y5: …», «Y1, Y2, Y4: …»); lo propio de cada opción, aparte. Primero los
  problemas, después los avisos; tope de renglones por corrida, con «… y N más» al final. Arreglar el problema común
  en `estilo.css` (o en el script que genera las opciones), no opción por opción.
- **Mirar la captura** una vez con esta lista (lo que la revisión ya midió lleva «auto»):
  1. Contraste: texto 4,5:1, grande 3:1 ([WCAG 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), auto); bordes de campos, íconos y gráficos 3:1 ([1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).
  2. Nada dicho solo con color: un estado o un error lleva también texto, ícono o forma ([1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)).
  3. Áreas de toque de 24 × 24 o más ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), auto); 44 × 44 en celular ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility), auto).
  4. Foco visible en lo que se toca con el teclado: no sacar el `outline` sin poner otro ([2.4.7](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html)).
  5. Nada se sale ni se corta al ancho de la opción ([1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), auto).
  6. Jerarquía: se entiende qué es lo primero que hay que mirar; una sola cosa manda por tamaño, peso o color ([NN/g](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)).
  7. Lo que va junto está junto, y lo que no, separado ([ley de proximidad](https://lawsofux.com/law-of-proximity/)).
  8. Nada de relleno: cada cosa en pantalla tiene un trabajo; si no, se saca (sombras, degradés, íconos o tarjetas de adorno) ([heurística 8](https://www.nngroup.com/articles/aesthetic-minimalist-design/)).
  9. Textos reales, con el nombre que cada cosa ya tiene en el producto, sin lorem ni jerga; cada botón dice lo que hace ([heurística 2](https://www.nngroup.com/articles/match-system-real-world/)). Un nombre nuevo es un sustantivo general que se entiende solo, no una frase ni una explicación; si queda en duda, se lista para que lo decida el usuario. Si el usuario tiene la skill `ux-copy`, sus reglas de textos mandan.
  10. Entre opciones, solo cambia lo que se decide: el mismo contenido, las mismas fotos y la misma estética.
  11. **Las referencias dicen la verdad:** `foto <nombre> --pares` pone cada captura, con su `zona` rodeada, al lado de la opción que la cita, con su
      parte rodeada. Por cada pareja, **¿la opción hace lo que se ve en la captura?** No alcanza con que la captura muestre
      lo que dice su `"toma"`: «capas separadas hacia arriba» es cierto en la captura y no tiene nada que ver con una
      opción de dos columnas. Y lo que dice «Se toma» tiene que ser lo que toma
      **esta** opción, no otra que usa la misma referencia. Lo rodeado en la captura tiene que ser eso y verse entero: si no, se corrige la `zona`. Tampoco un detalle suelto (un color, un punto, un tamaño) ni «algo parecido». ¿Hay
      cambios de la opción atribuidos a una referencia que no los muestra (lo demás lo inventó quien armó la lámina)? Si
      falla, la referencia se saca o la fuente pasa a `usuario:` o `proyecto:`; nunca se deja una cita de relleno.
- **Lo que se mueve** (lámina con `"animada": true` o con opciones que llaman a `demo()`): una captura quieta no dice
  nada del movimiento. `foto <nombre> --opcion A1 --cuadros 6 --cada 400` espera a que arranque la demo y saca
  **una tira de 6 cuadros con su segundo** (`cuadros-A1.png`; sin `--opcion`, una por opción); se mira UNA tira por opción
  (las demás se parecen en lo que no cambia). Dice si la opción no tiene demo («no tiene demo»), si la demo falló
  (selector que no existe) y en qué estado terminó. Con la tira, el revisor mira:
  12. **Dura lo justo:** 100 a 300 ms para lo chico, hasta ~500 para lo grande; más de 1 s de respuesta a un gesto se
      siente lento ([NN/g](https://www.nngroup.com/articles/animation-duration/)). La demo entera, no más de ~4 s por vuelta.
  13. **La curva se nota en los cuadros:** salida suave (ease-out) al aparecer, entrada y salida (ease-in-out) al moverse
      en pantalla, lineal solo en lo continuo (barras, spinners); entre cuadros separados parejo no hay aceleración: ojo.
  14. **No salta:** un elemento que cambia de lugar se desliza (FLIP), no aparece en el destino; nada parpadea ni se
      corre de golpe, el lugar donde va a caer se ve antes de soltar, lo de abajo no pega un salto.
  15. **Se puede cortar:** durante el movimiento, el usuario puede apretar, soltar fuera o escribir Escape y vuelve a
      quedar bien (sin esperar a que termine); la demo se frena al tocar y deja la opción como al principio.
  16. **Movimiento reducido:** con `prefers-reduced-motion` no hay desplazamientos grandes ni rebotes (cambio de opacidad
      o ninguno) y la demo no arranca sola.
  17. **Muestra lo que se decide:** el cursor es el de la demo; lo que la opción propone (la curva, la forma de marcar el
      destino, el hueco que se abre) es lo que se ve en cada cuadro. Todas las opciones hacen el mismo recorrido.
  No se aprueba una opción que se mueve sin demo (`abrir` la frena con código 7 en las animadas). El agente revisor
  recibe la ruta de cada `cuadros-<id>.png` y los 17 puntos, y escribe en su sección lo que ve **cuadro por cuadro**.
- **La revisión del usuario, si tiene una:** mirar en la lista de skills si hay una de revisión de diseño (dice
  «revisión de diseño», «design review» o parecido). Si la hay, **solo sus detectores por script** se corren sobre la
  lámina después de `foto` (y se arreglan sus problemas); su revisión de agente no se repite: la hace este revisor, con
  la lista de reglas de esa skill si el pedido se la pasa. `foto` y `abrir` revisan igual. Otras skills de diseño
  sueltas (`impeccable`, `hallmark`, `emil-design-eng`…) no se suman como otra pasada. Nunca se le pide que instale nada.

## El agente revisor (obligatorio, en cada lámina)

Apenas vuelve el armador, **un Agent aparte** (`design-selector:revisor`) revisa cada
opción mirando **la captura de cada una** (no solo el HTML) contra las referencias y las reglas del sistema. No la hace
quien armó la lámina ni el chat principal. Además de la lista, comprueba que **las opciones sean distintas entre sí**
(no la misma con otro color) y que **ninguna sea genérica ni inventada** (cada parte sale de una captura que la
muestra o de una pieza del producto que existe); si falla, la rehace un armador nuevo. Brief (completar lo de `<…>`; si la lámina se mueve, sumar: «Las opciones se mueven: mirá `<carpeta>/cuadros-<id>.png` (sacadas con `foto <nombre> --opcion <id> --cuadros 6 --cada 400`) y revisá también los puntos 11 a 16 de la lista»):

> Revisá la lámina `<carpeta de la lámina>` (opciones `<A1…An>`: `<A1>.html`…, `estilo.css`, `armar.mjs`, y en
> `lamina.json` qué propone cada una). Para verlas: `node <S> foto <nombre> --opcion <id> --salida <carpeta>/revision-<id>.png`,
> una por opción, y nada más pesado. Leé SOLO esta lista de 11 puntos: `<ruta de pasos/revisar.md>` (y, si el usuario
> tiene una skill de revisión de diseño, su lista de reglas: `<ruta>`). Lo que pidió el usuario: «<literal>». Ya
> elegido, fuera de discusión: `<estética, piezas elegidas en láminas anteriores>`. Descartado, que no debe volver:
> `<salida de descartes, o «nada»>`. Carpeta de la skill: `<ruta>`. La revisión automática dejó sin arreglar: `<renglones o «nada»>`. Juzgá cada
> opción por separado: jerarquía (qué se mira primero), agrupamiento y alineación de los controles, piezas sueltas o
> raras, textos cortados, áreas de toque, contraste sobre fotos o mapas, y si entre opciones cambia solo lo que se
> decide. Corré `node <S> foto <nombre> --pares` y mirá las hojas que deja: cada captura al lado de la opción que la cita, con su
> parte rodeada (punto 11). Va en una sección `## Referencias`, un renglón por pareja: `- A1 ← nombre: sí`, o
> `- A1 ← nombre: no, <qué se ve en cada lado>`. «A medias» es no. Un no se arregla sacando la cita (`de`, link y
> referencia) o cambiándola por otra que sí lo muestre; nunca reescribiendo `toma` para que cierre.
> Sección `## Distintas`: ¿las opciones son distintas entre sí (qué las separa, a la vista) y ninguna es genérica o
> inventada, es decir, sin captura que muestre lo que propone ni pieza del producto que exista (abrí el archivo que dice
> su `proyecto:`)? Un renglón por opción. No hagas commits. Escribí `<carpeta>/revision.md` (≤ 8 KB) con una sección `## <id>`
> por opción (lo que está mal, con medida y selector o función a cambiar, y el número de punto de la lista) y,
> con todas juzgadas, corregí lo que no sea de estructura y sumá `## Aplicado`. Respondé en ≤ 10 renglones: «lista para
> abrir» o «hay que rehacer <qué>», y lo que corregiste.

- El revisor aplica lo que marcó (en `estilo.css` o en `armar.mjs`, no opción por opción) y al final de `revision.md`
  agrega **`## Aplicado`**: lo arreglado y lo que quedó, con su razón (p. ej. un texto que el usuario dictó exacto);
  después, una `foto` para confirmar. Lo que choca con algo que el usuario ya eligió no se cambia solo: se le cuenta.
- `abrir` no abre (código 6, `--igual` no vale; con `--sin-revisar`, solo si el usuario pidió verla ya, la página dice
  «Revisando») hasta que `revision.md`
  tiene la sección de cada opción, `## Referencias` (con un «sí» por cada pareja que siga citada), `## Distintas` (con 2 o más) y `## Aplicado`.
- **Una sola pasada.** El revisor vuelve solo si lo corregido fue **estructural**: se agregó o rehízo una opción, cambió
  su armado o de dónde sale. Textos, espacios, tamaños y colores no.
- Si el usuario eligió antes de terminar, lo que frene se arregla al aplicar lo elegido y se le dice.
- Al terminar, una línea con lo que marcó el revisor y qué se arregló por eso.
