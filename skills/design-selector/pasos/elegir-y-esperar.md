# Pasos 6 y 7: mostrar, esperar y aplicar lo elegido

**Leé:** este archivo y la salida de `abrir`; después solo `leer <nombre>` o lo que imprime `esperar`.
**No cargues:** `eleccion.json` a mano, el código de la página, capturas, otros pasos.

## 6. Mostrar y esperar

`abrir <nombre>`. `abrir` **se niega (código 4)** si la lámina no está investigada: opciones de afuera sin sus diseños
reales capturados en `referencias/` (correr `investigar`), una referencia sin `tipo` (o de diseñador sin `autor`), una
opción «propia» o sin origen, un link de `fuente`
o `fundamentos` que no existe (404 o dominio que no resuelve), o si falta la recomendada, una fuente, el rótulo, los
cambios o los fundamentos, o si el rótulo, un cambio o la pregunta son largos: completar y volver a abrir. Los links
se comprueban solos (quedan en `referencias/enlaces.json` una semana); los que no se pudieron comprobar (403, bloqueo,
sin respuesta) no frenan, pero `abrir` los lista y hay que avisarle al usuario. **Se niega
(código 6)** si falta `revision.md` (`pasos/revisar.md`), y `--igual` no vale: primero se termina la revisión.
`--sin-revisar` abre antes, con un aviso en la página, y va solo si el usuario pide verla ya. Después **revisa cada opción** como
`foto` y **se niega (código 5)** si queda un problema: arreglarlo y volver a abrir (`--igual` solo si es a propósito, y
se le dice al usuario). Si sale bien, la lámina ya responde: no hace falta comprobarla (ni con curl). Si nada cambió desde la última `foto` de la lámina entera, usa esa revisión y no prende otro navegador. `abrir` **abre el
navegador**, que es parte de mostrar: `--sin-navegador` solo si el usuario pidió que no se le abra nada.

Después, `esperar <nombre> --tope 900` en segundo plano (Bash con `run_in_background`). En el chat van el link y una
línea de qué se decide. Cuando el usuario elige, el aviso llega solo: aplicar sus notas. Si eligió antes de que
arranque `esperar`, sale al toque con esa elección; «sin elección nueva» al vencer el tope quiere decir que la última
ya se leyó, no que nunca eligió. Si Claude cambia un archivo de la lámina, la página se recarga sola, sin perder lo
que el usuario escribió o marcó (lo marcado en un renglón que se reescribió pasa a la nota de su opción).

### Sesión: varias láminas de un mismo pedido

Si el pedido tiene varias decisiones (cómo se ve algo, cómo se pliega, de dónde sale), cada una es su lámina y se
muestran juntas: `sesion <nombre> <lámina1> <lámina2>… --titulo "<qué se decide>"` y después `abrir <nombre>` y
`esperar <nombre>`, con el nombre de la sesión. `abrir` pasa cada lámina por las mismas guardias (dice cuál falla).
La página tiene una pestaña por lámina (con lo elegido en cada una) y una última, «Decidir»: lo elegido en cada
lámina, un comentario general y tres botones. Al elegir en una lámina, pasa sola a la siguiente sin responder; puede
volver y cambiar hasta decidir. `esperar` sale solo con la decisión de la sesión, y `leer` la imprime con lo elegido
en cada lámina abajo (el mismo resumen de una lámina suelta):
- **«CONFIRMÓ lo elegido»** (se puede con todas respondidas: elegir, solo una nota, iterar o «Ninguna me sirve»):
  seguir con lo elegido, como en el paso 7. Si en alguna no eligió, sale «OJO: no eligió ninguna opción en «…»»: ahí no
  se aplica nada; se responde a la nota y se vuelve a mostrar esa lámina.
- **«ITERAR TODO»**: otra vuelta de todas las láminas, partiendo de lo que eligió o marcó en cada una y del
  comentario general. Se rearman las láminas y se corre `sesion` de nuevo con el mismo nombre.
- **«NADA LE GUSTÓ»**: ninguna opción de esa vuelta se reusa (`descartes` las lista); la vuelta nueva va por otros rumbos; si es el segundo rechazo seguido de esa decisión, en bocetos (`armar.md`).

Correr `sesion` de nuevo (otra vuelta) arranca de cero: solo cuentan las elecciones hechas desde ese momento; la
decisión anterior queda en `historial.jsonl`. Si hay una decisión sin leer, se niega hasta `leer`.

## 7. Solo lo elegido sigue

A Figma (si el usuario trabaja ahí) o al código, con los componentes y estilos reales del proyecto. Si marcó cambios
sueltos, se arma la mezcla: la base es la opción de la que marcó más, con los cambios de las otras encima, y cada nota
se aplica a su cambio y los «cambios generales» (`general`) van sobre todo el resultado. Si la mezcla choca (dos
cambios que no pueden ir juntos), se pregunta antes. La lámina queda como registro (`eleccion.json` y
`historial.jsonl`).

**Si `leer`/`esperar` dicen «ITERAR (no eligió)»** (`iterar: true`), el usuario no eligió: pidió otra vuelta. No se
pasa nada a Figma ni al código: se arma la **lámina siguiente** (pasos 1 a 6, con otro nombre) partiendo de las
opciones de `desde`, con sus cambios marcados y notas (`notas`, la `nota` de cada cambio y los `general`) como lo que
hay que cambiar. Las nuevas opciones **no son la suma de lo marcado en una sola**: usan esas piezas, juntas o por
separado, en layouts distintos entre sí (afuera se busca solo en los casos de `rapido.md`); juntarlas todas en una
va como una opción más solo si queda bien.

**Lo descartado no se reusa**, en ninguna lámina siguiente (ni de iterar ni de otra pregunta): ni la opción entera
(su layout, su referencia) ni la característica suelta, juntas o por separado. `leer`/`esperar` lo listan bajo
«DESCARTÓ», `nueva` repite lo de las láminas anteriores y `descartes` lo lista todo. Si una opción nueva se parece a
algo descartado, se cambia o se saca antes de mostrarla.

## La página que ve el usuario

Muestra una opción por vez, entera y estirada al ancho que queda. A la derecha, siempre a la vista, un panel con la
pregunta, el rótulo y las pastillas con el origen real (Recomendada, Estándar, Idea tuya, Del sistema actual, De <sitio>),
«Características» con una casilla por cambio, «Por qué funciona» (los fundamentos), «De dónde sale» con la captura de
cada referencia y lo que se toma de ella, la lista de opciones y, fijos al pie, «Elegir C1» (o «Elegir lo marcado»), «Ninguna me sirve» y,
cuando hay algo marcado, «Iterar sobre lo marcado». Cuando hay algo marcado, arriba de los botones aparece el campo
«Cambios generales» (para lo que va para todas). Abajo, siempre, una barra para pasar de una a otra (‹ C1 de 4 ›) con
un campo para escribir cambios a esa opción, el mismo botón de elegir, por si el panel queda lejos, y «Iterar sobre C1»
(otra vuelta sobre esa opción, con lo escrito en el campo). Comparar pone todas juntas (si en una pantalla quedarían de
menos de 360 px, van en menos columnas y se baja), cada una con sus cambios al lado para marcarlos ahí, y el panel
lista lo marcado. **Descartar:** cada característica lleva una ✕ a la derecha (queda tachada y no se puede marcar;
la flecha la recupera) y cada opción un «Descartar la opción» arriba en el panel (y la ✕ al lado del rótulo en
comparar): la opción descartada queda tenue, con la pastilla «Descartada», y no se puede elegir ni iterar hasta
recuperarla. El botón de arriba a la izquierda pone pantalla completa (esconde todo); Escape lo vuelve.
Teclas: flechas o 1 a 9 cambian de opción, V cambia la vista, G compara, F pantalla completa. Enter en el campo de la
barra solo guarda la nota (no elige). Con una nota escrita aparece «Mandar solo la nota»: no elige nada (ver
`soloNotas`); «Elegir B1» elige y manda la nota de esa opción.

## `eleccion.json`

`{ opcion, rotulo, cambios: [{ opcion, cambio, nota }], notas: { C1: "…" }, nota, general, descartadas, hora }`.

- Opción entera: `opcion` es su id y `cambios` va vacío. Cambios sueltos: `opcion: null` y `cambios` con cada uno.
  Ninguna: `opcion: null` y `cambios` vacío; la segunda seguida sobre la misma decisión lleva a bocetos (`armar.md`).
- **Solo notas** (0.14.1): `soloNotas: true`, `opcion: null`, `notas` con lo escrito. NO es una elección: `leer` y
  `esperar` lo imprimen como «NO ELIGIÓ ninguna: solo notas — B1: …». Respondé a las notas (arreglá o preguntá) y volvé a
  mostrar; no apliques nada como si hubiera elegido. En una sesión la lámina cuenta como respondida: se puede confirmar. Un
  `eleccion.json` viejo con `opcion` y `notas` sigue siendo una elección.
- **Iterar**: `iterar: true`, `opcion: null` y `desde: ["C1", "C3"]` (las opciones de partida: las de los cambios
  marcados o, sin marcas, la que se veía); `cambios`, `notas` y `general` como en una elección, y `leer` lo imprime
  como «ITERAR (no eligió): quiere otra vuelta sobre C1 y C3 (con estos cambios marcados): …». `historial.jsonl` lo
  registra igual.
- **Notas anteriores:** `eleccion.json` guarda solo la última respuesta. Si antes mandó una nota y nadie la leyó (nota y
  después iterar), `leer` y `esperar` la agregan abajo, de `historial.jsonl`: «ANTES dejó escrito esto, todavía sin
  leer…». Vale tanto como la última: si dice que no le gusta la opción sobre la que después iteró, manda la nota. Sale
  una sola vez.
- `notas` es lo que escribió en la barra para cada opción. `general` (solo si lo escribió) son los «Cambios
  generales»: van para todas las opciones, no para una; al armar la mezcla se aplican sobre el resultado entero.
  `leer` lo imprime armado, con «cambios generales: …» arriba de todo.
- `descartadas` (solo si descartó algo): `{ opciones: [{ opcion, rotulo }], cambios: [{ opcion, cambio }] }`, con
  cualquier elección, iterar o «ninguna». `leer` lo imprime al final como «DESCARTÓ (no reusar…)». Lo de todas las
  láminas: comando `descartes`.
- Al elegir, la página se cierra (o queda «Listo» si el navegador no deja cerrarla) y olvida lo marcado y escrito:
  una versión nueva de la lámina se abre de cero.
