---
name: design-selector
effort: medium
description: 'Diseña una pantalla, un componente, un texto, una microinteracción o una animación sacando cada decisión de piezas que el producto ya tiene o de diseños reales con nombre, nunca inventados (la página o app de una marca conocida, o la pieza de un diseñador con reputación de Dribbble, Behance, Mobbin o Godly), capturados con Playwright, a la vista y controlados por un agente revisor que trabaja mientras ya se mira. Por defecto diseña sola: pregunta como mucho dos cosas que cualquiera puede contestar (una app o página que le guste, el estilo mirando muestras), nunca tamaños, bordes ni letras, y muestra la propuesta con de dónde sale cada parte para aplicarla o pedir opciones de una parte. Si el usuario quiere elegir, arma láminas en HTML con las opciones lado a lado: elige una entera o marca cambios sueltos de varias, y solo lo elegido pasa a Figma o al código. Lo que se mueve se muestra andando en bucle, con las referencias en video. Usar cuando hay que diseñar o mejorar cómo se ve algo ("diseñá…", "hacelo más lindo", "mejorá el diseño", "que se vea profesional", "con otro estilo"), cuando el usuario quiere elegir ("mostrame opciones", "dame alternativas", "¿cómo podría ser…?", "comparemos", "armá variantes"), antes de dibujar en Figma, y cuando hay que decidir cómo se mueve o responde algo ("¿cómo se anima?", "qué hace al pasar el mouse", "la transición", "el feedback al tocar"). En inglés: "design this", "make it look better", "show me options", "what could this look like", "compare designs", "pick a style", "how should it animate", "micro-interaction", "hover state".'
---

# design-selector: láminas de opciones en HTML

Una **lámina** es una página local con las opciones de **una** decisión de diseño, lado a lado o de a una a tamaño
real. El usuario elige una opción entera, marca cambios sueltos de varias (cada uno con lo que le cambiaría) o toca
«Ninguna me sirve» o «Iterar» (otra vuelta partiendo de lo que marcó), y la elección queda en un archivo que Claude
lee. A Figma o al código pasa solo la elegida.

## Primero: ¿de qué tamaño es el pedido?

Una lámina lleva dos agentes y unos 25 minutos. Se paga solo en una decisión nueva de verdad. En la duda, el camino más chico.

| El pedido | Qué se hace | Cuánto |
|---|---|---|
| **Un arreglo:** algo está roto, corrido, cortado o distinto de lo ya elegido, o el usuario dice cómo lo quiere, o delega («fijate», «como te parezca») | Se cambia en el código y se le muestra. Sin lámina, agentes ni referencias | lo que lleve el cambio |
| **Un valor o un detalle** de algo que ya existe: un color, un tamaño, un espacio, un borde, un ícono, un texto | `variantes`: 3 a 6 numeradas en una imagen. La saca el chat principal, sin agentes, referencias ni `revision.md` | ~4 pasos |
| **Cómo es** algo que no existe, o se rehace: su forma, su lugar, su armado, cómo se mueve | Una lámina: lo que sigue | dos agentes |

**Lo chico (`variantes`):** un JSON corto en la carpeta de trabajo y `node S variantes <pedido.json>`:

```
{ "pagina": "http://localhost:3000/ajustes", "parte": ".boton-guardar", "antes": [".abrir-menu"], "sesion": "estado.json",
  "variantes": [{ "nombre": "Hoy" }, { "nombre": "Verde, 40 de alto", "css": ".boton-guardar{background:#0a7d5a;height:40px}" }] }
```

`pagina` es la app andando (o un `.html`); `parte`, el selector de lo que se fotografía (con lo que la rodea, si hace falta
para juzgarla); `antes`, lo que hay que tocar para que se vea (un
selector, o `tecla:Escape`); `sesion`, el `storageState` de Playwright si pide entrar. Cada
variante lleva `css`, `html` (lo de adentro) o nada (cómo está hoy). Se mira la imagen una vez, va el link con cuál elegirías y
por qué, y el usuario contesta el número: ahí se programa. Si ninguna le sirve, recién entonces se piensa en una lámina.

## Modo rápido (por defecto en las láminas) y cadena completa

**El chat principal solo coordina; las láminas las arman y revisan agentes, con 5 opciones útiles o más (3 con referencia capturada), una revisión y una lámina
por chat. La lámina se abre recién cuando está revisada y corregida: antes no se abre ni se pasa el link.** Quién hace qué y con qué `model` (lo creativo, siempre Opus: uno arma y otro
revisa; Haiku o Sonnet solo buscan, capturan y miden; el chat principal no arma HTML ni lee imágenes), cuándo se pasa a la cadena completa y cómo van las
correcciones: `pasos/rapido.md`, **que se lee primero**. Lo que sigue describe cada paso y lo ejecutan esos agentes.

## Dos modos

- **Directo (el normal):** la skill diseña sola y muestra **una propuesta** (una lámina de una sola opción) con de
  dónde sale cada parte; el usuario la aplica o marca una parte para ver opciones de esa. Pregunta como mucho 2
  cosas que cualquiera puede contestar mirando (una app o página que le guste; el estilo, si el proyecto no tiene),
  nunca detalle de diseño (tamaños, bordes, espacios, letras). Leé `pasos/directo.md`.
- **Opciones:** (5 o 6, todas útiles, y al menos 3 con referencia capturada; en modo rápido o cadena completa) solo cuando el usuario quiere elegir («mostrame opciones», «dame alternativas», «comparemos», «¿cómo
  podría ser…?»), cuando marca partes de una propuesta para ver opciones, o para la estética. Es el camino de abajo.

En los dos, lo mismo: nada inventado, referencias capturadas de lo que viene de afuera, revisor y `abrir` que controla.

**Cómo se lee esta skill:** este archivo es el núcleo (pasos y reglas duras). El detalle de cada paso está en
`pasos/` (al lado de este archivo): **leé cada archivo recién al llegar a ese paso**, entero y una sola vez, y no
leas los scripts ni más archivos de la skill con `sed`: todo lo que hacen los comandos está acá o en `pasos/`.

## Comandos

`S` = `<carpeta de esta skill>/scripts/laminas.mjs` (la carpeta es la que Claude Code muestra como «Base directory»
al cargar la skill). Siempre se corre **desde la raíz del proyecto del usuario**, porque las láminas viven ahí.

```
node S nueva <nombre> <letra> <cantidad> [--ancho 960] [--idioma en] [--animada] [--directo]   # carpeta laminas/<nombre>/ lista: lamina.json, armar.mjs, estilo.css (con la base); node armar.mjs escribe A1.html…; --animada (al final): lo que se decide se mueve, cada opción con su demo(); --directo: la propuesta del modo directo (una opción)
node S corregir <nueva> <anterior> [--opcion C1]        # otra vuelta: copia la anterior con solo lo que el usuario marcó, y dice qué pidió y en qué renglones está
node S investigar <nombre> [ref…] [--de-nuevo]          # trae del banco las "referencias" de lamina.json que ya tiene y captura solo las demás → referencias/hoja.png (con "grabar" o "video": un video corto y su tira de cuadros)
node S fotos <nombre> "<búsqueda>" [--cantidad 4] [--forma horizontal|vertical]   # fotos libres de Wikimedia → fotos/
node S foto <nombre> [--opcion A1] [--ancho 1440] [--alto 900] [--entera]   # captura de la parte visible + revisión automática
node S foto <nombre> --opcion A1 --cuadros 6 --cada 400   # una tira de cuadros de lo que se mueve (después de que arranca su demo)
node S banco <palabras…>                                 # busca en el banco (uno para todos los proyectos): lo ya capturado, con nombre, fuente y lo que muestra (sin palabras: cuántas hay y de qué; código 2: ninguna tiene todas las palabras, y lista las parecidas)
node S banco usar <nombre> <ref…>                        # trae esas referencias del banco a la lámina (archivos y lamina.json), sin capturar de nuevo
node S banco guardar <nombre> [--piezas "a,b"]           # pasa al banco las referencias completas de la lámina (abrir ya lo hace solo)
node S banco importar                                    # lo mismo con todas las láminas del proyecto, una vez
node S sesion <nombre> <lámina> <lámina>… [--titulo "…"]   # junta láminas de una decisión cada una en pestañas; al final decide la sesión entera
node S abrir <nombre> [--sin-revisar]                    # revisa, levanta el servidor y abre el navegador (lámina o sesión); imprime el link. --sin-revisar: antes de revision.md, con aviso en la página
node S preparar                                          # instala Playwright y Chromium, una sola vez por máquina
node S esperar <nombre> --tope 900                       # termina cuando elige (en una sesión, cuando decide la sesión), o al toque si ya eligió y no se leyó (2: tope)
node S leer <nombre>                                     # la elección guardada, con lo que descartó; en una sesión, la decisión y lo elegido en cada lámina
node S descartes                                         # lo que descartó en todas las láminas (no se reusa)
node S estetica <nombre> [opcion]                        # la estética elegida pasa a todas las láminas
node S parar                                             # apaga el servidor (después de cambiar laminas.config.json)
```

- **Los agentes van por su nombre** (`design-selector:armador`, `design-selector:revisor`) y el que ya respondió no se
  despierta: se lanza uno nuevo (`pasos/rapido.md`, con lo medido).
- **Rápido:** cada paso relee todo el chat, así que cada paso de más se nota en tiempo y en gasto. No busques fotos,
  letras ni Playwright a mano, ni compruebes links o el servidor con curl: los comandos ya lo hacen. Escribí
  `lamina.json` entero de una vez (lo que arma `nueva` es solo un molde).
- **La base ya está hecha:** `nueva` deja el armador, el CSS genérico y el CSS común del proyecto (su carpeta `base`,
  ver `pasos/configuracion.md`). Nunca escribas de cero un `armar.mjs`, un reset de CSS ni un cargador de íconos:
  completá `DATOS` y `OPCIONES` del `armar.mjs` que dejó `nueva` (`pasos/armar.md`).
- **Cada paso dice arriba qué leer y qué no cargar:** hacelo; no leas láminas viejas ni el código del proyecto
  desde el chat principal.
- Requisitos: Node 18 o más nuevo. `investigar`, `foto` y `abrir` usan Playwright; si falta, lo dicen: pedile permiso
  al usuario y corré `preparar` (lo instala en `~/.design-selector` para todos los proyectos y no toca nada más).
- La configuración del proyecto (`laminas.config.json`: tokens, letras, idioma, puerto), el idioma de la página y el
  servidor están en `pasos/configuracion.md`: leelo al preparar la primera lámina de un proyecto o si `nueva`
  avisa que no hay tokens.

## Reglas duras

- **Una lámina = una pregunta.** Tres dudas son tres láminas, nunca una lámina con opciones que mezclan varias (cómo se
  ve, cómo se pliega y de dónde sale son tres). Si una regla del proyecto o algo ya decidido resuelve la duda, no se
  pregunta. **Dos o más láminas de un mismo pedido van juntas en una sesión** (`sesion`): el usuario elige en cada
  pestaña y decide todo de una vez (pasos/elegir-y-esperar.md).
- **Nunca de a una si hay más para decidir.** Antes de armar, juntar todas las decisiones visuales abiertas: las del
  pedido y las pendientes del proyecto (handoff, lista de tareas). Con dos o más: **un armador por lámina, todos a la
  vez**, y una sola sesión con todas. No se pregunta cuántos agentes van. De a una, cada decisión le cuesta al usuario
  una espera entera (`pasos/rapido.md`).
- **Cada parte de una opción dice su origen real; nada inventado.** Es la razón de ser de la skill. La `fuente` junta
  los orígenes: `usuario: …` (lo que trajo), `proyecto: …` (algo que ya existe en el producto: una pieza, un color, un
  componente) y links de diseños reales. Lo que viene de afuera cita al menos una referencia capturada de
  `"tipo": "producto"` (marca conocida por su diseño) o `"diseñador"` (con su `"autor"`); los sistemas, librerías y
  guías sostienen el comportamiento pero no son de dónde sale una opción. **Una opción hecha solo de lo del usuario y lo
  del proyecto es válida sin referencia externa y es el camino normal** (cuándo se busca afuera: `pasos/rapido.md`).
  **Una referencia se cita solo si su captura muestra lo que distingue a
  la opción** (la idea principal): un color, un punto o un tamaño sueltos no se citan ni se buscan. «propia» no existe.
  El mínimo de 3 diseños reales por lámina cuenta solo las opciones de afuera (nunca más diseños que opciones de
  afuera). `abrir` lo controla (código 4). Lo del proyecto lo explora **un agente** (no el chat principal).
- **«Estándar» solo con guía publicada** que lo fije (APG, Material, HIG, WCAG), con su link y otro sitio que la use.
- **De dónde sale cada cosa, a la vista:** cada link de una `fuente` tiene su captura, la captura dice qué `muestra`
  (mirada de verdad), la referencia dice en `toma` (≤ 60 letras) qué se copió de ahí y en `zona` en qué parte de la captura se ve, y el renglón de la opción que lo hace
  lleva `"de": "<referencia>"` (el revisor los compara lado a lado; una cita que no corresponde se saca, no se completa el mínimo con ella); la página lo pone junto a la
  captura y las pastillas dicen el origen real («Idea tuya», «Del sistema actual», «De <sitio>»), nunca «Con
  referencias». `abrir` no abre si falta (código 4).
- **Opciones:** **mínimo 5, todas útiles, y al menos 3 con referencia real capturada** (una idea con duda del usuario cuenta como una de ellas); hasta 6 si la sexta también
  sirve (nunca una para completar un número); mismo contenido y mismas fotos en todas; `rotulo`
  ≤ 70 letras; `cambios` 3 renglones útiles de ≤ 90 (hasta 6 si los hay; nunca uno de relleno), cada uno con sentido suelto y
  con la `marca` que lo señala en la muestra (`abrir` lo controla, código 4); `pregunta` ≤ 220; ≥ 1 `fundamentos` con
  link por opción; todas con su origen en `fuente`; una sola `recomendada`;
  nunca colores inventados ni emojis ni íconos de adorno.
- **Si lo que se decide se mueve, cada opción lo muestra andando.** Arrastrar, abrir y cerrar, una transición, un hover, el
  teclado: cada opción trae su `demo()` (lo hace sola, en bucle, con eventos de puntero reales; hovers y estados se prenden y
  apagan en el lugar, sin cursor, que es solo para arrastrar) y se puede probar a mano; nunca un cuadro quieto ni el comportamiento nativo del navegador si no es lo que se propone (la «foto»
  del arrastre HTML5). Se arma con `nueva --animada` (`pasos/armar.md`). Las referencias de un movimiento van con
  video (`"grabar"` o `"video"`, `pasos/investigar.md`) y se miran en su tira de cuadros, no en una captura quieta;
  `grabar` deja además los tiempos y curvas reales de cada animación (`<nombre>-animaciones.json`), y la
  revisión mira la tira de cuadros de cada opción (`foto --cuadros`, `pasos/revisar.md`).
- **Si una página no se puede leer** (bloqueo, login, 403, captura vacía), decírselo al usuario con el motivo y
  proponer otra fuente; nunca seguir como si nada. Los links que `abrir` no pudo comprobar también se le avisan.
- **Mirar las capturas poco:** una `foto` (la parte visible, ~1440 × 900; la página entera solo con `--entera`, a
  pedido) y una mirada con la lista de revisión; cada captura mirada suma un paso entero al gasto.
- **Revisar UNA sola vez, y antes de abrir:** los detectores por script (los de la skill y, si el usuario
  tiene una de revisión de diseño, los suyos, que corre el armador) van antes de mostrar; **un** agente revisor aparte (no
  el que armó la lámina, nunca el chat principal) mira, **con la lámina todavía sin abrir**,
  la captura de cada opción contra las referencias y las reglas, comprueba que las opciones sean distintas entre sí y
  ninguna genérica o inventada, deja `revision.md` y corrige lo que marcó; recién ahí se abre (`pasos/revisar.md`).
  No se suma una segunda revisión de otra skill sobre la misma lámina. Cada problema de la
  revisión automática también se arregla; un «aviso», salvo razón (y se le dice al usuario por qué). `abrir` se niega
  con código 4 (lámina no investigada), 6 (sin `--sin-revisar`, falta `revision.md` con sus secciones `## <id>`, `## Referencias`, `## Distintas` y `## Aplicado`), 5 (problema
  sin arreglar; `--igual` solo si es a propósito, y se le dice al usuario) o 7 (lámina animada con una opción sin `demo()`).
- **Banco de referencias:** uno por máquina (`~/.design-selector/banco`), para todos los proyectos. Se llena solo:
  `abrir` guarda las referencias de cada lámina revisada. **Antes de salir a la web se busca ahí** (`banco <palabras>`,
  `banco usar`), e `investigar` no captura lo que ya está (a los 120 días sí, porque los sitios cambian). Un banco sin
  la pieza no obliga a investigar (`pasos/rapido.md`).
- **Una corrección no es otra lámina.** Con «ITERAR»: lo que preguntó o no entendió se contesta por escrito antes de dibujar;
  después, un solo agente `design-selector:corrector` sobre la copia que deja `corregir`, con **una** opción (2 o 3 solo si
  algo quedó sin decidir) y sin revisor (`pasos/rapido.md`, «Correcciones del usuario»). Una tanda de láminas por chat.
- **Qué va se acuerda hablando; la lámina decide cómo se ve.** Un dato, gráfico o parte que el usuario no nombró se le explica
  en un renglón (qué muestra, de quién habla, para qué sirve) y se dibuja si le sirve.
- **Dos rechazos seguidos de la misma decisión → bocetos:** 3 (hasta 6) rumbos simples en una lámina antes de otra completa
  (`pasos/armar.md`).
- **Lo descartado no vuelve:** lo que el usuario descartó (opción entera o característica) no se reusa en ninguna
  lámina siguiente, ni junto ni por separado. `leer` y `esperar` lo listan («DESCARTÓ»), `nueva` recuerda lo de las
  láminas anteriores y `descartes` lo lista todo.
- **Solo lo elegido sigue** a Figma o al código; con «ITERAR» no se pasa nada: se corrige la misma (`corregir`).
- Con la lámina abierta, `esperar` en segundo plano (Bash `run_in_background`); el chat lleva el link y una línea de
  qué se decide.

## Camino de una decisión

0. **¿Qué modo?** Si el usuario no pidió elegir, el directo: `pasos/directo.md` dice qué preguntar y sigue por estos
   mismos pasos con una propuesta en lugar de opciones. Si pidió elegir: rápido (`pasos/rapido.md`) o, con un estilo
   nuevo o si pide «más a fondo», cadena completa. En ambos, cada paso de abajo lo hacen los agentes de `rapido.md`.
1. **¿Hace falta una lámina?** (regla dura de arriba). Si el proyecto no tiene sistema de diseño ni `tokens` (`nueva`
   lo avisa) o el usuario pide cambiar cómo se ve, primero va la lámina de estética: leé `pasos/estetica.md`.
2. **Investigar** (`pasos/investigar.md`): lo que el producto ya tiene (en rápido lo mira el armador; en la cadena
   completa, un agente `Explore`) y, solo en los casos de `pasos/rapido.md`, los diseños reales de afuera (`banco`
   primero; productos conocidos y piezas de diseñadores, `fuentes.md`, `investigar`) y el estándar (paso 3, solo si lo
   hay de verdad).
3. **Estándar:** `pasos/investigar.md`, al final.
4. **Armar las opciones y `lamina.json`:** `nueva`, y leé `pasos/armar.md` (la base de lámina, reglas de cada campo, fotos, íconos, formato del
   JSON, `marca`, `ancho`, `columnas`, `confirmacion`). El repo trae un ejemplo en `ejemplo/`.
5. **Revisar:** leé `pasos/revisar.md` (`foto`, cómo se lee la revisión agrupada, el agente revisor obligatorio con su
   `revision.md`, lista de 11 puntos, revisión del usuario si la tiene).
6. **Mostrar y esperar** (recién con la revisión hecha y lo que marcó, corregido): leé `pasos/elegir-y-esperar.md` (`abrir`,
   `esperar`, la página, `eleccion.json`, la sesión).
7. **Aplicar lo elegido** (mezcla de cambios sueltos, «cambios generales», ITERAR): el mismo archivo.
