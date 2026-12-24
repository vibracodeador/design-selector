# Modo directo: diseñar sin preguntar de diseño

**Leé:** este archivo y `rapido.md` (quién hace qué). Los pasos de siempre (`investigar.md`, `armar.md`, `revisar.md`,
`elegir-y-esperar.md`) los leen los agentes de `rapido.md`, igual que en el modo opciones: el chat principal pregunta,
escribe el pedido, corre `abrir` y `esperar` y aplica; el armador arma la propuesta y otro agente la revisa antes de abrirla, una sola vez.
**No cargues:** láminas anteriores enteras, el código del proyecto ni capturas (los miran los agentes).

La mayoría de los que piden un diseño no son diseñadores: quieren que se vea bien y les da igual el tamaño de los botones
o si las esquinas son redondas. Preguntarles eso es pasarles el trabajo. En este modo la skill decide el detalle sola, y
lo decide igual que en el modo opciones: cada cosa sale de una pieza del producto o de un diseño real capturado, con su fuente y su revisor. Solo
pregunta lo que alguien que no diseña puede contestar mirando, y que cambia lo que consigue.

## Qué se pregunta y qué no

- **Se pregunta (como mucho 2 preguntas en todo el pedido, con AskUserQuestion, la recomendada primera):**
  1. **Referencias del usuario:** «¿Hay alguna app o página que te guste cómo se ve? Pasame el nombre o el link» con
     las opciones «No, elegí vos (Recomendado)» y otra para escribirla. Si trae una, es la base de la estética y
     va en `referencias` con `"tipo": "producto"` y en la fuente como `usuario: …` más su link. Si el pedido ya trae
     una, no se pregunta.
  2. **El estilo**, solo si el proyecto no tiene estética ni tokens (`nueva` lo avisa) y el usuario no trajo una
     referencia: la lámina de estética de `pasos/estetica.md` (que es mirar y elegir: eso lo puede hacer cualquiera).
     En este modo se saltea su pregunta «qué es y para quién» si sale del proyecto.
- **Se pregunta también, sin contar en las 2,** algo que solo el usuario sabe y cambia el resultado: qué es lo más
  importante de la pantalla, qué va primero, un dato o un texto que falta. Nunca en palabras de diseño.
- **Nunca se pregunta:** tamaños, espacios, bordes, sombras, letras, colores dentro de la estética elegida, cómo se arma
  un componente, cuánto dura una animación. Eso lo decide la skill con las referencias.
- **La prueba para dudar:** ¿alguien que no diseña puede contestarlo mirando, y su respuesta cambia lo que consigue?
  Si no, se decide sin preguntar.

## El camino

1. **Investigar** (`investigar.md`): lo que el producto ya tiene y, solo en los casos de `rapido.md` (con su tope), los
   diseños reales de afuera, por pieza: la propuesta junta lo mejor para cada parte.
2. **Armar la propuesta** con `node S nueva <nombre> <letra> 1 --directo` (`armar.md`): una sola opción, `"directo":
   true`. Diferencias con una opción del modo opciones:
   - `rotulo`: qué es la propuesta («Lista de gastos con el total grande arriba»).
   - `cambios`: **las partes de la propuesta, en palabras del usuario** (3, o hasta 6 si la propuesta tiene tantas; ≤ 90 letras), cada una con el diseño
     del que sale (o la pieza del producto): «El total del mes grande arriba, como en Monzo». Cada renglón es lo que el usuario puede marcar
     para pedir opciones de esa parte; su `marca` (obligatoria) la resalta en la muestra.
   - `fuente`: los orígenes de todas las partes (`proyecto: …`, `usuario: …`, links); `fundamentos` como siempre. Sin `recomendada`.
   - `pregunta`: una frase, «Esto es lo que propongo. Aplicalo, o marcá una parte para ver opciones».
3. **Revisar** (`revisar.md`): `foto` y el agente revisor, iguales. `abrir` controla la propuesta como cualquier
   lámina (referencias capturadas, `muestra`, fuentes, revisión).
4. **Mostrar** (`elegir-y-esperar.md`): `abrir`, con la revisión hecha y corregida, y `esperar` en segundo plano. En la página el botón dice «Aplicar».
   En el chat, una línea con el link y que también puede contestar «dale» ahí.
5. **Lo que vuelve:**
   - **Aplicar** (`leer` dice que eligió la opción) o «dale» en el chat: se pasa al código o a Figma, como lo elegido.
   - **Ver opciones de lo marcado** (`leer` dice ITERAR sobre lo marcado): se pasa al **modo opciones solo para esas
     partes**, una lámina por parte (en una sesión si son dos o más). Lo no marcado queda como está en la propuesta.
   - **No me gusta** o un comentario: se lee el porqué y se arma otra propuesta (lo descartado no vuelve). Al segundo
     rechazo seguido, bocetos de rumbos distintos para elegir (`armar.md`, «Bocetos»).
