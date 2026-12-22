# Modo rápido (el de las láminas, por defecto): quién hace qué

**Leé:** este archivo al empezar una lámina de opciones o una propuesta. Los demás pasos (`investigar.md`, `armar.md`,
`revisar.md`, `elegir-y-esperar.md`) los leen **los agentes** que los necesitan, no el chat principal.
**No cargues** (chat principal): el código del proyecto, capturas ni imágenes de ningún tipo, el HTML de la lámina.

Por qué existe: el 95 % del gasto de una lámina es releer el chat en cada paso (pasos × tamaño del contexto). Lo que
baja el gasto sin bajar la calidad es que **el chat caro tenga pocos pasos y no lea imágenes**, y que no se repita
trabajo (investigar lo ya investigado, revisar dos veces). Los controles no se sacan: se mueven a agentes con su propio
contexto limpio.

## Quién hace qué

| Quién | Modelo | Qué hace | Qué NO hace |
|---|---|---|---|
| **Chat principal** | el del usuario | Escribe el pedido (~15 renglones), recibe link + resumen ≤ 10 renglones, corre `abrir` y `esperar`, muestra, aplica lo elegido. Meta: ≤ 20 pasos por lámina | Armar HTML, leer imágenes, investigar, revisar |
| **Capturador** | `haiku` | Solo si falta una referencia: `investigar` y medir desbordes. Mecánico, **sin juicio de diseño** (no decide qué referencia sirve ni qué muestra) | Elegir, escribir `muestra`/`toma`, opinar |
| **Armador** | `sonnet` (en cadena completa, `opus` en contexto limpio) | **Mira de verdad** las capturas del banco y las reglas de piezas antes de armar; arma el HTML con **3 opciones**; nombra de qué captura sale cada parte (`fuente`, `muestra`, `toma`); corre `foto` y los detectores por script y se corrige solo | Mostrar al usuario, revisarse a sí mismo |
| **Revisor** | `sonnet`, **agente aparte del armador** | Mira la lámina armada (una captura de cada opción) contra las referencias y las reglas; verifica que las 3 opciones sean **distintas entre sí** y ninguna genérica o inventada; escribe `revision.md` | Editar la lámina |

El que arma nunca es el que revisa. **Una sola revisión** (los detectores por script del armador + este revisor):
reemplaza a la «revisión doble». Si el usuario tiene una skill de revisión de diseño (`/revision-diseno` o parecida),
sus detectores por script los corre el armador y el resultado va a `revision.md`; su revisor de agente no se vuelve a
lanzar sobre la misma lámina.

## Cuándo es rápido y cuándo cadena completa

**Rápido (por defecto):** retoques y elecciones dentro de un sistema ya decidido, con las referencias que **ya están
en el banco** (`node S banco <palabras>`). No se investiga de nuevo: se reusan con `banco usar`.

**Cadena completa (Explore investiga → capturas nuevas → 4 a 6 opciones), solo si:**
- es una **página o un estilo nuevo**, o
- es una **pieza que está fuera del sistema** de diseño del proyecto, o
- **falta alguna referencia en el banco** (regla dura: si `banco <pieza>` no devuelve una referencia que muestre esa
  pieza, es cadena completa; no se clasifica como «retoque» para evitar investigar), o
- el usuario pide **«más a fondo»**.

La cadena completa sigue `investigar.md` y `armar.md` tal cual (con el armador en `opus` en contexto limpio si el
usuario quiere la calidad más alta); lo que cambia es que sus pasos también los hacen agentes, no el chat principal.

## Pasos del chat principal (rápido)

1. `node S banco <palabras de la pieza>` (una línea de salida por referencia; no abre imágenes). Si falta alguna
   pieza → cadena completa. Si el usuario trajo una idea con duda, cuenta como **una** de las 3 opciones.
2. Un agente **armador** (`model: "sonnet"`) con este pedido, completando lo de `<…>`:

> Armá una lámina de design-selector de **3 opciones** sobre `<qué se decide>` en `<proyecto, ruta>`. Leé
> `<carpeta de la skill>/SKILL.md` y los pasos `armar.md` y `revisar.md` (solo esos). Reglas del sistema que aplican:
> `<rutas de las reglas de piezas o copiadas>`. Referencias del banco a usar: `<nombres>` (`banco usar <lámina> <nombres>`,
> no las captures de nuevo). **Mirá de verdad** cada captura de esas referencias y las reglas antes de armar: no armes
> desde el nombre. Cada parte de cada opción nombra la captura de la que sale (`fuente`, `muestra`, `toma`); nada
> inventado. Las 3 opciones tienen que ser distintas entre sí (no la misma con otro color). Si falta una referencia que
> necesitás, parás y lo decís: no inventes. Corré `foto` y los detectores por script y corregite. No abras la lámina ni
> hagas commits. Contenido real: `<textos, datos y estados reales>`. Lo ya elegido, fuera de discusión: `<…>`. Lo
> descartado (no vuelve): `<salida de descartes>`. Respondé en ≤ 10 renglones: nombre de la lámina, qué trae cada opción
> y de qué referencia sale, y lo que no pudiste resolver.

3. Un agente **revisor** (`model: "sonnet"`, otro agente, nunca el armador) con el pedido de `revisar.md` (mira la
   captura de **cada** opción, no solo el HTML). Si marca algo, **la lámina vuelve al armador** (con `SendMessage`)
   antes de mostrarse; el revisor mira de nuevo solo lo corregido. Hasta 2 vueltas; si sigue mal, se le dice al
   usuario qué quedó y por qué.
4. `node S abrir <nombre>` (exige ese único `revision.md`) y `node S esperar <nombre> --tope 300` en segundo plano. Al
   usuario: el link y una línea de qué se decide, más lo que marcó el revisor.
5. Con la elección: `leer`, y se aplica **solo lo elegido** (con lo que ya hay en el código, sin releer láminas).
   Si pasa a Figma o al código, la revisión de diseño de esa pieza ya la hizo la lámina: no se repite.
6. Si algo de lo elegido merece volver al banco (una referencia nueva, con su `muestra` y `toma`):
   `node S banco guardar <lámina> --piezas "<pieza>"`.

## Correcciones del usuario

Una corrección («más chico», «mezclá A1 con B2», «otra vuelta») **no la hace el chat principal**: va a un **agente
nuevo** (`sonnet`) con la lámina anterior (ruta, `eleccion.json` leído con `leer`) y el pedido literal del usuario, y
vuelve a pasar por el revisor. El chat principal solo reenvía y muestra el link nuevo.

## Una lámina por chat

Una lámina por chat. Para la siguiente, un chat nuevo (`/terminemos` si el actual ya pasó ~200k). Así el contexto no
crece y cada paso del chat cuesta poco.
