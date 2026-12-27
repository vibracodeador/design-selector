# design-selector

Skill para [Claude Code](https://claude.com/claude-code) que diseña **sacando cada parte de diseños reales**, nunca
inventados, y te muestra de dónde sale cada una. No hace falta saber de diseño: por defecto te pregunta como mucho dos
cosas que cualquiera puede contestar (si hay una app o página que te guste, y el estilo, mirando muestras) y decide
sola el resto (tamaños, bordes, letras). Te muestra la propuesta: la aplicás, o marcás una parte y te muestra
**opciones lado a lado** de esa parte. Si querés elegir desde el principio, pedile opciones: elegís una entera o
**marcás partes de varias**, con lo que le cambiarías a cada una, y Claude sigue solo con lo que elegiste.
Sirve para una pantalla o un componente y también para **microinteracciones y animaciones** (un hover, un arrastre,
una transición, cómo se abre algo): cada opción se ve andando, en bucle, y se puede probar a mano.

**Presentación en video** (98 s): [mirala acá](docs/presentacion.mp4) o en
[Instagram](https://www.instagram.com/reel/DhBZUOMhySy/).

[![La lámina de design-selector con la app de gastos: la opción G1 a la izquierda y el panel para marcar y elegir a la derecha](docs/presentacion.jpg)](docs/presentacion.mp4)

![Las seis opciones de una página de precios lado a lado, cada una con su rótulo, si tiene referencias y la lista de lo que trae para marcar](docs/comparar.png)

## Por qué

- **Cuánto gasta, medido.** En un chat nuevo con Opus 5.5, una lámina de 5 o 6 opciones con sus referencias tardó
  de 5 a 8 minutos y sumó al chat de 70k a 90k tokens (unos US$ 2 a precio de API; 3 pruebas). Con la 0.6.0, la
  misma tarjeta tardó de 4 a 6 minutos (US$ 1,60 a 1,78; detalle en [docs/MEDICIONES.md](docs/MEDICIONES.md)). Rinde más al principio de un chat: en chats que ya venían largos, láminas
  parecidas gastaron de 2 a 5 veces más. Las opciones se arman livianas, para mirar y comparar, y solo la que elegís se
  termina de hacer. Se pueden tocar (flechas, teclado, panel táctil) antes de elegir.
- **Cada opción dice de dónde sale, nunca inventada.** De piezas que tu producto ya tiene, de lo que traés vos o, para
  una idea que el producto no tiene, de un diseño real: la página o app de una marca conocida por su diseño, o la pieza
  de un diseñador o estudio con reputación (Dribbble, Behance, Mobbin, Godly, Siteinspire…), capturada con Playwright y
  a la vista al lado de la opción, con el nombre del autor. Los sistemas de diseño y las guías sostienen el
  comportamiento, pero de ahí no sale ninguna opción. Una es la **recomendada**. «Estándar» aparece solo cuando un estándar publicado lo fija
  (WAI-ARIA, Material, Apple HIG). Si falta algo de eso, la lámina no se abre.
- **Con fundamentos.** Cada opción trae al menos un principio de diseño probado que la sostiene (leyes de UX,
  heurísticas de Nielsen, WCAG, Material, Apple HIG), con su link.
- **Una lámina, una pregunta.** Cada lámina compara una sola cosa. El rótulo dice en pocas palabras qué distingue a
  cada opción y debajo va la lista de lo que trae, para marcar lo que querés de cada una sin abrirlas. Con algo marcado,
  el panel suma un campo «Cambios generales» para lo que va para todas las opciones y no para una.
- **Revisada sin hacerte esperar y sin instalar nada más.** Antes de abrirla, cada opción se revisa sola en su ancho real: que nada se
  salga ni se corte, que el texto se lea (contraste WCAG), que los botones se puedan tocar (24 px, o 44 en celular)
  y tengan nombre, y que las fotos y las letras carguen. Lo que necesita ojo (jerarquía, nada de relleno, textos
  claros, íconos solo donde ayudan) lo mira un agente revisor aparte, no el chat que armó la lámina, con una lista
  corta de puntos, cada uno con su fuente, mientras vos ya la estás mirando: la página avisa que se está revisando y se
  actualiza sola con lo que corrija, sin perder lo que marcaste.
- **Lo que no te gusta no vuelve.** Cada opción y cada característica tiene «Descartar»: queda guardado con tu
  elección y Claude no lo vuelve a usar en las láminas siguientes.
- **Lo que se mueve, se ve andando.** Si lo que decidís es un arrastre, una transición o un hover, cada opción se
  reproduce sola en bucle (eventos de puntero reales, la misma lógica que tu mano; los hovers se prenden y apagan en el
  lugar y el cursor dibujado queda para arrastrar) y la podés probar; las referencias de movimiento son videos cortos (los graba Playwright, o los baja si la página los publica) y
  Claude los revisa en una tira de cuadros. Sin ffmpeg anda igual, salvo el recorte y la tira de los videos.
- **Con lo que ya tenés.** Si tu proyecto ya tiene sus colores, medidas y letras, las opciones los usan.
- **Linda desde la primera lámina.** Si tu proyecto todavía no tiene un estilo, Claude te hace una o dos preguntas
  (qué es y cómo se tiene que sentir) y te muestra tu primera pantalla en 3 estéticas distintas (hasta 6). Salen de un
  [catálogo de 11 estilos](skills/design-selector/estilos/README.md) armado midiendo sitios reales (letras, colores,
  botones), cada uno con sus referencias y colores que pasan WCAG AA. La que elegís pasa a todas las láminas
  siguientes, y la podés cambiar cuando quieras.

## Instalar

En Claude Code:

```
/plugin marketplace add vibracodeador/design-selector
/plugin install design-selector@vibracodeador
```

O a mano: copiá la carpeta `skills/design-selector` en `~/.claude/skills/` (para todos tus proyectos) o en
`.claude/skills/` de un proyecto.

Hace falta Node 18 o más nuevo. Para las capturas hace falta Playwright: la primera vez, Claude te pide permiso y lo
instala con `laminas.mjs preparar` en `~/.design-selector` (sirve para todos tus proyectos, no instala nada global y,
si no tenés Chromium, lo baja: unos 150 MB).

## Usar

No hace falta aprender comandos: pedile a Claude algo como «diseñá la pantalla de gastos» o «hacelo más lindo» y te
arma una propuesta sola; si querés elegir, «mostrame opciones para la paginación», «¿cómo podría ser el encabezado?» o
«armá variantes del botón». Con opciones, la skill le marca este camino (la propuesta pasa por los mismos pasos, con
una sola opción):

1. Decide si hace falta preguntar (si una regla ya lo resuelve, no).
2. Mira lo que tu producto ya tiene y, solo si una opción trae algo que no está ahí (o es un estilo nuevo, o lo pedís),
   busca y captura diseños reales, con tope de 3 minutos. Arranca por
   [`fuentes.md`](skills/design-selector/fuentes.md), ordenadas según lo que se decide (componentes, dashboards,
   formularios, landing pages, pantallas de app).
3. Arma 3 opciones (hasta 6 si la sexta también es buenas) con el mismo contenido, cada una con su rótulo, su fuente y 3 cambios
   (hasta 6); al pasar el mouse o tocar un cambio, se resalta en la muestra la parte a la que se refiere. Nunca hay una
   opción ni un cambio de relleno.
4. Saca una captura y controla lo medible (`foto`, y `abrir` otra vez: no te la abre si queda un problema); el resto lo
   revisa un agente aparte, y recién con eso corregido se abre.
5. Te pasa el link y espera tu elección. Además de elegir (una opción, partes de varias o «Ninguna me sirve»),
   podés tocar **«Iterar»**: no elegís nada, le pedís otra vuelta partiendo de una opción (el botón de la barra de
   abajo, con lo que escribas en su campo) o de todo lo marcado (el del panel, con tus notas y los «Cambios generales»).
6. Sigue solo con la elegida, o arma la lámina siguiente si pediste iterar. Si rechazás dos veces seguidas la misma
   decisión, antes de otra lámina completa te muestra 3 a 6 bocetos rápidos de rumbos distintos para elegir por dónde ir.

**Modo rápido (desde la 0.17).** Por defecto el chat principal solo coordina: un agente Opus arma las opciones con
las piezas de tu producto (y, si hace falta algo de afuera, con el **banco de referencias**, `laminas.mjs banco`: lo ya
capturado queda guardado solo en `~/.design-selector/banco`, con su nombre y fuente, y se reusa en todos tus proyectos
antes de salir a la web) y otro Opus las revisa mirando cada opción (una sola
revisión, antes de abrirla). La cadena completa (investigar, 3 a 6 opciones) va solo para un estilo nuevo o si pedís «más a fondo». Una corrección no es
otra lámina: `laminas.mjs corregir` copia la anterior con solo lo que marcaste y un único agente cambia eso, sin rearmar ni
revisar todo de nuevo. Es una lámina por chat. Detalle en [`pasos/rapido.md`](skills/design-selector/pasos/rapido.md).

La zona donde se ve el diseño se agranda y se achica (botones + y −, **Ctrl o ⌘ con la rueda**, pellizco en la pantalla táctil, teclas + y −; el porcentaje lleva a tamaño real y «ajustar», o la tecla 0, a la vista entera) y se mueve libre en las dos direcciones: rueda o trackpad, barras de desplazamiento, o arrastrando con la **barra espaciadora** apretada o el botón del medio. El panel de la derecha no se mueve.

Los comandos, por si querés usarlos vos (desde la raíz de tu proyecto):

```
node <skill>/scripts/laminas.mjs nueva paginacion A 4      # laminas/paginacion/ con lamina.json, armar.mjs y estilo.css (con la base); armar.mjs escribe A1.html…A4.html
node <skill>/scripts/laminas.mjs investigar paginacion     # capturas de las referencias → referencias/hoja.png
node <skill>/scripts/laminas.mjs fotos paginacion "bread"  # fotos libres de Wikimedia, con autor y licencia
node <skill>/scripts/laminas.mjs foto paginacion           # captura de la parte visible + revisión
node <skill>/scripts/laminas.mjs abrir paginacion          # la abre en el navegador (--sin-revisar: antes de la revisión, solo si lo pedís)
node <skill>/scripts/laminas.mjs leer paginacion           # qué elegiste
node <skill>/scripts/laminas.mjs estetica estetica         # la estética elegida pasa a todas las láminas
```

### Configuración (opcional)

`laminas.config.json` en la raíz de tu proyecto:

```json
{
  "carpeta": "laminas",
  "tokens": "src/styles/tokens.css",
  "letras": "src/fonts",
  "idioma": "es-AR"
}
```

`tokens` puede ser un CSS de tu proyecto o el `.txt` que devuelve `scripts/leer-figma.js` pegado en el MCP de Figma
(`use_figma`): las variables salen con su nombre de código y cada estilo de texto pasa a ser una clase. Detalle en
[`SKILL.md`](skills/design-selector/SKILL.md).

## Ejemplo

Este es el pedido, tal cual, con el que se armó la lámina de `ejemplo/`:

> Estoy armando la página de precios de Turnero, mi app de turnos para peluquerías. Tiene 3 planes: Gratis, Pro (USD
> 12 por mes) y Equipo (USD 29 por mes), con 20 % de descuento si se paga por año. Mostrame opciones de cómo
> presentar los planes.

Claude capturó páginas de precios de productos reales: Linear, GitHub, Notion y Calendly, las apps de turnos Vagaro,
Fresha, Mangomint y Square, y Headspace en el celular. Además leyó Baymard y NN/g para los fundamentos. Armó seis
opciones, y cada una sale de alguna de esas capturas: por ejemplo, la agenda que cambia según el plan sale de la sección
«Everything you get» de Mangomint, y la versión para el celular, de los planes en renglones de Headspace y del detalle
plegado de Square. Turnero es inventado.

Cada opción se ve entera, con el panel para decidir: qué trae, por qué funciona y de dónde sale.

![Una opción abierta: los planes a la izquierda y un sábado de la agenda a la derecha; en el panel, sus cambios con casillas, los fundamentos con link y de dónde sale](docs/opcion.png)

Podés juntar partes de varias: marcás lo que querés de cada una, le escribís qué cambiarías y sumás cambios para todas.

![Comparando las seis: tres cambios marcados de P1, P2 y P3, uno con su nota, y el campo de cambios generales escrito](docs/marcar.png)

Una opción puede tener su propio ancho, por ejemplo la versión de celular:

<img src="docs/celular.png" alt="La opción de celular: Pro abierto, Gratis y Equipo plegados y una barra abajo con el botón de probar" width="320">

Para verla en tu máquina:

```
npm install                   # trae Playwright, para capturar las referencias
npx playwright install chromium
npm run ejemplo               # investiga y abre la lámina
```

## Pruebas

```
npm install
npx playwright install chromium
npm test
```

## Privacidad

Todo corre en tu máquina. El servidor escucha solo en `127.0.0.1` y no responde a pedidos de otras páginas. Lo único
que sale a internet son las páginas de referencia que `investigar` abre con Playwright, los links de cada opción, que
`abrir` comprueba que existan, la búsqueda de `fotos` en Wikimedia Commons (solo las palabras que se buscan), las
letras de Google Fonts que cargan las plantillas de estilos y, con `preparar`, la descarga de Playwright.

## In English

A Claude Code skill that designs by taking every part from real, named designs, never made up, and shows you where
each part comes from. You don't need to know design: by default it asks at most two things anyone can answer (an app
or site you like, and the style, by looking at samples) and decides the rest itself (sizes, corners, fonts). You get
one proposal: apply it, or tick a part to see options for just that part, side by side. If you'd rather choose from
the start, ask for options: pick one, or tick parts of several and note what you'd change in each, and Claude goes on
with only what you chose. Measured cost: in a fresh chat with Opus 5.5,
one board of 5 or 6 options with its references took 5 to 8 minutes and added 70k to 90k tokens to the chat (about
US$ 2 at API prices; 3 runs). With 0.6.0 the same product card took 4 to 6 minutes (US$ 1.60 to 1.78; see
docs/MEDICIONES.md). Ask for it early in a chat: in chats that were already long,
similar boards cost 2 to 5 times as much. Options are built light, for comparing, and only the chosen one gets finished. Every option must cite the sources it was researched from and at least one proven design
principle with its link, and one is recommended. An option is marked as the standard only when a published standard
or platform guideline (WAI-ARIA, Material, Apple HIG) sets it. The board won't open until it's researched: at least two
captured references for whatever comes from outside (options built from your product's own pieces need none), and no
dead links.

Every option is reviewed, with nothing else to install: the `foto` command checks each one at its
real width for overflow, clipped text, text contrast (WCAG), tap targets (24 px, 44 on phones), icon-only buttons
without a name, and images or fonts that fail to load, and `abrir` runs the same checks again and won't open the board
while a problem remains; the rest (hierarchy, no filler, plain copy) a separate reviewer agent checks against a short
short list, each point with its source, while you're already looking: the page says it's in review and updates itself
with the fixes, keeping what you ticked. Every option and every
feature has a «Discard» button: it's saved with your choice and Claude won't reuse it in the next boards.

If your project has no visual style yet, Claude first asks one or two questions (what it is and how it should feel)
and shows your first screen in 4 to 6 aesthetics from a built-in catalog of 11 styles. Each style was measured on 3–4
real sites (fonts, colors, buttons), lists them as references and ships a token template that passes WCAG AA. The one
you pick becomes the base of every later board, and you can change it anytime (`estetica` command).

The board page comes in English or Spanish: set `"idioma": "en"` in `laminas.config.json` (or ask Claude in English
and it sets it per board). The skill's instructions are in Spanish; Claude follows them in any language. Ask
something like "design the expenses screen" or "make it look better" for a proposal, or "show me options for the
pagination" or "what could the header look like?" to choose.

Install:

```
/plugin marketplace add vibracodeador/design-selector
/plugin install design-selector@vibracodeador
```

## Licencia

[MIT](LICENSE) © vibracodeador
