# Modo rápido (el de las láminas, por defecto): quién hace qué

**Leé:** este archivo al empezar una lámina de opciones o una propuesta. Los demás pasos (`investigar.md`, `armar.md`,
`revisar.md`, `elegir-y-esperar.md`) los leen **los agentes** que los necesitan, no el chat principal.
**No cargues** (chat principal): el código del proyecto, capturas ni imágenes de ningún tipo, el HTML de la lámina.

Por qué existe: el 95 % del gasto de una lámina es releer el chat en cada paso (pasos × tamaño del contexto). Lo que
baja el gasto sin bajar la calidad es que **el chat caro tenga pocos pasos y no lea imágenes**, y que no se repita
trabajo (investigar lo ya investigado, revisar dos veces). Los controles no se sacan: se mueven a agentes con su propio
contexto limpio.

## Antes: ¿hace falta una lámina?

Una lámina cuesta unos 25 minutos entre armarla y revisarla, y unos 840k de peso (`docs/MEDICIONES.md`). No va cuando:

- **el usuario delegó** («fijate dónde lo pondrías», «hacelo como te parezca»): se decide, se hace y se le muestra;
- **solo cambia un valor de algo ya elegido** (un color, un tamaño, un espacio): **una sola imagen con las variantes
  numeradas**, una al lado de la otra sobre la pieza real, que hace el chat principal en un par de pasos; el usuario
  contesta el número. Opciones que se diferencian en un detalle no se arman como lámina;
- una regla del proyecto o algo ya elegido lo contesta.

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

**Los dos vienen con el plugin y se lanzan por su nombre** (`subagent_type: "design-selector:armador"` y
`"design-selector:revisor"`). Traen solo las herramientas que usan: un `general-purpose` arranca además con la lista de
todos los conectores y skills del usuario (medido: 60k tokens antes de leer nada, la mitad de eso) y la vuelve a pagar en
cada paso. Si no están en la lista de agentes (la skill se copió sin el plugin), va `general-purpose` con `model: "opus"`
y, al principio del pedido, «leé `<carpeta de la skill>/../../agents/armador.md`» (o `revisor.md`) si el archivo existe.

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

## Correcciones del usuario

Una corrección («más chico», «mezclá A1 con B2», «otra vuelta») **no la hace el chat principal**: va a un **agente
nuevo** (`opus`) con la lámina anterior (ruta, `eleccion.json` leído con `leer`) y el pedido literal del usuario, y
se muestra y revisa igual (pasos 3 y 4). El chat principal solo reenvía y muestra el link nuevo.

**Una segunda vuelta tiene que costar menos que la primera:** el armador copia la carpeta anterior (la muestra ya está
dibujada y revisada) y cambia solo lo que se decide, sin referencias nuevas salvo que el usuario pida otro rumbo. Si lo
que pidió es un valor, no hay segunda vuelta: la imagen con variantes de arriba.

**Al segundo rechazo seguido de la misma decisión** no va otra lámina completa: el agente nuevo arma **bocetos**
(`armar.md`), para elegir el rumbo.

## Una lámina por chat

Una lámina por chat. Para la siguiente, un chat nuevo (`/terminemos` si el actual ya pasó ~200k). Así el contexto no
crece y cada paso del chat cuesta poco.
