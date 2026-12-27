# Modo rápido (el de las láminas, por defecto): quién hace qué

**Leé:** este archivo al empezar una lámina de opciones o una propuesta. Los demás pasos (`investigar.md`, `armar.md`,
`revisar.md`, `elegir-y-esperar.md`) los leen **los agentes** que los necesitan, no el chat principal.
**No cargues** (chat principal): el código del proyecto, capturas ni imágenes de ningún tipo, el HTML de la lámina.

Por qué existe: el 95 % del gasto de una lámina es releer el chat en cada paso (pasos × tamaño del contexto). Lo que
baja el gasto sin bajar la calidad es que **el chat caro tenga pocos pasos y no lea imágenes**, y que no se repita
trabajo (investigar lo ya investigado, revisar dos veces). Los controles no se sacan: se mueven a agentes con su propio
contexto limpio.

## Antes: ¿hace falta una lámina?

Un arreglo, un valor o un detalle no llegan acá: `SKILL.md`, «¿De qué tamaño es el pedido?». Tampoco lo que contesta una
regla del proyecto o algo ya elegido. Si las opciones que se te ocurren se diferencian en un detalle, es `variantes`.

## Quién hace qué

**Lo creativo va siempre en Opus** (`model: "opus"`, el más nuevo): dibujar, armar opciones, corregirlas, bocetar y juzgar
si están bien. `haiku` o `sonnet` solo buscan, capturan, miden o cuentan. Un armador más barato sale más caro: dibujos
flojos, opciones parecidas y vueltas de corrección.

| Quién | Modelo | Qué hace | Qué NO hace |
|---|---|---|---|
| **Chat principal** | el del usuario | Escribe el pedido (~15 renglones), recibe link + resumen ≤ 10 renglones, corre `abrir` y `esperar`, muestra, aplica lo elegido. Meta: ≤ 20 pasos por lámina | Armar HTML, leer imágenes, investigar, revisar |
| **Capturador** | `haiku` (o `sonnet` si hay que buscar la referencia) | Solo si hay que capturar algo de afuera: `investigar` y medir desbordes. Mecánico, **sin juicio de diseño** (no decide qué referencia sirve ni qué muestra) | Elegir, escribir `muestra`/`toma`, opinar |
| **Armador** (`design-selector:armador`) | `opus`, en contexto limpio | **Mira de verdad** las piezas del producto, las capturas que use y las reglas antes de armar; arma el HTML con **5 opciones útiles** (6 si la sexta también lo es); nombra de dónde sale cada parte (`fuente`; `muestra` y `toma` en cada referencia); corre `foto` y los detectores por script y se corrige solo | Mostrar al usuario, revisarse a sí mismo |
| **Revisor** (`design-selector:revisor`) | `opus`, **agente aparte del armador** | Mira la lámina armada (una captura de cada opción) contra las referencias y las reglas; verifica que las opciones sean **distintas entre sí** y ninguna genérica o inventada; escribe `revision.md` y **corrige lo que marcó**, salvo lo de estructura | Rehacer una opción, tocar lo ya elegido |
| **Corrector** (`design-selector:corrector`) | `opus`, en contexto limpio | Otra vuelta de una lámina ya vista: parte de la anterior y cambia solo lo pedido, en 6 pasos y sin revisor («Correcciones del usuario») | Sumar opciones o ideas, releer la lámina entera |

**Los tres vienen con el plugin y se lanzan por su nombre** (`subagent_type: "design-selector:armador"`,
`"design-selector:revisor"` y `"design-selector:corrector"`). Traen solo las herramientas que usan: un `general-purpose` arranca además con la lista de
todos los conectores y skills del usuario (medido: 60k tokens antes de leer nada, la mitad de eso) y la vuelve a pagar en
cada paso. Si no están en la lista de agentes (la skill se copió sin el plugin), va `general-purpose` con `model: "opus"`
y, al principio del pedido, «leé `<carpeta de la skill>/../../agents/armador.md`» (o `revisor.md`, `corrector.md`) si el archivo existe.

**Un agente que ya respondió no se despierta** (`SendMessage`): pasados 5 minutos perdió la caché y su contexto entero se
paga de nuevo (medido: hasta 317k tokens en un solo paso, para corregir cuatro textos). Lo que falte lo corrige el
revisor, que todavía está trabajando, o un agente nuevo que lee `revision.md`. `SendMessage` solo para frenar o
aclararle algo a uno que sigue en curso.

El que arma nunca es el que revisa. **Una sola revisión** (los detectores por script del armador + este revisor):
reemplaza a la «revisión doble». Si el usuario tiene una skill de revisión de diseño (`/revision-diseno` o parecida),
sus detectores por script los corre el armador y el resultado va a `revision.md`; su revisor de agente no se vuelve a
lanzar sobre la misma lámina.

## Varias láminas: todas a la vez

Con dos o más decisiones para tomar (las del pedido y las que el proyecto tiene pendientes), el chat principal lanza
**un armador por lámina en un mismo mensaje**, cada uno con su pedido y su carpeta, sin archivos en común. Al volver
todos, un revisor por lámina, también a la vez; con lo marcado ya corregido, `sesion <nombre> <lámina1> <lámina2>…` y
`abrir <nombre>`. Si una se atrasa o falla, se abre la sesión con las que están terminadas y se dice cuál falta. Una sola lámina solo cuando de verdad no hay
otra decisión pendiente.

## De dónde salen las opciones y cuándo se busca afuera

**Lo normal es no buscar afuera:** si la pieza ya existe en el producto, la opción se hace con `proyecto: <pieza y
archivo>` y `usuario: <lo que trajo>`, sin captura. Un banco vacío no cambia nada.

**Se busca afuera solo si:**
- una opción trae una **idea que el producto no tiene**, o
- es un **estilo nuevo** (`estetica.md`), o
- **el usuario lo pide**.

Primero el banco (`node S banco <palabras>`, y `banco usar`); si no está, se captura, **con tope de 3 minutos**. Si en
ese tiempo no sale, se cambia la opción: nada inventado, y una referencia se cita solo si muestra lo que la distingue.

**Cadena completa** (Explore investiga → 3 a 6 opciones), solo con un **estilo nuevo** o si el usuario pide **«más a
fondo»**: sigue `investigar.md` y `armar.md` (armador en `opus`), y
sus pasos también los hacen agentes, no el chat principal.

**El tope va en pasos** porque es lo que cuesta: medido en 185 agentes, armar en 11 a 15 pasos
pesa ~420k; en 21 a 26, ~950k; con más, ~1.400k. Los del plugin traen `maxTurns` y se cortan solos (armador 26, revisor 20). **Si uno vuelve cortado
o sin terminar, no se lo retoma:** se corre `foto`; si las opciones están, va al revisor con lo que falta anotado; si no,
un armador nuevo parte de esa carpeta.

## Pasos del chat principal (rápido)

1. `node S banco <palabras de la pieza>` (pocos renglones; no abre imágenes): dice qué hay ya
   capturado, en este proyecto o en otro, por si alguna opción lo necesita. Si el usuario trajo una idea con duda, cuenta como **una** de las 5.
2. Un agente **armador** (`design-selector:armador`) con este pedido, completando lo de `<…>`:

> Armá una lámina de design-selector de **5 opciones útiles** (6 si la sexta también lo es; al menos 3 con referencia capturada) sobre `<qué se decide>` en `<proyecto, ruta>`. Carpeta
> de la skill: `<ruta>` (leé `pasos/armar.md`). Detectores por script del usuario: `<comando, o «ninguno»>`. Reglas del sistema que aplican:
> `<rutas de las reglas de piezas o copiadas>`. Piezas del producto que ya existen (archivo y qué muestran):
> `<…, o «buscalas vos»>`. Armazón: `<lámina anterior del mismo producto, o «ninguna»>`: después de `nueva`, traé de ella
> `DATOS`, `cuerpo()` y lo propio de su `estilo.css` en vez de empezar de cero. Cada parte de cada opción dice de dónde
> sale (`fuente`): lo del producto es `proyecto: <pieza y archivo>` y **no se busca afuera**. Solo para una idea que el
> producto no tiene (o porque lo pide el usuario), una referencia: del banco (`banco usar`; hay `<nombres o «nada»>`) o
> capturada en 3 minutos como mucho (`investigar.md`; con sus `piezas`); si no sale, cambiá la opción. **Mirá de verdad** cada pieza y
> cada captura antes de armar (`muestra`, `toma`); se cita solo si muestra lo que distingue a la opción; nada inventado.
> Las opciones tienen que ser distintas entre sí (no la misma con otro color). Cada una con 3 renglones de `cambios`
> útiles (6 si los hay; ninguno para completar), cada renglón con su `marca`. Corré `foto` y los detectores por script
> y corregite. No abras la lámina ni hagas commits. Contenido real: `<textos, datos y estados reales>`. Lo ya elegido,
> fuera de discusión: `<…>`. Lo descartado (no vuelve): `<salida de descartes>`. **Tope: 14 pasos**
> (los minutos no los ves; los pasos sí): al llegar, entregá lo que esté listo y decí qué faltó. Respondé en ≤ 10 renglones: nombre de la lámina, qué
> trae cada opción y de dónde sale, y lo que no pudiste resolver.

3. **Revisar, sin abrir nada:** apenas vuelve el armador, un agente **revisor** (`design-selector:revisor`, nunca el armador) con el pedido de `revisar.md` (mira
   la captura de **cada** opción, no solo el HTML). Lo que marca **lo corrige él en la misma vuelta**, después de haber
   juzgado todas. Si dice «hay que rehacer», va un armador **nuevo** con `revision.md` y, por ser estructural, otra
   revisión. Si no, una sola pasada.
4. **Mostrar, recién terminada:** `node S abrir <nombre>` (abre el navegador; `--sin-navegador` solo si el usuario pidió
   que no se le abra nada) y `node S esperar <nombre> --tope 300` en segundo plano. Al usuario: el link y una línea de
   qué se decide. **Nunca `--sin-revisar` por cuenta propia:** abrirle algo a medio hacer lo hace mirar dos veces; va
   solo si él pide verla ya.
5. Con la elección: `leer`, y se aplica **solo lo elegido** (con lo que ya hay en el código, sin releer láminas).
   Si pasa a Figma o al código, la revisión de diseño de esa pieza ya la hizo la lámina: no se repite.
6. Las referencias nuevas ya quedaron en el banco: las guarda `abrir`.

## Correcciones del usuario (ITERAR)

**Una vuelta no es otra lámina.** Medido en 45 agentes: cada vuelta costaba lo mismo que una lámina nueva (~1.900k tokens
de armador más ~1.300k de revisor), porque se rearmaban varias opciones desde cero y se revisaba todo otra vez. Una decisión
que pide cinco vueltas casi siempre falló antes: se dibujó algo que no se había hablado.

1. **¿Hay algo que contestar?** Una nota con una pregunta, un «no entiendo» o un «no sé» se responde por escrito **antes** de
   dibujar nada: qué era eso, si hace falta y qué quedaría. Recién con la respuesta se corrige.
2. **¿Qué cambia: lo que dice o cómo se ve?** Qué datos, gráficos o partes van se acuerda en el chat, en renglones de texto
   (qué muestra, de quién habla, para qué sirve). La lámina decide solo cómo se ve. Vale también para la primera.
3. **¿Es un valor?** (un color, un tamaño, un texto): `variantes`, o directo al código. No hay otra lámina.
4. **Todo claro:** un agente `design-selector:corrector` con este pedido, y nada más (ni pedidos anteriores, ni reglas que
   no toquen lo que cambia):

> Corregí la lámina `<anterior>`; la nueva es `<nueva>`. Proyecto: `<ruta>`. Carpeta de la skill: `<ruta>`.
> El usuario dijo: `<literal>`. Queda así: `<cada cambio en un renglón, con sus datos>`. Sale: `<…, o «nada»>`.
> Opciones: `<una, la corregida | 2 o 3 que cambian solo en <lo que quedó sin decidir>>`.
> Detectores por script: `<comando, o «ninguno»>`.

5. **Sin revisor:** `abrir` acepta la corrección con la revisión de la lámina de la que salió (`"corrige"` en `lamina.json`)
   más la automática. Vuelve a pedir revisor si tiene más de 3 opciones o si la anterior no estaba revisada.

**Una sola opción, la corregida, es lo normal.** Dos o tres solo si después de hablarlo quedó algo sin decidir. Si el
corrector responde «es otra lámina», va un armador con los pasos de arriba.

**Al segundo rechazo seguido de la misma decisión** se frena: se le pregunta en el chat qué le falta o qué sobra, y si el
problema es el rumbo, van **bocetos** (`armar.md`), nunca otra lámina completa.

## Una lámina por chat

Una lámina por chat. Para la siguiente, un chat nuevo (`/terminemos` si el actual ya pasó ~200k). Así el contexto no
crece y cada paso del chat cuesta poco.
